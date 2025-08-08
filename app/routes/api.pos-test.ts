// app/routes/api.pos-test.ts - Fixed version that accepts shopDomain in URL
import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import db from "../db.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const productId = url.searchParams.get('productId');
  const urlShopDomain = url.searchParams.get('shopDomain'); // NEW: Accept from URL
  
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Shopify-Shop-Domain",
  };

  try {
    console.log('🧪 TEST ENDPOINT: Starting diagnostic...');
    
    // Get shop domain from header OR URL parameter
    const headerShopDomain = request.headers.get('X-Shopify-Shop-Domain');
    const shopDomain = headerShopDomain || urlShopDomain || 'not-provided';
    
    console.log('📋 Request info:', { productId, shopDomain, source: headerShopDomain ? 'header' : 'url' });

    // Get all shops
    const allShops = await db.shop.findMany({
      select: { id: true, domain: true }
    });
    
    console.log('🏪 Available shops:', allShops);

    // Try to find shop
    let foundShop = null;
    if (shopDomain !== 'not-provided') {
      foundShop = await db.shop.findFirst({
        where: { 
          OR: [
            { domain: shopDomain },
            { domain: shopDomain.replace('.myshopify.com', '') },
            { domain: { contains: shopDomain.split('.')[0] } }
          ]
        }
      });
      
      console.log('🔍 Shop search result:', foundShop);
    }

    // Get total counts
    const totalOptions = await db.productOption.count();
    const totalAssignments = await db.productOptionSet.count();
    
    // If we have a shop and product ID, check for assignments
    let assignmentInfo = null;
    if (foundShop && productId) {
      const productIdVariations = [
        productId,
        `gid://shopify/Product/${productId}`,
        productId.toString()
      ];

      console.log('🔍 Searching assignments for:', productIdVariations);

      const assignments = await db.productOptionSet.findMany({
        where: {
          shopId: foundShop.id,
          productId: { in: productIdVariations }
        }
      });

      console.log('📋 Found assignments:', assignments);

      // If no assignments found, get some sample assignments to help debug
      const sampleAssignments = await db.productOptionSet.findMany({
        where: { shopId: foundShop.id },
        take: 5,
        select: { productId: true, optionSetId: true, optionSetName: true }
      });

      assignmentInfo = {
        searchedIds: productIdVariations,
        foundAssignments: assignments.length,
        assignments: assignments.map(a => ({
          productId: a.productId,
          optionSetId: a.optionSetId,
          optionSetName: a.optionSetName
        })),
        sampleAssignments: sampleAssignments // Show what products DO have assignments
      };
    }

    const result = {
      success: true,
      timestamp: new Date().toISOString(),
      
      // Request info
      request: {
        productId: productId || 'not-provided',
        shopDomain: shopDomain,
        shopDomainSource: headerShopDomain ? 'header' : 'url_parameter'
      },
      
      // Database info
      database: {
        totalShops: allShops.length,
        totalOptions: totalOptions,
        totalAssignments: totalAssignments,
        availableShops: allShops
      },
      
      // Shop matching
      shopMatching: {
        requested: shopDomain,
        found: foundShop ? {
          id: foundShop.id,
          domain: foundShop.domain
        } : null,
        searchStrategies: shopDomain !== 'not-provided' ? [
          shopDomain,
          shopDomain.replace('.myshopify.com', ''),
          shopDomain.split('.')[0]
        ] : []
      },
      
      // Assignment info
      assignments: assignmentInfo,
      
      // Next steps
      nextSteps: [
        productId ? '✅ Product ID provided' : '❌ No product ID - add ?productId=123',
        shopDomain !== 'not-provided' ? '✅ Shop domain provided' : '❌ No shop domain - add &shopDomain=your-shop.myshopify.com',
        foundShop ? '✅ Shop found in database' : '❌ Shop not found - check domain matching',
        assignmentInfo?.foundAssignments > 0 ? `✅ ${assignmentInfo.foundAssignments} assignments found` : '❌ No assignments - assign option sets to this product'
      ],
      
      // Helpful info
      testUrls: {
        withShopDomain: `${url.origin}${url.pathname}?productId=${productId || 'YOUR_PRODUCT_ID'}&shopDomain=storetvr.myshopify.com`,
        currentUrl: url.href
      }
    };

    console.log('✅ TEST ENDPOINT: Diagnostic complete');
    
    return json(result, { headers: corsHeaders });

  } catch (error) {
    console.error('❌ TEST ENDPOINT ERROR:', error);
    
    return json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    }, {
      status: 500,
      headers: corsHeaders
    });
  }
}

// Handle OPTIONS requests
export async function options() {
  return new Response(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Shopify-Shop-Domain",
    },
  });
}