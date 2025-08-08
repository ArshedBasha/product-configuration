// app/utils/dependencyManager.ts
// Centralized dependency management logic

export interface SimplifiedDependency {
  id?: string;
  parentOptionId: string;
  parentValueId: string;
  childOptionId: string;
  action: 'SHOW' | 'HIDE' | 'REQUIRE' | 'UNREQUIRE' | 'SHOW_VALUES' | 'HIDE_VALUES';
  targetValues: string[]; // Array of value IDs to show/hide, or empty for all
}

export interface OptionWithDependencies {
  id: string;
  name: string;
  type: string;
  required: boolean;
  values: Array<{
    id: string;
    label: string;
    priceAdjustment?: number;
  }>;
  dependencies?: SimplifiedDependency[];
}

export class DependencyManager {
  private dependencies: SimplifiedDependency[] = [];
  private debugMode: boolean = false;

  constructor(dependencies: SimplifiedDependency[] = [], debugMode = false) {
    this.dependencies = [...dependencies];
    this.debugMode = debugMode;
  }

  /**
   * Add a new dependency with validation
   */
 

addDependency(dependency: Omit<SimplifiedDependency, 'id'>): { success: boolean; error?: string; dependency?: SimplifiedDependency } {
  try {
    // Add debug logging
    if (this.debugMode) {
      console.log('➕ Adding dependency:', dependency);
    }

    // Enhanced validation with better error messages
    const validation = this.validateDependency(dependency);
    if (!validation.isValid) {
      if (this.debugMode) {
        console.error('❌ Dependency validation failed:', validation.error);
      }
      return { success: false, error: validation.error };
    }

    // Check for duplicate dependencies (NEW)
    const duplicate = this.dependencies.find(dep => 
      dep.parentOptionId === dependency.parentOptionId &&
      dep.parentValueId === dependency.parentValueId &&
      dep.childOptionId === dependency.childOptionId &&
      dep.action === dependency.action
    );

    if (duplicate) {
      return { success: false, error: 'This dependency already exists' };
    }

    // Check for circular dependencies
    if (this.wouldCreateCircularDependency(dependency)) {
      return { success: false, error: 'This dependency would create a circular reference' };
    }

    // Create the new dependency with better ID generation
    const newDependency: SimplifiedDependency = {
      ...dependency,
      id: `dep_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };

    this.dependencies.push(newDependency);
    
    if (this.debugMode) {
      console.log('✅ Added dependency:', newDependency);
      console.log('📊 Total dependencies:', this.dependencies.length);
    }

    return { success: true, dependency: newDependency };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    if (this.debugMode) {
      console.error('💥 Error adding dependency:', errorMessage);
    }
    return { success: false, error: errorMessage };
  }
}

  /**
   * Remove a dependency by ID
   */
  removeDependency(dependencyId: string): boolean {
    const initialLength = this.dependencies.length;
    this.dependencies = this.dependencies.filter(dep => dep.id !== dependencyId);
    
    const removed = this.dependencies.length < initialLength;
    if (this.debugMode && removed) {
      console.log('🗑️ Removed dependency:', dependencyId);
    }
    
    return removed;
  }

  /**
   * Get all dependencies for a specific child option
   */
  getDependenciesForOption(optionId: string): SimplifiedDependency[] {
    return this.dependencies.filter(dep => dep.childOptionId === optionId);
  }

  /**
   * Get all dependencies triggered by a specific parent option/value combination
   */
  getDependenciesTriggeredBy(parentOptionId: string, parentValueId: string): SimplifiedDependency[] {
    return this.dependencies.filter(dep => 
      dep.parentOptionId === parentOptionId && dep.parentValueId === parentValueId
    );
  }

  /**
   * Validate a single dependency
   */
 // Step 2.2: Replace your validateDependency method with this enhanced version

private validateDependency(dependency: Omit<SimplifiedDependency, 'id'>): { isValid: boolean; error?: string } {
  // Check for empty or null values
  if (!dependency.parentOptionId || dependency.parentOptionId.trim() === '') {
    return { isValid: false, error: 'Parent option ID is required' };
  }

  if (!dependency.parentValueId || dependency.parentValueId.trim() === '') {
    return { isValid: false, error: 'Parent value ID is required' };
  }

  if (!dependency.childOptionId || dependency.childOptionId.trim() === '') {
    return { isValid: false, error: 'Child option ID is required' };
  }

  // Check for self-dependency
  if (dependency.parentOptionId === dependency.childOptionId) {
    return { isValid: false, error: 'An option cannot depend on itself' };
  }

  // Validate action
  const validActions = ['SHOW', 'HIDE', 'REQUIRE', 'UNREQUIRE', 'SHOW_VALUES', 'HIDE_VALUES'];
  if (!validActions.includes(dependency.action)) {
    return { isValid: false, error: `Invalid dependency action: ${dependency.action}. Must be one of: ${validActions.join(', ')}` };
  }

  // Enhanced validation for target values
  if (['SHOW_VALUES', 'HIDE_VALUES'].includes(dependency.action)) {
    if (!Array.isArray(dependency.targetValues)) {
      return { isValid: false, error: 'Target values must be an array for SHOW_VALUES/HIDE_VALUES actions' };
    }
    if (dependency.targetValues.length === 0) {
      return { isValid: false, error: 'At least one target value is required for SHOW_VALUES/HIDE_VALUES actions' };
    }
  } else {
    // For other actions, ensure targetValues is an empty array
    if (!Array.isArray(dependency.targetValues)) {
      dependency.targetValues = [];
    }
  }

  return { isValid: true };
}

  /**
   * Check if adding this dependency would create a circular reference
   */
  private wouldCreateCircularDependency(newDep: Omit<SimplifiedDependency, 'id'>): boolean {
    // Build a graph of all dependencies including the new one
    const graph = new Map<string, Set<string>>();
    
    // Add existing dependencies
    this.dependencies.forEach(dep => {
      if (!graph.has(dep.childOptionId)) {
        graph.set(dep.childOptionId, new Set());
      }
      graph.get(dep.childOptionId)!.add(dep.parentOptionId);
    });

    // Add the new dependency
    if (!graph.has(newDep.childOptionId)) {
      graph.set(newDep.childOptionId, new Set());
    }
    graph.get(newDep.childOptionId)!.add(newDep.parentOptionId);

    // Check for cycles using DFS
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const hasCycle = (nodeId: string): boolean => {
      if (recursionStack.has(nodeId)) {
        if (this.debugMode) {
          console.log('🔄 Circular dependency detected at node:', nodeId);
        }
        return true;
      }
      
      if (visited.has(nodeId)) {
        return false;
      }

      visited.add(nodeId);
      recursionStack.add(nodeId);

      const dependencies = graph.get(nodeId) || new Set();
      for (const dependencyId of dependencies) {
        if (hasCycle(dependencyId)) {
          return true;
        }
      }

      recursionStack.delete(nodeId);
      return false;
    };

    // Check all nodes for cycles
    for (const nodeId of graph.keys()) {
      if (hasCycle(nodeId)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Validate all dependencies against a set of options
   */
  // Replace your validateAgainstOptions method with this fixed version

validateAgainstOptions(options: OptionWithDependencies[]): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!Array.isArray(options)) {
    errors.push('Options array is required for validation');
    return { isValid: false, errors };
  }

  const optionIds = new Set(options.map(opt => opt.id));
  const optionMap = new Map(options.map(opt => [opt.id, opt]));

  this.dependencies.forEach((dep, index) => {
    const depNumber = index + 1;

    // Check if parent option exists
    if (!optionIds.has(dep.parentOptionId)) {
      errors.push(`Dependency ${depNumber}: Parent option "${dep.parentOptionId}" not found`);
      return;
    }

    // Check if child option exists
    if (!optionIds.has(dep.childOptionId)) {
      errors.push(`Dependency ${depNumber}: Child option "${dep.childOptionId}" not found`);
      return;
    }

    // Check if parent value exists - ENHANCED MATCHING
    const parentOption = optionMap.get(dep.parentOptionId);
    if (parentOption) {
      console.log(`🔍 Looking for parent value "${dep.parentValueId}" in option "${parentOption.name}"`);
      console.log(`📋 Available values:`, parentOption.values?.map(v => ({ id: v.id, label: v.label })));
      
      const parentValue = parentOption.values.find(val => {
        // Try multiple matching strategies
        if (val.id === dep.parentValueId) return true;
        if (val.label === dep.parentValueId) return true;
        if (val.id && val.id.toLowerCase() === dep.parentValueId.toLowerCase()) return true;
        if (val.label && val.label.toLowerCase() === dep.parentValueId.toLowerCase()) return true;
        return false;
      });
      
      if (!parentValue) {
        console.warn(`❌ Parent value "${dep.parentValueId}" not found in option "${parentOption.name}"`);
        console.warn(`Available values:`, parentOption.values?.map(v => `"${v.label}" (ID: "${v.id}")`) || []);
        errors.push(`Dependency ${depNumber}: Parent value "${dep.parentValueId}" not found in option "${parentOption.name}"`);
      } else {
        console.log(`✅ Found parent value:`, { id: parentValue.id, label: parentValue.label });
      }
    }

    // Check target values for SHOW_VALUES/HIDE_VALUES actions - ENHANCED MATCHING
    if (['SHOW_VALUES', 'HIDE_VALUES'].includes(dep.action)) {
      const childOption = optionMap.get(dep.childOptionId);
      if (childOption && Array.isArray(dep.targetValues) && dep.targetValues.length > 0) {
        console.log(`🔍 Looking for target values in child option "${childOption.name}"`);
        console.log(`📋 Target values to find:`, dep.targetValues);
        console.log(`📋 Available child values:`, childOption.values?.map(v => ({ id: v.id, label: v.label })));
        
        const childValueIds = new Set();
        childOption.values?.forEach(val => {
          // Add all possible matching variations
          if (val.id) childValueIds.add(val.id);
          if (val.label) childValueIds.add(val.label);
          if (val.id) childValueIds.add(val.id.toLowerCase());
          if (val.label) childValueIds.add(val.label.toLowerCase());
        });
        
        const invalidTargetValues = dep.targetValues.filter(valueId => {
          const found = childValueIds.has(valueId) || 
                       childValueIds.has(valueId.toLowerCase());
          if (!found) {
            console.warn(`❌ Target value "${valueId}" not found`);
          }
          return !found;
        });
        
        if (invalidTargetValues.length > 0) {
          errors.push(`Dependency ${depNumber}: Target values [${invalidTargetValues.join(', ')}] not found in child option "${childOption.name}"`);
        }
      }
    }
  });

  console.log(`🔍 Validation complete. Found ${errors.length} errors:`, errors);

  return {
    isValid: errors.length === 0,
    errors
  };
}

  /**
   * Get a human-readable summary of all dependencies
   */


// UPDATE THE getSummary METHOD in app/utils/dependencyManager.ts
// Find the existing getSummary method and replace it with this enhanced version:

getSummary(options: OptionWithDependencies[]): string[] {
  if (!Array.isArray(options) || options.length === 0) {
    return ['No options available for summary'];
  }

  const optionMap = new Map(options.map(opt => [opt.id, opt]));
  
  return this.dependencies.map((dep, index) => {
    const parentOption = optionMap.get(dep.parentOptionId);
    const childOption = optionMap.get(dep.childOptionId);
    
    if (!parentOption || !childOption) {
      return `Dependency ${index + 1}: Invalid dependency (missing options)`;
    }

    // Enhanced value resolution with multiple matching strategies
    const findValueInOption = (option: OptionWithDependencies, valueId: string): any => {
      if (!option.values || !Array.isArray(option.values)) {
        return null;
      }

      return option.values.find(val => 
        val.id === valueId || 
        val.label === valueId ||
        (val.id && val.id.toLowerCase() === valueId.toLowerCase()) ||
        (val.label && val.label.toLowerCase() === valueId.toLowerCase())
      );
    };

    const parentValue = findValueInOption(parentOption, dep.parentValueId);

    if (!parentValue) {
      return `When "${parentOption.name}" is "${dep.parentValueId}", ${dep.action.toLowerCase().replace('_', ' ')} "${childOption.name}"`;
    }

    let actionText = '';
    switch (dep.action) {
      case 'SHOW_VALUES':
        if (Array.isArray(dep.targetValues) && dep.targetValues.length > 0) {
          const showValues = dep.targetValues.map(valueId => {
            const value = findValueInOption(childOption, valueId);
            return value ? value.label : valueId;
          }).filter(Boolean);
          actionText = `show only: ${showValues.join(', ')}`;
        } else {
          actionText = 'show all values';
        }
        break;
      case 'HIDE_VALUES':
        if (Array.isArray(dep.targetValues) && dep.targetValues.length > 0) {
          const hideValues = dep.targetValues.map(valueId => {
            const value = findValueInOption(childOption, valueId);
            return value ? value.label : valueId;
          }).filter(Boolean);
          actionText = `hide: ${hideValues.join(', ')}`;
        } else {
          actionText = 'hide all values';
        }
        break;
      default:
        actionText = dep.action.toLowerCase().replace('_', ' ');
    }

    return `When "${parentOption.name}" is "${parentValue.label}", ${actionText} in "${childOption.name}"`;
  });
}

  /**
   * Export dependencies for saving to database
   */
  exportForDatabase(): Array<{
    parentOptionId: string;
    parentValueId: string;
    childOptionId: string;
    action: string;
    targetValues: string;
  }> {
    return this.dependencies.map(dep => ({
      parentOptionId: dep.parentOptionId,
      parentValueId: dep.parentValueId,
      childOptionId: dep.childOptionId,
      action: dep.action,
      targetValues: JSON.stringify(dep.targetValues)
    }));
  }

  /**
   * Get all dependencies
   */
  getAllDependencies(): SimplifiedDependency[] {
    return [...this.dependencies];
  }

  /**
   * Clear all dependencies
   */
  clearAll(): void {
    this.dependencies = [];
    if (this.debugMode) {
      console.log('🧹 Cleared all dependencies');
    }
  }
}

// Utility functions for working with dependencies
export const DependencyUtils = {
  /**
   * Create a dependency manager from database data
   */
  fromDatabaseData(dbDependencies: any[]): DependencyManager {
    const dependencies: SimplifiedDependency[] = dbDependencies.map(dep => ({
      id: dep.id,
      parentOptionId: dep.parentOptionId,
      parentValueId: dep.parentValueId,
      childOptionId: dep.childOptionId || dep.dependentOptionId, // Handle old field name
      action: dep.action,
      targetValues: dep.targetValues ? JSON.parse(dep.targetValues) : []
    }));

    return new DependencyManager(dependencies);
  },

  /**
   * Generate a visual representation of dependency flow
   */
  generateFlowData(dependencies: SimplifiedDependency[], options: OptionWithDependencies[]) {
  const optionMap = new Map(options.map(opt => [opt.id, opt]));
  
  return dependencies.map(dep => {
    const parentOption = optionMap.get(dep.parentOptionId);
    const childOption = optionMap.get(dep.childOptionId);
    
    // Find parent value label
    let parentValueLabel = dep.parentValueId;
    if (parentOption?.values) {
      const parentValue = parentOption.values.find(val => val.id === dep.parentValueId);
      if (parentValue) {
        parentValueLabel = parentValue.label;
      }
    }
    
    // Find target value labels
    let targetValueLabels: string[] = [];
    if (childOption?.values && Array.isArray(dep.targetValues)) {
      targetValueLabels = dep.targetValues.map(valueId => {
        const value = childOption.values.find(val => val.id === valueId);
        return value ? value.label : valueId;
      }).filter(Boolean);
    }

    return {
      id: dep.id,
      parentOption: parentOption?.name || 'Unknown',
      parentValue: parentValueLabel,
      childOption: childOption?.name || 'Unknown',
      action: dep.action,
      targetValues: targetValueLabels,
      isValid: !!(parentOption && childOption)
    };
  });
  }
};