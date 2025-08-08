// app/routes/api.pos-options-enhanced.ts - Complete dependency support
import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import db from "../db.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const productId = url.searchParams.get('productId');
  const urlShopDomain = url.searchParams.get('shopDomain');
  
  // Enhanced CORS headers
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Shopify-Shop-Domain",
  };
  
  console.log('🔍 Enhanced POS API: Request for product:', productId, 'shop:', urlShopDomain);
  
  if (!productId) {
    return json({ 
      success: false,
      error: "Product ID is required",
      options: [],
      dependencies: []
    }, { 
      status: 400,
      headers: corsHeaders
    });
  }

  try {
    // Get shop domain from headers or URL
    const headerShopDomain = request.headers.get('X-Shopify-Shop-Domain');
    const shopDomain = headerShopDomain || urlShopDomain || '';
    
    console.log('🏪 Enhanced POS API: Shop domain:', shopDomain, 'Source:', headerShopDomain ? 'header' : 'url');
    
    if (!shopDomain) {
      return json({ 
        success: false,
        error: "Shop domain not provided",
        options: [],
        dependencies: [],
        debug: {
          hint: "Add &shopDomain=your-shop.myshopify.com or X-Shopify-Shop-Domain header"
        }
      }, {
        status: 400,
        headers: corsHeaders
      });
    }

    // Find shop with multiple domain formats
    const shop = await db.shop.findFirst({
      where: { 
        OR: [
          { domain: shopDomain },
          { domain: shopDomain.replace('.myshopify.com', '') },
          { domain: { contains: shopDomain.split('.')[0] } }
        ]
      }
    });

    console.log('🏪 Enhanced POS API: Found shop:', shop?.id, shop?.domain);

    if (!shop) {
      return json({ 
        success: false,
        error: "Shop not found",
        options: [],
        dependencies: [],
        debug: {
          searchedDomain: shopDomain,
          availableShops: await db.shop.findMany({ 
            select: { domain: true },
            take: 5
          })
        }
      }, {
        headers: corsHeaders
      });
    }

    // Try multiple product ID formats
    const productIdVariations = [
      productId,
      `gid://shopify/Product/${productId}`,
      productId.toString()
    ];

    console.log('🔍 Enhanced POS API: Searching assignments with IDs:', productIdVariations);

    // Find option sets assigned to this product
    const assignments = await db.productOptionSet.findMany({
      where: {
        shopId: shop.id,
        productId: { in: productIdVariations }
      }
    });

    console.log('📋 Enhanced POS API: Found assignments:', assignments.length);

    if (assignments.length === 0) {
      return json({ 
        success: true,
        message: "No options configured for this product",
        options: [],
        dependencies: [],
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

    // Get option set IDs
    const optionSetIds = assignments.map(a => a.optionSetId);
    console.log('🎯 Enhanced POS API: Option set IDs:', optionSetIds);
    
    // Fetch options for the assigned option sets
    const options = await db.productOption.findMany({
      where: {
        shopId: shop.id,
        productId: { in: optionSetIds }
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

    console.log('⚙️ Enhanced POS API: Found options:', options.length);

    // ENHANCED: Fetch dependencies for the options
    const dependencies = await db.optionDependency.findMany({
      where: {
        parentOption: {
          shopId: shop.id,
          productId: { in: optionSetIds }
        }
      },
      include: {
        parentOption: {
          select: { id: true, name: true }
        },
        parentValue: {
          select: { id: true, value: true }
        },
        childOption: {
          select: { id: true, name: true }
        }
      }
    });

    console.log('🔗 Enhanced POS API: Found dependencies:', dependencies.length);

    if (options.length === 0) {
      return json({ 
        success: true,
        options: [],
        dependencies: [],
        debug: {
          shopId: shop.id,
          productId: productId,
          optionSetIds: optionSetIds,
          assignmentsCount: assignments.length,
          message: "Options exist but could not be loaded - check option set templates"
        }
      }, {
        headers: corsHeaders
      });
    }

    // Transform options for POS frontend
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
        priceAdjustment: val.priceAdjustment || 0, // Keep for future use
        imageUrl: val.imageUrl // Include images if present
      }))
    }));

    // Transform dependencies for POS frontend
    const transformedDependencies = dependencies.map(dep => {
      let parsedTargetValues = [];
      try {
        parsedTargetValues = dep.targetValues ? JSON.parse(dep.targetValues) : [];
      } catch (parseError) {
        console.error('Error parsing targetValues for dependency:', dep.id, parseError);
        parsedTargetValues = [];
      }
      
      return {
        id: dep.id,
        parentOptionId: dep.parentOptionId,
        parentValueId: dep.parentValueId,
        childOptionId: dep.childOptionId,
        action: dep.action,
        targetValues: parsedTargetValues
      };
    });

    console.log('✅ Enhanced POS API: Sending response');
    console.log('📊 Final counts:', {
      options: transformedOptions.length,
      dependencies: transformedDependencies.length
    });

    // Enhanced debug info for development
    const debugInfo = {
      shopId: shop.id,
      shopDomain: shop.domain,
      productId: productId,
      optionSetIds: optionSetIds,
      assignmentsCount: assignments.length,
      optionsCount: transformedOptions.length,
      dependenciesCount: transformedDependencies.length,
      hasRequiredOptions: transformedOptions.some(opt => opt.required),
      hasDependencies: transformedDependencies.length > 0,
      dependencyActions: [...new Set(transformedDependencies.map(d => d.action))]
    };

    return json({ 
      success: true,
      options: transformedOptions,
      dependencies: transformedDependencies,
      debug: debugInfo
    }, {
      headers: corsHeaders
    });

  } catch (error) {
    console.error('❌ Enhanced POS API Error:', error);
    return json({ 
      success: false,
      error: "Server error occurred",
      options: [],
      dependencies: [],
      debug: {
        error: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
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

// Enhanced type mapping
function mapDatabaseTypeToFrontend(dbType: string): string {
  const mapping: Record<string, string> = {
    "TEXT": "single_line_text",
    "TEXTAREA": "multi_line_text", 
    "SELECT": "dropdown",
    "RADIO": "radio_buttons",
    "CHECKBOX": "checkbox",
    "FILE_UPLOAD": "file_upload",
    "NUMBER": "number",
    "DATE": "date",
    "COLOR_SWATCH": "color_swatch",
    "IMAGE_SWATCH": "image_swatch"
  };
  return mapping[dbType] || "single_line_text";
}