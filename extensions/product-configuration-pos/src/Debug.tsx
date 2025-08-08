// src/Debug.tsx - Add this as a temporary debugging component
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
  return <POSDebugHelper />;
});

function POSDebugHelper() {
  const api = useApi();
  const [debugInfo, setDebugInfo] = useState<any>(null);
  const [isDebugging, setIsDebugging] = useState(false);

  const runDiagnostic = async () => {
    setIsDebugging(true);
    
    try {
      const product = api.product;
      const cart = api.cart;
      
      // Collect all available API info
      const info = {
        timestamp: new Date().toISOString(),
        
        // Product info
        product: {
          id: product?.id,
          title: product?.title,
          variants: product?.variants?.map(v => ({
            id: v.id,
            title: v.title,
            price: v.price
          }))
        },
        
        // API capabilities
        api: {
          hasCart: !!api.cart,
          hasProduct: !!api.product,
          hasToast: !!api.toast,
          cartMethods: api.cart ? Object.getOwnPropertyNames(api.cart) : []
        },
        
        // Cart info
        cart: {
          available: !!cart,
          lineItemsCount: cart?.lineItems?.length || 0
        },
        
        // Test API call
        apiTest: null as any
      };
      
      // Test API call
      if (product?.id) {
        try {
          const productId = product.id.split('/').pop();
          const url = `https://amber-attraction-workshop-bt.trycloudflare.com/api/pos-test?productId=${productId}&shopDomain=storetvr.myshopify.com`;
          
          const response = await fetch(url);
          const data = await response.json();
          
          info.apiTest = {
            success: response.ok,
            status: response.status,
            data: data
          };
        } catch (apiError) {
          info.apiTest = {
            success: false,
            error: apiError.message
          };
        }
      }
      
      setDebugInfo(info);
      api.toast.show('🔍 Debug info collected');
      
    } catch (error) {
      setDebugInfo({
        error: error.message,
        stack: error.stack
      });
    }
    
    setIsDebugging(false);
  };

  const testCartAdd = async () => {
    console.log('🧪 === COMPREHENSIVE CART TESTING ===');
    
    // Test different cart item formats one by one
    const tests = [
      {
        name: 'Test 1: Absolute minimum',
        item: {
          merchandiseId: api.product?.variants?.[0]?.id || api.product?.id,
          quantity: 1
        }
      },
      {
        name: 'Test 2: With empty properties array',
        item: {
          merchandiseId: api.product?.variants?.[0]?.id || api.product?.id,
          quantity: 1,
          properties: []
        }
      },
      {
        name: 'Test 3: With one simple property',
        item: {
          merchandiseId: api.product?.variants?.[0]?.id || api.product?.id,
          quantity: 1,
          properties: [
            { key: 'Test', value: 'Value' }
          ]
        }
      },
      {
        name: 'Test 4: Alternative format (variantId)',
        item: {
          variantId: api.product?.variants?.[0]?.id || api.product?.id,
          quantity: 1
        }
      },
      {
        name: 'Test 5: String quantity',
        item: {
          merchandiseId: api.product?.variants?.[0]?.id || api.product?.id,
          quantity: '1'
        }
      }
    ];
    
    for (let i = 0; i < tests.length; i++) {
      const test = tests[i];
      
      try {
        console.log(`🧪 ${test.name}:`, test.item);
        api.toast.show(`🧪 Running ${test.name}...`);
        
        await api.cart.addLineItem(test.item);
        
        console.log(`✅ ${test.name} SUCCESS!`);
        api.toast.show(`✅ ${test.name} SUCCESS!`);
        
        // If we get here, this format worked - stop testing
        break;
        
      } catch (error) {
        console.error(`❌ ${test.name} FAILED:`, {
          error: error.message,
          fullError: error
        });
        
        // Continue to next test
        if (i === tests.length - 1) {
          // All tests failed
          api.toast.show(`❌ All cart formats failed. Last error: ${error.message}`);
        }
      }
    }
    
    console.log('🧪 === CART TESTING COMPLETE ===');
  };

  if (!api.product?.id) {
    return (
      <Stack spacing="tight" padding="base">
        <Text size="small" appearance="subdued">
          Debug: No product loaded
        </Text>
      </Stack>
    );
  }

  return (
    <Stack spacing="tight" padding="base">
      <Text emphasis="strong" size="small">🔍 POS Debug Helper</Text>
      
      <Stack direction="horizontal" spacing="tight">
        <Button
          title={isDebugging ? "Running..." : "Run Diagnostic"}
          onPress={runDiagnostic}
          kind="secondary"
          disabled={isDebugging}
        />
        <Button
          title="Test Cart Add"
          onPress={testCartAdd}
          kind="tertiary"
        />
      </Stack>
      
      {debugInfo && (
        <ScrollView>
          <Stack spacing="tight" padding="tight" background="surface">
            <Text size="small" emphasis="strong">Debug Results:</Text>
            
            <Stack spacing="extraTight">
              <Text size="small">Product ID: {debugInfo.product?.id || 'None'}</Text>
              <Text size="small">Variants: {debugInfo.product?.variants?.length || 0}</Text>
              <Text size="small">Cart Available: {debugInfo.api?.hasCart ? '✅' : '❌'}</Text>
            </Stack>
            
            {debugInfo.apiTest && (
              <Stack spacing="extraTight">
                <Text size="small" emphasis="strong">API Test:</Text>
                <Text size="small">Status: {debugInfo.apiTest.success ? '✅' : '❌'}</Text>
                <Text size="small">HTTP: {debugInfo.apiTest.status}</Text>
                {debugInfo.apiTest.data?.success !== undefined && (
                  <Text size="small">Backend: {debugInfo.apiTest.data.success ? '✅' : '❌'}</Text>
                )}
                {debugInfo.apiTest.data?.debug?.optionsCount !== undefined && (
                  <Text size="small">Options: {debugInfo.apiTest.data.debug.optionsCount}</Text>
                )}
              </Stack>
            )}
            
            {debugInfo.error && (
              <Stack spacing="extraTight">
                <Text size="small" appearance="critical">Error: {debugInfo.error}</Text>
              </Stack>
            )}
          </Stack>
        </ScrollView>
      )}
    </Stack>
  );
}