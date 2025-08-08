// src/Block-enhanced.tsx - Enhanced block with dependency preview
import React, { useState, useEffect } from 'react';
import {
  useApi,
  reactExtension,
  Stack,
  Text,
  Badge,
  Divider
} from '@shopify/ui-extensions-react/point-of-sale';

interface ProductOption {
  id: string;
  name: string;
  type: string;
  required: boolean;
  values: OptionValue[];
}

interface OptionValue {
  id: string;
  label: string;
  leadTimeDays: number;
}

interface OptionDependency {
  id: string;
  parentOptionId: string;
  parentValueId: string;
  childOptionId: string;
  action: string;
  targetValues: string[];
}

interface OptionsData {
  options: ProductOption[];
  dependencies: OptionDependency[];
  hasRequiredOptions: boolean;
  hasDependencies: boolean;
}

export default reactExtension('pos.product-details.block.render', () => {
  return <EnhancedProductOptionsBlock />;
});

function EnhancedProductOptionsBlock() {
  const api = useApi();
  const [optionsData, setOptionsData] = useState<OptionsData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasOptions, setHasOptions] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadProductOptionsData();
  }, [api.product?.id]);

  const loadProductOptionsData = async () => {
    if (!api.product?.id) return;

    setIsLoading(true);
    setError(null);

    try {
      const productId = extractProductId(api.product.id);
      const shopDomain = 'storetvr.myshopify.com'; // You might want to get this dynamically
      
      // Use the enhanced API endpoint
      const url = `https://amber-attraction-workshop-bt.trycloudflare.com/api/pos-options-enhanced?productId=${productId}&shopDomain=${shopDomain}`;
      
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Shop-Domain': shopDomain,
        }
      });

      if (response.ok) {
        const data = await response.json();
        
        if (data.success && data.options?.length > 0) {
          const optionsData: OptionsData = {
            options: data.options,
            dependencies: data.dependencies || [],
            hasRequiredOptions: data.options.some((opt: ProductOption) => opt.required),
            hasDependencies: (data.dependencies || []).length > 0
          };
          
          setOptionsData(optionsData);
          setHasOptions(true);
        } else {
          setHasOptions(false);
          if (data.error) {
            setError(data.error);
          }
        }
      } else {
        setError(`API Error: ${response.status}`);
      }
    } catch (error) {
      console.error('Failed to load options data:', error);
      setError('Failed to load options');
    }

    setIsLoading(false);
  };

  const extractProductId = (shopifyGid: string): string => {
    if (!shopifyGid) return '';
    if (/^\d+$/.test(shopifyGid)) return shopifyGid;
    if (shopifyGid.includes('/')) {
      const parts = shopifyGid.split('/');
      const lastPart = parts.pop();
      if (lastPart && /^\d+$/.test(lastPart)) return lastPart;
    }
    return shopifyGid;
  };

  if (isLoading) {
    return (
      <Stack spacing="tight" padding="base">
        <Text appearance="subdued" size="small">Loading options...</Text>
      </Stack>
    );
  }

  if (error) {
    return (
      <Stack spacing="tight" padding="base">
        <Stack direction="horizontal" spacing="tight" alignment="center">
          <Text size="small" appearance="critical">⚠️ Options Error</Text>
          <Badge status="critical">Error</Badge>
        </Stack>
        <Text size="small" appearance="subdued">{error}</Text>
      </Stack>
    );
  }

  if (!hasOptions || !optionsData) {
    return null; // Don't show block if no options
  }

  const { options, dependencies, hasRequiredOptions, hasDependencies } = optionsData;
  const totalOptionsCount = options.reduce((sum, opt) => sum + (opt.values?.length || 0), 0);
  const dependencyCount = dependencies.length;

  // Analyze dependency complexity
  const dependencyActions = [...new Set(dependencies.map(d => d.action))];
  const hasComplexDependencies = dependencyActions.some(action => 
    ['SHOW_VALUES', 'HIDE_VALUES'].includes(action)
  );

  return (
    <Stack spacing="tight" padding="base">
      {/* Main header */}
      <Stack direction="horizontal" spacing="tight" alignment="center">
        <Text emphasis="strong" size="small">Smart Product Options</Text>
        <Badge status="info">{options.length}</Badge>
        {hasDependencies && (
          <Badge status="attention">Smart</Badge>
        )}
      </Stack>
     
      {/* Options summary */}
      <Stack spacing="extraTight">
        <Stack direction="horizontal" spacing="tight">
          <Text appearance="subdued" size="small">
            {totalOptionsCount} choices across {options.length} option{options.length !== 1 ? 's' : ''}
          </Text>
        </Stack>
       
        {hasRequiredOptions && (
          <Stack direction="horizontal" spacing="tight" alignment="center">
            <Text appearance="subdued" size="small">
              {options.filter(opt => opt.required).length} required field{options.filter(opt => opt.required).length !== 1 ? 's' : ''}
            </Text>
            <Badge status="critical">Required</Badge>
          </Stack>
        )}
        
        {/* Dependency information */}
        {hasDependencies && (
          <Stack direction="horizontal" spacing="tight" alignment="center">
            <Text appearance="subdued" size="small">
              {dependencyCount} smart rule{dependencyCount !== 1 ? 's' : ''} active
            </Text>
            <Badge status="info">
              {hasComplexDependencies ? 'Advanced' : 'Basic'}
            </Badge>
          </Stack>
        )}
      </Stack>

      <Divider />
     
      {/* Options preview */}
      <Stack spacing="extraTight">
        {options.slice(0, 3).map(option => {
          const dependentOptions = dependencies.filter(d => d.childOptionId === option.id);
          const controllingOptions = dependencies.filter(d => d.parentOptionId === option.id);
          
          return (
            <Stack key={option.id} direction="horizontal" spacing="tight" alignment="center">
              <Text size="small" appearance="subdued">
                • {option.name}
              </Text>
              
              {/* Status badges */}
              <Stack direction="horizontal" spacing="extraTight">
                {option.required && (
                  <Badge status="critical" size="small">*</Badge>
                )}
                
                {dependentOptions.length > 0 && (
                  <Badge status="info" size="small">
                    Conditional
                  </Badge>
                )}
                
                {controllingOptions.length > 0 && (
                  <Badge status="success" size="small">
                    Controls Others
                  </Badge>
                )}
              </Stack>
              
              <Text size="small" appearance="subdued">
                ({option.values?.length || 0} choice{(option.values?.length || 0) !== 1 ? 's' : ''})
              </Text>
            </Stack>
          );
        })}
       
        {options.length > 3 && (
          <Text size="small" appearance="subdued">
            ... and {options.length - 3} more option{options.length - 3 !== 1 ? 's' : ''}
          </Text>
        )}
      </Stack>

      {/* Dependency preview */}
      {hasDependencies && (
        <>
          <Divider />
          <Stack spacing="extraTight">
            <Text emphasis="strong" size="small">Smart Dependencies:</Text>
            
            {/* Show a few example dependencies */}
            {dependencies.slice(0, 2).map(dep => {
              const parentOption = options.find(opt => opt.id === dep.parentOptionId);
              const childOption = options.find(opt => opt.id === dep.childOptionId);
              
              if (!parentOption || !childOption) return null;
              
              const parentValue = parentOption.values.find(val => val.id === dep.parentValueId);
              const actionText = getActionDescription(dep.action);
              
              return (
                <Text key={dep.id} size="small" appearance="subdued">
                  • {parentOption.name} = "{parentValue?.label || 'Unknown'}" → {actionText} {childOption.name}
                </Text>
              );
            })}
            
            {dependencies.length > 2 && (
              <Text size="small" appearance="subdued">
                ... and {dependencies.length - 2} more rule{dependencies.length - 2 !== 1 ? 's' : ''}
              </Text>
            )}
          </Stack>
        </>
      )}

      {/* Feature highlights */}
      <Divider />
      <Stack spacing="extraTight">
        <Stack direction="horizontal" spacing="tight" alignment="center">
          <Text size="small" appearance="subdued">Features:</Text>
          
          <Stack direction="horizontal" spacing="extraTight">
            {hasRequiredOptions && (
              <Badge status="info" size="small">Validation</Badge>
            )}
            
            {hasDependencies && (
              <Badge status="success" size="small">Auto-Hide/Show</Badge>
            )}
            
            {options.some(opt => opt.values.some(val => val.leadTimeDays > 0)) && (
              <Badge status="attention" size="small">Lead Times</Badge>
            )}
            
            <Badge status="info" size="small">Properties</Badge>
          </Stack>
        </Stack>
      </Stack>
    </Stack>
  );
}

/**
 * Get human-readable description of dependency action
 */
function getActionDescription(action: string): string {
  const actionMap: Record<string, string> = {
    'SHOW': 'shows',
    'HIDE': 'hides',
    'REQUIRE': 'requires',
    'UNREQUIRE': 'makes optional',
    'SHOW_VALUES': 'filters values in',
    'HIDE_VALUES': 'hides values in'
  };
  
  return actionMap[action] || action.toLowerCase();
}