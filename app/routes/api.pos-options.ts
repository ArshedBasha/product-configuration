  // app/routes/api.pos-options.ts - STEP 1: Simple option fetching
  import type { LoaderFunctionArgs } from "@remix-run/node";
  import { json } from "@remix-run/node";
  import db from "../db.server";

  export async function loader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url);
    const productId = url.searchParams.get('productId');
    
    // CORS headers for POS requests
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Shopify-Shop-Domain",
    };
    
    console.log('🔍 POS API: Received request for product:', productId);
    
    if (!productId) {
      return json({ 
        success: false,
        error: "Product ID is required",
        options: []
      }, { 
        status: 400,
        headers: corsHeaders
      });
    }

    try {
      // Get shop domain from headers OR URL parameter (for testing)
      const headerShopDomain = request.headers.get('X-Shopify-Shop-Domain');
      const urlShopDomain = url.searchParams.get('shopDomain');
      const shopDomain = headerShopDomain || urlShopDomain || '';
      
      console.log('🏪 POS API: Shop domain:', shopDomain, 'Source:', headerShopDomain ? 'header' : 'url');
      
      if (!shopDomain) {
        return json({ 
          success: false,
          error: "Shop domain not provided in headers or URL parameter",
          options: [],
          debug: {
            hint: "Add &shopDomain=storetvr.myshopify.com for browser testing"
          }
        }, {
          status: 400,
          headers: corsHeaders
        });
      }

      // Find shop by domain (handle different formats)
      const shop = await db.shop.findFirst({
        where: { 
          OR: [
            { domain: shopDomain },
            { domain: shopDomain.replace('.myshopify.com', '') },
            { domain: { contains: shopDomain.split('.')[0] } }
          ]
        }
      });

      console.log('🏪 POS API: Found shop:', shop?.id, shop?.domain);

      if (!shop) {
        return json({ 
          success: false,
          error: "Shop not found in database",
          options: [],
          debug: {
            searchedDomain: shopDomain,
            // Show available shops for debugging
            availableShops: await db.shop.findMany({ 
              select: { domain: true } 
            })
          }
        }, {
          headers: corsHeaders
        });
      }

      // Try multiple product ID formats to find assignments
      const productIdVariations = [
        productId,
        `gid://shopify/Product/${productId}`,
        productId.toString()
      ];

      console.log('🔍 POS API: Searching for assignments with IDs:', productIdVariations);

      // Find option sets assigned to this product
      const assignments = await db.productOptionSet.findMany({
        where: {
          shopId: shop.id,
          productId: { in: productIdVariations }
        }
      });

      console.log('📋 POS API: Found assignments:', assignments.length);

      if (assignments.length === 0) {
        return json({ 
          success: true,
          message: "No options configured for this product",
          options: [],
          debug: {
            shopId: shop.id,
            searchedProductIds: productIdVariations,
            totalAssignments: await db.productOptionSet.count({
              where: { shopId: shop.id }
            })
          }
        }, {
          headers: corsHeaders
        });
      }

      // Get options for assigned option sets
      const optionSetIds = assignments.map(a => a.optionSetId);
      console.log('🎯 POS API: Option set IDs:', optionSetIds);
      
      // The productId in ProductOption table should match the optionSetId from assignments
      // These are the template options, not individual product options
      const options = await db.productOption.findMany({
        where: {
          shopId: shop.id,
          productId: { in: optionSetIds } // Search for template options
        },
        include: {
          values: {
            orderBy: { position: 'asc' }
          }
        },
        orderBy: [
          { position: 'asc' },
          { createdAt: 'asc' }
        ]
      });

      console.log('⚙️ POS API: Found template options:', options.length);

      // If still no options found, check what productIds exist for our option sets
      if (options.length === 0) {
        const debugOptions = await db.productOption.findMany({
          where: { 
            shopId: shop.id,
            OR: [
              { productId: { in: optionSetIds } },
              { productId: { startsWith: 'product_' } }
            ]
          },
          select: { id: true, name: true, productId: true },
          take: 10
        });
        
        console.log('🔍 Debug: Template options search:', debugOptions);
        
        return json({ 
          success: true,
          options: [],
          debug: {
            shopId: shop.id,
            productId: productId,
            optionSetIds: optionSetIds,
            assignmentsCount: assignments.length,
            optionsCount: 0,
            debugOptions: debugOptions,
            searchStrategy: "Looking for template options with productId matching optionSetId",
            nextTry: "Check if template options exist in ProductOption table"
          }
        }, {
          headers: corsHeaders
        });
      }

      // Transform data for POS frontend (simplified for step 1)
      const transformedOptions = options.map(option => ({
        id: option.id,
        name: option.name,
        type: mapDatabaseTypeToFrontend(option.type),
        required: option.required,
        placeholder: option.placeholder,
        values: option.values.map(val => ({
          id: val.id,
          label: val.value,
          leadTimeDays: val.leadTimeDays || 0,
          priceAdjustment: val.priceAdjustment || 0
        }))
      }));

      console.log('✅ POS API: Sending', transformedOptions.length, 'options to frontend');

      return json({ 
        success: true,
        options: transformedOptions,
        debug: {
          shopId: shop.id,
          productId: productId,
          optionSetIds: optionSetIds,
          assignmentsCount: assignments.length,
          optionsCount: transformedOptions.length
        }
      }, {
        headers: corsHeaders
      });

    } catch (error) {
      console.error('❌ POS API Error:', error);
      return json({ 
        success: false,
        error: "Server error occurred",
        options: [],
        debug: {
          error: error.message
        }
      }, { 
        status: 500,
        headers: corsHeaders
      });
    }
  }

  // Handle OPTIONS requests for CORS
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

  // Simple type mapping for step 1
  function mapDatabaseTypeToFrontend(dbType: string): string {
    const mapping: Record<string, string> = {
      "TEXT": "single_line_text",
      "TEXTAREA": "multi_line_text", 
      "SELECT": "dropdown",
      "RADIO": "radio_buttons",
      "CHECKBOX": "checkbox",
      "FILE_UPLOAD": "file_upload",
      "NUMBER": "number",
      "DATE": "date"
    };
    return mapping[dbType] || "single_line_text";
  }