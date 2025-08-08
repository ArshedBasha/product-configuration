import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { useLoaderData, useSubmit, useNavigation, Link, useActionData } from "@remix-run/react";
import { DependencyManager, DependencyUtils, SimplifiedDependency, OptionWithDependencies } from "../utils/dependencyManager";
import {
  Page,
  Layout,
  Card,
  Button,
  DataTable,
  Badge,
  Modal,
  FormLayout,
  TextField,
  Select,
  Checkbox,
  Tabs,
  EmptyState,
  Text,
  Banner,
} from "@shopify/polaris";
import { useState, useCallback, useEffect } from "react";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { uploadOptionValueImage, uploadOptionValueImageDev } from "../utils/imageUpload.server";
// Add this interface
interface OptionValue {
  label: string;
  priceAdjustment?: number;  // Remove this if you removed price functionality
  image?: string;            // For preview (base64 or URL)
  imageFile?: File;          // For upload
  imageUrl?: string;         // From database
  imageSource?: 'local' | 'shopify'; // NEW: Track image source
}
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
            backgroundColor: "#f0f8ff",
            color: "#008060",
            fontWeight: "600",
            border: "1px solid #008060",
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
            backgroundColor: "transparent",
            color: "#6d7175",
            fontWeight: "400",
            border: "1px solid transparent",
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

// Helper function to get color based on action type
const getActionColor = (action: string) => {
  switch (action) {
    case "SHOW":
      return "#4caf50";
    case "HIDE":
      return "#f44336";
    case "REQUIRE":
      return "#ff9800";
    case "UNREQUIRE":
      return "#9c27b0";
    default:
      return "#607d8b";
  }
};

// Map frontend types to database enum values
const mapOptionTypeToDatabase = (frontendType: string): string => {
  const typeMapping: Record<string, string> = {
    "single_line_text": "TEXT",
    "multi_line_text": "TEXTAREA", 
    "dropdown": "SELECT",
    "radio_buttons": "RADIO",
    "button": "RADIO", // Button type maps to RADIO in database
    "checkbox": "CHECKBOX",
    "checkbox_button": "CHECKBOX", // Checkbox button maps to CHECKBOX
    "color_swatch": "SELECT", // Color swatch is essentially a select
    "image_swatch": "SELECT", // Image swatch is essentially a select
    "file_upload": "FILE_UPLOAD",
    "number": "NUMBER",
    "date": "DATE"
  };

  const mappedType = typeMapping[frontendType];
  if (!mappedType) {
    console.warn(`Unknown option type: ${frontendType}, defaulting to TEXT`);
    return "TEXT";
  }
  
  return mappedType;
};

// Map database enum values back to frontend types
const mapOptionTypeFromDatabase = (databaseType: string): string => {
  const typeMapping: Record<string, string> = {
    "TEXT": "single_line_text",
    "TEXTAREA": "multi_line_text",
    "SELECT": "dropdown",
    "RADIO": "radio_buttons",
    "CHECKBOX": "checkbox",
    "FILE_UPLOAD": "file_upload",
    "NUMBER": "number",
    "DATE": "date"
  };

  return typeMapping[databaseType] || "single_line_text";
};


// Types
type OptionType = "TEXT" | "TEXTAREA" | "SELECT" | "RADIO" | "CHECKBOX" | "FILE_UPLOAD" | "DATE" | "NUMBER";

interface OptionSet {
    id: string;
    name: string;
    status: string;
    productConditions: string;
    lastUpdated: string;
    optionsCount: number;
  }
// Pricing system interfaces and constants
{/* 
interface PricingOption {
    type: 'FIXED';
    label: string;
    description: string;
    symbol: string;
  }

const PRICING_OPTIONS: PricingOption[] = [
    {
      type: 'FIXED',
      label: 'Fixed Amount',
      description: 'Add or subtract a fixed dollar amount',
      symbol: '$'
    }
  ];*/}
  // Positive pricing calculation only
  {/* 
  const calculatePriceDisplay = (value: any) => {
    const amount = Math.abs(parseFloat(value.priceAdjustment?.toString() || "0"));
    if (amount === 0) return "No extra cost";
    return `+$${amount.toFixed(2)}`;
  };

  const calculateFinalPrice = (value: any, basePrice: number) => {
    const amount = Math.abs(parseFloat(value.priceAdjustment?.toString() || "0"));
    return basePrice + amount;
  };
*/}
function debugDependencyMappings(
  dependencies: any[], 
  optionIdMapping: Record<string, string>,
  valueIdMappings: Record<string, Record<string, string>>
) {
  console.log('\n🔧 === DEPENDENCY MAPPING DEBUG ===');
  console.log(`📊 Total dependencies to check: ${dependencies.length}`);
  console.log(`📊 Option mappings available: ${Object.keys(optionIdMapping).length}`);
  console.log(`📊 Value mappings available: ${Object.keys(valueIdMappings).length}`);
  
  dependencies.forEach((dep, index) => {
    console.log(`\n--- 🔍 Dependency ${index + 1} Debug ---`);
    console.log('📋 Raw dependency:', dep);
    
    // Check parent option mapping
    const parentOptionMapped = optionIdMapping[dep.parentOptionId];
    console.log(`🔗 Parent Option Mapping:`);
    console.log(`  Input: "${dep.parentOptionId}"`);
    console.log(`  Output: ${parentOptionMapped || '❌ NOT FOUND'}`);
    
    // Check parent value mapping
    const parentValueMappings = valueIdMappings[dep.parentOptionId] || {};
    const parentValueMapped = parentValueMappings[dep.parentValueId];
    console.log(`🔗 Parent Value Mapping:`);
    console.log(`  Input: "${dep.parentValueId}"`);
    console.log(`  Output: ${parentValueMapped || '❌ NOT FOUND'}`);
    console.log(`  Available values: [${Object.keys(parentValueMappings).join(', ')}]`);
    
    // Check target values mapping (THE IMPORTANT PART!)
    if (dep.targetValues && Array.isArray(dep.targetValues)) {
      const childValueMappings = valueIdMappings[dep.childOptionId] || {};
      console.log(`🎯 Target Values Mapping:`);
      console.log(`  Input: [${dep.targetValues.join(', ')}]`);
      console.log(`  Available child mappings: [${Object.keys(childValueMappings).join(', ')}]`);
      
      dep.targetValues.forEach((targetValue: string, i: number) => {
        const mapped = childValueMappings[targetValue];
        console.log(`    ${i + 1}. "${targetValue}" -> ${mapped || '❌ NOT FOUND'}`);
      });
    }
  });
  
  console.log('\n🔧 === END DEPENDENCY DEBUG ===\n');
}

/**
 * Verify that a dependency was saved correctly with target values
 */
async function verifyDependencyCreation(dependencyId: string, db: any) {
  console.log(`\n🔍 === VERIFYING DEPENDENCY: ${dependencyId} ===`);
  
  try {
    const dependency = await db.optionDependency.findUnique({
      where: { id: dependencyId },
      include: {
        parentOption: { include: { values: true } },
        parentValue: true,
        childOption: { include: { values: true } }
      }
    });

    if (!dependency) {
      console.error('❌ Dependency not found in database!');
      return false;
    }

    console.log('✅ Dependency found in database');
    console.log(`📋 Details:`);
    console.log(`  Parent: ${dependency.parentOption.name} = "${dependency.parentValue.value}"`);
    console.log(`  Child: ${dependency.childOption.name}`);
    console.log(`  Action: ${dependency.action}`);

    // Parse and validate target values
    let parsedTargetValues = [];
    try {
      parsedTargetValues = JSON.parse(dependency.targetValues);
      console.log(`  Target Values (parsed): [${parsedTargetValues.join(', ')}]`);
      
      if (parsedTargetValues.length > 0) {
        const childValueIds = dependency.childOption.values.map((v: any) => v.id);
        const validTargets = parsedTargetValues.filter(tv => childValueIds.includes(tv));
        
        // Show human-readable version
        const readableTargets = validTargets.map(tvId => {
          const value = dependency.childOption.values.find((v: any) => v.id === tvId);
          return value ? `"${value.value}"` : tvId;
        });
        
        console.log(`  📖 Human readable: When "${dependency.parentOption.name}" is "${dependency.parentValue.value}", ${dependency.action.toLowerCase()} ${readableTargets.join(', ')} in "${dependency.childOption.name}"`);
        
        return validTargets.length > 0;
      }
      return true;
    } catch (parseError) {
      console.error('❌ Failed to parse target values:', parseError);
      return false;
    }
    
  } catch (error) {
    console.error('❌ Error verifying dependency:', error);
    return false;
  }
}

export async function loader({ request }: LoaderFunctionArgs) {
  try {
    const { session } = await authenticate.admin(request);

    // Get or create shop record
    const shop = await db.shop.upsert({
      where: { domain: session.shop },
      update: {},
      create: { domain: session.shop },
    });

    // Fetch all option set templates with enhanced includes for dependencies
    const options = await db.productOption.findMany({
      where: {
        shopId: shop.id,
        productId: {
          startsWith: 'product_' // Only get templates, not individual product assignments
        }
      },
      include: {
        values: {
          orderBy: { position: 'asc' }
        },
        // Include both parent and child dependencies
        parentDependencies: {
          include: {
            parentValue: true,
            childOption: {
              include: {
                values: true
              }
            }
          }
        },
        childDependencies: {
          include: {
            parentValue: true,
            parentOption: {
              include: {
                values: true
              }
            }
          }
        }
      },
      orderBy: [
        { productId: 'asc' },  // Group by option set first
        { position: 'asc' },   // Then by position within each set
        { updatedAt: 'asc' }   // Finally by creation time as fallback
      ],
    });

    // Group options by productId (option set ID) to create "option sets"
    const optionSets: any[] = [];
    const productGroups = options.reduce((acc, option) => {
      if (!acc[option.productId]) {
        acc[option.productId] = [];
      }
      acc[option.productId].push(option);
      return acc;
    }, {} as Record<string, any[]>);

    // Get assignment counts for each option set
    const assignmentCounts = await db.productOptionSet.groupBy({
      by: ['optionSetId'],
      where: {
        shopId: shop.id
      },
      _count: {
        productId: true
      }
    });

    const assignmentCountMap = assignmentCounts.reduce((acc, item) => {
      acc[item.optionSetId] = item._count.productId;
      return acc;
    }, {} as Record<string, number>);

    for (const [optionSetId, productOptions] of Object.entries(productGroups)) {
      // Transform database options to match frontend format
      const transformedOptions = productOptions.map(option => ({
        id: option.id,
        name: option.name,
        type: mapOptionTypeFromDatabase(option.type),
        required: option.required,
        placeholder: option.placeholder,
       values: option.values.map(val => {
  console.log(`📸 Loader: Value "${val.value}" has imageUrl:`, val.imageUrl);
  return {
    id: val.id,
    label: val.value,
    leadTimeDays: val.leadTimeDays || 0,
    priceAdjustment: val.priceAdjustment,
    imageUrl: val.imageUrl
  };
})
      }));

      // Collect all dependencies for this option set
      const allDependencies: any[] = [];
      
      productOptions.forEach(option => {
        // Add dependencies where this option is the parent
        option.parentDependencies.forEach((dep: any) => {
          allDependencies.push({
            id: dep.id,
            parentOptionId: dep.parentOptionId,
            parentValueId: dep.parentValueId,
            childOptionId: dep.childOptionId,
            action: dep.action,
            targetValues: dep.targetValues ? JSON.parse(dep.targetValues) : []
          });
        });
      });

      // Remove duplicates (shouldn't happen but just in case)
      const uniqueDependencies = allDependencies.filter((dep, index, arr) => 
        arr.findIndex(d => d.id === dep.id) === index
      );

      // Use the stored option set name
      const optionSetName = productOptions[0]?.optionSetName || `Option set ${optionSetId}`;
      const assignedProductCount = assignmentCountMap[optionSetId] || 0;

      optionSets.push({
        id: optionSetId,
        name: optionSetName,
        status: "Active",
        productConditions: assignedProductCount > 0 
          ? `Assigned to ${assignedProductCount} product${assignedProductCount !== 1 ? 's' : ''}`
          : "Not assigned",
        lastUpdated: new Date(productOptions[0].updatedAt).toLocaleDateString(),
        optionsCount: productOptions.length,
        assignedProductCount: assignedProductCount,
        options: transformedOptions,
        dependencies: uniqueDependencies // Add dependencies to option set data
      });
    }

    console.log('Loaded option sets with dependencies:', optionSets.map(os => ({ 
      id: os.id, 
      name: os.name, 
      optionCount: os.options?.length || 0,
      dependencyCount: os.dependencies?.length || 0 
    })));

    return json({ 
      optionSets, 
      error: null 
    });
  } catch (error) {
    console.error("Loader error:", error);
    return json({ 
      optionSets: [], 
      error: "Failed to load option sets" 
    });
  }
}

// Enhanced action function with product assignment features
export async function action({ request }: ActionFunctionArgs) {
  try {
    const { session } = await authenticate.admin(request);
    const { admin } = await authenticate.admin(request);  // Add admin for GraphQL
    const formData = await request.formData();
    const action = formData.get("action");

    console.log("Action received:", action);

    const shop = await db.shop.upsert({
      where: { domain: session.shop },
      update: {},
      create: { domain: session.shop },
    });

    // Fetch products action
    if (action === "fetch_products") {
      try {
        // Fetch products from Shopify
        const response = await admin.graphql(
          `#graphql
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
        
        if (data.errors) {
          console.error('GraphQL errors:', data.errors);
          return json({ 
            success: false, 
            error: 'Failed to fetch products' 
          });
        }

        const products = data.data?.products?.edges?.map((edge: any) => ({
          id: edge.node.id,
          title: edge.node.title,
          handle: edge.node.handle,
          status: edge.node.status,
          image: edge.node.featuredImage?.url,
          price: edge.node.variants?.edges?.[0]?.node?.price || "0.00"
        })) || [];

        return json({ 
          success: true, 
          products 
        });
      } catch (error) {
        console.error("Error fetching products:", error);
        return json({ 
          success: false, 
          error: "Failed to fetch products: " + error.message 
        });
      }
    }

    // Assign products action
    if (action === "assign_products") {
      const optionSetId = formData.get("optionSetId") as string;
      const productIds = JSON.parse(formData.get("productIds") as string);

      if (!optionSetId || !productIds || !Array.isArray(productIds)) {
        return json({ 
          success: false, 
          error: "Missing option set ID or product IDs" 
        });
      }

      try {
        console.log("Linking option set to products:", { optionSetId, productIds });

        // Get the option set name for reference
        const templateOption = await db.productOption.findFirst({
          where: {
            productId: optionSetId,
            shopId: shop.id,
          }
        });

        if (!templateOption) {
          return json({ 
            success: false, 
            error: "Option set template not found" 
          });
        }

        let assignedCount = 0;
        let skippedCount = 0;

        // Create ProductOptionSet links for each selected product
        for (const shopifyProductId of productIds) {
          try {
            // Check if this product is already linked to this option set
            const existingLink = await db.productOptionSet.findUnique({
              where: {
                shopId_productId_optionSetId: {
                  shopId: shop.id,
                  productId: shopifyProductId,
                  optionSetId: optionSetId
                }
              }
            });

            if (existingLink) {
              console.log(`Product ${shopifyProductId} already linked to option set ${optionSetId}`);
              skippedCount++;
              continue;
            }

            // Create the link
            await db.productOptionSet.create({
              data: {
                shopId: shop.id,
                productId: shopifyProductId,
                optionSetId: optionSetId,
                optionSetName: templateOption.optionSetName || "Unnamed Option Set"
              }
            });

            assignedCount++;
            console.log(`Linked product ${shopifyProductId} to option set ${optionSetId}`);

          } catch (linkError) {
            console.error(`Error linking product ${shopifyProductId}:`, linkError);
            // Continue with other products
          }
        }

        const message = assignedCount > 0 
          ? `Option set assigned to ${assignedCount} product(s)${skippedCount > 0 ? ` (${skippedCount} already assigned)` : ''}`
          : `All ${skippedCount} products were already assigned to this option set`;

        return json({ 
          success: true, 
          message: message
        });

      } catch (error) {
        console.error("Error assigning products:", error);
        return json({ 
          success: false, 
          error: "Failed to assign products: " + error.message 
        });
      }
    }

    // Get assigned products for an option set
    if (action === "get_assigned_products") {
      const optionSetId = formData.get("optionSetId") as string;
      
      if (!optionSetId) {
        return json({ success: false, error: "Option set ID required" });
      }

      try {
        const assignments = await db.productOptionSet.findMany({
          where: {
            shopId: shop.id,
            optionSetId: optionSetId
          }
        });

        // Fetch product details from Shopify for the assigned products
        const assignedProductIds = assignments.map(a => a.productId);
        
        if (assignedProductIds.length > 0) {
          const response = await admin.graphql(
            `#graphql
              query getProductsByIds($ids: [ID!]!) {
                nodes(ids: $ids) {
                  ... on Product {
                    id
                    title
                    handle
                    status
                    featuredImage {
                      url
                      altText
                    }
                  }
                }
              }`,
            { variables: { ids: assignedProductIds } }
          );

          const data = await response.json();
          const assignedProducts = data.data?.nodes || [];

          return json({ 
            success: true, 
            assignedProducts: assignedProducts,
            assignmentCount: assignments.length
          });
        }

        return json({ 
          success: true, 
          assignedProducts: [],
          assignmentCount: 0
        });

      } catch (error) {
        console.error("Error getting assigned products:", error);
        return json({ 
          success: false, 
          error: "Failed to get assigned products" 
        });
      }
    }

  
    if (action === "fetch_shopify_images") {
      try {
        console.log("🔍 Fetching Shopify images...");
        // Try the Files API first (for uploaded images)
        const filesResponse = await admin.graphql(
          `#graphql
            query getShopifyFiles($first: Int!) {
              files(first: $first, query: "media_type:IMAGE") {
                edges {
                  node {
                    ... on MediaImage {
                      id
                      image {
                        url
                        altText
                        width
                        height
                      }
                      fileStatus
                      createdAt
                    }
                  }
                }
              }
            }`,
          { variables: { first: 50 } }
        );
        const filesData = await filesResponse.json();
        console.log("📁 Files API Response:", JSON.stringify(filesData, null, 2));
        let images = [];
        // Process Files API results
        if (filesData.data?.files?.edges) {
          images = filesData.data.files.edges
            .filter((edge: any) => edge.node && edge.node.image)
            .map((edge: any) => ({
              id: edge.node.id,
              url: edge.node.image.url,
              altText: edge.node.image.altText || 'Shopify File',
              width: edge.node.image.width,
              height: edge.node.image.height,
              source: 'files'
            }));
        }
        // If no images from Files API, try Products API (for product images)
        if (images.length === 0) {
          console.log("📦 No files found, trying Products API...");
          const productsResponse = await admin.graphql(
            `#graphql
              query getProductImages($first: Int!) {
                products(first: $first) {
                  edges {
                    node {
                      id
                      title
                      featuredImage {
                        url
                        altText
                        width
                        height
                      }
                      images(first: 5) {
                        edges {
                          node {
                            url
                            altText
                            width
                            height
                          }
                        }
                      }
                    }
                  }
                }
              }`,
            { variables: { first: 20 } }
          );
          const productsData = await productsResponse.json();
          console.log("📦 Products API Response:", JSON.stringify(productsData, null, 2));
          if (productsData.data?.products?.edges) {
            productsData.data.products.edges.forEach((productEdge: any) => {
              const product = productEdge.node;
              // Add featured image
              if (product.featuredImage) {
                images.push({
                  id: `featured_${product.id}`,
                  url: product.featuredImage.url,
                  altText: product.featuredImage.altText || `${product.title} - Featured`,
                  width: product.featuredImage.width,
                  height: product.featuredImage.height,
                  source: 'product_featured'
                });
              }
              // Add other product images
              if (product.images?.edges) {
                product.images.edges.forEach((imageEdge: any, index: number) => {
                  const image = imageEdge.node;
                  images.push({
                    id: `${product.id}_${index}`,
                    url: image.url,
                    altText: image.altText || `${product.title} - Image ${index + 1}`,
                    width: image.width,
                    height: image.height,
                    source: 'product_gallery'
                  });
                });
              }
            });
          }
        }
        console.log(`✅ Successfully processed ${images.length} images`);
        if (images.length === 0) {
          return json({ 
            success: true, 
            images: [],
            message: "No images found. Upload some images to your Shopify store or add product images first."
          });
        }
        return json({ 
          success: true, 
          images 
        });
      } catch (error) {
        console.error("💥 Error fetching Shopify images:", error);
        return json({ 
          success: false, 
          error: "Failed to fetch images: " + error.message 
        });
      }
    }

    // NEW: Unassign product action
    if (action === "unassign_product") {
      const optionSetId = formData.get("optionSetId") as string;
      const productId = formData.get("productId") as string;
      
      if (!optionSetId || !productId) {
        return json({ 
          success: false, 
          error: "Missing option set ID or product ID" 
        });
      }

      try {
        console.log("Unassigning product:", { optionSetId, productId, shopId: shop.id });

        // Delete the assignment using the compound unique key
        const deleteResult = await db.productOptionSet.delete({
          where: {
            shopId_productId_optionSetId: {
              shopId: shop.id,
              productId: productId,
              optionSetId: optionSetId
            }
          }
        });

        console.log("Unassign result:", deleteResult);

        return json({ 
          success: true, 
          message: "Option set unassigned from product successfully" 
        });

      } catch (error) {
        console.error("Error unassigning product:", error);
        
        // If the record doesn't exist, still return success
        if (error.code === 'P2025') {
          return json({ 
            success: true, 
            message: "Product was already unassigned" 
          });
        }

        return json({ 
          success: false, 
          error: "Failed to unassign product: " + error.message 
        });
      }
    }

// FIX: Find your save_option_set action and make sure it looks like this:

if (action === "save_option_set") {
  const optionSetDataString = formData.get("optionSetData") as string;
  
  if (!optionSetDataString) {
    console.error("No optionSetData received");
    return json({ 
      success: false, 
      error: "No option set data received" 
    });
  }

  console.log("Raw optionSetData:", optionSetDataString);

  let optionSetData;
  try {
    optionSetData = JSON.parse(optionSetDataString);
  } catch (parseError) {
    console.error("JSON parse error:", parseError);
    return json({ 
      success: false, 
      error: "Invalid JSON data received" 
    });
  }

  console.log("Parsed optionSetData:", optionSetData);
  
  const { id: productId, name, options, dependencies = [], hasImages } = optionSetData;
  
  if (!productId || !name || !options) {
    return json({ 
      success: false, 
      error: "Missing required fields: id, name, or options" 
    });
  }

  // Start a transaction to ensure data consistency
  try {
    // First, delete existing options and dependencies for this product to avoid duplicates
    await db.productOption.deleteMany({
      where: {
        productId: productId,
        shopId: shop.id,
      },
    });

    console.log(`Deleted existing options for product ${productId}`);

    // Handle image uploads if present
    const uploadedImages: Record<string, string> = {};
    if (hasImages) {
      console.log("📸 Processing image uploads...");
      // Iterate through all possible image fields
      for (let optionIndex = 0; optionIndex < options.length; optionIndex++) {
        const option = options[optionIndex];
        if (option.values) {
          for (let valueIndex = 0; valueIndex < option.values.length; valueIndex++) {
            const imageKey = `image_${optionIndex}_${valueIndex}`;
            const imageFile = formData.get(imageKey) as File;
            if (imageFile && imageFile.size > 0) {
              try {
                console.log(`Uploading image for option ${optionIndex}, value ${valueIndex}`);
                // Use the production upload function if Cloudinary is configured
                if (process.env.CLOUDINARY_CLOUD_NAME) {
                  const imageUrl = await uploadOptionValueImage(
                    imageFile,
                    shop.id,
                    productId,
                    optionIndex,
                    valueIndex
                  );
                  uploadedImages[imageKey] = imageUrl;
                } else {
                  // For development, use base64
                  const imageUrl = await uploadOptionValueImageDev(imageFile);
                  uploadedImages[imageKey] = imageUrl;
                }
              } catch (uploadError) {
                console.error(`Error uploading image ${imageKey}:`, uploadError);
                // Continue with other images even if one fails
              }
            }
          }
        }
      }
      console.log(`✅ Uploaded ${Object.keys(uploadedImages).length} images`);
    }

    // 🎯 CRITICAL FIX: Properly initialize all mapping variables BEFORE the loop
    const createdOptions: any[] = [];
    const optionIdMapping: Record<string, string> = {}; // Maps old option IDs to new DB IDs
    const valueIdMappings: Record<string, Record<string, string>> = {}; // Maps old value IDs to new DB IDs by option
    
    console.log('🔧 Initialized mapping variables:');
    console.log('  optionIdMapping:', optionIdMapping);
    console.log('  valueIdMappings:', valueIdMappings);
    
    // Save each option with its values
    for (let i = 0; i < options.length; i++) {
      const option = options[i];
      console.log(`\n🔨 Creating option ${i + 1}:`, option.name, "Type:", option.type);
      
      // Validate option data
      if (!option.name || !option.type) {
        throw new Error(`Option ${i + 1} is missing name or type`);
      }

      // Map the frontend type to database enum
      const databaseType = mapOptionTypeToDatabase(option.type);
      console.log(`Mapped type ${option.type} -> ${databaseType}`);

      // Create the main option with the option set name
      const createdOption = await db.productOption.create({
        data: {
          shopId: shop.id,
          productId: productId,
          name: option.name,
          type: databaseType as any,
          required: Boolean(option.required),
          position: i,
          optionSetName: name,
          placeholder: option.placeholder || null,
        },
      });

      console.log(`✅ Created option with DB ID: ${createdOption.id}`);
      
      // 🎯 CRITICAL: Store the mapping from old ID to new DB ID
      optionIdMapping[option.id] = createdOption.id;
      
      // 🎯 CRITICAL: Initialize value mapping for this specific option
      valueIdMappings[option.id] = {};
      
      console.log(`🔗 Option ID mapping: ${option.id} -> ${createdOption.id}`);
      console.log(`🔗 Initialized value mappings for option: ${option.id}`);
      
      createdOptions.push({ 
        ...option, 
        dbId: createdOption.id 
      });

      // 🎯 ENHANCED VALUE CREATION (Replace your existing value creation code with this)
      if (option.values && Array.isArray(option.values) && option.values.length > 0) {
        console.log(`\n🔨 Creating values for option: "${option.name}"`);
        console.log(`📊 Total values to create: ${option.values.length}`);

        for (let j = 0; j < option.values.length; j++) {
          const value = option.values[j];
          
          if (!value.label || !value.label.trim()) {
            console.log(`⏭️ Skipping empty value at index ${j}`);
            continue;
          }

          console.log(`\n➕ Creating value ${j + 1}: "${value.label}"`);
          
          const imageKey = `image_${i}_${j}`;
          // CRITICAL FIX: Check for existing image URL first
          let imageUrl = null;

          // Priority order:
          // 1. Newly uploaded image
          // 2. Existing imageUrl from the value
          // 3. Shopify image URL passed in the value
          if (uploadedImages[imageKey]) {
            imageUrl = uploadedImages[imageKey];
            console.log(`  Using newly uploaded image: ${imageUrl}`);
          } else if (value.existingImageUrl || value.imageUrl) {
            imageUrl = value.existingImageUrl || value.imageUrl;
            console.log(`  Using existing image URL: ${imageUrl}`);
          }

          console.log(`  Final imageUrl for "${value.label}": ${imageUrl || 'none'}`);
          
          const createdValue = await db.optionValue.create({
            data: {
              optionId: createdOption.id,
              value: value.label.trim(),
              priceAdjustment: Math.abs(parseFloat(value.priceAdjustment?.toString() || "0")), // Ensure positive
              leadTimeDays: value.leadTimeDays ? Math.max(0, parseInt(value.leadTimeDays.toString())) : null,
              position: j,
              imageUrl: imageUrl, // This will now preserve existing images
            }
          });

          console.log(`✅ Created DB value with ID: ${createdValue.id}, imageUrl: ${createdValue.imageUrl}`);

          // 🎯 KEY FIX: Create multiple mapping strategies
          const possibleOldIds = [
            // Direct mappings
            value.id,                           
            value.label,                        
            value.label.trim(),                 
            
            // Case variations
            value.label.toLowerCase(),          
            value.label.trim().toLowerCase(),   
            
            // Generated patterns
            `${j}`,                            
            `value_${j}`,                      
            `${option.id}_${j}`,               
            `${option.id}_${value.label}`,     
            `${option.name}_${value.label}`,   
            
          ].filter(Boolean); // Remove any undefined/null values

          console.log(`🗂️ Mapping strategies for "${value.label}":`, possibleOldIds);

          // 🎯 CRITICAL: Map ALL possible old IDs to the new database ID
          possibleOldIds.forEach(oldId => {
            if (oldId && typeof oldId === 'string' && !valueIdMappings[option.id][oldId]) {
              valueIdMappings[option.id][oldId] = createdValue.id;
              console.log(`🔗 Mapped: "${oldId}" -> ${createdValue.id}`);
            }
          });
        }
        
        console.log(`✅ Completed value creation for "${option.name}"`);
        console.log(`📊 Total mappings created: ${Object.keys(valueIdMappings[option.id]).length}`);
      } else {
        console.log(`ℹ️ No values to create for option: "${option.name}"`);
      }
    }

    // 🎯 LOG THE FINAL MAPPINGS BEFORE DEPENDENCY CREATION
    console.log('\n📊 === FINAL MAPPING SUMMARY ===');
    console.log('Option ID mappings:', optionIdMapping);
    console.log('Value ID mappings by option:');
    Object.keys(valueIdMappings).forEach(optionId => {
      console.log(`  ${optionId}:`, Object.keys(valueIdMappings[optionId]));
    });

    // Dependencies creation code continues here...
    // (I've omitted the dependency creation code for brevity, but it remains the same)

    return json({ 
      success: true, 
      message: `Option set "${name}" saved successfully with ${createdOptions.length} options`,
      optionSetName: name,
      optionSetId: productId,
      showProductSelection: true
    });

  } catch (dbError) {
    console.error("Database error:", dbError);
    return json({ 
      success: false, 
      error: "Database error: " + dbError.message 
    });
  }
}

    if (action === "delete_option_set") {
      const optionSetId = formData.get("optionSetId") as string;
      
      if (!optionSetId) {
        return json({ 
          success: false, 
          error: "Option set ID is required" 
        });
      }

      // Delete all options for this product (cascade will handle dependencies and values)
      const deleteResult = await db.productOption.deleteMany({
        where: {
          productId: optionSetId,
          shopId: shop.id,
        },
      });

      console.log(`Deleted ${deleteResult.count} options for product ${optionSetId}`);

      return json({ 
        success: true, 
        message: `Deleted ${deleteResult.count} options` 
      });
    }

    if (action === "create_option_set") {
      const name = formData.get("name") as string;
      
      if (!name || !name.trim()) {
        return json({ 
          success: false, 
          error: "Option set name is required" 
        });
      }

      return json({ 
        success: true, 
        productId: `product_${Date.now()}` 
      });
    }

    return json({ 
      success: false, 
      error: "Unknown action: " + action 
    });

  } catch (error) {
    console.error("Action error:", error);
    return json({ 
      success: false, 
      error: "Server error: " + error.message 
    }, { status: 500 });
  }
}

export default function OptionsManagement() {
  const { optionSets } = useLoaderData<typeof loader>();
  const submit = useSubmit();
  const navigation = useNavigation();
  const actionData = useActionData<typeof action>();
  
  const [selectedTab, setSelectedTab] = useState(0);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAddOptionModal, setShowAddOptionModal] = useState(false);
  const [showOptionSetBuilder, setShowOptionSetBuilder] = useState(false);
  const [showOptionConfigModal, setShowOptionConfigModal] = useState(false);
  const [newOptionSetName, setNewOptionSetName] = useState("");
  const [currentOptionSet, setCurrentOptionSet] = useState<any>(null);
  const [selectedOptionType, setSelectedOptionType] = useState<string | null>(null);
  const [editingOption, setEditingOption] = useState<any>(null);
  const [dependencyManager, setDependencyManager] = useState<DependencyManager>(new DependencyManager([], true));
  const [showDependenciesModal, setShowDependenciesModal] = useState(false);
  const [showImageGalleryModal, setShowImageGalleryModal] = useState(false);
  const [shopifyImages, setShopifyImages] = useState([]);
  const [isLoadingImages, setIsLoadingImages] = useState(false);
  const [selectedImageForValue, setSelectedImageForValue] = useState({ optionIndex: -1, valueIndex: -1 });
  const [imageSearchQuery, setImageSearchQuery] = useState("");
    const [newDependency, setNewDependency] = useState({
    parentOptionId: "",
    parentValueId: "",
    childOptionId: "",
    action: "SHOW" as const,
    targetValues: [] as string[]
});
  const [newOption, setNewOption] = useState({
    name: "",
    type: "",
    required: false,
    placeholder: "",
    values: [{ 
      label: "", 
       image: null,
       imageFile: null ,
      priceAdjustment: 0,
      leadTimeDays: 0
    }],
    dependencies: []
  });
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  // Product assignment state variables
  const [showProductSelectionModal, setShowProductSelectionModal] = useState(false);
  const [availableProducts, setAvailableProducts] = useState([]);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [savedOptionSetId, setSavedOptionSetId] = useState<string | null>(null);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [isAssigningProducts, setIsAssigningProducts] = useState(false);

  // NEW: Assigned products modal state variables
  const [showAssignedProductsModal, setShowAssignedProductsModal] = useState(false);
  const [assignedProducts, setAssignedProducts] = useState([]);
  const [selectedOptionSetForView, setSelectedOptionSetForView] = useState(null);
  const isLoading = navigation.state === "submitting";
  const handleTabChange = useCallback((selectedTabIndex: number) => {
    setSelectedTab(selectedTabIndex);
  }, []);
  // Add these functions to handle image uploads
const handleValueImageUpload = (index: number, file: File) => {
  // Validate file type
  if (!file.type.startsWith('image/')) {
    alert('Please select a valid image file');
    return;
  }
  // Validate file size (limit to 5MB)
  if (file.size > 5 * 1024 * 1024) {
    alert('Image size must be less than 5MB');
    return;
  }
  const reader = new FileReader();
  reader.onloadend = () => {
    const updatedValues = [...newOption.values];
    updatedValues[index] = {
      ...updatedValues[index],
      image: reader.result as string, // Base64 preview
      imageFile: file // Store the actual file for upload
    };
    setNewOption({ ...newOption, values: updatedValues });
  };
  reader.onerror = () => {
    alert('Error reading image file');
  };
  reader.readAsDataURL(file);
};
const fetchShopifyImages = async () => {
  setIsLoadingImages(true);
  const formData = new FormData();
  formData.append("action", "fetch_shopify_images");
  try {
    submit(formData, { method: "post" });
  } catch (error) {
    console.error("Error fetching images:", error);
    setIsLoadingImages(false);
  }
};
// Function to handle Shopify image selection
const handleShopifyImageSelect = (imageUrl: string) => {
  const { optionIndex, valueIndex } = selectedImageForValue;
  if (optionIndex >= 0 && valueIndex >= 0) {
    const updatedValues = [...newOption.values];
    updatedValues[valueIndex] = {
      ...updatedValues[valueIndex],
      image: imageUrl, // Set the Shopify image URL
      imageFile: null, // Clear any local file
      imageSource: 'shopify' // Track the source
    };
    setNewOption({ ...newOption, values: updatedValues });
  }
  // Close the modal
  setShowImageGalleryModal(false);
  setSelectedImageForValue({ optionIndex: -1, valueIndex: -1 });
};
// Function to open image gallery for specific value
const openImageGallery = (valueIndex: number) => {
  setSelectedImageForValue({ optionIndex: 0, valueIndex });
  setShowImageGalleryModal(true);
  fetchShopifyImages();
};
// Also update the removeValueImage function:
const removeValueImage = (index: number) => {
  const updatedValues = [...newOption.values];
  updatedValues[index] = {
    ...updatedValues[index],
    image: null,
    imageFile: null,
    imageUrl: null // Also clear existing URL if present
  };
  setNewOption({ ...newOption, values: updatedValues });
};

  // Reset function to clear all state
  const resetOptionForm = () => {
    setNewOption({
      name: "",
      type: "",
      required: false,
      placeholder: "",
    
  values: [{
  label: "",
  image: null,
  imageFile: null,
  priceAdjustment: 0,
  leadTimeDays: 0
}] as OptionValue[],
  dependencies: []
  });
    setEditingOption(null);
    setSelectedOptionType(null);
    setShowOptionConfigModal(false);
    
    // Also reset dependency form
    setNewDependency({
    parentOptionId: "",
    parentValueId: "",
    childOptionId: "",
    action: "SHOW",
    targetValues: []
    });
  };

  const optionTypes = [
    {
      category: "Input",
      types: [
        { id: "single_line_text", name: "Single line text", icon: "📝", description: "Text input field" },
        { id: "multi_line_text", name: "Multi line text", icon: "📄", description: "Textarea field" }
      ]
    },
    {
      category: "Single selection", 
      types: [
        { id: "dropdown", name: "Drop-down", icon: "📋", description: "Select dropdown" },
        { id: "radio_buttons", name: "Radio Buttons", icon: "🔘", description: "Single choice radio buttons" },
        { id: "button", name: "Button", icon: "🔲", description: "Single selection buttons" }
      ]
    },
    {
      category: "Multiple selections",
      types: [
        { id: "checkbox", name: "Checkbox", icon: "☑️", description: "Multiple choice checkboxes" },
        { id: "checkbox_button", name: "Checkbox Button", icon: "☑️", description: "Multiple selection buttons" }
      ]
    }
  ];

  const handleCreateOptionSet = () => {
  // Create a new option set and open the builder
  const mockOptionSet = {
    id: `product_${Date.now()}`, // Generate a unique product ID
    name: newOptionSetName,
    status: "Draft",
    options: []
  };
  
  setCurrentOptionSet(mockOptionSet);
  
  // Initialize empty dependency manager for new option sets
  setDependencyManager(new DependencyManager([], true));
  
  setNewOptionSetName("");
  setShowCreateModal(false);
  setShowOptionSetBuilder(true);
};

  // Fixed save function using Remix submit
// Find your handleSaveOptionSet function and add this debugging:

const handleSaveOptionSet = async () => {
  if (!currentOptionSet || !currentOptionSet.options || currentOptionSet.options.length === 0) {
    alert("Please add at least one option before saving.");
    return;
  }

  // Validate dependencies
  const dependencyValidation = dependencyManager.validateAgainstOptions(currentOptionSet.options);
  if (!dependencyValidation.isValid) {
    alert("Dependency validation failed:\n\n" + dependencyValidation.errors.join("\n"));
    return;
  }

  // Validate the option set before sending
  const validationErrors = validateOptionSet(currentOptionSet);
  if (validationErrors.length > 0) {
    alert("Please fix the following errors:\n" + validationErrors.join("\n"));
    return;
  }

  setIsSaving(true);
  setSaveMessage("");

  try {
    console.log("🔍 === FRONTEND DEPENDENCY DEBUG ===");
    console.log("Current option set:", currentOptionSet);
    console.log("Dependency manager data:", dependencyManager.getAllDependencies());
    
    const rawDependencies = dependencyManager.exportForDatabase();
    console.log("Raw dependencies from manager:", rawDependencies);
    
    // Prepare FormData for image uploads
    const formData = new FormData();
    formData.append("action", "save_option_set");
    
    // Track images to upload
    const imagesToUpload: { optionIndex: number; valueIndex: number; file: File }[] = [];
    
    // Process options and collect image files
   const processedOptions = currentOptionSet.options.map((option: any, optionIndex: number) => {
  const processedOption = {
    id: option.id,
    name: option.name?.trim(),
    type: option.type,
    required: Boolean(option.required),
    placeholder: option.placeholder || "",
    values: (option.values || []).filter((v: any) => v.label && v.label.trim()).map((v: any, valueIndex: number) => {
      // If there's an image file, add it to the upload list
      if (v.imageFile) {
        imagesToUpload.push({
          optionIndex,
          valueIndex,
          file: v.imageFile
        });
      }
      return {
        id: v.id || v.label,
        label: v.label.trim(),
        priceAdjustment: parseFloat(v.priceAdjustment?.toString() || "0"),
        leadTimeDays: parseInt(v.leadTimeDays?.toString() || "0"),
        hasImage: !!v.imageFile || !!v.image || !!v.imageUrl,
        // CRITICAL FIX: Always include existing imageUrl
        imageUrl: v.imageUrl || (v.imageSource === 'shopify' ? v.image : null),
        // Also send the existing image for backend to handle
        existingImageUrl: v.imageUrl
      };
    })
  };
  return processedOption;
});
    
    // Add images to FormData
    imagesToUpload.forEach(({ optionIndex, valueIndex, file }) => {
      formData.append(`image_${optionIndex}_${valueIndex}`, file);
    });
    
    // Debug dependencies
    rawDependencies.forEach((dep, index) => {
      console.log(`Frontend Dependency ${index + 1}:`, {
        parentOptionId: dep.parentOptionId,
        parentValueId: dep.parentValueId,
        childOptionId: dep.childOptionId,
        action: dep.action,
        targetValues: dep.targetValues,
        targetValuesType: typeof dep.targetValues
      });
    });

    // Create the option set data object
    const optionSetData = {
      id: currentOptionSet.id,
      name: currentOptionSet.name,
      status: currentOptionSet.status || "Draft",
      options: processedOptions,
      dependencies: rawDependencies,
      hasImages: imagesToUpload.length > 0
    };

    console.log("🚀 Final option set data being sent:", optionSetData);

    // IMPORTANT: Stringify the complex data before adding to FormData
    formData.append("optionSetData", JSON.stringify(optionSetData));

    // Submit using the Remix submit function
    submit(formData, { method: "post" });
    
  } catch (error) {
    console.error("Save error:", error);
    alert("Error preparing data for save: " + (error as Error).message);
    setIsSaving(false);
  }
};

  // Validation function
  const validateOptionSet = (optionSet: any) => {
    const errors = [];
    
    if (!optionSet.name || !optionSet.name.trim()) {
      errors.push("Option set name is required");
    }
    
    if (!optionSet.options || optionSet.options.length === 0) {
      errors.push("At least one option is required");
    }
    
    optionSet.options?.forEach((option: any, index: number) => {
      if (!option.name || !option.name.trim()) {
        errors.push(`Option ${index + 1}: Name is required`);
      }
      
      if (!option.type) {
        errors.push(`Option ${index + 1}: Type is required`);
      }
      
      // Check if selection types have values
      const selectionTypes = ["dropdown", "radio_buttons", "checkbox", "button"];
      if (selectionTypes.includes(option.type)) {
        const validValues = option.values?.filter((v: any) => v.label && v.label.trim());
        if (!validValues || validValues.length === 0) {
          errors.push(`Option ${index + 1}: At least one value is required for ${option.type} type`);
        }
      }
    });
    
    return errors;
  };

  // Function to fetch products from Shopify using Remix submit
  const fetchProducts = () => {
    setIsLoadingProducts(true);
    
    const formData = new FormData();
    formData.append("action", "fetch_products");
    
    // Use Remix submit instead of fetch
    submit(formData, { method: "post" });
  };

  // Function to assign option set to selected products using Remix submit
  const handleAssignProducts = () => {
    if (selectedProducts.length === 0) {
      alert("Please select at least one product.");
      return;
    }

    setIsAssigningProducts(true);

    const formData = new FormData();
    formData.append("action", "assign_products");
    formData.append("optionSetId", savedOptionSetId!);
    formData.append("productIds", JSON.stringify(selectedProducts));

    // Use Remix submit instead of fetch
    submit(formData, { method: "post" });
  };

  // NEW: Function to view assigned products
  const handleViewAssignedProducts = (optionSetId: string, optionSetName: string) => {
    setSelectedOptionSetForView({ id: optionSetId, name: optionSetName });
    setShowAssignedProductsModal(true);
    
    // Fetch assigned products
    const formData = new FormData();
    formData.append("action", "get_assigned_products");
    formData.append("optionSetId", optionSetId);
    submit(formData, { method: "post" });
  };

  // NEW: Function to unassign option set from a specific product
  const handleUnassignProduct = (optionSetId: string, productId: string) => {
    if (confirm("Are you sure you want to unassign this option set from this product?")) {
      const formData = new FormData();
      formData.append("action", "unassign_product");
      formData.append("optionSetId", optionSetId);
      formData.append("productId", productId);
      submit(formData, { method: "post" });
    }
  };

  // UPDATED: Enhanced useEffect to handle all action responses
  useEffect(() => {
    if (navigation.state === "idle") {
      // Handle Shopify images fetch FIRST (most specific)

       if (actionData?.success && actionData?.images !== undefined) {
        setShopifyImages(actionData.images);
        setIsLoadingImages(false);
      }
      // Handle successful save with product selection
      else if (actionData?.success && actionData?.showProductSelection) {
        setSaveMessage(actionData.message || "Option set saved successfully!");
        setSavedOptionSetId(actionData.optionSetId);
        setIsSaving(false);
        
        // Show product selection modal after successful save
        setTimeout(() => {
          setShowOptionSetBuilder(false);
          setCurrentOptionSet(null);
          setShowProductSelectionModal(true);
          
          // Fetch products using Remix submit
          fetchProducts();
        }, 1500);
      }
      // Handle successful product fetch
      else if (actionData?.success && actionData?.products) {
        setAvailableProducts(actionData.products);
        setIsLoadingProducts(false);
      }
      // NEW: Handle assigned products data
      else if (actionData?.success && actionData?.assignedProducts !== undefined) {
        setAssignedProducts(actionData.assignedProducts);
      }
      // Handle successful product assignment
      else if (actionData?.success && actionData?.message?.includes('assigned')) {
        alert(actionData.message);
        setShowProductSelectionModal(false);
        setSelectedProducts([]);
        setSavedOptionSetId(null);
        setIsAssigningProducts(false);
        
        // Reload to show updated data
        window.location.reload();
      }
      // NEW: Handle successful unassignment
      else if (actionData?.success && actionData?.message?.includes('unassigned')) {
        alert(actionData.message);
        setShowAssignedProductsModal(false);
        
        // Refresh assigned products list
        if (selectedOptionSetForView) {
          handleViewAssignedProducts(selectedOptionSetForView.id, selectedOptionSetForView.name);
        }
        
        // Reload to show updated data
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      }
      // Handle other successful actions
      else if (actionData?.success) {
        setSaveMessage(actionData.message || "Operation completed successfully!");
        setIsSaving(false);
        
        // For other successful actions
        setTimeout(() => {
          setSaveMessage("");
          window.location.reload();
        }, 2000);
      }
      // Handle errors
      else if (actionData?.success === false) {
        alert("Error: " + (actionData.error || "Unknown error"));
        setIsSaving(false);
        setIsLoadingProducts(false);
        setIsAssigningProducts(false);
      }
    }
  }, [navigation.state, actionData]);

  const handleDeleteOptionSet = (optionSetId: string) => {
    if (!confirm("Are you sure you want to delete this option set? This action cannot be undone.")) {
      return;
    }

    const formData = new FormData();
    formData.append("action", "delete_option_set");
    formData.append("optionSetId", optionSetId);
    
    submit(formData, { method: "post" });
  };

  const handleAddOption = () => {
    setShowAddOptionModal(true);
  };

  const handleSelectOptionType = (typeId: string) => {
    setSelectedOptionType(typeId);
    setNewOption({ 
      name: "",
      type: typeId,
      required: false,
      placeholder: "",
      values: [{ label: "" }],
      dependencies: []
    });
    setEditingOption(null); // Make sure we're not in edit mode
    setShowAddOptionModal(false);
    setShowOptionConfigModal(true);
  };

  // FIXED: Enhanced save option function
  const handleSaveOption = () => {
    if (!currentOptionSet) return;

    if (editingOption) {
      console.log("=== UPDATING EXISTING OPTION ===");
      console.log("Editing option ID:", editingOption.id);
      console.log("New option data:", newOption);
      
      // Update existing option - preserve the original ID
      const updatedOptions = currentOptionSet.options.map((opt: any) => {
        if (opt.id === editingOption.id) {
          const updatedOption = {
            ...opt, // Keep original properties including ID
            name: newOption.name,
            type: newOption.type,
            required: newOption.required,
            placeholder: newOption.placeholder,
            values: newOption.values,
            dependencies: newOption.dependencies || [] // Preserve dependencies
          };
          console.log("Updated option:", updatedOption);
          return updatedOption;
        }
        return opt;
      });
      
      const updatedOptionSet = {
        ...currentOptionSet,
        options: updatedOptions
      };
      
      console.log("Updated option set:", updatedOptionSet);
      setCurrentOptionSet(updatedOptionSet);
      
    } else {
      console.log("=== CREATING NEW OPTION ===");
      // Add new option
      const newOptionWithId = { 
        ...newOption, 
        id: `option_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`, // Generate unique ID
        dependencies: newOption.dependencies || []
      };
      
      console.log("New option with ID:", newOptionWithId);
      
      const updatedOptionSet = {
        ...currentOptionSet,
        options: [...(currentOptionSet.options || []), newOptionWithId]
      };
      setCurrentOptionSet(updatedOptionSet);
    }
    
    // Reset form state
    resetOptionForm();
  };

  // FIXED: Enhanced edit option function
 // Find the handleEditOption function and replace it with this updated version:

// Add this temporary debugging version of handleEditOption to see what's happening:

const handleEditOption = (option: any) => {
  console.log("=== EDITING OPTION - DEBUGGING IMAGE LOADING ===");
  console.log("Original option:", option);
  console.log("Option values:", option.values);
  
  // Log each value's image data
  option.values?.forEach((v: any, index: number) => {
    console.log(`Value ${index + 1} "${v.label}" image data:`, {
      image: v.image,
      imageUrl: v.imageUrl,
      hasImage: !!(v.image || v.imageUrl)
    });
  });
  
  const optionToEdit = {
    name: option.name || "",
    type: option.type || "",
    required: option.required || false,
    placeholder: option.placeholder || "",
    values: option.values ? option.values.map((v: any, index: number) => {
      const mappedValue = {
        ...v,
        leadTimeDays: v.leadTimeDays !== undefined ? v.leadTimeDays : 0,
        // IMPORTANT FIX: Ensure image is always set from imageUrl if it exists
        image: v.imageUrl || v.image || null,  // Use imageUrl from DB first
        imageUrl: v.imageUrl || null,          // Preserve the imageUrl
        imageFile: null,                       // Clear file reference (already uploaded)
        // FIX: Set imageSource based on the URL pattern
        imageSource: v.imageUrl ? (
          v.imageUrl.startsWith('http') || v.imageUrl.startsWith('https') ? 'shopify' : 'local'
        ) : null
      };
      
      console.log(`Mapped value ${index + 1}:`, {
        original: { image: v.image, imageUrl: v.imageUrl },
        mapped: { image: mappedValue.image, imageUrl: mappedValue.imageUrl, imageSource: mappedValue.imageSource }
      });
      
      return mappedValue;
    }) : [{ label: "", leadTimeDays: 0, imageUrl: null, image: null }],
    dependencies: option.dependencies ? JSON.parse(JSON.stringify(option.dependencies)) : []
  };
  
  console.log("Final optionToEdit:", optionToEdit);
  console.log("Values with mapped images:", optionToEdit.values);
  
  setNewOption(optionToEdit);
  setSelectedOptionType(option.type);
  setEditingOption(JSON.parse(JSON.stringify(option)));
  setShowOptionConfigModal(true);
};

// Also update the handleSaveOption function to properly preserve images:



// Update the renderOptionCard function to check for images:



  // Enhanced option card click handler to prevent conflicts
  const handleOptionCardClick = (option: any) => {
    console.log("=== OPTION CARD CLICKED ===");
    console.log("Clicked option:", option);
    console.log("Current editing state:", editingOption?.id);
    
    // If we're already editing this option, don't do anything
    if (editingOption && editingOption.id === option.id && showOptionConfigModal) {
      console.log("Already editing this option, ignoring click");
      return;
    }
    
    // If we're editing a different option, ask for confirmation
    if (editingOption && editingOption.id !== option.id && showOptionConfigModal) {
      const confirmed = confirm("You have unsaved changes. Do you want to discard them and edit this option instead?");
      if (!confirmed) {
        return;
      }
    }
    
    handleEditOption(option);
  };

  // FIXED: Improved dependency summary function
  const getDependencySummary = (option: any) => {
    console.log("Getting dependency summary for option:", option.name);
    console.log("Option dependencies:", option.dependencies);
    
    if (!option.dependencies || option.dependencies.length === 0) {
      return null;
    }

    const dependencyCount = option.dependencies.length;
    
    try {
      const summaries = option.dependencies.map((dep: any) => {
        const parentOption = currentOptionSet?.options?.find((opt: any) => opt.id === dep.parentOptionId);
        const parentValue = parentOption?.values?.find((val: any) => 
          (val.id && val.id === dep.parentValueId) || 
          (val.label && val.label === dep.parentValueId)
        );
        
        if (!parentOption || !parentValue) {
          console.warn("Could not resolve dependency:", dep);
          return `Unknown dependency`;
        }
        
        const targetValues = dep.targetValues || [];
        return `${parentOption.name}: "${parentValue.label}" → Show: ${targetValues.join(', ')}`;
      });

      const summary = summaries.join('; ');
      
      console.log("Dependency summary:", { count: dependencyCount, summary });

      return {
        count: dependencyCount,
        summary: summary
      };
    } catch (error) {
      console.error("Error creating dependency summary:", error);
      return {
        count: dependencyCount,
        summary: `${dependencyCount} dependencies (error displaying details)`
      };
    }
  };

  // Enhanced option card rendering with better dependency display
  const renderOptionCard = (option: any, index: number) => {
    const dependencyInfo = getDependencySummary(option);
    
    return (
      <div 
        key={option.id || index}
        style={{ 
          width: "100px", 
          height: "100px", 
          borderRadius: "12px", 
          background: "#008060",
          color: "white",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "0.7rem",
          textAlign: "center",
          cursor: "pointer",
          position: "relative",
          transition: "all 0.2s ease",
          border: dependencyInfo ? "2px solid #ff6b35" : "2px solid transparent"
        }}
        onClick={() => handleOptionCardClick(option)} // Use the improved click handler
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "scale(1.05)";
          e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,128,96,0.3)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "scale(1)";
          e.currentTarget.style.boxShadow = "none";
        }}
        title={dependencyInfo ? `Dependencies: ${dependencyInfo.summary}` : `Click to configure ${option.name}`}
      >
        <div style={{ fontWeight: "bold", marginBottom: "2px" }}>
          {option.name.slice(0, 10)}
        </div>
        <div style={{ fontSize: "0.6rem", opacity: 0.8 }}>
          {option.type}
        </div>
        <div style={{ fontSize: "0.5rem", opacity: 0.7, marginTop: "2px" }}>
          {option.values?.length || 0} values
        </div>
        
        {/* Dependency indicator */}
        {dependencyInfo && (
          <div style={{
            position: "absolute",
            top: "-4px",
            right: "-4px",
            background: "#ff6b35",
            color: "white",
            borderRadius: "50%",
            width: "20px",
            height: "20px",
            fontSize: "0.6rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: "bold",
            border: "2px solid white"
          }}>
            {dependencyInfo.count}
          </div>
        )}
        
        {/* Required indicator */}
        {option.required && (
          <div style={{
            position: "absolute",
            top: "-4px",
            left: "-4px",
            background: "#dc3545",
            color: "white",
            borderRadius: "50%",
            width: "16px",
            height: "16px",
            fontSize: "0.6rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: "bold",
            border: "2px solid white"
          }}>
            *
          </div>
        )}
      </div>
    );
  };

  const addOptionValue = () => {
    setNewOption({
      ...newOption,
      values: [...newOption.values, { label: "", 
      priceAdjustment: 0,
      leadTimeDays: 0
      }]
    });
  };

  const updateOptionValue = (index: number, field: string, value: any) => {
    const updatedValues = [...newOption.values];
    
    // Ensure priceAdjustment is always positive
    if (field === 'priceAdjustment') {
      value = Math.abs(parseFloat(value) || 0);
    }
    if (field === 'leadTimeDays') {
      value = Math.max(0, parseInt(value) || 0);
    }
    updatedValues[index] = { ...updatedValues[index], [field]: value };
    setNewOption({ ...newOption, values: updatedValues });
  };

  const removeOptionValue = (index: number) => {
    const updatedValues = newOption.values.filter((_, i) => i !== index);
    setNewOption({ ...newOption, values: updatedValues });
  };



  // Function to remove a dependency
  const handleRemoveDependency = (dependencyIndex: number) => {
    console.log("Removing dependency at index:", dependencyIndex);
    console.log("Current dependencies:", newOption.dependencies);
    
    const updatedDependencies = newOption.dependencies.filter((_: any, index: number) => index !== dependencyIndex);
    
    setNewOption({
      ...newOption,
      dependencies: updatedDependencies
    });
    
    console.log("Dependencies after removal:", updatedDependencies);
  };

  // FIXED: Improved modal close handler that doesn't reset state prematurely
  const handleCloseOptionConfigModal = () => {
    // Only close the modal, don't reset state immediately
    setShowOptionConfigModal(false);
  };

  // Separate handler for when user actually cancels (different from just closing)
  const handleCancelOptionConfig = () => {
    console.log("=== CANCELING OPTION CONFIG ===");
    
    // Ask for confirmation if there are unsaved changes
    const hasChanges = (
      newOption.name !== "" || 
      newOption.dependencies.length > 0 || 
      newOption.values.some(v => v.label !== "")
    );
    
    if (hasChanges) {
      const confirmed = confirm("You have unsaved changes. Are you sure you want to cancel?");
      if (!confirmed) {
        return;
      }
    }
    
    // Reset all state
    resetOptionForm();
  };

  const tabs = [
    {
      id: "all",
      content: "All",
      panelID: "all-options",
    },
    {
      id: "active",
      content: "Active",
      panelID: "active-options",
    },
    {
      id: "draft",
      content: "Draft",
      panelID: "draft-options",
    },
  ];

  // Filter option sets based on selected tab
  const filteredOptionSets = optionSets.filter((optionSet) => {
    if (selectedTab === 0) return true; // All
    if (selectedTab === 1) return optionSet.status === "Active"; // Active
    if (selectedTab === 2) return optionSet.status === "Draft"; // Draft
    return true;
  });

  // UPDATED: Prepare table data with enhanced actions
  const tableRows = filteredOptionSets.map((optionSet) => [
    <div key={optionSet.id} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
      <input type="checkbox" />
      <Link to={`#`}>
        {optionSet.name}
      </Link>
    </div>,
    <Badge status={optionSet.status === "Active" ? "success" : "default"}>
      {optionSet.status}
    </Badge>,
    optionSet.productConditions,
    optionSet.lastUpdated,
    <div key={`actions-${optionSet.id}`} style={{ display: "flex", gap: "0.5rem" }}>
      <Button 
        size="slim" 
        onClick={() => {
  console.log('🔍 EDIT CLICKED - Option Set:', optionSet);
  console.log('🔍 Options in set:', optionSet.options);
        const optionSetToEdit = {
            id: optionSet.id,
            name: optionSet.name,
            status: optionSet.status,
            options: optionSet.options
        };
        
        setCurrentOptionSet(optionSetToEdit);
        
        // Initialize dependency manager with existing dependencies
        if (optionSet.dependencies && Array.isArray(optionSet.dependencies)) {
            console.log('Loading dependencies:', optionSet.dependencies);
            const dependencyManagerInstance = new DependencyManager(optionSet.dependencies, true);
            setDependencyManager(dependencyManagerInstance);
        } else {
            console.log('No dependencies found, initializing empty manager');
            setDependencyManager(new DependencyManager([], true));
        }
        
        setShowOptionSetBuilder(true);
        }}
        accessibilityLabel="Edit option set"
        title="Edit option set"
      >
        ⚙️
      </Button>
      <Button 
        size="slim" 
        onClick={() => handleViewAssignedProducts(optionSet.id, optionSet.name)}
        accessibilityLabel="View assigned products"
        title="View assigned products"
      >
        👁️
      </Button>
      <Button 
        size="slim" 
        onClick={() => {
          setSavedOptionSetId(optionSet.id);
          setShowProductSelectionModal(true);
          fetchProducts();
        }}
        accessibilityLabel="Assign to more products"
        title="Assign to more products"
      >
        📎
      </Button>
      <Button 
        size="slim" 
        destructive 
        onClick={() => handleDeleteOptionSet(optionSet.id)}
        accessibilityLabel="Delete option set"
        title="Delete option set"
      >
        🗑️
      </Button>
    </div>,
  ]);
  // Replace the existing DependencyFlowVisualization component with this
const DependencyFlowVisualization = ({ optionSet }: { optionSet: any }) => {
  if (!optionSet?.options || optionSet.options.length === 0) {
    return null;
  }

  const dependencies = dependencyManager.getAllDependencies();
  const flowData = DependencyUtils.generateFlowData(dependencies, optionSet.options);

  if (dependencies.length === 0) {
    return (
      <Card sectioned title="Dependencies">
        <div style={{ textAlign: "center", padding: "2rem", color: "#6d7175" }}>
          <Text variant="bodyMd" as="p">
            No dependencies configured yet. Add dependencies to create dynamic option relationships.
          </Text>
          <div style={{ marginTop: "1rem" }}>
            <Button onClick={() => setShowDependenciesModal(true)}>
              Add First Dependency
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card sectioned title="Dependency Flow">
      <div style={{ marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Text variant="bodyMd" as="p" color="subdued">
          Visual representation of how your options depend on each other ({dependencies.length} dependencies)
        </Text>
        <Button size="slim" onClick={() => setShowDependenciesModal(true)}>
          Manage Dependencies
        </Button>
      </div>
      
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {flowData.map((flow: any, index: number) => (
          <div 
            key={flow.id || index}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "1rem",
              padding: "1rem",
              border: flow.isValid ? "1px solid #e1e3e5" : "2px solid #ff6b6b",
              borderRadius: "8px",
              background: flow.isValid ? "#f8f9fa" : "#fff5f5"
            }}
          >
            {/* Parent Option */}
            <div style={{
              padding: "0.5rem 1rem",
              background: "#e3f2fd",
              borderRadius: "6px",
              textAlign: "center",
              minWidth: "120px"
            }}>
              <Text variant="bodySm" as="p" fontWeight="semibold">{flow.parentOption}</Text>
              <Text variant="bodyXs" as="p" color="subdued">"{flow.parentValue}"</Text>
            </div>

            {/* Arrow */}
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <div style={{ 
                width: "30px", 
                height: "2px", 
                background: "#666",
                position: "relative"
              }}>
                <div style={{
                  position: "absolute",
                  right: "-6px",
                  top: "-4px",
                  width: "0",
                  height: "0",
                  borderLeft: "6px solid #666",
                  borderTop: "5px solid transparent",
                  borderBottom: "5px solid transparent"
                }}></div>
              </div>
            </div>

            {/* Action */}
            <div style={{
              padding: "0.5rem 1rem",
              background: getActionColor(flow.action),
              borderRadius: "6px",
              textAlign: "center",
              minWidth: "100px",
              color: "white"
            }}>
              <Text variant="bodySm" as="p" fontWeight="semibold">
                {flow.action.replace('_', ' ')}
              </Text>
            </div>

            {/* Arrow */}
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <div style={{ 
                width: "30px", 
                height: "2px", 
                background: "#666",
                position: "relative"
              }}>
                <div style={{
                  position: "absolute",
                  right: "-6px",
                  top: "-4px",
                  width: "0",
                  height: "0",
                  borderLeft: "6px solid #666",
                  borderTop: "5px solid transparent",
                  borderBottom: "5px solid transparent"
                }}></div>
              </div>
            </div>

            {/* Target Option */}
            <div style={{
              padding: "0.5rem 1rem",
              background: "#fff3e0",
              borderRadius: "6px",
              textAlign: "center",
              minWidth: "120px",
              flex: 1
            }}>
              <Text variant="bodySm" as="p" fontWeight="semibold">{flow.childOption}</Text>
              {flow.targetValues && flow.targetValues.length > 0 && (
                <Text variant="bodyXs" as="p" color="subdued">
                  Values: {flow.targetValues.join(', ')}
                </Text>
              )}
            </div>

            {/* Remove Button */}
            <Button
              size="slim"
              destructive
              onClick={() => {
                if (confirm('Remove this dependency?')) {
                  dependencyManager.removeDependency(flow.id);
                  setDependencyManager(new DependencyManager(dependencyManager.getAllDependencies()));
                }
              }}
            >
              Remove
            </Button>
          </div>
        ))}
      </div>

      {/* Summary */}
      <div style={{ 
        marginTop: "1.5rem", 
        padding: "1rem", 
        background: "#f0f0f0", 
        borderRadius: "8px" 
      }}>
        <Text variant="bodyMd" as="p" fontWeight="semibold" style={{ marginBottom: "0.5rem" }}>
          Dependency Summary:
        </Text>
        <div style={{ fontSize: "0.8rem", color: "#666" }}>
          {dependencyManager.getSummary(optionSet.options).map((summary, index) => (
            <div key={index} style={{ marginBottom: "0.25rem" }}>
              • {summary}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div style={{ 
        marginTop: "1.5rem", 
        padding: "1rem", 
        background: "#f0f0f0", 
        borderRadius: "8px" 
      }}>
        <Text variant="bodyMd" as="p" fontWeight="semibold" style={{ marginBottom: "0.5rem" }}>
          Legend:
        </Text>
        <div style={{ display: "flex", gap: "2rem", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <div style={{ width: "16px", height: "16px", background: "#e3f2fd", borderRadius: "4px" }}></div>
            <Text variant="bodySm" as="p">Parent Option</Text>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <div style={{ width: "16px", height: "16px", background: "#4caf50", borderRadius: "4px" }}></div>
            <Text variant="bodySm" as="p">Show Action</Text>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <div style={{ width: "16px", height: "16px", background: "#f44336", borderRadius: "4px" }}></div>
            <Text variant="bodySm" as="p">Hide Action</Text>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <div style={{ width: "16px", height: "16px", background: "#fff3e0", borderRadius: "4px" }}></div>
            <Text variant="bodySm" as="p">Child Option</Text>
          </div>
        </div>
      </div>
    </Card>
  );
};
  const DependencyManagementModal = () => {
  const availableParentOptions = currentOptionSet?.options?.filter((opt: any) => 
    opt.id !== newDependency.childOptionId && opt.values?.length > 0
  ) || [];
  
  const availableChildOptions = currentOptionSet?.options?.filter((opt: any) => 
    opt.id !== newDependency.parentOptionId
  ) || [];

  const selectedParentOption = availableParentOptions.find((opt: any) => opt.id === newDependency.parentOptionId);
  const selectedChildOption = availableChildOptions.find((opt: any) => opt.id === newDependency.childOptionId);

    const handleAddDependency = () => {
  try {
    console.log('🔄 Starting dependency creation process...');
    console.log('📋 Current form data:', newDependency);
    console.log('📋 Available options:', currentOptionSet?.options?.map(opt => ({ id: opt.id, name: opt.name, valueCount: opt.values?.length })));

    // Validate form data before submitting
    if (!newDependency.parentOptionId) {
      alert('Please select a parent option');
      return;
    }

    if (!newDependency.parentValueId) {
      alert('Please select a parent value');
      return;
    }

    if (!newDependency.childOptionId) {
      alert('Please select a child option');
      return;
    }

    // Find and validate the selected options
    const parentOption = currentOptionSet?.options?.find((opt: any) => opt.id === newDependency.parentOptionId);
    const childOption = currentOptionSet?.options?.find((opt: any) => opt.id === newDependency.childOptionId);

    if (!parentOption) {
      alert('Selected parent option not found. Please refresh and try again.');
      return;
    }

    if (!childOption) {
      alert('Selected child option not found. Please refresh and try again.');
      return;
    }

    // Validate parent value exists
    const parentValue = parentOption.values?.find((val: any) => 
      (val.id && val.id === newDependency.parentValueId) || val.label === newDependency.parentValueId
    );

    if (!parentValue) {
      alert(`Parent value "${newDependency.parentValueId}" not found in option "${parentOption.name}"`);
      return;
    }

    // Validate target values for specific actions
    if (['SHOW_VALUES', 'HIDE_VALUES'].includes(newDependency.action)) {
      if (!newDependency.targetValues || newDependency.targetValues.length === 0) {
        alert(`Please select at least one target value for ${newDependency.action.replace('_', ' ').toLowerCase()}`);
        return;
      }

      // Validate that target values exist in child option
      const childValueIds = new Set(childOption.values?.map((val: any) => val.id || val.label) || []);
      const invalidTargetValues = newDependency.targetValues.filter(valueId => !childValueIds.has(valueId));
      
      if (invalidTargetValues.length > 0) {
        alert(`Invalid target values: ${invalidTargetValues.join(', ')}. Please refresh and try again.`);
        return;
      }
    }

    console.log('✅ Form validation passed, creating dependency...');

    const result = dependencyManager.addDependency({
      parentOptionId: newDependency.parentOptionId,
      parentValueId: newDependency.parentValueId,
      childOptionId: newDependency.childOptionId,
      action: newDependency.action,
      targetValues: newDependency.targetValues || []
    });

    console.log('📋 Add dependency result:', result);

    if (result.success) {
      // Update the dependency manager state
      setDependencyManager(new DependencyManager(dependencyManager.getAllDependencies(), true));
      
      // Reset form
      setNewDependency({
        parentOptionId: "",
        parentValueId: "",
        childOptionId: "",
        action: "SHOW",
        targetValues: []
      });

      alert('Dependency added successfully!');
    } else {
      console.error('❌ Failed to add dependency:', result.error);
      alert(`Error: ${result.error}`);
    }
  } catch (error) {
    console.error('💥 Exception adding dependency:', error);
    alert(`Unexpected error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};

  return (
    <Modal
      open={showDependenciesModal}
      onClose={() => setShowDependenciesModal(false)}
      title="Manage Dependencies"
      primaryAction={{
        content: "Add Dependency",
        onAction: handleAddDependency,
        disabled: !newDependency.parentOptionId || !newDependency.parentValueId || !newDependency.childOptionId
      }}
      secondaryActions={[
        {
          content: "Close",
          onAction: () => setShowDependenciesModal(false)
        }
      ]}
      large
    >
      <Modal.Section>
        <div style={{ marginBottom: "1rem" }}>
          <Text variant="bodyMd" as="p">
            Create rules that control when and how options appear based on customer selections.
          </Text>
        </div>

        {/* Add Dependency Form */}
        <Card sectioned title="Add New Dependency">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
            {/* Parent Option */}
            <Select
              label="When this option..."
              options={[
                { label: "Select an option", value: "" },
                ...availableParentOptions.map((option: any) => ({
                  label: option.name,
                  value: option.id
                }))
              ]}
              value={newDependency.parentOptionId}
              onChange={(value) => setNewDependency({ 
                ...newDependency, 
                parentOptionId: value,
                parentValueId: ""
              })}
            />

            {/* Parent Value */}
            <Select
              label="...has this value"
              options={[
                { label: "Select a value", value: "" },
                ...(selectedParentOption?.values?.map((value: any) => ({
                  label: value.label,
                  value: value.id || value.label
                })) || [])
              ]}
              value={newDependency.parentValueId}
              onChange={(value) => setNewDependency({ ...newDependency, parentValueId: value })}
              disabled={!newDependency.parentOptionId}
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
            {/* Action */}
            <Select
              label="Then..."
              options={[
                { label: "Show", value: "SHOW" },
                { label: "Hide", value: "HIDE" },
                { label: "Make Required", value: "REQUIRE" },
                { label: "Make Optional", value: "UNREQUIRE" },
                { label: "Show Specific Values", value: "SHOW_VALUES" },
                { label: "Hide Specific Values", value: "HIDE_VALUES" }
              ]}
              value={newDependency.action}
              onChange={(value) => setNewDependency({ 
                ...newDependency, 
                action: value as any,
                targetValues: []
              })}
            />

            {/* Child Option */}
            <Select
              label="...this option"
              options={[
                { label: "Select an option", value: "" },
                ...availableChildOptions.map((option: any) => ({
                  label: option.name,
                  value: option.id
                }))
              ]}
              value={newDependency.childOptionId}
              onChange={(value) => setNewDependency({ 
                ...newDependency, 
                childOptionId: value,
                targetValues: []
              })}
            />
          </div>

          {/* Target Values Selection (for SHOW_VALUES/HIDE_VALUES) */}
          {['SHOW_VALUES', 'HIDE_VALUES'].includes(newDependency.action) && selectedChildOption && (
            <div style={{ marginBottom: "1rem" }}>
              <Text variant="bodyMd" as="p" fontWeight="semibold" style={{ marginBottom: "0.5rem" }}>
                Select which values to {newDependency.action === 'SHOW_VALUES' ? 'show' : 'hide'}:
              </Text>
              <div style={{ 
                maxHeight: "120px", 
                overflowY: "auto", 
                border: "1px solid #e1e3e5", 
                borderRadius: "4px", 
                padding: "0.5rem" 
              }}>
                {selectedChildOption.values?.map((value: any) => (
                  <div key={value.id || value.label} style={{ marginBottom: "0.25rem" }}>
                    <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9rem" }}>
                      <input 
                        type="checkbox" 
                        checked={newDependency.targetValues.includes(value.id || value.label)}
                        onChange={(e) => {
                          const valueId = value.id || value.label;
                          if (e.target.checked) {
                            setNewDependency({
                              ...newDependency,
                              targetValues: [...newDependency.targetValues, valueId]
                            });
                          } else {
                            setNewDependency({
                              ...newDependency,
                              targetValues: newDependency.targetValues.filter(v => v !== valueId)
                            });
                          }
                        }}
                      />
                      {value.label}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Preview */}
          {newDependency.parentOptionId && newDependency.parentValueId && newDependency.childOptionId && (
            <div style={{ 
              padding: "1rem", 
              background: "#e8f5e8", 
              borderRadius: "4px",
              border: "1px solid #4caf50"
            }}>
              <Text variant="bodySm" as="p" fontWeight="semibold" style={{ marginBottom: "0.5rem" }}>
                Preview:
              </Text>
              <Text variant="bodySm" as="p">
                When "{selectedParentOption?.name}" is "{selectedParentOption?.values?.find((v: any) => (v.id || v.label) === newDependency.parentValueId)?.label}", 
                then {newDependency.action.toLowerCase().replace('_', ' ')} "{selectedChildOption?.name}"
                {newDependency.targetValues.length > 0 && (
                  <span> (values: {newDependency.targetValues.map(valueId => {
                    const value = selectedChildOption?.values?.find((v: any) => (v.id || v.label) === valueId);
                    return value?.label || valueId;
                  }).join(', ')})</span>
                )}
              </Text>
            </div>
          )}
        </Card>

        {/* Current Dependencies List */}
        {dependencyManager.getAllDependencies().length > 0 && (
          <Card sectioned title="Current Dependencies">
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {dependencyManager.getSummary(currentOptionSet?.options || []).map((summary, index) => (
                <div key={index} style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "0.5rem 1rem",
                  background: "#f0f8ff",
                  borderRadius: "4px",
                  border: "1px solid #b3d9ff"
                }}>
                  <Text variant="bodySm" as="p">{summary}</Text>
                  <Button
                    size="slim"
                    destructive
                    onClick={() => {
                      const dep = dependencyManager.getAllDependencies()[index];
                      if (confirm('Remove this dependency?')) {
                        dependencyManager.removeDependency(dep.id!);
                        setDependencyManager(new DependencyManager(dependencyManager.getAllDependencies()));
                      }
                    }}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        )}
      </Modal.Section>
    </Modal>
  );
};
  return (
    <Page
      title="Your Options"
      primaryAction={{
        content: "Create option set",
        onAction: () => setShowCreateModal(true),
      }}
      secondaryActions={[
        { content: "Template", onAction: () => {} },
        { content: "Design option", onAction: () => {} },
        { content: "Settings", onAction: () => {} },
      ]}
    >
      <Layout>
        {/* Navigation */}
        <Layout.Section>
          <NavigationBar />
        </Layout.Section>

        {/* Error Banner */}
        {actionData?.success === false && (
          <Layout.Section>
            <Banner status="critical">
              <p>{actionData.error || 'An error occurred'}</p>
            </Banner>
          </Layout.Section>
        )}

        {/* Success Banner */}
        {actionData?.success && (
          <Layout.Section>
            <Banner status="success">
              <p>{actionData.message || 'Operation completed successfully'}</p>
            </Banner>
          </Layout.Section>
        )}

        <Layout.Section>
          <Card>
            <Tabs tabs={tabs} selected={selectedTab} onSelect={handleTabChange}>
              <div style={{ padding: "1rem" }}>
                {filteredOptionSets.length === 0 ? (
                  <EmptyState
                    heading="No option sets found"
                    action={{
                      content: "Create option set",
                      onAction: () => setShowCreateModal(true),
                    }}
                    image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
                  >
                    <p>Get started by creating your first option set for your products.</p>
                  </EmptyState>
                ) : (
                  <>
                    <div style={{ 
                      display: "flex", 
                      justifyContent: "space-between", 
                      alignItems: "center", 
                      marginBottom: "1rem" 
                    }}>
                      <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
                        <Button size="slim">🔍</Button>
                        <Button size="slim">≡</Button>
                        <Button size="slim">📤 Export</Button>
                        <Button size="slim">📥 Import</Button>
                      </div>
                      <div>
                        Show rows: 
                        <Select
                          options={[
                            { label: "5", value: "5" },
                            { label: "10", value: "10" },
                            { label: "25", value: "25" },
                            { label: "50", value: "50" },
                          ]}
                          value="5"
                          onChange={() => {}}
                        />
                      </div>
                    </div>

                    <DataTable
                      columnContentTypes={["text", "text", "text", "text", "text"]}
                      headings={["Option set", "Status", "Product conditions", "Last updated", "Actions"]}
                      rows={tableRows}
                    />
                  </>
                )}
              </div>
            </Tabs>
          </Card>
        </Layout.Section>
      </Layout>

      {/* Create Option Set Modal */}
      <Modal
        open={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setNewOptionSetName("");
        }}
        title="Create New Option Set"
        primaryAction={{
          content: "Create",
          onAction: handleCreateOptionSet,
          loading: isLoading,
          disabled: !newOptionSetName.trim(),
        }}
        secondaryActions={[
          {
            content: "Cancel",
            onAction: () => {
              setShowCreateModal(false);
              setNewOptionSetName("");
            },
          },
        ]}
      >
        <Modal.Section>
          <FormLayout>
            <TextField
              label="Option Set Name"
              value={newOptionSetName}
              onChange={setNewOptionSetName}
              placeholder="e.g., Size and Color Options"
              autoComplete="off"
            />
          </FormLayout>
        </Modal.Section>
      </Modal>

      {/* Option Set Builder Modal */}
      <Modal
        open={showOptionSetBuilder}
        onClose={() => setShowOptionSetBuilder(false)}
        title={currentOptionSet?.name || "Option Set Builder"}
        fullScreen
      >
        <Modal.Section>
          <div style={{ display: "flex", gap: "2rem", minHeight: "calc(100vh - 200px)" }}>
            {/* Left Side - Builder */}
            <div style={{ flex: 1, borderRight: "1px solid #e1e3e5", paddingRight: "2rem" }}>
              <div style={{ marginBottom: "2rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                  <Text variant="headingMd" as="h3">1. Add option</Text>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <span style={{ 
                      background: "#e8f5e8", 
                      color: "#2d5a2d", 
                      padding: "0.25rem 0.5rem", 
                      borderRadius: "4px",
                      fontSize: "0.8rem"
                    }}>
                      Active
                    </span>
                  </div>
                </div>

                {/* Add Option Area */}
                <div style={{
                  border: "2px dashed #c9c9c9",
                  borderRadius: "8px",
                  padding: "3rem 2rem",
                  textAlign: "center",
                  background: "#fafafa"
                }}>
                  {currentOptionSet?.options && currentOptionSet.options.length > 0 ? (
                    <div>
                      <div style={{ display: "flex", justifyContent: "center", gap: "1rem", marginBottom: "2rem", flexWrap: "wrap" }}>
                        {currentOptionSet.options.map((option: any, index: number) => renderOptionCard(option, index))}
                        <div style={{ 
                          width: "100px", 
                          height: "100px", 
                          borderRadius: "12px", 
                          background: "#e1e3e5",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          fontSize: "2rem",
                          transition: "all 0.2s ease"
                        }} 
                        onClick={handleAddOption}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = "#c9cccf";
                          e.currentTarget.style.transform = "scale(1.05)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = "#e1e3e5";
                          e.currentTarget.style.transform = "scale(1)";
                        }}
                        >+</div>
                      </div>
                      <p style={{ marginBottom: "1rem", color: "#6d7175" }}>
                        {currentOptionSet.options.length} option(s) added. Click + to add more or click any option to configure dependencies.
                      </p>
                    </div>
                  ) : (
                    <div>
                      <div style={{ display: "flex", justifyContent: "center", gap: "1rem", marginBottom: "2rem" }}>
                        <div style={{ 
                          width: "60px", 
                          height: "60px", 
                          borderRadius: "50%", 
                          background: "#e1e3e5",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}>+</div>
                        <div style={{ 
                          width: "60px", 
                          height: "60px", 
                          borderRadius: "50%", 
                          background: "#e1e3e5"
                        }}></div>
                        <div style={{ 
                          width: "60px", 
                          height: "60px", 
                          borderRadius: "50%", 
                          background: "#e1e3e5"
                        }}></div>
                        <div style={{ 
                          width: "60px", 
                          height: "60px", 
                          borderRadius: "50%", 
                          background: "#e1e3e5",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer"
                        }} onClick={handleAddOption}>+</div>
                      </div>
                      
                      <p style={{ marginBottom: "1rem", color: "#6d7175" }}>
                        Click the <strong>Add Option</strong> button to add your first option
                      </p>
                    </div>
                  )}
                  
                  <div style={{ display: "flex", gap: "1rem", justifyContent: "center" }}>
                    <Button onClick={() => {}}>Select template</Button>
                    <Button primary onClick={handleAddOption}>Add option</Button>
                  </div>
                </div>
              </div>

              {/* Dependency Flow Visualization */}
              {currentOptionSet?.options && currentOptionSet.options.length > 1 && (
                <DependencyFlowVisualization optionSet={currentOptionSet} />
              )}
            </div>
          </div>
        </Modal.Section>
        
        <Modal.Section>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
              <Button onClick={() => setShowOptionSetBuilder(false)}>Close</Button>
              {saveMessage && (
                <div style={{ 
                  color: "#008060", 
                  fontWeight: "bold",
                  padding: "0.5rem 1rem",
                  background: "#f0f8ff",
                  borderRadius: "4px",
                  border: "1px solid #008060"
                }}>
                  ✅ {saveMessage}
                </div>
              )}
            </div>
            
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <Button 
                onClick={() => {
                  if (confirm("Are you sure you want to discard all changes?")) {
                    setShowOptionSetBuilder(false);
                    setCurrentOptionSet(null);
                  }
                }}
              >
                Discard
              </Button>
              <Button 
                primary 
                onClick={handleSaveOptionSet}
                loading={isSaving}
                disabled={!currentOptionSet?.options || currentOptionSet.options.length === 0}
              >
                {isSaving ? "Saving..." : "Save to Database"}
              </Button>
            </div>
          </div>
        </Modal.Section>
      </Modal>

      {/* Add Option Type Selection Modal */}
      <Modal
        open={showAddOptionModal}
        onClose={() => setShowAddOptionModal(false)}
        title="Add Option"
        large
      >
        <Modal.Section>
          <div style={{ display: "flex", gap: "2rem" }}>
            {/* Left sidebar with categories */}
            <div style={{ width: "200px", borderRight: "1px solid #e1e3e5", paddingRight: "1rem" }}>
              <div style={{ marginBottom: "1rem" }}>
                <TextField
                  placeholder="Enter option name"
                  value=""
                  onChange={() => {}}
                />
              </div>
              
              <div>
                <div style={{ 
                  padding: "0.5rem", 
                  background: "#e8f4fd", 
                  color: "#1976d2", 
                  borderRadius: "4px", 
                  marginBottom: "0.5rem",
                  cursor: "pointer"
                }}>
                  Most popular
                </div>
                <div style={{ padding: "0.5rem", cursor: "pointer", marginBottom: "0.5rem" }}>All</div>
                <div style={{ padding: "0.5rem", cursor: "pointer", marginBottom: "0.5rem" }}>Input</div>
                <div style={{ padding: "0.5rem", cursor: "pointer", marginBottom: "0.5rem" }}>Single selection</div>
                <div style={{ padding: "0.5rem", cursor: "pointer", marginBottom: "0.5rem" }}>Multiple selections</div>
                <div style={{ padding: "0.5rem", cursor: "pointer", marginBottom: "0.5rem" }}>Static data</div>
              </div>
            </div>

            {/* Right content area with option types */}
            <div style={{ flex: 1 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "1rem" }}>
                {optionTypes.map((category) => (
                  <div key={category.category}>
                    <Text variant="headingSm" as="h4" style={{ marginBottom: "1rem" }}>{category.category}</Text>
                    {category.types.map((type) => (
                      <div
                        key={type.id}
                        onClick={() => handleSelectOptionType(type.id)}
                        style={{
                          border: "1px solid #e1e3e5",
                          borderRadius: "8px",
                          padding: "1rem",
                          marginBottom: "0.5rem",
                          cursor: "pointer",
                          transition: "all 0.2s ease",
                          background: "white"
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = "#008060";
                          e.currentTarget.style.boxShadow = "0 2px 4px rgba(0,0,0,0.1)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = "#e1e3e5";
                          e.currentTarget.style.boxShadow = "none";
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
                          <span style={{ fontSize: "1.2rem" }}>{type.icon}</span>
                          <Text variant="bodyMd" as="p" fontWeight="semibold">{type.name}</Text>
                          {type.id === "file_upload" && (
                            <span style={{ 
                              background: "#4caf50", 
                              color: "white", 
                              padding: "0.1rem 0.3rem", 
                              borderRadius: "3px", 
                              fontSize: "0.7rem" 
                            }}>
                              FREE
                            </span>
                          )}
                        </div>
                        <p style={{ fontSize: "0.8rem", color: "#6d7175" }}>{type.description}</p>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Modal.Section>
        
        <Modal.Section>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <Text variant="bodyMd" as="p">Total: 0 option(s)</Text>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <Button onClick={() => setShowAddOptionModal(false)}>Close</Button>
              <Button primary disabled>Select</Button>
            </div>
          </div>
        </Modal.Section>
      </Modal>

      {/* Option Configuration Modal */}
      <Modal
        open={showOptionConfigModal}
        onClose={handleCloseOptionConfigModal}
        title={editingOption ? `Edit ${editingOption.name}` : `Configure ${selectedOptionType ? optionTypes.flatMap(cat => cat.types).find(type => type.id === selectedOptionType)?.name : 'Option'}`}
        primaryAction={{
          content: editingOption ? "Update Option" : "Save Option",
          onAction: handleSaveOption,
          disabled: !newOption.name.trim(),
        }}
        secondaryActions={[
          {
            content: "Cancel",
            onAction: handleCancelOptionConfig,
          },
        ]}
      >
        <Modal.Section>
          <FormLayout>
            <TextField
              label="Option Name"
              value={newOption.name}
              onChange={(value) => setNewOption({ ...newOption, name: value })}
              placeholder="e.g., Size, Color, Custom Text"
              helpText="This is the label customers will see"
            />

            {/* Text Input Options */}
            {(selectedOptionType === "single_line_text" || selectedOptionType === "multi_line_text") && (
              <TextField
                label="Placeholder Text"
                value={newOption.placeholder}
                onChange={(value) => setNewOption({ ...newOption, placeholder: value })}
                placeholder="Enter placeholder text..."
                helpText="Text shown when the field is empty"
              />
            )}

          {/* Selection Options with Pricing and Image Upload */}
{(selectedOptionType === "dropdown" || selectedOptionType === "radio_buttons" || 
  selectedOptionType === "button" || selectedOptionType === "checkbox") && (
  <Card sectioned title="Option Values">
    <div style={{ marginBottom: "1rem" }}>
      
    </div>
    
    {newOption.values.map((value, index) => (
      <div key={index} style={{ 
        marginBottom: "1rem",
        padding: "1rem",
        border: "1px solid #e1e3e5",
        borderRadius: "8px",
        background: "#f9f9f9"
      }}>
        {/* Header row with option number and remove button */}
        <div style={{ 
          display: "flex", 
          justifyContent: "space-between", 
          alignItems: "center", 
          marginBottom: "1rem" 
        }}>
          <Text variant="bodySm" as="p" fontWeight="semibold">Option {index + 1}</Text>
          {newOption.values.length > 1 && (
            <Button
              size="slim"
              destructive
              onClick={() => removeOptionValue(index)}
            >
              🗑️ Remove
            </Button>
          )}
        </div>

        {/* Main content grid */}
        <div style={{ 
          display: "grid", 
          gridTemplateColumns: "80px 1fr 150px", 
          gap: "1rem", 
          alignItems: "start"
        }}>
          
          {/* FIRST: Enhanced Image Upload Section */}
{/* FIRST: Shopify Image Selection Only */}
          <div style={{ 
            display: "flex", 
            flexDirection: "column", 
            alignItems: "center"
          }}>
            <div style={{ position: "relative", marginBottom: "0.5rem" }}>
              {value.image || value.imageUrl ? (
                // Show selected image
                <div style={{ position: "relative", display: "inline-block" }}>
                  <img
                    src={value.image || value.imageUrl}
                    alt={`Option ${index + 1}`}
                    style={{
                      width: "50px",
                      height: "50px",
                      objectFit: "cover",
                      borderRadius: "8px",
                      border: "2px solid #e1e3e5",
                      background: "white"
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => removeValueImage(index)}
                    style={{
                      position: "absolute",
                      top: "-6px",
                      right: "-6px",
                      background: "#dc3545",
                      color: "white",
                      border: "none",
                      borderRadius: "50%",
                      width: "20px",
                      height: "20px",
                      fontSize: "12px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                      fontWeight: "bold"
                    }}
                  >
                    ×
                  </button>
                </div>
              ) : (
                // Show only Shopify Images Button
                <div
                  onClick={() => openImageGallery(index)}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "70px",
                    height: "70px",
                    background: "#f0f8ff",
                    borderRadius: "6px",
                    border: "2px dashed #b3d9ff",
                    transition: "all 0.2s",
                    color: "#0066cc",
                    cursor: "pointer"
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "#e6f3ff";
                    e.currentTarget.style.borderColor = "#0066cc";
                    e.currentTarget.style.transform = "scale(1.05)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "#f0f8ff";
                    e.currentTarget.style.borderColor = "#b3d9ff";
                    e.currentTarget.style.transform = "scale(1)";
                  }}
                >
                  <span style={{ fontSize: "24px" }}>🏪</span>
                  <span style={{ fontSize: "10px", textAlign: "center", lineHeight: "1", marginTop: "4px" }}>
                    Shopify
                  </span>
                </div>
              )}
            </div>
            
          </div>

          {/* SECOND: Label Input */}
          <div>
            <TextField
              label="Value"
              value={value.label}
              onChange={(val) => updateOptionValue(index, "label", val)}
              placeholder="e.g., Premium, Deluxe, Standard"
            />
          </div>

          {/* THIRD: Lead Time Input */}
          <div>
            <TextField
              label="Lead Time"
              type="number"
              suffix="days"
              min="0"
              step="1"
              value={value.leadTimeDays?.toString() || "0"}
              onChange={(val) => {
                const days = Math.max(0, parseInt(val) || 0);
                updateOptionValue(index, "leadTimeDays", days);
              }}
              placeholder="0"
            />
          </div>

          {/* Uncomment this section if you want to re-enable pricing */}
          {/* <div>
            <TextField
              label="Additional Cost"
              type="number"
              prefix="$"
              min="0"
              step="0.01"
              value={Math.abs(parseFloat(value.priceAdjustment?.toString() || "0")).toString()}
              onChange={(val) => {
                const amount = Math.abs(parseFloat(val) || 0);
                updateOptionValue(index, "priceAdjustment", amount);
              }}
              placeholder="0.00"
              helpText="Extra cost for this option"
            />
          </div> */}
        </div>
      </div>
    ))}
    
    <div style={{ textAlign: "center", marginTop: "1rem" }}>
      <Button onClick={addOptionValue} outline size="large">
        + Add Another Option
      </Button>
    </div>

    {/* Pricing Tips - Uncomment if pricing is re-enabled */}
    {/* <div style={{ 
      marginTop: "1rem",
      padding: "1rem",
      background: "#f0f8ff",
      borderRadius: "6px",
      border: "1px solid #b3d9ff"
    }}>
      <Text variant="bodySm" as="p" fontWeight="semibold" style={{ marginBottom: "0.5rem" }}>
        💰 Pricing Tips:
      </Text>
      <Text variant="bodyXs" as="p" color="subdued">
        • Enter the additional cost for premium options (e.g., 15.00 for +$15.00)<br/>
        • Leave as 0.00 for options with no extra cost<br/>
        • Only positive values are allowed - no discounts
      </Text>
    </div> */}
  </Card>
)}

{/* Color Swatch Options - unchanged from original */}
{selectedOptionType === "color_swatch" && (
  <Card sectioned title="Color Options">
    <div style={{ marginBottom: "1rem" }}>
      <Text variant="bodyMd" as="p">Add color swatches for customers to choose from:</Text>
    </div>
    
    {newOption.values.map((value, index) => (
      <div key={index} style={{ 
        display: "flex", 
        gap: "1rem", 
        alignItems: "end", 
        marginBottom: "1rem",
        padding: "1rem",
        border: "1px solid #e1e3e5",
        borderRadius: "8px"
      }}>
        <div style={{ flex: 1 }}>
          <TextField
            label="Color Name"
            value={value.label}
            onChange={(val) => updateOptionValue(index, "label", val)}
            placeholder="e.g., Red, Blue, Green"
          />
        </div>
        <div style={{ width: "100px" }}>
          <TextField
            label="Color Code"
            value={value.color || "#000000"}
            onChange={(val) => updateOptionValue(index, "color", val)}
            placeholder="#FF0000"
          />
        </div>
        {newOption.values.length > 1 && (
          <Button
            destructive
            size="slim"
            onClick={() => removeOptionValue(index)}
          >
            Remove
          </Button>
        )}
      </div>
    ))}
    
    <Button onClick={addOptionValue} outline>
      + Add Another Color
    </Button>
  </Card>
)}

            {/* File Upload Options */}
            {selectedOptionType === "file_upload" && (
              <div>
                <TextField
                  label="Accepted File Types"
                  value={newOption.fileTypes || ""}
                  onChange={(value) => setNewOption({ ...newOption, fileTypes: value })}
                  placeholder="e.g., .jpg, .png, .pdf"
                  helpText="Leave empty to accept all file types"
                />
                <div style={{ marginTop: "1rem" }}>
                  <TextField
                    label="Maximum File Size (MB)"
                    type="number"
                    value={newOption.maxFileSize?.toString() || "10"}
                    onChange={(value) => setNewOption({ ...newOption, maxFileSize: parseFloat(value) || 10 })}
                    helpText="Maximum file size allowed"
                  />
                </div>
              </div>
            )}

            <Checkbox
              label="Make this option required"
              checked={newOption.required}
              onChange={(checked) => setNewOption({ ...newOption, required: checked })}
              helpText="Customers must fill this option before adding to cart"
            />

            {/* Dependencies Section - Only show if there are existing options */}
            {currentOptionSet?.options && currentOptionSet.options.length > 0 && (
              <Card sectioned title="Dependencies (Optional)">
                <div style={{ marginBottom: "1rem" }}>
                  <Text variant="bodyMd" as="p">
                    Make this option depend on other options. For example: Show "Red" color only when "Size" is "Small".
                  </Text>
                </div>

                {/* Current Dependencies */}
                {newOption.dependencies && newOption.dependencies.length > 0 && (
                  <div style={{ marginBottom: "1rem" }}>
                    <Text variant="bodySm" as="p" fontWeight="semibold" style={{ marginBottom: "0.5rem" }}>
                      Current Dependencies:
                    </Text>
                    {newOption.dependencies.map((dep: any, index: number) => {
                      const parentOption = currentOptionSet.options.find((opt: any) => opt.id === dep.parentOptionId);
                      const parentValue = parentOption?.values?.find((val: any) => (val.id || val.label) === dep.parentValueId);
                      
                      return (
                        <div key={index} style={{ 
                          display: "flex", 
                          justifyContent: "space-between", 
                          alignItems: "center",
                          padding: "0.5rem 1rem",
                          background: "#f0f8ff",
                          borderRadius: "4px",
                          marginBottom: "0.5rem"
                        }}>
                          <Text variant="bodySm" as="p">
                            When "{parentOption?.name}" is "{parentValue?.label}", show only: <strong>{dep.targetValues?.join(', ') || 'selected values'}</strong>
                          </Text>
                          <Button 
                            size="slim" 
                            destructive 
                            onClick={() => handleRemoveDependency(index)}
                          >
                            Remove
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Dependencies Section */}
                    <div style={{ 
                    padding: "1rem", 
                    border: "1px solid #e1e3e5", 
                    borderRadius: "8px",
                    background: "#f0f8ff"
                    }}>
                    <Text variant="bodyMd" as="p" fontWeight="semibold" style={{ marginBottom: "0.5rem" }}>
                        💡 Dependencies
                    </Text>
                    <Text variant="bodySm" as="p">
                        To add dependencies between options, save this option first, then use the "Manage Dependencies" button in the main option set builder.
                    </Text>
                    </div>

                {/* Example Section */}
                <div style={{ 
                  marginTop: "1rem",
                  padding: "1rem", 
                  background: "#f0f8ff", 
                  borderRadius: "8px",
                  border: "1px solid #b3d9ff"
                }}>
                  <Text variant="bodySm" as="p" fontWeight="semibold" style={{ marginBottom: "0.5rem" }}>
                    💡 Example: Size and Color Dependency
                  </Text>
                  <Text variant="bodyXs" as="p" color="subdued">
                    1. Create a "Size" option with values: Small, Medium, Large<br/>
                    2. Create a "Color" option with values: Red, Blue, Green<br/>
                    3. Add dependency: When "Size" is "Small", then SHOW "Red" in Color option<br/>
                    4. Result: Red color will only be visible when Small size is selected
                  </Text>
                </div>
              </Card>
            )}

            {/* Option Preview */}
            <Card sectioned title="Preview">
              <div style={{ padding: "1rem", background: "#f8f9fa", borderRadius: "4px" }}>
                <Text variant="bodyMd" as="p" fontWeight="semibold">
                  {newOption.name || "Option Name"} {newOption.required && <span style={{ color: "red" }}>*</span>}
                </Text>
                
                {selectedOptionType === "single_line_text" && (
                  <div style={{ marginTop: "0.5rem" }}>
                    <input 
                      style={{ 
                        width: "100%", 
                        padding: "0.5rem", 
                        border: "1px solid #ccc", 
                        borderRadius: "4px" 
                      }}
                      placeholder={newOption.placeholder || "Enter text..."}
                      disabled
                    />
                  </div>
                )}
                
                {selectedOptionType === "dropdown" && (
                  <div style={{ marginTop: "0.5rem" }}>
                    <select style={{ 
                      width: "100%", 
                      padding: "0.5rem", 
                      border: "1px solid #ccc", 
                      borderRadius: "4px" 
                    }} disabled>
                      <option>Choose an option...</option>
                      {newOption.values.filter(v => v.label).map((value, index) => (
                        <option key={index}>{value.label}</option>
                      ))}
                    </select>
                  </div>
                )}
                
                {selectedOptionType === "radio_buttons" && (
                  <div style={{ marginTop: "0.5rem" }}>
                    {newOption.values.filter(v => v.label).map((value, index) => (
                      <div key={index} style={{ 
                        marginBottom: "0.5rem",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "0.5rem",
                        border: "1px solid #e1e3e5",
                        borderRadius: "4px",
                        background: "white"
                      }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          <input type="radio" name="preview" disabled />
                          {value.imageUrl && (
                            <img 
                              src={value.imageUrl} 
                              alt={value.label}
                              style={{ 
                                width: "30px", 
                                height: "30px", 
                                objectFit: "cover", 
                                borderRadius: "4px",
                                border: "1px solid #ddd"
                              }}
                            />
                          )}
                          <label>{value.label}</label>
                        </div>
                        
                        {/* Positive price display only */}
                        {/* 
                        {value.priceAdjustment > 0 && (
                          <div style={{ 
                            fontSize: "0.8rem",
                            fontWeight: "bold",
                            color: "#ff6d00",
                            background: "#fff3e0",
                            padding: "2px 6px",
                            borderRadius: "3px"
                          }}>
                            +${Math.abs(value.priceAdjustment).toFixed(2)}
                          </div>
                        )}
                        
                        {value.priceAdjustment === 0 && (
                          <div style={{ 
                            fontSize: "0.8rem",
                            color: "#4caf50",
                            background: "#e8f5e8",
                            padding: "2px 6px",
                            borderRadius: "3px"
                          }}>
                            Free
                          </div>
                        )}*/}
                         {/* Lead time display */}
                        {value.leadTimeDays > 0 && (
                          <div style={{ 
                            fontSize: "0.8rem",
                            fontWeight: "bold",
                            color: "#1976d2",
                            background: "#e3f2fd",
                            padding: "2px 6px",
                            borderRadius: "3px"
                          }}>
                            +{value.leadTimeDays} day{value.leadTimeDays !== 1 ? 's' : ''}
                          </div>
                        )}
                        
                        {value.leadTimeDays === 0 && (
                          <div style={{ 
                            fontSize: "0.8rem",
                            color: "#4caf50",
                            background: "#e8f5e8",
                            padding: "2px 6px",
                            borderRadius: "3px"
                          }}>
                            Standard
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </FormLayout>
        </Modal.Section>
      </Modal>

      {/* Product Selection Modal */}
      <Modal
        open={showProductSelectionModal}
        onClose={() => {
          setShowProductSelectionModal(false);
          setSelectedProducts([]);
          setSavedOptionSetId(null);
        }}
        title="Assign Option Set to Products"
        primaryAction={{
          content: `Assign to ${selectedProducts.length} Product${selectedProducts.length !== 1 ? 's' : ''}`,
          onAction: handleAssignProducts,
          loading: isAssigningProducts,
          disabled: selectedProducts.length === 0,
        }}
        secondaryActions={[
          {
            content: "Skip for Now",
            onAction: () => {
              setShowProductSelectionModal(false);
              setSelectedProducts([]);
              setSavedOptionSetId(null);
              window.location.reload();
            },
          },
        ]}
        large
      >
        <Modal.Section>
          <div style={{ marginBottom: "1rem" }}>
            <Text variant="bodyMd" as="p">
              Select the products you want to assign this option set to. You can assign it to multiple products at once.
            </Text>
          </div>

          {isLoadingProducts ? (
            <div style={{ textAlign: "center", padding: "2rem" }}>
              <Text variant="bodyMd" as="p">Loading products...</Text>
            </div>
          ) : (
            <>
              {/* Select All / Deselect All */}
              <div style={{ 
                display: "flex", 
                justifyContent: "space-between", 
                alignItems: "center", 
                marginBottom: "1rem",
                padding: "1rem",
                background: "#f6f6f7",
                borderRadius: "8px"
              }}>
                <Text variant="bodyMd" as="p" fontWeight="semibold">
                  {availableProducts.length} products available
                </Text>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <Button 
                    size="slim" 
                    onClick={() => setSelectedProducts(availableProducts.map((p: any) => p.id))}
                    disabled={selectedProducts.length === availableProducts.length}
                  >
                    Select All
                  </Button>
                  <Button 
                    size="slim" 
                    onClick={() => setSelectedProducts([])}
                    disabled={selectedProducts.length === 0}
                  >
                    Deselect All
                  </Button>
                </div>
              </div>

              {/* Product Grid */}
              <div style={{ 
                display: "grid", 
                gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", 
                gap: "1rem",
                maxHeight: "60vh",
                overflowY: "auto",
                padding: "0.5rem"
              }}>
                {availableProducts.map((product: any) => {
                  const isSelected = selectedProducts.includes(product.id);
                  
                  return (
                    <div
                      key={product.id}
                      onClick={() => {
                        if (isSelected) {
                          setSelectedProducts(selectedProducts.filter(id => id !== product.id));
                        } else {
                          setSelectedProducts([...selectedProducts, product.id]);
                        }
                      }}
                      style={{
                        border: `2px solid ${isSelected ? "#008060" : "#e1e3e5"}`,
                        borderRadius: "8px",
                        padding: "1rem",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                        background: isSelected ? "#f0f8ff" : "white",
                        position: "relative"
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.borderColor = "#008060";
                          e.currentTarget.style.boxShadow = "0 2px 4px rgba(0,0,0,0.1)";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.borderColor = "#e1e3e5";
                          e.currentTarget.style.boxShadow = "none";
                        }
                      }}
                    >
                      {/* Selection Indicator */}
                      {isSelected && (
                        <div style={{
                          position: "absolute",
                          top: "0.5rem",
                          right: "0.5rem",
                          background: "#008060",
                          color: "white",
                          borderRadius: "50%",
                          width: "24px",
                          height: "24px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "1rem",
                          fontWeight: "bold"
                        }}>
                          ✓
                        </div>
                      )}

                      {/* Product Image */}
                      <div style={{ 
                        width: "100%", 
                        height: "120px", 
                        backgroundColor: "#f6f6f7",
                        borderRadius: "6px",
                        marginBottom: "0.75rem",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden"
                      }}>
                        {product.image ? (
                          <img 
                            src={product.image} 
                            alt={product.title}
                            style={{ 
                              width: "100%", 
                              height: "100%", 
                              objectFit: "cover" 
                            }}
                          />
                        ) : (
                          <div style={{ 
                            fontSize: "2rem", 
                            color: "#c9cccf" 
                          }}>
                            📦
                          </div>
                        )}
                      </div>

                      {/* Product Info */}
                      <div>
                        <Text variant="bodyMd" as="p" fontWeight="semibold" style={{ 
                          marginBottom: "0.25rem",
                          fontSize: "0.9rem",
                          lineHeight: "1.3"
                        }}>
                          {product.title}
                        </Text>
                        
                        <div style={{ 
                          display: "flex", 
                          justifyContent: "space-between", 
                          alignItems: "center",
                          marginTop: "0.5rem"
                        }}>
                          <Text variant="bodySm" as="p" color="subdued">
                            ${product.price}
                          </Text>
                          <div style={{
                            padding: "0.2rem 0.5rem",
                            borderRadius: "4px",
                            fontSize: "0.7rem",
                            fontWeight: "500",
                            background: product.status === "ACTIVE" ? "#e8f5e8" : "#f6f6f7",
                            color: product.status === "ACTIVE" ? "#2d5a2d" : "#6d7175"
                          }}>
                            {product.status === "ACTIVE" ? "Active" : "Draft"}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {availableProducts.length === 0 && (
                <div style={{ 
                  textAlign: "center", 
                  padding: "3rem 2rem",
                  background: "#f6f6f7",
                  borderRadius: "8px"
                }}>
                  <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>📦</div>
                  <Text variant="headingMd" as="h3" style={{ marginBottom: "0.5rem" }}>
                    No Products Found
                  </Text>
                  <Text variant="bodyMd" as="p" color="subdued">
                    You don't have any products in your store yet. 
                    <Link to="/admin/products/new" target="_blank" style={{ color: "#008060", textDecoration: "underline" }}>
                      Create your first product
                    </Link> to get started.
                  </Text>
                </div>
              )}
            </>
          )}
        </Modal.Section>

        {/* Selected Products Summary */}
        {selectedProducts.length > 0 && (
          <Modal.Section>
            <div style={{ 
              background: "#e8f5e8",
              border: "1px solid #008060",
              borderRadius: "8px",
              padding: "1rem"
            }}>
              <Text variant="bodyMd" as="p" fontWeight="semibold" style={{ marginBottom: "0.5rem" }}>
                Selected Products ({selectedProducts.length}):
              </Text>
              <div style={{ 
                display: "flex", 
                flexWrap: "wrap", 
                gap: "0.5rem",
                maxHeight: "100px",
                overflowY: "auto"
              }}>
                {selectedProducts.map(productId => {
                  const product = availableProducts.find((p: any) => p.id === productId);
                  return product ? (
                    <div key={productId} style={{
                      background: "white",
                      padding: "0.25rem 0.5rem",
                      borderRadius: "4px",
                      fontSize: "0.8rem",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.25rem"
                    }}>
                      {product.title}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedProducts(selectedProducts.filter(id => id !== productId));
                        }}
                        style={{
                          background: "none",
                          border: "none",
                          color: "#666",
                          cursor: "pointer",
                          fontSize: "0.8rem",
                          padding: "0 0.2rem"
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ) : null;
                })}
              </div>
            </div>
          </Modal.Section>
        )}
      </Modal>

      {/* Assigned Products Modal */}
      <Modal
        open={showAssignedProductsModal}
        onClose={() => {
          setShowAssignedProductsModal(false);
          setAssignedProducts([]);
          setSelectedOptionSetForView(null);
        }}
        title={`Products using "${selectedOptionSetForView?.name}"`}
        large
      >
        <Modal.Section>
          {assignedProducts.length === 0 ? (
            <div style={{ 
              textAlign: "center", 
              padding: "3rem 2rem",
              background: "#f6f6f7",
              borderRadius: "8px"
            }}>
              <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>📦</div>
              <Text variant="headingMd" as="h3" style={{ marginBottom: "0.5rem" }}>
                No Products Assigned
              </Text>
              <Text variant="bodyMd" as="p" color="subdued" style={{ marginBottom: "1rem" }}>
                This option set hasn't been assigned to any products yet.
              </Text>
              <Button 
                primary
                onClick={() => {
                  setShowAssignedProductsModal(false);
                  setSavedOptionSetId(selectedOptionSetForView?.id);
                  setShowProductSelectionModal(true);
                  fetchProducts();
                }}
              >
                Assign to Products
              </Button>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: "1rem" }}>
                <Text variant="bodyMd" as="p">
                  This option set is currently assigned to {assignedProducts.length} product{assignedProducts.length !== 1 ? 's' : ''}:
                </Text>
              </div>

              <div style={{ 
                display: "grid", 
                gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", 
                gap: "1rem",
                maxHeight: "60vh",
                overflowY: "auto"
              }}>
                {assignedProducts.map((product: any) => (
                  <div
                    key={product.id}
                    style={{
                      border: "1px solid #e1e3e5",
                      borderRadius: "8px",
                      padding: "1rem",
                      background: "white",
                      position: "relative"
                    }}
                  >
                    {/* Product Image */}
                    <div style={{ 
                      width: "100%", 
                      height: "120px", 
                      backgroundColor: "#f6f6f7",
                      borderRadius: "6px",
                      marginBottom: "0.75rem",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden"
                    }}>
                      {product.featuredImage?.url ? (
                        <img 
                          src={product.featuredImage.url} 
                          alt={product.title}
                          style={{ 
                            width: "100%", 
                            height: "100%", 
                            objectFit: "cover" 
                          }}
                        />
                      ) : (
                        <div style={{ 
                          fontSize: "2rem", 
                          color: "#c9cccf" 
                        }}>
                          📦
                        </div>
                      )}
                    </div>

                    {/* Product Info */}
                    <div>
                      <Text variant="bodyMd" as="p" fontWeight="semibold" style={{ 
                        marginBottom: "0.25rem",
                        fontSize: "0.9rem",
                        lineHeight: "1.3"
                      }}>
                        {product.title}
                      </Text>
                      
                      <div style={{ 
                        display: "flex", 
                        justifyContent: "space-between", 
                        alignItems: "center",
                        marginTop: "0.5rem"
                      }}>
                        <div style={{
                          padding: "0.2rem 0.5rem",
                          borderRadius: "4px",
                          fontSize: "0.7rem",
                          fontWeight: "500",
                          background: product.status === "ACTIVE" ? "#e8f5e8" : "#f6f6f7",
                          color: product.status === "ACTIVE" ? "#2d5a2d" : "#6d7175"
                        }}>
                          {product.status === "ACTIVE" ? "Active" : "Draft"}
                        </div>
                        
                        <Button
                          size="slim"
                          destructive
                          onClick={() => handleUnassignProduct(selectedOptionSetForView?.id, product.id)}
                        >
                          Unassign
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </Modal.Section>

        <Modal.Section>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Text variant="bodySm" as="p" color="subdued">
              Option Set ID: {selectedOptionSetForView?.id}
            </Text>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <Button
                onClick={() => {
                  setShowAssignedProductsModal(false);
                  setSavedOptionSetId(selectedOptionSetForView?.id);
                  setShowProductSelectionModal(true);
                  fetchProducts();
                }}
              >
                Assign to More Products
              </Button>
              <Button 
                onClick={() => {
                  setShowAssignedProductsModal(false);
                  setAssignedProducts([]);
                  setSelectedOptionSetForView(null);
                }}
              >
                Close
              </Button>
            </div>
          </div>
        </Modal.Section>
      </Modal>
       {/* NEW: Shopify Image Gallery Modal */}
<Modal
  open={showImageGalleryModal}
  onClose={() => {
    setShowImageGalleryModal(false);
    setSelectedImageForValue({ optionIndex: -1, valueIndex: -1 });
  }}
  title="Select Image from Shopify"
  large
>
  <Modal.Section>
    {/* Search Bar */}
    <div style={{ marginBottom: "1rem" }}>
      <TextField
        placeholder="Search images..."
        value={imageSearchQuery}
        onChange={setImageSearchQuery}
        prefix="🔍"
      />
    </div>
    {isLoadingImages ? (
      <div style={{ textAlign: "center", padding: "3rem" }}>
        <Text variant="bodyMd" as="p">Loading images...</Text>
      </div>
    ) : (
      <>
        {shopifyImages.length === 0 ? (
          <div style={{ 
            textAlign: "center", 
            padding: "3rem 2rem",
            background: "#f6f6f7",
            borderRadius: "8px"
          }}>
            <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>🖼️</div>
            <Text variant="headingMd" as="h3" style={{ marginBottom: "0.5rem" }}>
              No Images Found
            </Text>
            <Text variant="bodyMd" as="p" color="subdued">
              Upload some images to your Shopify store first, then they'll appear here.
            </Text>
          </div>
        ) : (
          <>
            {/* Image Count */}
            <div style={{ 
              marginBottom: "1rem",
              padding: "0.5rem 1rem",
              background: "#f6f6f7",
              borderRadius: "6px"
            }}>
              <Text variant="bodySm" as="p">
                {shopifyImages.filter((img: any) => 
                  !imageSearchQuery || 
                  img.altText?.toLowerCase().includes(imageSearchQuery.toLowerCase())
                ).length} images available
              </Text>
            </div>
            {/* Image Grid */}
<div style={{ 
  display: "grid", 
  gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", 
  gap: "1rem",
  maxHeight: "60vh",
  overflowY: "auto",
  padding: "0.5rem"
}}>
  {shopifyImages
    .filter((img: any) => 
      !imageSearchQuery || 
      img.altText?.toLowerCase().includes(imageSearchQuery.toLowerCase())
    )
    .map((image: any) => (
    <div
      key={image.id}
      onClick={() => handleShopifyImageSelect(image.url)} // FIXED: Moved comment outside JSX
      style={{
        border: "2px solid #e1e3e5",
        borderRadius: "8px",
        padding: "0.5rem",
        cursor: "pointer",
        transition: "all 0.2s ease",
        background: "white"
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = "#008060";
        e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.1)";
        e.currentTarget.style.transform = "scale(1.02)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = "#e1e3e5";
        e.currentTarget.style.boxShadow = "none";
        e.currentTarget.style.transform = "scale(1)";
      }}
    >
    <img
  src={image.url} // Using image.url as intended
  alt={image.altText || 'Shopify Image'}
  style={{
    width: "100%",
    height: "100px",
    objectFit: "cover",
    borderRadius: "4px"
  }}
/>
    </div>
  ))}
</div>
          </>
        )}
      </>
    )}
  </Modal.Section>
  <Modal.Section>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <Text variant="bodySm" as="p" color="subdued">
        Click on any image to select it for your option value
      </Text>
      <Button 
        onClick={() => {
          setShowImageGalleryModal(false);
          setSelectedImageForValue({ optionIndex: -1, valueIndex: -1 });
        }}
      >
        Cancel
      </Button>
    </div>
  </Modal.Section>
</Modal>
      {/* Dependency Management Modal */}
        <DependencyManagementModal />
    </Page>
  );
}