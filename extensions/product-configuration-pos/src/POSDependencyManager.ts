// src/POSDependencyManager.ts - POS-compatible dependency logic
import type { ProductOption, Dependency, OptionSelection } from './utils';

export class POSDependencyManager {
  private dependencies: Dependency[] = [];
  private debugMode: boolean = false;

  constructor(dependencies: Dependency[] = [], debugMode = false) {
    this.dependencies = [...dependencies];
    this.debugMode = debugMode;
    
    if (this.debugMode) {
      console.log('🔗 POSDependencyManager initialized with', dependencies.length, 'dependencies');
    }
  }

  /**
   * Get all dependencies that affect a specific child option
   */
  getDependenciesForOption(optionId: string): Dependency[] {
    return this.dependencies.filter(dep => dep.childOptionId === optionId);
  }

  /**
   * Get all dependencies triggered by a specific parent option/value combination
   */
  getDependenciesTriggeredBy(parentOptionId: string, parentValueId: string): Dependency[] {
    return this.dependencies.filter(dep => 
      dep.parentOptionId === parentOptionId && dep.parentValueId === parentValueId
    );
  }

  /**
   * Check if an option should be visible based on current selections
   */
  isOptionVisible(
    option: ProductOption,
    selections: OptionSelection[]
  ): boolean {
    const relevantDependencies = this.getDependenciesForOption(option.id);
    
    // If no dependencies, option is always visible
    if (relevantDependencies.length === 0) {
      return true;
    }

    if (this.debugMode) {
      console.log(`🔍 Checking visibility for option "${option.name}" (${option.id})`);
      console.log(`📋 Found ${relevantDependencies.length} relevant dependencies`);
    }

    // Check each dependency to see if any make this option visible
    for (const dep of relevantDependencies) {
      const parentSelection = selections.find(s => s.optionId === dep.parentOptionId);
      
      if (this.debugMode) {
        console.log(`  🔗 Dependency: ${dep.parentOptionId} = ${dep.parentValueId} → ${dep.action}`);
        console.log(`  📝 Parent selection:`, parentSelection);
      }

      if (!parentSelection?.valueId) {
        // Parent not selected - this dependency doesn't apply
        continue;
      }

      const isParentMatched = parentSelection.valueId === dep.parentValueId;
      
      if (this.debugMode) {
        console.log(`  ✅ Parent matched: ${isParentMatched}`);
      }

      if (isParentMatched) {
        switch (dep.action) {
          case 'SHOW':
          case 'REQUIRE':
            if (this.debugMode) {
              console.log(`  👁️ Option should be visible (${dep.action})`);
            }
            return true;
            
          case 'HIDE':
          case 'UNREQUIRE':
            if (this.debugMode) {
              console.log(`  🙈 Option should be hidden (${dep.action})`);
            }
            return false;
        }
      }
    }

    // If we have dependencies but none were triggered, hide the option
    // This is the default behavior for dependency-controlled options
    if (this.debugMode) {
      console.log(`  🔒 No dependencies triggered - option hidden by default`);
    }
    return false;
  }

  /**
   * Check if an option should be required based on current selections
   */
  isOptionRequired(
    option: ProductOption,
    selections: OptionSelection[]
  ): boolean {
    // Start with the option's base required status
    let isRequired = option.required;
    
    const relevantDependencies = this.getDependenciesForOption(option.id);
    
    // Check dependencies that modify requirement status
    for (const dep of relevantDependencies) {
      const parentSelection = selections.find(s => s.optionId === dep.parentOptionId);
      
      if (parentSelection?.valueId === dep.parentValueId) {
        switch (dep.action) {
          case 'REQUIRE':
            isRequired = true;
            break;
          case 'UNREQUIRE':
            isRequired = false;
            break;
        }
      }
    }
    
    return isRequired;
  }

  /**
   * Get filtered values for an option based on SHOW_VALUES/HIDE_VALUES dependencies
   */
  getVisibleValuesForOption(
    option: ProductOption,
    selections: OptionSelection[]
  ): typeof option.values {
    const relevantDependencies = this.getDependenciesForOption(option.id)
      .filter(dep => dep.action === 'SHOW_VALUES' || dep.action === 'HIDE_VALUES');
    
    // If no value-filtering dependencies, return all values
    if (relevantDependencies.length === 0) {
      return option.values;
    }

    let visibleValueIds = new Set(option.values.map(v => v.id));
    let hasActiveRule = false;

    for (const dep of relevantDependencies) {
      const parentSelection = selections.find(s => s.optionId === dep.parentOptionId);
      
      if (parentSelection?.valueId === dep.parentValueId) {
        hasActiveRule = true;
        
        if (dep.action === 'SHOW_VALUES') {
          // Only show the specified values
          visibleValueIds = new Set(dep.targetValues);
        } else if (dep.action === 'HIDE_VALUES') {
          // Hide the specified values
          dep.targetValues.forEach(valueId => {
            visibleValueIds.delete(valueId);
          });
        }
      }
    }

    // If no rules were active, show all values
    if (!hasActiveRule) {
      return option.values;
    }

    // Filter values based on visibility rules
    return option.values.filter(value => visibleValueIds.has(value.id));
  }

  /**
   * Apply all dependency rules to get the final option state
   */
  applyDependencies(
    options: ProductOption[],
    selections: OptionSelection[]
  ): ProductOption[] {
    return options
      .filter(option => this.isOptionVisible(option, selections))
      .map(option => ({
        ...option,
        required: this.isOptionRequired(option, selections),
        values: this.getVisibleValuesForOption(option, selections)
      }));
  }

  /**
   * Validate that all required options (considering dependencies) are filled
   */
  validateSelections(
    options: ProductOption[],
    selections: OptionSelection[]
  ): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    const processedOptions = this.applyDependencies(options, selections);

    for (const option of processedOptions) {
      if (!option.required) continue;

      const selection = selections.find(s => s.optionId === option.id);
      const hasValue = selection?.valueId || 
                      (selection?.customValue && selection.customValue.trim().length > 0);

      if (!hasValue) {
        errors.push(`${option.name} is required`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Get a summary of dependency effects for debugging
   */
  getDependencySummary(
    options: ProductOption[],
    selections: OptionSelection[]
  ): string[] {
    const summary: string[] = [];
    const optionMap = new Map(options.map(opt => [opt.id, opt]));

    for (const dep of this.dependencies) {
      const parentOption = optionMap.get(dep.parentOptionId);
      const childOption = optionMap.get(dep.childOptionId);
      const parentSelection = selections.find(s => s.optionId === dep.parentOptionId);

      if (!parentOption || !childOption) continue;

      const parentValue = parentOption.values.find(v => v.id === dep.parentValueId);
      const isActive = parentSelection?.valueId === dep.parentValueId;

      let status = isActive ? '✅ ACTIVE' : '⏸️ inactive';
      let description = `When "${parentOption.name}" is "${parentValue?.label || dep.parentValueId}"`;
      
      switch (dep.action) {
        case 'SHOW':
          description += ` → show "${childOption.name}"`;
          break;
        case 'HIDE':
          description += ` → hide "${childOption.name}"`;
          break;
        case 'REQUIRE':
          description += ` → require "${childOption.name}"`;
          break;
        case 'UNREQUIRE':
          description += ` → make "${childOption.name}" optional`;
          break;
        case 'SHOW_VALUES':
          const showLabels = dep.targetValues.map(valueId => {
            const value = childOption.values.find(v => v.id === valueId);
            return value?.label || valueId;
          });
          description += ` → show values: ${showLabels.join(', ')}`;
          break;
        case 'HIDE_VALUES':
          const hideLabels = dep.targetValues.map(valueId => {
            const value = childOption.values.find(v => v.id === valueId);
            return value?.label || valueId;
          });
          description += ` → hide values: ${hideLabels.join(', ')}`;
          break;
      }

      summary.push(`${status} ${description}`);
    }

    return summary;
  }

  /**
   * Clear all current selections and reset dependencies
   */
  reset(): void {
    if (this.debugMode) {
      console.log('🔄 POSDependencyManager reset');
    }
  }

  /**
   * Enable or disable debug mode
   */
  setDebugMode(enabled: boolean): void {
    this.debugMode = enabled;
    console.log(`🔧 POSDependencyManager debug mode: ${enabled ? 'enabled' : 'disabled'}`);
  }
}