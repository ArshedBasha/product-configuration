// src/ProductOptionsModal.tsx - POS-compatible version using available components
import React, { useState, useEffect } from 'react';
import {
  Screen,
  Stack,
  Text,
  Button,
  TextField,
  SegmentedControl,
  ScrollView,
  Badge,
  useApi
} from '@shopify/ui-extensions-react/point-of-sale';
import { 
  getVisibleOptions, 
  validateSelections, 
  selectionsToProperties,
  formatValueLabel,
  initializeSelections
} from './utils';
import type { ProductOption, Dependency, OptionSelection } from './utils';
import { POSDependencyManager } from './POSDependencyManager';

interface ProductOptionsModalProps {
  options: ProductOption[];
  dependencies: Dependency[];
  onClose: () => void;
  onAddToCart: (selections: OptionSelection[], properties: any[]) => Promise<void>;
  productTitle: string;
}

export function ProductOptionsModal({
  options,
  dependencies,
  onClose,
  onAddToCart,
  productTitle
}: ProductOptionsModalProps) {
  const api = useApi();
  const [selections, setSelections] = useState<OptionSelection[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [showDependencyDebug, setShowDependencyDebug] = useState(false);

  // Initialize dependency manager
  const [dependencyManager] = useState(() => new POSDependencyManager(dependencies));

  useEffect(() => {
    // Initialize selections for all options
    setSelections(initializeSelections(options));
  }, [options]);

  useEffect(() => {
    // Clear validation errors when selections change
    if (validationErrors.length > 0) {
      setValidationErrors([]);
    }
  }, [selections]);

  const updateSelection = (optionId: string, valueId?: string, customValue?: string) => {
    setSelections(prev => prev.map(selection => 
      selection.optionId === optionId 
        ? { ...selection, valueId, customValue }
        : selection
    ));
  };

  const handleAddToCart = async () => {
    // Get visible options (respecting dependencies)
    const visibleOptions = getVisibleOptions(options, dependencies, selections, true);
    
    // Validate required fields
    const errors = validateSelections(visibleOptions, selections, false);
    
    if (errors.length > 0) {
      setValidationErrors(errors);
      api.toast?.show(`Please complete ${errors.length} required field${errors.length > 1 ? 's' : ''}`);
      return;
    }

    setIsAddingToCart(true);
    
    try {
      // Convert selections to cart properties
      const properties = selectionsToProperties(options, selections);
      
      await onAddToCart(selections, properties);
    } catch (error) {
      console.error('Failed to add to cart:', error);
      api.toast?.show('Failed to add product to cart');
    }
    
    setIsAddingToCart(false);
  };

  // Get visible options based on current selections and dependencies
  const visibleOptions = getVisibleOptions(options, dependencies, selections, true);
  
  // Calculate progress
  const totalRequiredOptions = visibleOptions.filter(opt => opt.required).length;
  const completedRequiredOptions = selections.filter(sel => {
    const option = visibleOptions.find(opt => opt.id === sel.optionId && opt.required);
    return option && (sel.valueId || (sel.customValue && sel.customValue.trim()));
  }).length;

  const progressPercentage = totalRequiredOptions > 0 
    ? Math.round((completedRequiredOptions / totalRequiredOptions) * 100)
    : 100;

  return (
    <Screen name="product-options" title={`Customize ${productTitle}`}>
      <ScrollView>
        <Stack spacing="base" padding="base">
          {/* Progress indicator */}
          <Stack spacing="tight">
            <Stack direction="horizontal" spacing="tight" alignment="center">
              <Text emphasis="strong">Customization Options</Text>
              <Badge status={progressPercentage === 100 ? "success" : "attention"}>
                {completedRequiredOptions}/{totalRequiredOptions} required
              </Badge>
            </Stack>
            
            {totalRequiredOptions > 0 && (
              <Stack spacing="extraTight">
                <div style={{
                  width: '100%',
                  height: '6px',
                  backgroundColor: '#e1e3e5',
                  borderRadius: '3px',
                  overflow: 'hidden'
                }}>
                  <div style={{
                    width: `${progressPercentage}%`,
                    height: '100%',
                    backgroundColor: progressPercentage === 100 ? '#4caf50' : '#ff9800',
                    transition: 'width 0.3s ease'
                  }} />
                </div>
                <Text size="small" appearance="subdued">
                  {progressPercentage}% complete
                </Text>
              </Stack>
            )}
          </Stack>

          {/* Separator */}
          <div style={{ 
            height: '1px', 
            backgroundColor: '#e1e3e5', 
            margin: '1rem 0' 
          }} />

          {/* Validation Errors */}
          {validationErrors.length > 0 && (
            <Stack spacing="tight" padding="base" background="critical">
              <Text emphasis="strong" appearance="critical">
                Please complete the following:
              </Text>
              {validationErrors.map((error, index) => (
                <Text key={index} size="small" appearance="critical">
                  • {error}
                </Text>
              ))}
            </Stack>
          )}

          {/* Render Options */}
          <Stack spacing="base">
            {visibleOptions.map((option, index) => (
              <OptionRenderer
                key={option.id}
                option={option}
                selection={selections.find(sel => sel.optionId === option.id)}
                onSelectionChange={updateSelection}
                dependencies={dependencies}
                selections={selections}
                isLast={index === visibleOptions.length - 1}
              />
            ))}
          </Stack>

          {/* Debug Information */}
          {showDependencyDebug && (
            <Stack spacing="tight" padding="base" background="subdued">
              <Text emphasis="strong" size="small">🔧 Debug Info</Text>
              <Text size="small">Total Options: {options.length}</Text>
              <Text size="small">Visible Options: {visibleOptions.length}</Text>
              <Text size="small">Dependencies: {dependencies.length}</Text>
              <Text size="small">Progress: {progressPercentage}%</Text>
            </Stack>
          )}

          {/* Hidden options indicator */}
          {visibleOptions.length < options.length && (
            <Stack spacing="tight" padding="base" background="subdued">
              <Text size="small" appearance="subdued">
                ℹ️ {options.length - visibleOptions.length} option{options.length - visibleOptions.length !== 1 ? 's' : ''} hidden based on your selections
              </Text>
            </Stack>
          )}
        </Stack>
      </ScrollView>

      {/* Footer Actions */}
      <Stack spacing="tight" padding="base" background="surface">
        <Stack direction="horizontal" spacing="tight">
          <Button
            title="Cancel"
            onPress={onClose}
            kind="secondary"
          />
          <Button
            title={isAddingToCart ? "Adding..." : "Add to Cart"}
            onPress={handleAddToCart}
            kind="primary"
            disabled={isAddingToCart || (totalRequiredOptions > 0 && progressPercentage < 100)}
          />
        </Stack>
        
        {/* Debug toggle */}
        <Button
          title={showDependencyDebug ? "Hide Debug" : "Show Debug"}
          onPress={() => setShowDependencyDebug(!showDependencyDebug)}
          kind="tertiary"
          size="small"
        />
      </Stack>
    </Screen>
  );
}

// Individual option renderer component
interface OptionRendererProps {
  option: ProductOption;
  selection?: OptionSelection;
  onSelectionChange: (optionId: string, valueId?: string, customValue?: string) => void;
  dependencies: Dependency[];
  selections: OptionSelection[];
  isLast: boolean;
}

function OptionRenderer({
  option,
  selection,
  onSelectionChange,
  dependencies,
  selections,
  isLast
}: OptionRendererProps) {
  const hasValue = selection?.valueId || (selection?.customValue && selection.customValue.trim());

  return (
    <Stack spacing="tight" padding="base" background={hasValue ? "surface" : "subdued"}>
      {/* Option Header */}
      <Stack direction="horizontal" spacing="tight" alignment="center">
        <Text emphasis="strong">
          {option.name}
        </Text>
        {option.required && (
          <Badge status="attention" size="small">Required</Badge>
        )}
        {hasValue && (
          <Badge status="success" size="small">✓</Badge>
        )}
      </Stack>

      {/* Option Input */}
      {renderOptionInput(option, selection, onSelectionChange)}

      {/* Separator (except for last option) */}
      {!isLast && (
        <div style={{ 
          height: '1px', 
          backgroundColor: '#e1e3e5', 
          margin: '1rem 0' 
        }} />
      )}
    </Stack>
  );
}

function renderOptionInput(
  option: ProductOption,
  selection: OptionSelection | undefined,
  onSelectionChange: (optionId: string, valueId?: string, customValue?: string) => void
) {
  switch (option.type) {
    case 'single_line_text':
      return (
        <TextField
          value={selection?.customValue || ''}
          onChange={(value) => onSelectionChange(option.id, undefined, value)}
          placeholder={option.placeholder || `Enter ${option.name.toLowerCase()}...`}
        />
      );

    case 'multi_line_text':
      return (
        <TextField
          value={selection?.customValue || ''}
          onChange={(value) => onSelectionChange(option.id, undefined, value)}
          placeholder={option.placeholder || `Enter ${option.name.toLowerCase()}...`}
          multiline={3}
        />
      );

    case 'number':
      return (
        <TextField
          type="number"
          value={selection?.customValue || ''}
          onChange={(value) => onSelectionChange(option.id, undefined, value)}
          placeholder="Enter a number..."
        />
      );

    case 'dropdown':
      const dropdownOptions = [
        { label: `Choose ${option.name}...`, value: '' },
        ...option.values.map(value => ({
          label: formatValueLabel(value, true),
          value: value.id
        }))
      ];
      
      return (
        <SegmentedControl
          options={dropdownOptions}
          selected={selection?.valueId || ''}
          onChange={(valueId) => onSelectionChange(option.id, valueId || undefined)}
        />
      );

    case 'radio_buttons':
      // For radio buttons, we'll use a segmented control if few options, otherwise a list
      if (option.values.length <= 3) {
        const radioOptions = option.values.map(value => ({
          label: formatValueLabel(value, true),
          value: value.id
        }));
        
        return (
          <SegmentedControl
            options={radioOptions}
            selected={selection?.valueId || ''}
            onChange={(valueId) => onSelectionChange(option.id, valueId)}
          />
        );
      } else {
        // For many options, use buttons
        return (
          <Stack spacing="tight">
            {option.values.map(value => (
              <Button
                key={value.id}
                title={formatValueLabel(value, true)}
                onPress={() => {
                  if (selection?.valueId === value.id) {
                    onSelectionChange(option.id, undefined);
                  } else {
                    onSelectionChange(option.id, value.id);
                  }
                }}
                kind={selection?.valueId === value.id ? "primary" : "secondary"}
              />
            ))}
          </Stack>
        );
      }

    case 'checkbox':
      // For checkboxes, use toggle buttons
      return (
        <Stack spacing="tight">
          {option.values.map(value => {
            const currentValues = selection?.valueId?.split(',') || [];
            const isSelected = currentValues.includes(value.id);
            
            return (
              <Button
                key={value.id}
                title={`${isSelected ? '✓ ' : ''}${formatValueLabel(value, true)}`}
                onPress={() => {
                  let newValues;
                  
                  if (isSelected) {
                    newValues = currentValues.filter(id => id !== value.id);
                  } else {
                    newValues = [...currentValues, value.id];
                  }
                  
                  onSelectionChange(
                    option.id, 
                    newValues.length > 0 ? newValues.join(',') : undefined
                  );
                }}
                kind={isSelected ? "primary" : "secondary"}
              />
            );
          })}
        </Stack>
      );

    default:
      return (
        <Text size="small" appearance="subdued">
          Option type "{option.type}" not yet supported in POS
        </Text>
      );
  }
}