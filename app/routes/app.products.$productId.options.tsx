import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { useLoaderData, useSubmit, useNavigation, Link, useActionData } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  Button,
  Badge,
  Modal,
  Select,
  Checkbox,
  Banner,
  Text,
  EmptyState,
  ResourceList,
  ResourceItem,
  Thumbnail,
  ButtonGroup,
  Filters,
  ChoiceList,
  TextField,
} from "@shopify/polaris";
import { useState, useEffect, useCallback } from "react";
import { authenticate } from "../shopify.server";
import db from "../db.server";

// Navigation Component
function NavigationBar() {
  return (
    <Card>
      <div style={{ 
        display: "flex", 
        gap: "0.5rem", 
        padding: "1rem",
        borderBottom: "1px solid #e1e3e5",
        marginBottom: "0"
      }}>
        <Link
          to="/app"
          style={{
            textDecoration: "none",
            padding: "0.75rem 1rem",
            borderRadius: "6px",
            backgroundColor: "transparent",
            color: "#6d7175",
            fontWeight: "400",
            border: "1px solid transparent",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem"
          }}
        >
          <span>🏠</span>
          Dashboard
        </Link>
        
        <Link
          to="/app/options"
          style={{
            textDecoration: "none",
            padding: "0.75rem 1rem",
            borderRadius: "6px",
            backgroundColor: "transparent",
            color: "#6d7175",
            fontWeight: "400",
            border: "1px solid transparent",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem"
          }}
        >
          <span>⚙️</span>
          Your Options
        </Link>
        
        <Link
          to="/app/products"
          style={{
            textDecoration: "none",
            padding: "0.75rem 1rem",
            borderRadius: "6px",
            backgroundColor: "#f0f8ff",
            color: "#008060",
            fontWeight: "600",
            border: "1px solid #008060",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem"
          }}
        >
          <span>📦</span>
          Your Products
        </Link>
      </div>
    </Card>
  );
}

// Loader function to fetch products and their option assignments
export async function loader({ request }: LoaderFunctionArgs) {
  try {
    const { admin, session } = await authenticate.admin(request);

    const shop = await db.shop.upsert({
      where: { domain: session.shop },
      update: {},
      create: { domain: session.shop },
    });

    // Fetch products from Shopify
    const response = await admin.graphql(`#graphql
      query getProducts($first: Int!) {
        products(first: $first) {
          edges {
            node {
              id
              title
              handle
              status
              featuredImage {
                url
                altText
              }
              variants(first: 1) {
                edges {
                  node {
                    price
                  }
                }
              }
            }
          }
        }
      }`,
      { variables: { first: 50 } }
    );

    const data = await response.json();
    const products = data.data?.products?.edges?.map((edge: any) => edge.node) || [];

    // Fetch option set assignments
    const optionSetAssignments = await db.productOptionSet.findMany({
      where: { shopId: shop.id },
    });

    // Group assignments by product
    const productOptionSets = optionSetAssignments.reduce((acc, assignment) => {
      if (!acc[assignment.productId]) {
        acc[assignment.productId] = [];
      }
      acc[assignment.productId].push({
        id: assignment.optionSetId,
        name: assignment.optionSetName
      });
      return acc;
    }, {} as Record<string, any[]>);

    // Add option set info to products
    const productsWithOptions = products.map(product => ({
      ...product,
      optionSets: productOptionSets[product.id] || [],
      hasActiveOptions: (productOptionSets[product.id] || []).length > 0
    }));

    // Fetch available option sets
    const availableOptionSets = await db.productOption.findMany({
      where: {
        shopId: shop.id,
        productId: { startsWith: 'product_' } // Template option sets
      },
      distinct: ['productId'],
      select: {
        productId: true,
        optionSetName: true,
      }
    });

    // Group and count options for each option set
    const optionSetDetails = availableOptionSets.reduce((acc, option) => {
      if (!acc[option.productId]) {
        acc[option.productId] = {
          id: option.productId,
          name: option.optionSetName || "Unnamed Option Set",
          optionsCount: 0
        };
      }
      acc[option.productId].optionsCount++;
      return acc;
    }, {} as Record<string, any>);

    const optionSetsArray = Object.values(optionSetDetails);

    return json({
      products: productsWithOptions,
      optionSets: optionSetsArray,
      stats: {
        totalProducts: products.length,
        productsWithOptions: productsWithOptions.filter(p => p.hasActiveOptions).length,
        totalOptionSets: optionSetsArray.length
      }
    });
  } catch (error) {
    console.error("Loader error:", error);
    return json({
      products: [],
      optionSets: [],
      stats: { totalProducts: 0, productsWithOptions: 0, totalOptionSets: 0 },
      error: "Failed to load products"
    });
  }
}

// Action function to handle product option assignments
export async function action({ request }: ActionFunctionArgs) {
  try {
    const { admin, session } = await authenticate.admin(request);
    const formData = await request.formData();
    const action = formData.get("action");

    const shop = await db.shop.upsert({
      where: { domain: session.shop },
      update: {},
      create: { domain: session.shop },
    });

    if (action === "assign_option_set") {
      const productIds = JSON.parse(formData.get("productIds") as string);
      const optionSetId = formData.get("optionSetId") as string;

      if (!productIds || !Array.isArray(productIds) || !optionSetId) {
        return json({ success: false, error: "Missing required data" });
      }

      // Get option set name
      const optionSetTemplate = await db.productOption.findFirst({
        where: {
          productId: optionSetId,
          shopId: shop.id,
        }
      });

      if (!optionSetTemplate) {
        return json({ success: false, error: "Option set not found" });
      }

      let assignedCount = 0;
      let skippedCount = 0;

      for (const productId of productIds) {
        try {
          // Check if already assigned
          const existing = await db.productOptionSet.findUnique({
            where: {
              shopId_productId_optionSetId: {
                shopId: shop.id,
                productId: productId,
                optionSetId: optionSetId
              }
            }
          });

          if (existing) {
            skippedCount++;
            continue;
          }

          // Create assignment
          await db.productOptionSet.create({
            data: {
              shopId: shop.id,
              productId: productId,
              optionSetId: optionSetId,
              optionSetName: optionSetTemplate.optionSetName || "Unnamed Option Set"
            }
          });

          assignedCount++;
        } catch (error) {
          console.error(`Error assigning to product ${productId}:`, error);
        }
      }

      const message = `Option set assigned to ${assignedCount} product(s)${skippedCount > 0 ? ` (${skippedCount} already assigned)` : ''}`;
      return json({ success: true, message });
    }

    if (action === "unassign_option_set") {
      const productId = formData.get("productId") as string;
      const optionSetId = formData.get("optionSetId") as string;

      if (!productId || !optionSetId) {
        return json({ success: false, error: "Missing product or option set ID" });
      }

      await db.productOptionSet.delete({
        where: {
          shopId_productId_optionSetId: {
            shopId: shop.id,
            productId: productId,
            optionSetId: optionSetId
          }
        }
      });

      return json({ success: true, message: "Option set unassigned successfully" });
    }

    if (action === "bulk_unassign") {
      const productIds = JSON.parse(formData.get("productIds") as string);

      if (!productIds || !Array.isArray(productIds)) {
        return json({ success: false, error: "Missing product IDs" });
      }

      const deleteResult = await db.productOptionSet.deleteMany({
        where: {
          shopId: shop.id,
          productId: { in: productIds }
        }
      });

      return json({ 
        success: true, 
        message: `Removed option sets from ${productIds.length} product(s)` 
      });
    }

    return json({ success: false, error: "Unknown action" });

  } catch (error) {
    console.error("Action error:", error);
    return json({ success: false, error: "Server error: " + error.message });
  }
}

export default function ProductsPage() {
  const { products, optionSets, stats } = useLoaderData<typeof loader>();
  const submit = useSubmit();
  const navigation = useNavigation();
  const actionData = useActionData<typeof action>();
  
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showUnassignModal, setShowUnassignModal] = useState(false);
  const [selectedOptionSet, setSelectedOptionSet] = useState('');
  const [filterStatus, setFilterStatus] = useState<string[]>([]);
  const [filterOptionStatus, setFilterOptionStatus] = useState<string[]>([]);
  const [searchValue, setSearchValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Filter products based on current filters
  const filteredProducts = products.filter(product => {
    let matchesSearch = true;
    let matchesStatus = true;
    let matchesOptionStatus = true;

    if (searchValue) {
      matchesSearch = product.title.toLowerCase().includes(searchValue.toLowerCase()) ||
                     product.handle.toLowerCase().includes(searchValue.toLowerCase());
    }

    if (filterStatus.length > 0) {
      matchesStatus = filterStatus.includes(product.status.toLowerCase());
    }

    if (filterOptionStatus.length > 0) {
      if (filterOptionStatus.includes('has_options')) {
        matchesOptionStatus = product.hasActiveOptions;
      } else if (filterOptionStatus.includes('no_options')) {
        matchesOptionStatus = !product.hasActiveOptions;
      }
    }

    return matchesSearch && matchesStatus && matchesOptionStatus;
  });

  // Handle bulk assign
  const handleBulkAssign = () => {
    if (selectedProducts.length === 0 || !selectedOptionSet) {
      alert('Please select products and an option set');
      return;
    }

    setIsLoading(true);
    
    const formData = new FormData();
    formData.append("action", "assign_option_set");
    formData.append("productIds", JSON.stringify(selectedProducts));
    formData.append("optionSetId", selectedOptionSet);
    
    submit(formData, { method: "post" });
  };

  // Handle bulk unassign
  const handleBulkUnassign = () => {
    if (selectedProducts.length === 0) {
      alert('Please select products');
      return;
    }

    setIsLoading(true);
    
    const formData = new FormData();
    formData.append("action", "bulk_unassign");
    formData.append("productIds", JSON.stringify(selectedProducts));
    
    submit(formData, { method: "post" });
  };

  // Handle individual unassign
  const handleUnassignFromProduct = (productId: string, optionSetId: string) => {
    if (confirm("Are you sure you want to remove this option set from this product?")) {
      const formData = new FormData();
      formData.append("action", "unassign_option_set");
      formData.append("productId", productId);
      formData.append("optionSetId", optionSetId);
      
      submit(formData, { method: "post" });
    }
  };

  // Clear all filters
  const handleClearFilters = () => {
    setFilterStatus([]);
    setFilterOptionStatus([]);
    setSearchValue('');
  };

  // Handle action responses
  useEffect(() => {
    if (navigation.state === "idle") {
      if (actionData?.success) {
        alert(actionData.message || "Operation completed successfully");
        setSelectedProducts([]);
        setSelectedOptionSet('');
        setShowAssignModal(false);
        setShowUnassignModal(false);
        setIsLoading(false);
        // Reload page to show updated data
        window.location.reload();
      } else if (actionData?.success === false) {
        alert("Error: " + (actionData.error || "Unknown error"));
        setIsLoading(false);
      }
    }
  }, [navigation.state, actionData]);

  // Filter configuration
  const filters = [
    {
      key: 'status',
      label: 'Product Status',
      filter: (
        <ChoiceList
          title="Product Status"
          titleHidden
          choices={[
            { label: 'Active', value: 'active' },
            { label: 'Draft', value: 'draft' },
          ]}
          selected={filterStatus}
          onChange={setFilterStatus}
          allowMultiple
        />
      ),
      shortcut: true,
    },
    {
      key: 'options',
      label: 'Option Status',
      filter: (
        <ChoiceList
          title="Option Status"
          titleHidden
          choices={[
            { label: 'Has Options', value: 'has_options' },
            { label: 'No Options', value: 'no_options' },
          ]}
          selected={filterOptionStatus}
          onChange={setFilterOptionStatus}
          allowMultiple
        />
      ),
    },
  ];

  const appliedFilters = [];
  if (filterStatus.length > 0) {
    appliedFilters.push({
      key: 'status',
      label: `Status: ${filterStatus.join(', ')}`,
      onRemove: () => setFilterStatus([]),
    });
  }
  if (filterOptionStatus.length > 0) {
    appliedFilters.push({
      key: 'options',
      label: `Options: ${filterOptionStatus.join(', ')}`,
      onRemove: () => setFilterOptionStatus([]),
    });
  }

  const isSubmitting = navigation.state === "submitting";

  return (
    <Page
      title="Your Products"
      primaryAction={{
        content: "Manage Option Sets",
        onAction: () => window.location.href = "/app/options",
      }}
      secondaryActions={[
        {
          content: "Assign Options",
          onAction: () => setShowAssignModal(true),
          disabled: selectedProducts.length === 0,
        },
        {
          content: "Remove Options", 
          onAction: () => setShowUnassignModal(true),
          disabled: selectedProducts.length === 0,
        }
      ]}
    >
      <Layout>
        {/* Navigation */}
        <Layout.Section>
          <NavigationBar />
        </Layout.Section>

        {/* Error/Success Banners */}
        {actionData?.success === false && (
          <Layout.Section>
            <Banner status="critical">
              <p>{actionData.error || 'An error occurred'}</p>
            </Banner>
          </Layout.Section>
        )}

        {actionData?.success && (
          <Layout.Section>
            <Banner status="success">
              <p>{actionData.message || 'Operation completed successfully'}</p>
            </Banner>
          </Layout.Section>
        )}

        {/* Stats Section */}
        <Layout.Section>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <Card sectioned>
              <div style={{ textAlign: 'center' }}>
                <Text variant="headingLg" as="h3">{stats.totalProducts}</Text>
                <Text variant="bodyMd" as="p" color="subdued">Total Products</Text>
              </div>
            </Card>
            <Card sectioned>
              <div style={{ textAlign: 'center' }}>
                <Text variant="headingLg" as="h3">{stats.productsWithOptions}</Text>
                <Text variant="bodyMd" as="p" color="subdued">With Options</Text>
              </div>
            </Card>
            <Card sectioned>
              <div style={{ textAlign: 'center' }}>
                <Text variant="headingLg" as="h3">{stats.totalOptionSets}</Text>
                <Text variant="bodyMd" as="p" color="subdued">Available Option Sets</Text>
              </div>
            </Card>
            <Card sectioned>
              <div style={{ textAlign: 'center' }}>
                <Text variant="headingLg" as="h3">{selectedProducts.length}</Text>
                <Text variant="bodyMd" as="p" color="subdued">Selected Products</Text>
              </div>
            </Card>
          </div>
        </Layout.Section>

        {/* Main Content */}
        <Layout.Section>
          <Card>
            {/* Filters */}
            <div style={{ padding: '1rem' }}>
              <Filters
                queryValue={searchValue}
                filters={filters}
                appliedFilters={appliedFilters}
                onQueryChange={setSearchValue}
                onQueryClear={() => setSearchValue('')}
                onClearAll={handleClearFilters}
              />
            </div>

            {/* Bulk Actions */}
            {selectedProducts.length > 0 && (
              <div style={{ 
                padding: '1rem', 
                background: '#f6f6f7', 
                borderTop: '1px solid #e1e3e5',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <Text variant="bodyMd" as="p" fontWeight="semibold">
                  {selectedProducts.length} product{selectedProducts.length !== 1 ? 's' : ''} selected
                </Text>
                <ButtonGroup>
                  <Button onClick={() => setShowAssignModal(true)}>
                    Assign Options
                  </Button>
                  <Button onClick={() => setShowUnassignModal(true)}>
                    Remove Options  
                  </Button>
                  <Button onClick={() => setSelectedProducts([])}>
                    Clear Selection
                  </Button>
                </ButtonGroup>
              </div>
            )}

            {/* Products List */}
            {filteredProducts.length === 0 ? (
              <EmptyState
                heading="No products found"
                action={{
                  content: "Clear filters",
                  onAction: handleClearFilters,
                }}
                image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
              >
                <p>Try adjusting your search or filter criteria.</p>
              </EmptyState>
            ) : (
              <ResourceList
                resourceName={{ singular: 'product', plural: 'products' }}
                items={filteredProducts}
                renderItem={(product) => {
                  const isSelected = selectedProducts.includes(product.id);
                  
                  return (
                    <ResourceItem
                      id={product.id}
                      media={
                        <Thumbnail
                          source={product.featuredImage?.url || "https://cdn.shopify.com/s/files/1/0533/2089/files/placeholder-images-product-1_large.png"}
                          alt={product.title}
                          size="medium"
                        />
                      }
                      accessibilityLabel={`View details for ${product.title}`}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Checkbox
                              checked={isSelected}
                              onChange={(checked) => {
                                if (checked) {
                                  setSelectedProducts([...selectedProducts, product.id]);
                                } else {
                                  setSelectedProducts(selectedProducts.filter(id => id !== product.id));
                                }
                              }}
                            />
                            <Text variant="bodyMd" fontWeight="semibold" as="h3">
                              {product.title}
                            </Text>
                            <Badge status={product.status === 'ACTIVE' ? 'success' : 'info'}>
                              {product.status}
                            </Badge>
                          </div>
                          
                          <div style={{ marginBottom: '0.5rem' }}>
                            <Text variant="bodySm" as="p" color="subdued">
                              ${product.variants?.edges?.[0]?.node?.price || '0.00'} • Handle: {product.handle}
                            </Text>
                          </div>

                          {/* Option Sets Display */}
                          <div style={{ marginBottom: '0.5rem' }}>
                            {product.optionSets.length > 0 ? (
                              <div>
                                <Text variant="bodySm" as="p" fontWeight="semibold" style={{ marginBottom: '0.25rem' }}>
                                  Active Option Sets:
                                </Text>
                                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                  {product.optionSets.map(optionSet => (
                                    <div key={optionSet.id} style={{
                                      background: '#e8f5e8',
                                      color: '#2d5a2d',
                                      padding: '0.25rem 0.5rem',
                                      borderRadius: '4px',
                                      fontSize: '0.75rem',
                                      border: '1px solid #4caf50',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.5rem'
                                    }}>
                                      {optionSet.name}
                                      <button
                                        onClick={() => handleUnassignFromProduct(product.id, optionSet.id)}
                                        style={{
                                          background: 'none',
                                          border: 'none',
                                          color: '#2d5a2d',
                                          cursor: 'pointer',
                                          fontSize: '0.7rem',
                                          padding: '0',
                                          fontWeight: 'bold'
                                        }}
                                        title="Remove this option set"
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <div>
                                <Text variant="bodySm" as="p" color="subdued">
                                  🔧 No option sets assigned
                                </Text>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <Button 
                            size="slim" 
                            onClick={() => {
                              setSelectedProducts([product.id]);
                              setShowAssignModal(true);
                            }}
                          >
                            {product.optionSets.length > 0 ? 'Manage' : 'Add'} Options
                          </Button>
                          <Button 
                            size="slim" 
                            url={`https://admin.shopify.com/store/${session?.shop?.replace('.myshopify.com', '')}/products/${product.id.split('/').pop()}`}
                            external
                          >
                            View Product
                          </Button>
                        </div>
                      </div>
                    </ResourceItem>
                  );
                }}
                selectedItems={selectedProducts}
                onSelectionChange={setSelectedProducts}
                promotedBulkActions={[
                  {
                    content: 'Assign option sets',
                    onAction: () => setShowAssignModal(true),
                  },
                ]}
                bulkActions={[
                  {
                    content: 'Remove all options',
                    onAction: () => setShowUnassignModal(true),
                  },
                ]}
              />
            )}
          </Card>
        </Layout.Section>
      </Layout>

      {/* Assign Options Modal */}
      <Modal
        open={showAssignModal}
        onClose={() => {
          setShowAssignModal(false);
          setSelectedOptionSet('');
        }}
        title={`Assign Option Set to ${selectedProducts.length} Product${selectedProducts.length !== 1 ? 's' : ''}`}
        primaryAction={{
          content: 'Assign Option Set',
          onAction: handleBulkAssign,
          loading: isSubmitting,
          disabled: !selectedOptionSet,
        }}
        secondaryActions={[
          {
            content: 'Cancel',
            onAction: () => {
              setShowAssignModal(false);
              setSelectedOptionSet('');
            },
          },
        ]}
      >
        <Modal.Section>
          <div style={{ marginBottom: '1rem' }}>
            <Text variant="bodyMd" as="p">
              Choose an option set to assign to the selected product{selectedProducts.length !== 1 ? 's' : ''}. 
              This will add customizable options that customers can select when purchasing.
            </Text>
          </div>

          <Select
            label="Option Set"
            options={[
              { label: 'Select an option set', value: '' },
              ...optionSets.map(optionSet => ({
                label: `${optionSet.name}`,
                value: optionSet.id,
              })),
            ]}
            value={selectedOptionSet}
            onChange={setSelectedOptionSet}
            helpText="Don't see the option set you need? Create one in the Options page first."
          />

          {selectedOptionSet && (
            <div style={{ 
              marginTop: '1rem',
              padding: '1rem',
              background: '#f0f8ff',
              borderRadius: '8px',
              border: '1px solid #b3d9ff'
            }}>
              <Text variant="bodyMd" as="p" fontWeight="semibold" style={{ marginBottom: '0.5rem' }}>
                Option Set Preview:
              </Text>
              {(() => {
                const optionSet = optionSets.find(os => os.id === selectedOptionSet);
                return optionSet ? (
                  <div>
                    <Text variant="bodySm" as="p">
                      <strong>{optionSet.name}</strong>
                    </Text>
                  </div>
                ) : null;
              })()}
            </div>
          )}
        </Modal.Section>
      </Modal>

      {/* Unassign Options Modal */}
      <Modal
        open={showUnassignModal}
        onClose={() => setShowUnassignModal(false)}
        title={`Remove Options from ${selectedProducts.length} Product${selectedProducts.length !== 1 ? 's' : ''}`}
        primaryAction={{
          content: 'Remove All Options',
          onAction: handleBulkUnassign,
          loading: isSubmitting,
          destructive: true,
        }}
        secondaryActions={[
          {
            content: 'Cancel',
            onAction: () => setShowUnassignModal(false),
          },
        ]}
      >
        <Modal.Section>
          <Banner status="warning">
            <p>
              This will remove all option sets from the selected product{selectedProducts.length !== 1 ? 's' : ''}. 
              Customers will no longer be able to customize these products. This action cannot be undone.
            </p>
          </Banner>
        </Modal.Section>
      </Modal>
    </Page>
  );
}