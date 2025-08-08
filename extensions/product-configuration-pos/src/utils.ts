// src/utils-enhanced.ts - Complete dependency management for POS
export interface ProductOption {
  id: string;
  name: string;
  type: string;
  required: boolean;
  placeholder?: string;
  values: OptionValue[];
}

export interface OptionValue {
  id: string;
  label: string;
  leadTimeDays: number;
  priceAdjustment?: number;
  imageUrl?: string;
}

export interface OptionDependency {
  id: string;
  parentOptionId: string;
  parentValueId: string;
  childOptionId: string;
  action: 'SHOW' | 'HIDE' | 'REQUIRE' | 'UNREQUIRE' | 'SHOW_VALUES' | 'HIDE_VALUES';
  targetValues: string[];
}

export interface OptionSelection {
  optionId: string;
  valueId?: string;
  customValue?: string;
}

export interface OptionVisibilityState {
  isVisible: boolean;
  isRequired: boolean;
  availableValues: string[]; // Empty array means all values available
  reason?: string; // Debug info about why state changed
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  completionPercentage: number;
}

/**
 * Enhanced dependency processing engine
 */
export class POSDependencyEngine {
  private options: ProductOption[];
  private dependencies: OptionDependency[];
  private debugMode: boolean;

  constructor(options: ProductOption[], dependencies: OptionDependency[], debugMode = false) {
    this.options = options;
    this.dependencies = dependencies;
    this.debugMode = debugMode;
  }

  /**
   * Process all dependencies based on current selections
   */
  processSelections(selections: OptionSelection[]): Record<string, OptionVisibilityState> {
    if (this.debugMode) {
      console.log('🔄 Processing dependencies:', { selections, dependencies: this.dependencies.length });
    }

    // Initialize all options with their default state
    const visibility: Record<string, OptionVisibilityState> = {};
    this.options.forEach(option => {
      visibility[option.id] = {
        isVisible: true,
        isRequired: option.required,
        availableValues: [],
        reason: 'default'
      };
    });

    // Process each dependency
    this.dependencies.forEach(dep => {
      const parentSelection = selections.find(sel => sel.optionId === dep.parentOptionId);
      const isDependencyTriggered = parentSelection?.valueId === dep.parentValueId;

      if (!isDependencyTriggered) {
        return; // Skip this dependency
      }

      if (this.debugMode) {
        console.log('✅ Dependency triggered:', dep);
      }

      // Apply the dependency action
      this.applyDependencyAction(dep, visibility);
    });

    // Post-process to handle conflicts and edge cases
    this.resolveConflicts(visibility);

    if (this.debugMode) {
      console.log('📊 Final visibility state:', visibility);
    }

    return visibility;
  }

  /**
   * Apply a single dependency action
   */
  private applyDependencyAction(
    dependency: OptionDependency, 
    visibility: Record<string, OptionVisibilityState>
  ): void {
    const childVisibility = visibility[dependency.childOptionId];
    if (!childVisibility) return;

    switch (dependency.action) {
      case 'SHOW':
        childVisibility.isVisible = true;
        childVisibility.reason = `shown by ${dependency.parentOptionId}`;
        break;
        
      case 'HIDE':
        childVisibility.isVisible = false;
        childVisibility.reason = `hidden by ${dependency.parentOptionId}`;
        break;
        
      case 'REQUIRE':
        childVisibility.isRequired = true;
        childVisibility.reason = `required by ${dependency.parentOptionId}`;
        break;
        
      case 'UNREQUIRE':
        childVisibility.isRequired = false;
        childVisibility.reason = `unrequired by ${dependency.parentOptionId}`;
        break;
        
      case 'SHOW_VALUES':
        if (dependency.targetValues.length > 0) {
          childVisibility.availableValues = dependency.targetValues;
          childVisibility.reason = `values filtered by ${dependency.parentOptionId}`;
        }
        break;
        
      case 'HIDE_VALUES':
        if (dependency.targetValues.length > 0) {
          const option = this.options.find(opt => opt.id === dependency.childOptionId);
          if (option) {
            const allValueIds = option.values.map(v => v.id);
            childVisibility.availableValues = allValueIds.filter(id => 
              !dependency.targetValues.includes(id)
            );
            childVisibility.reason = `values hidden by ${dependency.parentOptionId}`;
          }
        }
        break;
    }
  }

  /**
   * Resolve conflicts between multiple dependencies
   */
  private resolveConflicts(visibility: Record<string, OptionVisibilityState>): void {
    // Rule 1: If option is hidden, it cannot be required
    Object.values(visibility).forEach(vis => {
      if (!vis.isVisible) {
        vis.isRequired = false;
      }
    });

    // Rule 2: If no values are available, option should be hidden
    Object.entries(visibility).forEach(([optionId, vis]) => {
      const option = this.options.find(opt => opt.id === optionId);
      if (option && vis.availableValues.length > 0) {
        const availableCount = vis.availableValues.filter(valueId =>
          option.values.some(val => val.id === valueId)
        ).length;
        
        if (availableCount === 0) {
          vis.isVisible = false;
          vis.reason = 'no available values';
        }
      }
    });
  }

  /**
   * Get filtered values for an option
   */
  getAvailableValues(optionId: string, visibility: Record<string, OptionVisibilityState>): OptionValue[] {
    const option = this.options.find(opt => opt.id === optionId);
    if (!option) return [];

    const vis = visibility[optionId];
    if (!vis || !vis.isVisible) return [];

    if (vis.availableValues.length === 0) {
      return option.values; // All values available
    }

    return option.values.filter(value => vis.availableValues.includes(value.id));
  }

  /**
   * Clean selections based on visibility rules
   */
  cleanSelections(
    selections: OptionSelection[], 
    visibility: Record<string, OptionVisibilityState>
  ): OptionSelection[] {
    return selections.map(selection => {
      const vis = visibility[selection.optionId];
      
      // Clear selection if option is hidden
      if (!vis?.isVisible) {
        return {
          ...selection,
          valueId: undefined,
          customValue: undefined
        };
      }
      
      // Clear selection if selected value is not available
      if (selection.valueId && 
          vis.availableValues.length > 0 && 
          !vis.availableValues.includes(selection.valueId)) {
        return {
          ...selection,
          valueId: undefined,
          customValue: undefined
        };
      }
      
      return selection;
    });
  }
}

/**
 * Enhanced validation with dependency-aware requirements
 */
export function validateSelectionsEnhanced(
  options: ProductOption[],
  selections: OptionSelection[],
  visibility: Record<string, OptionVisibilityState>
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  let requiredCount = 0;
  let completedRequired = 0;

  Object.entries(visibility).forEach(([optionId, vis]) => {
    if (!vis.isVisible) return; // Skip hidden options
    
    const option = options.find(opt => opt.id === optionId);
    const selection = selections.find(sel => sel.optionId === optionId);
    
    if (!option) return;
    
    if (vis.isRequired) {
      requiredCount++;
      
      const hasValue = selection?.valueId || 
                      (selection?.customValue && selection.customValue.trim().length > 0);
      
      if (hasValue) {
        completedRequired++;
      } else {
        errors.push(`${option.name} is required`);
      }
    } else if (selection?.valueId || selection?.customValue?.trim()) {
      // Option has a value but is not required
      // This is fine, no warning needed for optional selections
    }
    
    // Check for incomplete selections on visible options
    if (!vis.isRequired && !selection?.valueId && !selection?.customValue?.trim() && option.values.length > 0) {
      // Don't add warnings for optional empty selections - this clutters the UI
    }
  });

  const completionPercentage = requiredCount > 0 ? Math.round((completedRequired / requiredCount) * 100) : 100;

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    completionPercentage
  };
}

/**
 * Enhanced product options fetching with dependencies
 */
export async function fetchProductOptionsEnhanced(
  productId: string, 
  shopDomain: string, 
  baseUrl: string
): Promise<{ 
  success: boolean; 
  options: ProductOption[]; 
  dependencies: OptionDependency[];
  error?: string; 
  message?: string 
}> {
  try {
    console.log('🔄 Fetching enhanced options for:', { productId, shopDomain });

    const numericId = extractProductId(productId);
    const url = `${baseUrl}/api/pos-options-enhanced?productId=${encodeURIComponent(numericId)}&shopDomain=${encodeURIComponent(shopDomain)}`;
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Shop-Domain': shopDomain,
      }
    });

    console.log('📡 Enhanced API Response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Enhanced API Error:', response.status, errorText);
      throw new Error(`Server error (${response.status})`);
    }

    const data = await response.json();
    
    console.log('📊 Enhanced API Response:', {
      success: data.success,
      optionsCount: data.options?.length || 0,
      dependenciesCount: data.dependencies?.length || 0,
      error: data.error,
      message: data.message
    });

    return {
      success: data.success !== false,
      options: data.options || [],
      dependencies: data.dependencies || [],
      error: data.error,
      message: data.message
    };

  } catch (error) {
    console.error('❌ Enhanced fetch error:', error);
    
    return { 
      success: false,
      options: [],
      dependencies: [],
      error: error instanceof Error ? error.message : 'Network error occurred'
    };
  }
}

/**
 * Extract product ID from Shopify GID format
 */
export function extractProductId(shopifyGid: string): string {
  if (!shopifyGid) return '';
  
  if (/^\d+$/.test(shopifyGid)) {
    return shopifyGid;
  }
  
  if (shopifyGid.includes('/')) {
    const parts = shopifyGid.split('/');
    const lastPart = parts.pop();
    if (lastPart && /^\d+$/.test(lastPart)) {
      return lastPart;
    }
  }
  
  return shopifyGid;
}

/**
 * Convert selections to Shopify cart properties with dependency info
 */
export function selectionsToPropertiesEnhanced(
  options: ProductOption[],
  selections: OptionSelection[],
  visibility: Record<string, OptionVisibilityState>
): { key: string; value: string }[] {
  const properties: { key: string; value: string }[] = [];
  
  selections
    .filter(selection => {
      const vis = visibility[selection.optionId];
      return vis?.isVisible && (selection.valueId || selection.customValue?.trim());
    })
    .forEach(selection => {
      const option = options.find(opt => opt.id === selection.optionId);
      if (!option) return;
      
      let value = '';
      
      if (selection.customValue?.trim()) {
        value = selection.customValue.trim();
      } else if (selection.valueId) {
        const optionValue = option.values.find(val => val.id === selection.valueId);
        value = optionValue?.label || '';
        
        // Add lead time info if applicable
        if (optionValue?.leadTimeDays && optionValue.leadTimeDays > 0) {
          properties.push({
            key: `${option.name} Lead Time`,
            value: `${optionValue.leadTimeDays} days`
          });
        }
      }
      
      if (value) {
        properties.push({
          key: option.name,
          value: value
        });
      }
    });
  
  // Add metadata
  const visibleOptions = Object.values(visibility).filter(v => v.isVisible).length;
  const totalOptions = options.length;
  
  properties.push({
    key: '_config_metadata',
    value: `${visibleOptions}/${totalOptions} options processed with dependencies`
  });
  
  properties.push({
    key: '_config_timestamp',
    value: new Date().toISOString()
  });
  
  return properties;
}

/**
 * Get selection summary with dependency context
 */
export function getSelectionSummaryEnhanced(
  options: ProductOption[],
  selections: OptionSelection[],
  visibility: Record<string, OptionVisibilityState>
): string {
  const visibleSelections = selections.filter(sel => {
    const vis = visibility[sel.optionId];
    return vis?.isVisible && (sel.valueId || sel.customValue?.trim());
  });

  const selectedItems = visibleSelections.map(sel => {
    const option = options.find(opt => opt.id === sel.optionId);
    if (!option) return null;
    
    let value = '';
    if (sel.customValue?.trim()) {
      value = sel.customValue.trim();
    } else if (sel.valueId) {
      const optionValue = option.values.find(val => val.id === sel.valueId);
      value = optionValue?.label || '';
    }
    
    return value ? `${option.name}: ${value}` : null;
  }).filter(Boolean);
  
  const hiddenCount = options.length - Object.values(visibility).filter(v => v.isVisible).length;
  const summaryText = selectedItems.length > 0 ? selectedItems.join(' | ') : 'No options selected';
  
  if (hiddenCount > 0) {
    return `${summaryText} (${hiddenCount} options hidden by dependencies)`;
  }
  
  return summaryText;
}

/**
 * Initialize empty selections for all options
 */
export function initializeSelectionsEnhanced(options: ProductOption[]): OptionSelection[] {
  return options.map(option => ({
    optionId: option.id,
    valueId: undefined,
    customValue: undefined
  }));
}

/**
 * Calculate maximum lead time from visible selections
 */
export function calculateMaxLeadTimeEnhanced(
  options: ProductOption[],
  selections: OptionSelection[],
  visibility: Record<string, OptionVisibilityState>
): number {
  let maxLeadTime = 0;
  
  selections
    .filter(sel => {
      const vis = visibility[sel.optionId];
      return vis?.isVisible && sel.valueId;
    })
    .forEach(selection => {
      const option = options.find(opt => opt.id === selection.optionId);
      const value = option?.values.find(val => val.id === selection.valueId);
      
      if (value?.leadTimeDays && value.leadTimeDays > maxLeadTime) {
        maxLeadTime = value.leadTimeDays;
      }
    });
  
  return maxLeadTime;
}

/**
 * Get completion progress with dependency awareness
 */
export function getCompletionProgressEnhanced(
  options: ProductOption[],
  selections: OptionSelection[],
  visibility: Record<string, OptionVisibilityState>
): { 
  completed: number; 
  total: number; 
  percentage: number;
  visible: number;
  hidden: number;
} {
  const visibleOptions = Object.entries(visibility).filter(([_, vis]) => vis.isVisible);
  const requiredVisibleOptions = visibleOptions.filter(([_, vis]) => vis.isRequired);
  
  const completedRequired = selections.filter(sel => {
    const vis = visibility[sel.optionId];
    return vis?.isVisible && vis.isRequired && sel.valueId;
  });
  
  const completed = completedRequired.length;
  const total = requiredVisibleOptions.length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 100;
  
  return { 
    completed, 
    total, 
    percentage,
    visible: visibleOptions.length,
    hidden: options.length - visibleOptions.length
  };
}
// Add this to your utils.ts file

/**
 * Convert selections to Shopify cart properties with SINGLE maximum lead time
 */
export function selectionsToPropertiesWithMaxLeadTime(
  options: ProductOption[],
  selections: OptionSelection[],
  optionVisibility: Record<string, OptionVisibilityState>
): { key: string; value: string }[] {
  const properties: { key: string; value: string }[] = [];
  
  let maxLeadTime = 0;
  const leadTimeContributors: { option: string; value: string; days: number }[] = [];
  
  // Process all visible selections
  selections
    .filter(selection => {
      const vis = optionVisibility[selection.optionId];
      return vis?.isVisible && (selection.valueId || selection.customValue?.trim());
    })
    .forEach(selection => {
      const option = options.find(opt => opt.id === selection.optionId);
      if (!option) return;
      
      let value = '';
      let leadTimeDays = 0;
      
      if (selection.customValue?.trim()) {
        value = selection.customValue.trim();
        // Custom values don't have lead times
      } else if (selection.valueId) {
        const visibility = optionVisibility[selection.optionId];
        const searchValues = visibility?.filteredValues || option.values;
        const optionValue = searchValues.find(val => val.id === selection.valueId);
        
        if (optionValue) {
          value = optionValue.label;
          leadTimeDays = optionValue.leadTimeDays || 0;
          
          // Track for maximum lead time calculation
          if (leadTimeDays > 0) {
            if (leadTimeDays > maxLeadTime) {
              maxLeadTime = leadTimeDays;
            }
            leadTimeContributors.push({
              option: option.name,
              value: optionValue.label,
              days: leadTimeDays
            });
          }
        }
      }
      
      // Add option selection property (without individual lead time)
      if (value) {
        properties.push({
          key: option.name,
          value: value
        });
      }
    });
  
  // Add SINGLE maximum lead time property if any lead time exists
  if (maxLeadTime > 0) {
    properties.push({
      key: 'Lead Time',
      value: `${maxLeadTime} days`
    });
  }
  
  // Add configuration metadata
  const visibleOptions = Object.values(optionVisibility).filter(v => v.isVisible).length;
  const totalOptions = options.length;
  
  properties.push({
    key: '_config_metadata',
    value: `${visibleOptions}/${totalOptions} options processed with dependencies`
  });
  
  properties.push({
    key: '_config_timestamp',
    value: new Date().toISOString()
  });
  
  return properties;
}

/**
 * Get the maximum lead time from current selections
 */
export function getMaximumLeadTime(
  options: ProductOption[],
  selections: OptionSelection[],
  optionVisibility: Record<string, OptionVisibilityState>
): { 
  maxDays: number; 
  contributors: Array<{ option: string; value: string; days: number }>;
  hasLeadTime: boolean;
} {
  let maxDays = 0;
  const contributors: Array<{ option: string; value: string; days: number }> = [];
  
  selections
    .filter(sel => {
      const vis = optionVisibility[sel.optionId];
      return vis?.isVisible && sel.valueId;
    })
    .forEach(selection => {
      const option = options.find(opt => opt.id === selection.optionId);
      if (!option || !selection.valueId) return;
      
      const visibility = optionVisibility[selection.optionId];
      const searchValues = visibility?.filteredValues || option.values;
      const value = searchValues.find(val => val.id === selection.valueId);
      
      if (value?.leadTimeDays && value.leadTimeDays > 0) {
        if (value.leadTimeDays > maxDays) {
          maxDays = value.leadTimeDays;
        }
        
        contributors.push({
          option: option.name,
          value: value.label,
          days: value.leadTimeDays
        });
      }
    });
  
  return {
    maxDays,
    contributors,
    hasLeadTime: maxDays > 0
  };
}