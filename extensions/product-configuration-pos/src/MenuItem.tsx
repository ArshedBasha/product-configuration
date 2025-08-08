// src/MenuItem.tsx
import React, { useState, useEffect } from 'react';
import {
  useApi,
  reactExtension,
  Button
} from '@shopify/ui-extensions-react/point-of-sale';

export default reactExtension('pos.product-details.action.menu-item.render', () => {
  return <ProductOptionsMenuItem />;
});

function ProductOptionsMenuItem() {
  const api = useApi();
  const { product } = api.data;
  
  const [hasOptions, setHasOptions] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkForOptions();
  }, [product?.id]);

  const checkForOptions = async () => {
    if (!product?.id) {
      setIsLoading(false);
      return;
    }

    try {
      const productId = product.id.split('/').pop();
      const shopDomain = api.shop?.domain || window.location.hostname;
      
      const response = await fetch(`/api/pos-options?productId=${productId}`, {
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Shop-Domain': shopDomain,
        }
      });

      if (response.ok) {
        const data = await response.json();
        setHasOptions(data.options?.length > 0);
      }
    } catch (error) {
      console.error('Failed to check for options:', error);
    }
    setIsLoading(false);
  };

  const handleMenuAction = () => {
    // This will trigger the main Action component
    // The menu item serves as an alternative entry point
    api.toast.show('Use the "Customize Product" button to configure options');
  };

  if (isLoading || !hasOptions) {
    return null; // Don't show menu item if no options or still loading
  }

  return (
    <Button
      title="Product Options"
      onPress={handleMenuAction}
      kind="secondary"
    />
  );
}