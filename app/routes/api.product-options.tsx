import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import db from "../db.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const productId = url.searchParams.get('productId');
  
  if (!productId) {
    return json({ options: [], dependencies: [] }, { 
      status: 400,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      }
    });
  }

  try {
    // Extract shop domain from request
    const origin = request.headers.get('origin') || request.headers.get('referer') || '';
    const shopDomain = origin.match(/https?:\/\/([^\/]+)/)?.[1] || '';
    
    if (!shopDomain) {
      return json({ options: [], dependencies: [] }, {
        status: 400,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        }
      });
    }

    const shop = await db.shop.findFirst({
      where: { 
        domain: {
          contains: shopDomain.replace('.myshopify.com', '')
        }
      }
    });

    if (!shop) {
      return json({ options: [], dependencies: [] }, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        }
      });
    }

    // Find option sets assigned to this product
    const assignments = await db.productOptionSet.findMany({
      where: {
        shopId: shop.id,
        productId: productId
      }
    });

    if (assignments.length === 0) {
      return json({ options: [], dependencies: [] }, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        }
      });
    }

    // Get options for assigned option sets
    const optionSetIds = assignments.map(a => a.optionSetId);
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
        { position: 'asc' },    // Primary ordering by position
        { createdAt: 'asc' }    // Secondary ordering by creation time
      ]
    });

    // Get dependencies
    const dependencies = await db.optionDependency.findMany({
      where: {
        parentOption: {
          shopId: shop.id,
          productId: { in: optionSetIds }
        }
      }
    });

    // Transform data for frontend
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
        //priceAdjustment: val.priceAdjustment,
        //priceType: val.priceType || 'FIXED',
        //percentageValue: val.percentageValue,
        imageUrl: val.imageUrl
      }))
    }));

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

    console.log('🚀 Final response being sent to frontend:');
    console.log('Options:', transformedOptions.length);
    console.log('Dependencies:', transformedDependencies.length);
    console.log('Dependencies detail:', JSON.stringify(transformedDependencies, null, 2));

    return json({ 
      options: transformedOptions, 
      dependencies: transformedDependencies 
    }, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      }
    });

  } catch (error) {
    console.error('Error loading product options:', error);
    return json({ options: [], dependencies: [] }, { 
      status: 500,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      }
    });
  }
}

// Handle OPTIONS requests for CORS preflight
export async function options() {
  return new Response(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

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