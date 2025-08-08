// app/routes/api.pos-debug.ts - Debug endpoint for POS testing
import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import db from "../db.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const productId = url.searchParams.get('productId');
  
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Shopify-Shop-Domain",
  };

  try {
    // Get shop info
    const shopDomain = request.headers.get('X-Shopify-Shop-Domain') || '';
    
    const shops = await db.shop.findMany({
      select: { id: true, domain: true }
    });

    const shop = await db.shop.findFirst({
      where: { 
        OR: [
          { domain: shopDomain },
          { domain: shopDomain.replace('.myshopify.com', '') },
          { domain: { contains: shopDomain.split('.')[0] } }
        ]
      }
    });

    // Get all assignments for debugging
    let assignments = [];
    let matchingAssignments = [];
    
    if (shop) {
      assignments = await db.productOptionSet.findMany({
        where: { shopId: shop.id },
        select: {
          productId: true,
          optionSetId: true,
          optionSetName: true
        }
      });

      if (productId) {
        const productIdVariations = [
          productId,
          `gid://shopify/Product/${productId}`,
          productId.toString()
        ];

        matchingAssignments = assignments.filter(a => 
          productIdVariations.includes(a.productId)
        );
      }
    }

    // Get option counts
    const totalOptions = shop ? await db.productOption.count({
      where: { shopId: shop.id }
    }) : 0;

    const totalDependencies = shop ? await db.optionDependency.count({
      where: {
        parentOption: { shopId: shop.id }
      }
    }) : 0;

    return json({
      success: true,
      debug: {
        // Request info
        productId: productId,
        shopDomain: shopDomain,
        
        // Shop info
        shopFound: !!shop,
        shopId: shop?.id,
        actualShopDomain: shop?.domain,
        availableShops: shops,
        
        // Assignment info
        totalAssignments: assignments.length,
        matchingAssignmentsCount: matchingAssignments.length,
        matchingAssignments: matchingAssignments,
        
        // Sample assignments (first 5)
        sampleAssignments: assignments.slice(0, 5),
        
        // Option counts
        totalOptions: totalOptions,
        totalDependencies: totalDependencies,
        
        // Product ID variations tested
        testedProductIds: productId ? [
          productId,
          `gid://shopify/Product/${productId}`,
          productId.toString()
        ] : [],

        // Headers received
        headers: {
          'X-Shopify-Shop-Domain': request.headers.get('X-Shopify-Shop-Domain'),
          'Origin': request.headers.get('Origin'),
          'Referer': request.headers.get('Referer'),
          'User-Agent': request.headers.get('User-Agent')?.substring(0, 100)
        }
      }
    }, {
      headers: corsHeaders
    });

  } catch (error) {
    return json({
      success: false,
      error: error.message,
      debug: {
        productId: productId,
        errorStack: error.stack
      }
    }, {
      status: 500,
      headers: corsHeaders
    });
  }
}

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