// src/Debug-comprehensive.tsx - Complete debugging solution
import React, { useState } from 'react';
import {
  useApi,
  reactExtension,
  Text,
  Stack,
  Button,
  ScrollView
} from '@shopify/ui-extensions-react/point-of-sale';

export default reactExtension('pos.product-details.block.render', () => {
  return <ComprehensivePOSDebug />;
});

function ComprehensivePOSDebug() {
  const api = useApi();
  const [debugResults, setDebugResults] = useState<any>(null);
  const [isDebugging, setIsDebugging] = useState(false);
  const [testResults, setTestResults] = useState<any[]>([]);

  const runComprehensiveDiagnostic = async () => {
    setIsDebugging(true);
    setDebugResults(null);
    
    try {
      const product = api.product;
      const cart = api.cart;
      const productId = product?.id ? extractProductId(product.id) : null;
      
      console.log('🔍 === COMPREHENSIVE POS DIAGNOSTIC START ===');
      
      const diagnostic = {
        timestamp: new Date().toISOString(),
        
        // 1. Environment Check
        environment: {
          hasApi: !!api,
          hasProduct: !!product,
          hasCart: !!cart,
          hasToast: !!api.toast,
          productId: productId,
          productTitle: product?.title,
          productVariants: product?.variants?.map(v => ({
            id: extractProductId(v.id),
            title: v.title,
            available: v.available,
            price: v.price
          })) || []
        },
        
        // 2. API Capabilities
        apiCapabilities: {
          cartMethods: cart ? Object.getOwnPropertyNames(cart) : [],
          cartLineItems: cart?.lineItems?.length || 0,
          canAddLineItem: typeof cart?.addLineItem === 'function',
          canBulkUpdate: typeof cart?.bulkCartUpdate === 'function',
          canAddProperties: typeof cart?.addLineItemProperties === 'function'
        },
        
        // 3. Network Tests
        networkTests: {
          basicApi: null as any,
          enhancedApi: null as any,
          variantsApi: null as any,
          debugApi: null as any
        },
        
        // 4. Options Analysis
        optionsAnalysis: {
          totalOptions: 0,
          totalDependencies: 0,
          requiredOptions: 0,
          complexDependencies: false,
          dependencyTypes: [] as string[]
        },
        
        // 5. Recommendations
        recommendations: [] as string[]
      };
      
      // Test basic API endpoint
      if (productId) {
        try {
          console.log('🧪 Testing basic API endpoint...');
          const basicUrl = `https://amber-attraction-workshop-bt.trycloudflare.com/api/pos-options?productId=${productId}&shopDomain=storetvr.myshopify.com`;
          const basicResponse = await fetch(basicUrl);
          const basicData = await basicResponse.json();
          
          diagnostic.networkTests.basicApi = {
            success: basicResponse.ok,
            status: basicResponse.status,
            hasOptions: basicData.options?.length > 0,
            optionCount: basicData.options?.length || 0,
            error: basicData.error,
            responseTime: performance.now()
          };
          
          console.log('✅ Basic API test result:', diagnostic.networkTests.basicApi);
        } catch (error: any) {
          diagnostic.networkTests.basicApi = {
            success: false,
            error: error.message
          };
        }
        
        // Test enhanced API endpoint
        try {
          console.log('🧪 Testing enhanced API endpoint...');
          const enhancedUrl = `https://amber-attraction-workshop-bt.trycloudflare.com/api/pos-options-enhanced?productId=${productId}&shopDomain=storetvr.myshopify.com`;
          const enhancedResponse = await fetch(enhancedUrl);
          const enhancedData = await enhancedResponse.json();
          
          diagnostic.networkTests.enhancedApi = {
            success: enhancedResponse.ok,
            status: enhancedResponse.status,
            hasOptions: enhancedData.options?.length > 0,
            optionCount: enhancedData.options?.length || 0,
            dependencyCount: enhancedData.dependencies?.length || 0,
            hasDependencies: (enhancedData.dependencies?.length || 0) > 0,
            error: enhancedData.error,
            responseTime: performance.now()
          };
          
          if (enhancedData.options?.length > 0) {
            diagnostic.optionsAnalysis.totalOptions = enhancedData.options.length;
            diagnostic.optionsAnalysis.requiredOptions = enhancedData.options.filter((opt: any) => opt.required).length;
          }
          
          if (enhancedData.dependencies?.length > 0) {
            diagnostic.optionsAnalysis.totalDependencies = enhancedData.dependencies.length;
            diagnostic.optionsAnalysis.dependencyTypes = [...new Set(enhancedData.dependencies.map((dep: any) => dep.action))];
            diagnostic.optionsAnalysis.complexDependencies = enhancedData.dependencies.some((dep: any) => 
              ['SHOW_VALUES', 'HIDE_VALUES'].includes(dep.action)
            );
          }
          
          console.log('✅ Enhanced API test result:', diagnostic.networkTests.enhancedApi);
        } catch (error: any) {
          diagnostic.networkTests.enhancedApi = {
            success: false,
            error: error.message
          };
        }
        
        // Test variants API
        try {
          console.log('🧪 Testing variants API endpoint...');
          const variantsUrl = `https://amber-attraction-workshop-bt.trycloudflare.com/api/pos-variants?productId=${productId}&shopDomain=storetvr.myshopify.com`;
          const variantsResponse = await fetch(variantsUrl);
          const variantsData = await variantsResponse.json();
          
          diagnostic.networkTests.variantsApi = {
            success: variantsResponse.ok,
            status: variantsResponse.status,
            hasVariants: variantsData.variants?.length > 0,
            variantCount: variantsData.variants?.length || 0,
            suggestedVariantId: variantsData.variants?.[0]?.id,
            source: variantsData.source,
            error: variantsData.error,
            responseTime: performance.now()
          };
          
          console.log('✅ Variants API test result:', diagnostic.networkTests.variantsApi);
        } catch (error: any) {
          diagnostic.networkTests.variantsApi = {
            success: false,
            error: error.message
          };
        }
        
        // Test debug API
        try {
          console.log('🧪 Testing debug API endpoint...');
          const debugUrl = `https://amber-attraction-workshop-bt.trycloudflare.com/api/pos-debug?productId=${productId}&shopDomain=storetvr.myshopify.com`;
          const debugResponse = await fetch(debugUrl);
          const debugData = await debugResponse.json();
          
          diagnostic.networkTests.debugApi = {
            success: debugResponse.ok,
            status: debugResponse.status,
            shopFound: debugData.debug?.shopFound,
            assignmentsFound: debugData.debug?.matchingAssignmentsCount > 0,
            totalAssignments: debugData.debug?.totalAssignments,
            error: debugData.error,
            responseTime: performance.now()
          };
          
          console.log('✅ Debug API test result:', diagnostic.networkTests.debugApi);
        } catch (error: any) {
          diagnostic.networkTests.debugApi = {
            success: false,
            error: error.message
          };
        }
      }
      
      // Generate recommendations
      diagnostic.recommendations = generateRecommendations(diagnostic);
      
      setDebugResults(diagnostic);
      console.log('🔍 === COMPREHENSIVE DIAGNOSTIC COMPLETE ===');
      console.log('📊 Full results:', diagnostic);
      
    } catch (error: any) {
      setDebugResults({
        error: error.message,
        stack: error.stack,
        timestamp: new Date().toISOString()
      });
    }
    
    setIsDebugging(false);
  };

  const testCartOperations = async () => {
    console.log('🛒 === COMPREHENSIVE CART TESTING ===');
    
    const results: any[] = [];
    const product = api.product;
    
    if (!product?.id) {
      api.toast.show('❌ No product available for cart testing');
      return;
    }

    const productId = extractProductId(product.id);
    
    // Test scenarios
    const testCases = [
      {
        name: 'Minimal Cart Item (Product ID)',
        test: async () => {
          await api.cart.addLineItem(parseInt(productId), 1);
        }
      },
      {
        name: 'Minimal Cart Item (First Variant)',
        test: async () => {
          const variantId = product.variants?.[0]?.id ? extractProductId(product.variants[0].id) : productId;
          await api.cart.addLineItem(parseInt(variantId), 1);
        }
      },
      {
        name: 'Bulk Update - Single Item',
        test: async () => {
          await api.cart.bulkCartUpdate({
            lineItems: [{
              variantId: parseInt(productId),
              quantity: 1
            }]
          });
        }
      },
      {
        name: 'Bulk Update - With UUID',
        test: async () => {
          await api.cart.bulkCartUpdate({
            lineItems: [{
              uuid: generateUUID(),
              variantId: parseInt(productId),
              quantity: 1
            }]
          });
        }
      },
      {
        name: 'Bulk Update - With Properties',
        test: async () => {
          await api.cart.bulkCartUpdate({
            lineItems: [{
              uuid: generateUUID(),
              variantId: parseInt(productId),
              quantity: 1,
              properties: [
                { key: 'Test Property', value: 'Test Value' },
                { key: '_config_test', value: new Date().toISOString() }
              ]
            }]
          });
        }
      },
      {
        name: 'Add + Properties Separately',
        test: async () => {
          const lineItemUUID = await api.cart.addLineItem(parseInt(productId), 1);
          await api.cart.addLineItemProperties(lineItemUUID, {
            'Test Property': 'Test Value',
            '_config_separate': new Date().toISOString()
          });
        }
      }
    ];
    
    // Run each test
    for (let i = 0; i < testCases.length; i++) {
      const testCase = testCases[i];
      const result = {
        name: testCase.name,
        success: false,
        error: null as any,
        duration: 0
      };
      
      try {
        console.log(`🧪 Running: ${testCase.name}`);
        api.toast.show(`🧪 Testing: ${testCase.name}`);
        
        const startTime = performance.now();
        await testCase.test();
        result.duration = performance.now() - startTime;
        
        result.success = true;
        console.log(`✅ ${testCase.name} - SUCCESS (${result.duration.toFixed(1)}ms)`);
        api.toast.show(`✅ ${testCase.name} - SUCCESS!`);
        
        // If this test succeeded, we found a working method
        break;
        
      } catch (error: any) {
        result.error = {
          message: error.message,
          name: error.name,
          stack: error.stack?.substring(0, 200)
        };
        
        console.error(`❌ ${testCase.name} - FAILED:`, error);
        
        // Continue to next test
      }
      
      results.push(result);
    }
    
    setTestResults(results);
    
    const successfulTests = results.filter(r => r.success);
    if (successfulTests.length > 0) {
      api.toast.show(`🎉 Found ${successfulTests.length} working cart method(s)!`);
    } else {
      api.toast.show(`❌ All ${results.length} cart methods failed`);
    }
    
    console.log('🛒 === CART TESTING COMPLETE ===');
    console.log('📊 Test results:', results);
  };

  const generateUUID = (): string => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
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

  const generateRecommendations = (diagnostic: any): string[] => {
    const recommendations: string[] = [];
    
    // Check API connectivity
    if (!diagnostic.networkTests.basicApi?.success) {
      recommendations.push('❌ Basic API not responding - check backend server');
    } else if (!diagnostic.networkTests.basicApi?.hasOptions) {
      recommendations.push('⚠️ API working but no options found - assign option sets to this product');
    }
    
    if (diagnostic.networkTests.enhancedApi?.success && diagnostic.networkTests.enhancedApi?.hasDependencies) {
      recommendations.push('✅ Dependencies detected - use enhanced POS component for full features');
    }
    
    if (!diagnostic.networkTests.variantsApi?.success) {
      recommendations.push('❌ Variants API failing - cart additions may not work properly');
    }
    
    // Check cart capabilities
    if (!diagnostic.apiCapabilities.canBulkUpdate) {
      recommendations.push('⚠️ bulkCartUpdate not available - fallback to addLineItem');
    }
    
    if (!diagnostic.apiCapabilities.canAddProperties) {
      recommendations.push('❌ addLineItemProperties not available - properties cannot be added');
    }
    
    // Product-specific recommendations
    if (diagnostic.environment.productVariants?.length === 0) {
      recommendations.push('⚠️ Product has no variants - may need special cart handling');
    }
    
    // Options-specific recommendations
    if (diagnostic.optionsAnalysis.totalOptions > 0) {
      if (diagnostic.optionsAnalysis.requiredOptions > 0) {
        recommendations.push(`✅ ${diagnostic.optionsAnalysis.requiredOptions} required options detected - validation needed`);
      }
      
      if (diagnostic.optionsAnalysis.complexDependencies) {
        recommendations.push('✅ Complex dependencies detected - use advanced dependency engine');
      }
    }
    
    if (recommendations.length === 0) {
      recommendations.push('🎉 Everything looks good - proceed with implementation');
    }
    
    return recommendations;
  };

  if (!api.product?.id) {
    return (
      <Stack spacing="tight" padding="base">
        <Text size="small" appearance="subdued">
          🔍 Debug: No product loaded
        </Text>
      </Stack>
    );
  }

  return (
    <Stack spacing="tight" padding="base">
      <Text emphasis="strong" size="small">🔍 Comprehensive POS Debugger</Text>
      
      <Stack direction="horizontal" spacing="tight">
        <Button
          title={isDebugging ? "Running..." : "Full Diagnostic"}
          onPress={runComprehensiveDiagnostic}
          kind="secondary"
          disabled={isDebugging}
        />
        <Button
          title="Test Cart Methods"
          onPress={testCartOperations}
          kind="tertiary"
        />
      </Stack>
      
      {debugResults && (
        <ScrollView>
          <Stack spacing="tight" padding="tight" background="surface">
            <Text size="small" emphasis="strong">🔍 Diagnostic Results</Text>
            
            {/* Environment Status */}
            <Stack spacing="extraTight">
              <Text size="small" emphasis="strong">Environment:</Text>
              <Text size="small">
                Product: {debugResults.environment?.hasProduct ? '✅' : '❌'} 
                ({debugResults.environment?.productId})
              </Text>
              <Text size="small">
                Cart: {debugResults.environment?.hasCart ? '✅' : '❌'}
                ({debugResults.apiCapabilities?.cartLineItems || 0} items)
              </Text>
              <Text size="small">
                Variants: {debugResults.environment?.productVariants?.length || 0}
              </Text>
            </Stack>
            
            {/* API Status */}
            <Stack spacing="extraTight">
              <Text size="small" emphasis="strong">API Tests:</Text>
              <Text size="small">
                Basic API: {debugResults.networkTests?.basicApi?.success ? '✅' : '❌'}
                ({debugResults.networkTests?.basicApi?.optionCount || 0} options)
              </Text>
              <Text size="small">
                Enhanced API: {debugResults.networkTests?.enhancedApi?.success ? '✅' : '❌'}
                ({debugResults.networkTests?.enhancedApi?.dependencyCount || 0} dependencies)
              </Text>
              <Text size="small">
                Variants API: {debugResults.networkTests?.variantsApi?.success ? '✅' : '❌'}
                (Source: {debugResults.networkTests?.variantsApi?.source || 'unknown'})
              </Text>
            </Stack>
            
            {/* Options Analysis */}
            {debugResults.optionsAnalysis?.totalOptions > 0 && (
              <Stack spacing="extraTight">
                <Text size="small" emphasis="strong">Options Analysis:</Text>
                <Text size="small">
                  Total: {debugResults.optionsAnalysis.totalOptions} options
                </Text>
                <Text size="small">
                  Required: {debugResults.optionsAnalysis.requiredOptions}
                </Text>
                <Text size="small">
                  Dependencies: {debugResults.optionsAnalysis.totalDependencies}
                  {debugResults.optionsAnalysis.complexDependencies && ' (Complex)'}
                </Text>
              </Stack>
            )}
            
            {/* Recommendations */}
            <Stack spacing="extraTight">
              <Text size="small" emphasis="strong">Recommendations:</Text>
              {debugResults.recommendations?.map((rec: string, index: number) => (
                <Text key={index} size="small">{rec}</Text>
              ))}
            </Stack>
            
            {/* Errors */}
            {debugResults.error && (
              <Stack spacing="extraTight">
                <Text size="small" appearance="critical">
                  Error: {debugResults.error}
                </Text>
              </Stack>
            )}
          </Stack>
        </ScrollView>
      )}
      
      {/* Cart Test Results */}
      {testResults.length > 0 && (
        <ScrollView>
          <Stack spacing="tight" padding="tight" background="surface">
            <Text size="small" emphasis="strong">🛒 Cart Test Results</Text>
            {testResults.map((result, index) => (
              <Stack key={index} spacing="extraTight">
                <Text size="small">
                  {result.success ? '✅' : '❌'} {result.name}
                </Text>
                {result.error && (
                  <Text size="small" appearance="critical">
                    {result.error.message}
                  </Text>
                )}
              </Stack>
            ))}
          </Stack>
        </ScrollView>
      )}
    </Stack>
  );
}