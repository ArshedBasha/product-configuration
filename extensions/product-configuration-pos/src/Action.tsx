// src/Action-fixed.tsx - Fixed dependency processing for SHOW_VALUES
import React, { useState, useEffect } from 'react';
import {
  Text,
  Screen,
  ScrollView,
  Navigator,
  reactExtension,
  useApi,
  Stack,
  Button,
} from '@shopify/ui-extensions-react/point-of-sale';

// Enhanced interfaces with dependencies
interface OptionValue {
  id: string;
  label: string;
  leadTimeDays: number;
}

interface ProductOption {
  id: string;
  name: string;
  type: string;
  required: boolean;
  placeholder?: string;
  values: OptionValue[];
}

interface OptionDependency {
  id: string;
  parentOptionId: string;
  parentValueId: string;
  childOptionId: string;
  action: 'SHOW' | 'HIDE' | 'REQUIRE' | 'UNREQUIRE' | 'SHOW_VALUES' | 'HIDE_VALUES';
  targetValues: string[];
}

interface OptionSelection {
  optionId: string;
  valueId?: string;
  customValue?: string;
}

interface OptionVisibilityState {
  isVisible: boolean;
  isRequired: boolean;
  availableValues: string[]; // Empty array means all values available
  filteredValues?: OptionValue[]; // Actually filtered values for display
}

const Modal = () => {
  const api = useApi<"pos.product-details.action.render">();
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [dependencies, setDependencies] = useState<OptionDependency[]>([]);
  const [selections, setSelections] = useState<OptionSelection[]>([]);
  const [optionVisibility, setOptionVisibility] = useState<Record<string, OptionVisibilityState>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [currentView, setCurrentView] = useState<'main' | 'options' | 'adding'>('main');
  const [isProcessing, setIsProcessing] = useState(false);

  // HELPER: Extract numeric ID from Shopify GID
  const extractNumericId = (shopifyId: string): string => {
    if (!shopifyId) return '';
    
    if (/^\d+$/.test(shopifyId)) {
      return shopifyId;
    }
    
    if (shopifyId.includes('/')) {
      const parts = shopifyId.split('/');
      const numericPart = parts.pop();
      if (numericPart && /^\d+$/.test(numericPart)) {
        return numericPart;
      }
    }
    
    return shopifyId;
  };

  // HELPER: Generate UUID for cart items
  const generateUUID = (): string => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  };

  // FIXED: Enhanced dependency processing with detailed logging
  const processDependencies = (currentSelections: OptionSelection[]) => {
    console.log('🔄 === PROCESSING DEPENDENCIES ===');
    console.log('📊 Current selections:', currentSelections);
    console.log('📊 Available dependencies:', dependencies);
    
    // Initialize all options with their default state
    const newVisibility: Record<string, OptionVisibilityState> = {};
    options.forEach(option => {
      newVisibility[option.id] = {
        isVisible: true,
        isRequired: option.required,
        availableValues: [], // Empty means all values available
        filteredValues: option.values // Start with all values
      };
    });

    console.log('📊 Initial visibility state:', newVisibility);

    // Apply each dependency rule
    dependencies.forEach((dep, index) => {
      console.log(`\n🔍 Processing dependency ${index + 1}:`, dep);
      
      const parentSelection = currentSelections.find(sel => sel.optionId === dep.parentOptionId);
      console.log('👆 Parent selection found:', parentSelection);
      
      // Check if this dependency is triggered
      const isDependencyTriggered = parentSelection?.valueId === dep.parentValueId;
      console.log('🎯 Dependency triggered?', isDependencyTriggered, `(${parentSelection?.valueId} === ${dep.parentValueId})`);
      
      if (!isDependencyTriggered) {
        console.log('⏭️ Skipping dependency - not triggered');
        return; // Skip this dependency
      }

      console.log('✅ APPLYING DEPENDENCY:', dep.action);

      // Apply the dependency action with enhanced logging
      const childOption = options.find(opt => opt.id === dep.childOptionId);
      console.log('👶 Child option found:', childOption?.name);

      switch (dep.action) {
        case 'SHOW':
          if (newVisibility[dep.childOptionId]) {
            newVisibility[dep.childOptionId].isVisible = true;
            console.log(`✅ SHOW: ${childOption?.name} is now visible`);
          }
          break;
          
        case 'HIDE':
          if (newVisibility[dep.childOptionId]) {
            newVisibility[dep.childOptionId].isVisible = false;
            console.log(`❌ HIDE: ${childOption?.name} is now hidden`);
          }
          break;
          
        case 'REQUIRE':
          if (newVisibility[dep.childOptionId]) {
            newVisibility[dep.childOptionId].isRequired = true;
            console.log(`⚠️ REQUIRE: ${childOption?.name} is now required`);
          }
          break;
          
        case 'UNREQUIRE':
          if (newVisibility[dep.childOptionId]) {
            newVisibility[dep.childOptionId].isRequired = false;
            console.log(`✅ UNREQUIRE: ${childOption?.name} is now optional`);
          }
          break;
          
        case 'SHOW_VALUES':
          console.log('🎯 SHOW_VALUES processing...');
          console.log('📋 Target values to show:', dep.targetValues);
          
          if (newVisibility[dep.childOptionId] && childOption && dep.targetValues.length > 0) {
            // Store the target value IDs
            newVisibility[dep.childOptionId].availableValues = dep.targetValues;
            
            // CRITICAL FIX: Filter the actual values for display
            const filteredValues = childOption.values.filter(value => {
              const shouldShow = dep.targetValues.includes(value.id) || dep.targetValues.includes(value.label);
              console.log(`  🔍 Value "${value.label}" (ID: ${value.id}) should show?`, shouldShow);
              return shouldShow;
            });
            
            newVisibility[dep.childOptionId].filteredValues = filteredValues;
            console.log(`✅ SHOW_VALUES: ${childOption.name} now shows ${filteredValues.length} values:`, filteredValues.map(v => v.label));
          }
          break;
          
        case 'HIDE_VALUES':
          console.log('🎯 HIDE_VALUES processing...');
          console.log('📋 Target values to hide:', dep.targetValues);
          
          if (newVisibility[dep.childOptionId] && childOption) {
            const allValues = childOption.values;
            const availableValues = allValues.filter(value => {
              const shouldHide = dep.targetValues.includes(value.id) || dep.targetValues.includes(value.label);
              console.log(`  🔍 Value "${value.label}" (ID: ${value.id}) should hide?`, shouldHide);
              return !shouldHide; // Keep values that should NOT be hidden
            });
            
            newVisibility[dep.childOptionId].availableValues = availableValues.map(v => v.id);
            newVisibility[dep.childOptionId].filteredValues = availableValues;
            console.log(`✅ HIDE_VALUES: ${childOption.name} now shows ${availableValues.length} values:`, availableValues.map(v => v.label));
          }
          break;
      }
    });

    console.log('📊 Final visibility state:', newVisibility);
    setOptionVisibility(newVisibility);

    // Clear selections for values that are no longer available
    const updatedSelections = currentSelections.map(selection => {
      const visibility = newVisibility[selection.optionId];
      
      if (!visibility?.isVisible) {
        console.log(`🧹 Clearing selection for hidden option: ${options.find(o => o.id === selection.optionId)?.name}`);
        return {
          ...selection,
          valueId: undefined,
          customValue: undefined
        };
      }
      
      // Check if selected value is still available
      if (selection.valueId && visibility.filteredValues) {
        const selectedValueStillAvailable = visibility.filteredValues.some(v => v.id === selection.valueId);
        if (!selectedValueStillAvailable) {
          console.log(`🧹 Clearing selection for unavailable value: ${selection.valueId}`);
          return {
            ...selection,
            valueId: undefined,
            customValue: undefined
          };
        }
      }
      
      return selection;
    });

    // Update selections if they changed
    if (JSON.stringify(updatedSelections) !== JSON.stringify(currentSelections)) {
      console.log('🔄 Updating selections due to dependency changes');
      setSelections(updatedSelections);
    }
    
    console.log('🔄 === DEPENDENCY PROCESSING COMPLETE ===\n');
  };

  // Enhanced selection update with dependency processing
  const updateSelection = (optionId: string, valueId?: string) => {
    console.log(`🎯 Selection update: ${optionId} = ${valueId}`);
    
    const newSelections = selections.map((sel) =>
      sel.optionId === optionId ? { ...sel, valueId, customValue: undefined } : sel
    );
    
    setSelections(newSelections);
    
    // Process dependencies after selection change
    setTimeout(() => processDependencies(newSelections), 100);
  };

  // Get variant ID with improved error handling
  const getVariantIdForCart = async (): Promise<string | null> => {
    const product = api.product;
    
    if (!product) {
      console.log('❌ No product available');
      return null;
    }

    const productId = extractNumericId(product.id);
    console.log('🔍 Getting variant for product:', productId);

    // Strategy 1: Check POS variants
    if (product.variants && product.variants.length > 0) {
      const availableVariant = product.variants.find(v => v.available) || product.variants[0];
      const variantId = extractNumericId(availableVariant.id);
      
      if (variantId !== productId && variantId) {
        console.log('✅ Found valid variant from POS API:', variantId);
        return variantId;
      }
    }

    // Strategy 2: Backend API lookup
    try {
      const url = `https://safely-casinos-benchmark-dead.trycloudflare.com/api/pos-variants?productId=${productId}&shopDomain=storetvr.myshopify.com`;
      
      const response = await fetch(url);

      if (response.ok) {
        const data = await response.json();

        if (data.success && data.variants?.length > 0) {
          const variant = data.variants.find((v: any) => v.available) || data.variants[0];
          return variant.id;
        }
      }
    } catch (error) {
      console.log('⚠️ Backend variant lookup failed:', error);
    }

    // Fallback to product ID
    return productId;
  };

  // Load options and dependencies
  const loadOptions = async () => {
    setIsLoading(true);

    try {
      const rawProductId = api.product?.id;
      if (!rawProductId) {
        throw new Error('No product ID available');
      }

      const numericProductId = extractNumericId(rawProductId);
      
      // Use the enhanced API endpoint that includes dependencies
      const url = `https://safely-casinos-benchmark-dead.trycloudflare.com/api/pos-options-enhanced?productId=${numericProductId}&shopDomain=storetvr.myshopify.com`;

      console.log('🔄 Loading options and dependencies from:', url);

      const response = await fetch(url);
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText.substring(0, 100)}`);
      }

      const data = await response.json();
      console.log('📊 API Response:', data);

      if (data.success && data.options.length > 0) {
        console.log('✅ Setting options:', data.options);
        console.log('✅ Setting dependencies:', data.dependencies || []);
        
        setOptions(data.options);
        setDependencies(data.dependencies || []);
        
        // Initialize selections
        const initialSelections = data.options.map((opt: ProductOption) => ({
          optionId: opt.id,
          valueId: undefined,
          customValue: undefined,
        }));
        
        setSelections(initialSelections);
        
        // IMPORTANT: Process initial dependencies AFTER state is set
        setTimeout(() => {
          console.log('🔄 Processing initial dependencies...');
          processDependencies(initialSelections);
        }, 200);
        
        setCurrentView('options');
        api.toast.show(`✅ Loaded ${data.options.length} options${data.dependencies?.length ? ` with ${data.dependencies.length} dependencies` : ''}`);
      } else {
        api.toast.show(data.error || 'ℹ️ No options configured for this product');
      }
    } catch (err: any) {
      console.error('❌ Load options error:', err);
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      api.toast.show(`❌ Load failed: ${errorMsg}`);
    }

    setIsLoading(false);
  };

  const goBackToMain = () => {
    setCurrentView('main');
    setOptions([]);
    setDependencies([]);
    setSelections([]);
    setOptionVisibility({});
    setIsProcessing(false);
  };

  // Enhanced validation with dependency-aware required fields
  const validateSelections = (): { isValid: boolean; errors: string[] } => {
    const errors: string[] = [];
    
    Object.entries(optionVisibility).forEach(([optionId, visibility]) => {
      if (!visibility.isVisible) return; // Skip hidden options
      
      const option = options.find(opt => opt.id === optionId);
      const selection = selections.find(sel => sel.optionId === optionId);
      
      if (visibility.isRequired && !selection?.valueId) {
        errors.push(`${option?.name || 'Unknown option'} is required`);
      }
    });
    
    return {
      isValid: errors.length === 0,
      errors
    };
  };

  // Enhanced cart addition with SINGLE MAXIMUM LEAD TIME property
// Enhanced cart addition with SINGLE MAXIMUM LEAD TIME property
const handleAddToCart = async () => {
  try {
    const validation = validateSelections();
    
    if (!validation.isValid) {
      api.toast.show(`❌ Please complete: ${validation.errors.join(', ')}`);
      return;
    }

    setIsProcessing(true);
    setCurrentView('adding');

    const variantId = await getVariantIdForCart();
    
    if (!variantId) {
      throw new Error('Could not determine variant ID for cart');
    }

    console.log('🛒 Adding to cart with variant ID:', variantId);

    // Create properties from visible selections
    const properties: Record<string, string> = {};
    
    // STEP 1: Add option selections (WITHOUT individual lead times)
    let maxLeadTime = 0;
    const leadTimeDetails: string[] = []; // Track which options contribute to lead time
    
    selections
      .filter((sel) => {
        const visibility = optionVisibility[sel.optionId];
        return visibility?.isVisible && sel.valueId;
      })
      .forEach((sel) => {
        const option = options.find((opt) => opt.id === sel.optionId);
        const visibility = optionVisibility[sel.optionId];
        
        // Find value in filtered values if available, otherwise in all values
        const searchValues = visibility?.filteredValues || option?.values || [];
        const value = searchValues.find((val) => val.id === sel.valueId);
        
        if (option && value) {
          // Add the option selection (no lead time here)
          properties[option.name] = value.label;
          
          // Track lead time for maximum calculation
          if (value.leadTimeDays > 0) {
            if (value.leadTimeDays > maxLeadTime) {
              maxLeadTime = value.leadTimeDays;
            }
            leadTimeDetails.push(`${option.name}: ${value.label} (+${value.leadTimeDays} days)`);
          }
        }
      });

    // STEP 2: Add SINGLE lead time property if any lead time exists
    if (maxLeadTime > 0) {
      properties['Lead Time'] = `${maxLeadTime} days`;
      
      console.log('⏰ Maximum lead time calculated:', maxLeadTime, 'days');
      console.log('📋 Lead time contributors:', leadTimeDetails);
    }

    // Add metadata
    properties['config_timestamp'] = new Date().toISOString();
    
    console.log('🏷️ Final properties to add:', properties);

    // Try cart addition
    try {
      const existingItems = api.cart.lineItems || [];
      await api.cart.bulkCartUpdate({
        lineItems: [
          ...existingItems,
          {
            uuid: generateUUID(),
            variantId: parseInt(variantId),
            quantity: 1,
            properties: Object.entries(properties).map(([key, value]) => ({ key, value }))
          }
        ]
      });
      
      api.toast.show(`✅ Added with ${maxLeadTime > 0 ? `${maxLeadTime} day lead time` : 'standard delivery'}!`);
      setTimeout(() => goBackToMain(), 2000);
      
    } catch (cartError: any) {
      console.log('❌ Bulk cart update failed, trying addLineItem:', cartError.message);
      
      const lineItemUUID = await api.cart.addLineItem(parseInt(variantId), 1);
      if (Object.keys(properties).length > 0) {
        await api.cart.addLineItemProperties(lineItemUUID, properties);
      }
      
      api.toast.show(`✅ Added (${maxLeadTime > 0 ? `${maxLeadTime} days` : 'standard delivery'}) - items may merge`);
      setTimeout(() => goBackToMain(), 2000);
    }
    
  } catch (error: any) {
    console.error('❌ Cart addition failed:', error);
    
    const message = error?.message || String(error);
    api.toast.show(`❌ Cart addition failed: ${message.substring(0, 50)}`);
    
    setCurrentView('options');
  } finally {
    setIsProcessing(false);
  }
};

  // Process dependencies when selections change
  useEffect(() => {
    if (options.length > 0 && dependencies.length > 0 && selections.length > 0) {
      console.log('🔄 useEffect triggered for dependency processing');
      processDependencies(selections);
    }
  }, [selections, options, dependencies]);

  if (!api.product?.id) {
    return null;
  }

  // ADDING TO CART VIEW
  if (currentView === 'adding') {
    const visibleSelections = selections.filter((sel) => {
      const visibility = optionVisibility[sel.optionId];
      return visibility?.isVisible && sel.valueId;
    });

    const configurationSummary = visibleSelections.map((sel) => {
      const option = options.find((opt) => opt.id === sel.optionId);
      const visibility = optionVisibility[sel.optionId];
      const searchValues = visibility?.filteredValues || option?.values || [];
      const value = searchValues.find((val) => val.id === sel.valueId);
      return { option: option?.name, value: value?.label };
    });

    return (
      <Navigator>
        <Screen name="ProductDetails" title="Adding to Cart">
          <Stack spacing="base" padding="base">
            <Stack spacing="tight" alignment="center">
              <Text emphasis="strong" size="large">
                🛒 Adding Configuration...
              </Text>
              <Text size="small" appearance="subdued">
                {isProcessing
                  ? 'Processing with dependencies...'
                  : 'Configuration added successfully!'}
              </Text>
            </Stack>

            <Stack spacing="tight" padding="base" background="surface">
              <Text emphasis="strong" size="small">
                Product: {api.product?.title}
              </Text>
            </Stack>

            {configurationSummary.length > 0 && (
              <Stack spacing="tight" padding="base" background="surface">
                <Text emphasis="strong" size="small">
                  Selected Configuration:
                </Text>
                {configurationSummary.map((item, index) => (
                  <Text key={index} size="small">
                    • {item.option}: {item.value}
                  </Text>
                ))}
              </Stack>
            )}

            {!isProcessing && (
              <Stack spacing="tight">
                <Text size="small" appearance="success" alignment="center">
                  ✅ Added with dependencies processed!
                </Text>
                <Stack direction="horizontal" spacing="tight">
                  <Button
                    title="← Configure Another"
                    onPress={() => {
                      const initialSelections = options.map((opt: ProductOption) => ({
                        optionId: opt.id,
                        valueId: undefined,
                        customValue: undefined,
                      }));
                      setSelections(initialSelections);
                      setTimeout(() => processDependencies(initialSelections), 100);
                      setCurrentView('options');
                    }}
                    kind="primary"
                  />
                  <Button
                    title="← Done"
                    onPress={goBackToMain}
                    kind="secondary"
                  />
                </Stack>
              </Stack>
            )}
          </Stack>
        </Screen>
      </Navigator>
    );
  }

  // OPTIONS VIEW with dependency support
  if (currentView === 'options' && options.length > 0) {
    const visibleOptions = options.filter(option => {
      const visibility = optionVisibility[option.id];
      return visibility?.isVisible !== false;
    });

    const requiredVisibleOptions = visibleOptions.filter(option => {
      const visibility = optionVisibility[option.id];
      return visibility?.isRequired;
    });

    const completedRequired = selections.filter((sel) => {
      const option = visibleOptions.find((opt) => opt.id === sel.optionId);
      const visibility = optionVisibility[sel.optionId];
      return option && visibility?.isRequired && sel.valueId;
    }).length;

    const progressPercentage = requiredVisibleOptions.length > 0
      ? Math.round((completedRequired / requiredVisibleOptions.length) * 100)
      : 100;

    return (
      <Navigator>
        <Screen name="ProductDetails" title="Customize Product">
          <ScrollView>
            <Stack spacing="base" padding="base">
              <Stack spacing="tight">
                <Stack direction="horizontal" spacing="tight" alignment="center">
                  <Button
                    title="← Back"
                    onPress={goBackToMain}
                    kind="secondary"
                    disabled={isProcessing}
                  />
                  <Stack spacing="none">
                    <Text emphasis="strong">Smart Dependencies - FIXED</Text>
                    <Text size="small" appearance="subdued">
                      Options adapt based on your choices
                    </Text>
                  </Stack>
                </Stack>
              </Stack>

              <Stack
                direction="horizontal"
                spacing="tight"
                alignment="center"
                padding="tight"
                background="surface"
              >
                <Text size="small">
                  Required: {completedRequired}/{requiredVisibleOptions.length}
                </Text>
                <Text size="small">
                  Visible: {visibleOptions.length}/{options.length}
                </Text>
                <Text
                  size="small"
                  appearance={progressPercentage === 100 ? 'success' : 'subdued'}
                >
                  ({progressPercentage}% complete)
                </Text>
              </Stack>

              <Stack spacing="base">
                {visibleOptions.map((option) => (
                  <FixedOptionRenderer
                    key={option.id}
                    option={option}
                    selection={selections.find((sel) => sel.optionId === option.id)}
                    visibility={optionVisibility[option.id]}
                    onSelectionChange={updateSelection}
                  />
                ))}
              </Stack>

              {selections.filter((sel) => {
                const visibility = optionVisibility[sel.optionId];
                return visibility?.isVisible && sel.valueId;
              }).length > 0 && (
                <Stack spacing="tight" padding="base" background="surface">
                  <Text emphasis="strong" size="small">
                    Current Configuration:
                  </Text>
                  {selections
                    .filter((sel) => {
                      const visibility = optionVisibility[sel.optionId];
                      return visibility?.isVisible && sel.valueId;
                    })
                    .map((sel) => {
                      const option = options.find((opt) => opt.id === sel.optionId);
                      const visibility = optionVisibility[sel.optionId];
                      const searchValues = visibility?.filteredValues || option?.values || [];
                      const value = searchValues.find((val) => val.id === sel.valueId);
                      return (
                        <Text key={sel.optionId} size="small">
                          • {option?.name}: {value?.label}
                          {value?.leadTimeDays && value.leadTimeDays > 0 && (
                            <Text size="small" appearance="subdued">
                              {' '}
                              (+{value.leadTimeDays} days)
                            </Text>
                          )}
                        </Text>
                      );
                    })}
                </Stack>
              )}

              <Stack spacing="tight">
                <Stack direction="horizontal" spacing="tight">
                  <Button
                    title="← Back"
                    onPress={goBackToMain}
                    kind="secondary"
                    disabled={isProcessing}
                  />
                  <Button
                    title="Clear All"
                    onPress={() => {
                      const initialSelections = options.map((opt) => ({
                        optionId: opt.id,
                        valueId: undefined,
                        customValue: undefined,
                      }));
                      setSelections(initialSelections);
                      setTimeout(() => processDependencies(initialSelections), 100);
                      api.toast.show('All selections cleared');
                    }}
                    kind="tertiary"
                    disabled={
                      isProcessing || selections.every((sel) => !sel.valueId)
                    }
                  />
                  <Button
                    title={isProcessing ? 'Adding...' : '🛒 Add This Config'}
                    onPress={handleAddToCart}
                    kind="primary"
                    disabled={isProcessing || completedRequired < requiredVisibleOptions.length}
                  />
                </Stack>

                <Text size="small" appearance="subdued" alignment="center">
                  {completedRequired < requiredVisibleOptions.length
                    ? 'Complete all required visible options to add to cart'
                    : 'Dependencies processed - ready to add to cart'}
                </Text>
              </Stack>
            </Stack>
          </ScrollView>
        </Screen>
      </Navigator>
    );
  }

  // MAIN VIEW
  return (
    <Navigator>
      <Screen name="ProductDetails" title="Product Details">
        <ScrollView>
          <Stack spacing="tight" padding="base">
            <Text>{`Product ID: ${api.product.id}`}</Text>
            <Button
              title={isLoading ? 'Loading Options...' : '🛠️ Customize Product - FIXED'}
              onPress={loadOptions}
              kind="primary"
              disabled={isLoading}
            />
            <Text size="small" appearance="subdued" alignment="center">
              Fixed SHOW_VALUES dependency processing
            </Text>
          </Stack>
        </ScrollView>
      </Screen>
    </Navigator>
  );
};

// FIXED option renderer with proper value filtering
interface FixedOptionRendererProps {
  option: ProductOption;
  selection?: OptionSelection;
  visibility?: OptionVisibilityState;
  onSelectionChange: (optionId: string, valueId?: string) => void;
}

function FixedOptionRenderer({
  option,
  selection,
  visibility,
  onSelectionChange,
}: FixedOptionRendererProps) {
  const hasValue = !!selection?.valueId;
  const isRequired = visibility?.isRequired || false;
  
  // CRITICAL FIX: Use filteredValues from visibility state
  const displayValues = visibility?.filteredValues || option.values;
  
  console.log(`🔍 Rendering option "${option.name}":`, {
    totalValues: option.values.length,
    filteredValues: displayValues.length,
    availableValueIds: visibility?.availableValues || [],
    values: displayValues.map(v => ({ id: v.id, label: v.label }))
  });
    
  const selectedValue = displayValues.find(
    (val) => val.id === selection?.valueId
  );

  return (
    <Stack
      spacing="tight"
      padding="base"
      background={hasValue ? 'surface' : undefined}
    >
      <Stack direction="horizontal" spacing="tight" alignment="center">
        <Text emphasis="strong">{option.name}</Text>
        {isRequired && <Text size="small" appearance="critical">*</Text>}
        {hasValue && <Text size="small" appearance="success">✓</Text>}
        {displayValues.length < option.values.length && (
          <Text size="small" appearance="subdued">
            (showing {displayValues.length}/{option.values.length})
          </Text>
        )}
      </Stack>

      {option.placeholder && (
        <Text size="small" appearance="subdued">
          {option.placeholder}
        </Text>
      )}

      {hasValue && selectedValue && (
        <Stack
          direction="horizontal"
          spacing="tight"
          alignment="center"
          padding="tight"
          background="subdued"
        >
          <Text size="small" emphasis="strong">
            Selected: {selectedValue.label}
          </Text>
          {selectedValue.leadTimeDays > 0 && (
            <Text size="small" appearance="subdued">
              (+{selectedValue.leadTimeDays} days)
            </Text>
          )}
        </Stack>
      )}

      <Stack spacing="tight">
        {displayValues.map((value) => {
          const isSelected = selection?.valueId === value.id;

          return (
            <Button
              key={value.id}
              title={`${value.label}${
                value.leadTimeDays > 0 ? ` (+${value.leadTimeDays} days)` : ''
              }`}
              onPress={() => {
                console.log(`🎯 Button pressed for value: ${value.label} (${value.id})`);
                if (isSelected) {
                  onSelectionChange(option.id, undefined);
                } else {
                  onSelectionChange(option.id, value.id);
                }
              }}
              kind={isSelected ? 'primary' : 'secondary'}
            />
          );
        })}
        
        {displayValues.length === 0 && (
          <Text size="small" appearance="subdued">
            No values available (check dependencies)
          </Text>
        )}
      </Stack>
    </Stack>
  );
}

export default reactExtension('pos.product-details.action.render', () => (
  <Modal />
));