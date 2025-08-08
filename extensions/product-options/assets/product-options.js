(function() {
  'use strict';

  class ProductOptionsApp {
    constructor(productId) {
      this.productId = productId;
      this.container = document.getElementById(`product-options-${productId}`);
      this.data = window.ProductOptionsData[productId];
      this.options = [];
      this.dependencies = [];
      this.selectedValues = {};
      this.totalLeadTime = 0; // NEW: Track total lead time

      if (this.container && this.data) {
        this.init();
      }
    }

    async init() {
      try {
        // REMOVED: this.captureBasePrice();
        await this.loadOptions();
        this.render();
        this.setupEventListeners();
        
        // Setup enhanced cart integration with validation
        this.setupEnhancedCartIntegration();
        
        // Store reference for debugging
        this.container._app = this;
      } catch (error) {
        console.error('Product Options App Error:', error);
        this.showError('Failed to load product options');
      }
    }

    async loadOptions() {
      try {
        console.log('🔄 Loading options from:', `${this.data.appUrl}/api/product-options?productId=gid://shopify/Product/${this.productId}`);
        
        // Add cache-busting parameter
        const cacheBuster = Date.now();
        const response = await fetch(`${this.data.appUrl}/api/product-options?productId=gid://shopify/Product/${this.productId}&_cb=${cacheBuster}`);
        
        console.log('🔄 Response status:', response.status);
        console.log('🔄 Response ok:', response.ok);
        
        if (!response.ok) {
          const errorText = await response.text();
          console.error('🔄 Response error:', errorText);
          throw new Error(`Failed to load options: ${response.status} - ${errorText}`);
        }
        
        const data = await response.json();
        console.log('🔄 API Response:', data);
        
        this.options = data.options || [];
        this.dependencies = data.dependencies || [];
        
        console.log('Loaded options:', this.options);
        console.log('Loaded dependencies:', this.dependencies);
      } catch (error) {
        console.error('Error loading options:', error);
        console.error('Error details:', error.message);
        throw error;
      }
    }

    render() {
      if (this.options.length === 0) {
        this.container.style.display = 'none';
        return;
      }

      console.log('🏗️ Rendering options with their values:');
      this.options.forEach(option => {
        console.log(`Option: ${option.name} (ID: ${option.id})`);
        option.values.forEach(value => {
          console.log(`  Value: ${value.label} (ID: ${value.id}, Lead Time: ${value.leadTimeDays || 0} days)`);
        });
      });

      const optionsHtml = this.options.map(option => this.renderOption(option)).join('');
      
      this.container.innerHTML = `
        <div class="product-options-content">
          <h3 style="margin: 0 0 16px 0; font-size: 18px; color: #333;">Customize Your Product</h3>
          ${optionsHtml}
          <!-- Lead Time Display -->
          <div class="lead-time-display" style="display: none;">
            <div style="background: #e3f2fd; border: 1px solid #1976d2; border-radius: 8px; padding: 16px; margin: 16px 0; text-align: center;">
              <div style="display: flex; align-items: center; justify-content: center; gap: 8px; color: #1976d2;">
                <span style="font-size: 20px;">⏱️</span>
                <span style="font-weight: bold; font-size: 16px;">Estimated Lead Time: <span id="total-lead-time">Calculating...</span></span>
              </div>
            </div>
          </div>
        </div>
      `;
      
      // Calculate initial lead time
      this.updateLeadTimeDisplay();
    }

    renderOption(option) {
      const requiredClass = option.required ? 'option-required' : '';
      
      switch (option.type) {
        case 'single_line_text':
          return `
            <div class="option-group" data-option-id="${option.id}">
              <label class="option-label ${requiredClass}">${option.name}</label>
              <input 
                type="text" 
                class="option-input" 
                data-option-id="${option.id}" 
                placeholder="${option.placeholder || ''}" 
                ${option.required ? 'required' : ''}
              >
              <div class="error-message" style="display: none;"></div>
            </div>
          `;
        
        case 'multi_line_text':
          return `
            <div class="option-group" data-option-id="${option.id}">
              <label class="option-label ${requiredClass}">${option.name}</label>
              <textarea 
                class="option-input" 
                data-option-id="${option.id}" 
                placeholder="${option.placeholder || ''}" 
                rows="3"
                ${option.required ? 'required' : ''}
              ></textarea>
              <div class="error-message" style="display: none;"></div>
            </div>
          `;
        
        case 'dropdown':
          const selectOptions = option.values.map(val => 
            `<option value="${val.id}" data-lead-time="${val.leadTimeDays || 0}">
              ${val.label}${val.leadTimeDays > 0 ? ` (+${val.leadTimeDays} day${val.leadTimeDays !== 1 ? 's' : ''})` : ''}
            </option>`
          ).join('');
          
          return `
            <div class="option-group" data-option-id="${option.id}">
              <label class="option-label ${requiredClass}">${option.name}</label>
              <select class="option-select" data-option-id="${option.id}" ${option.required ? 'required' : ''}>
                <option value="">Choose an option...</option>
                ${selectOptions}
              </select>
              <div class="error-message" style="display: none;"></div>
            </div>
          `;
        
        case 'radio_buttons':
          const radioOptions = option.values.map(val => 
            `<label class="option-value" data-value-id="${val.id}">
              <input type="radio" name="option_${option.id}" value="${val.id}" data-lead-time="${val.leadTimeDays || 0}">
              ${val.imageUrl ? `<img src="${val.imageUrl}" alt="${val.label}" class="option-image">` : ''}
              <span class="option-text">
                <span class="option-label">${val.label}</span>
                ${val.leadTimeDays > 0 ? 
                  `<span class="lead-time-badge">+${val.leadTimeDays} day${val.leadTimeDays !== 1 ? 's' : ''}</span>` : 
                  ''
                }
              </span>
            </label>`
          ).join('');
          
          return `
            <div class="option-group" data-option-id="${option.id}">
              <label class="option-label ${requiredClass}">${option.name}</label>
              <div class="option-values">
                ${radioOptions}
              </div>
              <div class="error-message" style="display: none;"></div>
            </div>
          `;

        case 'checkbox':
          const checkboxOptions = option.values.map(val => 
            `<label class="option-value checkbox-option" data-value-id="${val.id}">
              <input type="checkbox" name="option_${option.id}_${val.id}" value="${val.id}" data-lead-time="${val.leadTimeDays || 0}">
              ${val.imageUrl ? `<img src="${val.imageUrl}" alt="${val.label}" class="option-image">` : ''}
              <span class="option-text">
                <span class="option-label">${val.label}</span>
                ${val.leadTimeDays > 0 ? 
                  `<span class="lead-time-badge">+${val.leadTimeDays} day${val.leadTimeDays !== 1 ? 's' : ''}</span>` : 
                  ''
                }
              </span>
            </label>`
          ).join('');
          
          return `
            <div class="option-group" data-option-id="${option.id}">
              <label class="option-label ${requiredClass}">${option.name}</label>
              <div class="option-values checkbox-group">
                ${checkboxOptions}
              </div>
              <div class="error-message" style="display: none;"></div>
            </div>
          `;
        
        default:
          return '';
      }
    }

    setupEventListeners() {
      // Handle all option changes
      this.container.addEventListener('change', (e) => {
        if (e.target.matches('.option-input, .option-select, input[type="radio"], input[type="checkbox"]')) {
          this.handleOptionChange(e.target);
        }
      });

      // Handle radio button visual selection
      this.container.addEventListener('click', (e) => {
        if (e.target.closest('.option-value') && !e.target.closest('.checkbox-option')) {
          const valueElement = e.target.closest('.option-value');
          const radio = valueElement.querySelector('input[type="radio"]');
          if (radio && !radio.checked) {
            radio.checked = true;
            this.handleOptionChange(radio);
          }
        }
      });
    }

    handleOptionChange(element) {
      const optionId = element.dataset.optionId || element.name.replace('option_', '').split('_')[0];
      
      console.log('🔄 Option changed:', optionId, 'element type:', element.type);
      
      if (element.type === 'checkbox') {
        this.handleCheckboxChange(optionId, element);
      } else {
        const value = element.value;
        this.selectedValues[optionId] = value;
      }
      
      // Clear any error messages for this option
      this.clearError(optionId);
      
      // Update visual state
      if (element.type === 'radio') {
        this.updateRadioStyles(element);
      }
      if (element.type === 'checkbox') {
        this.updateCheckboxStyles(element);
      }
      
      // Process dependencies
      if (element.type !== 'checkbox') {
        this.processDependencies(optionId, this.selectedValues[optionId]);
      }
      
      // Update lead time display and cart properties
      this.updateLeadTimeDisplay();
      this.updateCartPropertiesImmediately();
      
      console.log('🔄 All selected values:', this.selectedValues);
    }

    handleCheckboxChange(optionId, checkbox) {
      // Initialize array if it doesn't exist
      if (!this.selectedValues[optionId] || !Array.isArray(this.selectedValues[optionId])) {
        this.selectedValues[optionId] = [];
      }

      const value = checkbox.value;
      const values = this.selectedValues[optionId];

      if (checkbox.checked) {
        // Add value if not already present
        if (!values.includes(value)) {
          values.push(value);
        }
      } else {
        // Remove value
        const index = values.indexOf(value);
        if (index > -1) {
          values.splice(index, 1);
        }
      }

      console.log('🔄 Checkbox values for', optionId, ':', values);
    }

    updateCheckboxStyles(checkbox) {
      const valueElement = checkbox.closest('.option-value');
      if (valueElement) {
        if (checkbox.checked) {
          valueElement.classList.add('selected');
        } else {
          valueElement.classList.remove('selected');
        }
      }
    }

    // NEW: Calculate and display total lead time
    // NEW: Calculate and display total lead time - UPDATED to take maximum instead of sum
    updateLeadTimeDisplay() {
    let maxLeadTime = 0; // Changed from totalAdditionalDays to maxLeadTime
    
    // Calculate maximum lead time from selected options
    Object.entries(this.selectedValues).forEach(([optionId, value]) => {
        const option = this.options.find(opt => opt.id === optionId);
        if (!option || !option.values) return;

        if (Array.isArray(value)) {
        // For checkboxes, find the maximum lead time among selected values
        value.forEach(valueId => {
            const optionValue = option.values.find(val => val.id === valueId);
            if (optionValue && optionValue.leadTimeDays) {
            maxLeadTime = Math.max(maxLeadTime, optionValue.leadTimeDays);
            }
        });
        } else {
        // For single selections
        const optionValue = option.values.find(val => val.id === value);
        if (optionValue && optionValue.leadTimeDays) {
            maxLeadTime = Math.max(maxLeadTime, optionValue.leadTimeDays);
        }
        }
    });

    this.totalLeadTime = maxLeadTime; // Store the maximum lead time
    
    // Update display
    const leadTimeDisplay = this.container.querySelector('.lead-time-display');
    const totalLeadTimeElement = document.getElementById('total-lead-time');
    
    if (leadTimeDisplay) {
        // Only show if there's any lead time
        leadTimeDisplay.style.display = this.totalLeadTime > 0 ? 'block' : 'none';
    }
    
    if (totalLeadTimeElement) {
        totalLeadTimeElement.textContent = `${this.totalLeadTime} business days`;
    }
    
    console.log('⏱️ Maximum lead time:', this.totalLeadTime, 'days');
    }

    processDependencies(changedOptionId, selectedValue) {
      console.log('🔍 Processing dependencies for:', changedOptionId, 'value:', selectedValue);
      console.log('🔍 Available dependencies:', this.dependencies);
      
      // STEP 1: Reset all child options that could be affected by this parent option
      this.resetChildOptionsForParent(changedOptionId);
      
      // STEP 2: Apply new dependencies
      const triggeredDeps = this.dependencies.filter(dep => 
        dep.parentOptionId === changedOptionId && dep.parentValueId === selectedValue
      );
      
      console.log('🔍 Triggered dependencies:', triggeredDeps);

      triggeredDeps.forEach(dep => {
        const childOption = this.container.querySelector(`[data-option-id="${dep.childOptionId}"]`);
        if (!childOption) return;

        switch (dep.action) {
          case 'SHOW':
            childOption.style.display = 'block';
            childOption.classList.remove('dependency-hidden');
            break;
          case 'HIDE':
            childOption.style.display = 'none';
            childOption.classList.add('dependency-hidden');
            // Clear the value when hidden
            this.clearOptionValue(dep.childOptionId);
            break;
          case 'SHOW_VALUES':
            this.showOnlySpecificValues(dep.childOptionId, dep.targetValues);
            break;
          case 'HIDE_VALUES':
            this.hideSpecificValues(dep.childOptionId, dep.targetValues);
            break;
        }
      });
    }

    resetChildOptionsForParent(parentOptionId) {
      console.log('🔄 Resetting child options for parent:', parentOptionId);
      
      // Find all dependencies where this option is the parent
      const childOptionIds = new Set();
      this.dependencies.forEach(dep => {
        if (dep.parentOptionId === parentOptionId) {
          childOptionIds.add(dep.childOptionId);
        }
      });

      // Reset each affected child option to show all values
      childOptionIds.forEach(childOptionId => {
        console.log('🔄 Resetting child option:', childOptionId);
        this.showAllValuesForOption(childOptionId);
      });
    }

    showAllValuesForOption(optionId) {
      const option = this.container.querySelector(`[data-option-id="${optionId}"]`);
      if (!option) return;

      // Show the option itself
      option.style.display = 'block';
      option.classList.remove('dependency-hidden');

      // Reset dropdown options
      const select = option.querySelector('select');
      if (select) {
        Array.from(select.options).forEach(opt => {
          opt.style.display = 'block';
          opt.disabled = false;
        });
      }

      // Reset radio button options
      const radioValues = option.querySelectorAll('.option-value');
      radioValues.forEach(valueEl => {
        valueEl.style.display = 'flex';
        const radio = valueEl.querySelector('input[type="radio"]');
        if (radio) {
          radio.disabled = false;
        }
      });
    }

    showOnlySpecificValues(optionId, targetValueIds) {
      console.log('🎯 showOnlySpecificValues:', { optionId, targetValueIds });
      
      const option = this.container.querySelector(`[data-option-id="${optionId}"]`);
      if (!option) {
        console.error('❌ Could not find option element for ID:', optionId);
        return;
      }

      // Handle dropdown options
      const select = option.querySelector('select');
      if (select) {
        Array.from(select.options).forEach(opt => {
          if (opt.value === '') return; // Skip the placeholder option
          
          const shouldShow = targetValueIds.includes(opt.value);
          opt.style.display = shouldShow ? 'block' : 'none';
          opt.disabled = !shouldShow;
          
          console.log(`🎯 Dropdown option "${opt.text}": ${shouldShow ? 'shown' : 'hidden'}`);
        });
      }

      // Handle radio button options
      const radioValues = option.querySelectorAll('.option-value');
      radioValues.forEach(valueEl => {
        const valueId = valueEl.dataset.valueId;
        const shouldShow = targetValueIds.includes(valueId);
        
        valueEl.style.display = shouldShow ? 'flex' : 'none';
        const radio = valueEl.querySelector('input[type="radio"]');
        if (radio) {
          radio.disabled = !shouldShow;
          // Clear selection if hiding a selected option
          if (!shouldShow && radio.checked) {
            radio.checked = false;
            delete this.selectedValues[optionId];
            // Update visual state
            valueEl.classList.remove('selected');
          }
        }
        
        console.log(`🎯 Radio option "${valueEl.textContent.trim()}": ${shouldShow ? 'shown' : 'hidden'}`);
      });
    }

    hideSpecificValues(optionId, targetValueIds) {
      console.log('🎯 hideSpecificValues:', { optionId, targetValueIds });
      
      const option = this.container.querySelector(`[data-option-id="${optionId}"]`);
      if (!option) return;

      // Handle dropdown options
      const select = option.querySelector('select');
      if (select) {
        Array.from(select.options).forEach(opt => {
          if (opt.value === '') return; // Skip the placeholder option
          
          const shouldHide = targetValueIds.includes(opt.value);
          opt.style.display = shouldHide ? 'none' : 'block';
          opt.disabled = shouldHide;
        });
      }

      // Handle radio button options
      const radioValues = option.querySelectorAll('.option-value');
      radioValues.forEach(valueEl => {
        const valueId = valueEl.dataset.valueId;
        const shouldHide = targetValueIds.includes(valueId);
        
        valueEl.style.display = shouldHide ? 'none' : 'flex';
        const radio = valueEl.querySelector('input[type="radio"]');
        if (radio) {
          radio.disabled = shouldHide;
          if (shouldHide && radio.checked) {
            radio.checked = false;
            delete this.selectedValues[optionId];
            valueEl.classList.remove('selected');
          }
        }
      });
    }

    updateRadioStyles(selectedRadio) {
      const optionGroup = selectedRadio.closest('.option-group');
      if (!optionGroup) return;

      // Remove selected class from all options in this group
      optionGroup.querySelectorAll('.option-value').forEach(val => {
        val.classList.remove('selected');
      });
      
      // Add selected class to the chosen option
      selectedRadio.closest('.option-value').classList.add('selected');
    }

    // Update cart properties to include lead time information
    updateCartPropertiesImmediately() {
      console.log('🛒 Updating cart properties with lead time...');
      
      const forms = document.querySelectorAll('form[action*="/cart/add"], form[action*="cart/add"]');
      
      forms.forEach(form => {
        // Remove existing option properties
        form.querySelectorAll('input[data-product-option="true"]').forEach(input => {
          input.remove();
        });

        // Add current selections with lead time info
        Object.entries(this.selectedValues).forEach(([optionId, value]) => {
          const option = this.options.find(opt => opt.id === optionId);
          if (!option || !value || (Array.isArray(value) && value.length === 0)) {
            return;
          }

          let displayValue;
          let optionLeadTime = 0;

          if (Array.isArray(value)) {
            const labels = [];
            let maxLeadTime = 0;
            value.forEach(valueId => {
              const optionValue = option.values?.find(val => val.id === valueId);
              if (optionValue) {
                labels.push(optionValue.label);
                maxLeadTime = Math.max(maxLeadTime, optionValue.leadTimeDays || 0);
              }
            });
            displayValue = labels.join(', ');
            optionLeadTime = maxLeadTime;
          } else {
            const optionValue = option.values?.find(val => val.id === value);
            if (optionValue) {
              displayValue = optionValue.label;
              optionLeadTime = optionValue.leadTimeDays || 0;
            } else {
              displayValue = value;
            }
          }

          if (displayValue && displayValue.trim() !== '') {
            // Add option selection
            const input = document.createElement('input');
            input.type = 'hidden';
            let cleanPropertyName = option.name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
            input.name = `properties[${cleanPropertyName}]`;
            input.value = displayValue.trim();
            input.dataset.productOption = 'true';
            form.appendChild(input);

            // REMOVED: Individual option lead time properties
          }
        });

        // Add total lead time summary
        if (this.totalLeadTime > 0) {
          const totalLeadTimeInput = document.createElement('input');
          totalLeadTimeInput.type = 'hidden';
          totalLeadTimeInput.name = 'properties[Estimated Lead Time]';
          totalLeadTimeInput.value = `${this.totalLeadTime} business days`;
          totalLeadTimeInput.dataset.productOption = 'true';
          form.appendChild(totalLeadTimeInput);
        }
      });
    }

    // Keep validation and other methods unchanged
    validateOptions() {
      let isValid = true;
      const errors = [];

      console.log('🔍 Starting validation...');
      console.log('🔍 Current selected values:', this.selectedValues);

      this.options.forEach(option => {
        console.log(`🔍 Checking option: ${option.name} (required: ${option.required})`);
        
        if (option.required) {
          const optionElement = this.container.querySelector(`[data-option-id="${option.id}"]`);
          
          // Skip validation if option is hidden by dependencies
          if (optionElement && (optionElement.classList.contains('dependency-hidden') || optionElement.style.display === 'none')) {
            console.log(`🔍 Skipping hidden option: ${option.name}`);
            return;
          }

          const value = this.selectedValues[option.id];
          let hasValidValue = false;

          if (Array.isArray(value)) {
            hasValidValue = value.length > 0;
          } else {
            hasValidValue = value && value.toString().trim() !== '';
          }

          if (!hasValidValue) {
            const errorMessage = `${option.name} is required`;
            console.log(`❌ Validation failed for: ${option.name}`);
            
            this.showError(option.id, errorMessage);
            errors.push(errorMessage);
            isValid = false;
          } else {
            console.log(`✅ Validation passed for: ${option.name}`);
            this.clearError(option.id);
          }
        }
      });

      if (!isValid) {
        console.log('❌ Overall validation failed:', errors);
        
        // Flash the container border
        this.container.style.border = '2px solid #ff4444';
        setTimeout(() => {
          this.container.style.border = '';
        }, 2000);
      }

      return isValid;
    }

    showError(optionId, message) {
      const optionElement = this.container.querySelector(`[data-option-id="${optionId}"]`);
      if (optionElement) {
        const errorElement = optionElement.querySelector('.error-message');
        if (errorElement) {
          errorElement.textContent = message;
          errorElement.style.display = 'block';
          errorElement.style.color = '#ff4444';
          errorElement.style.fontWeight = 'bold';
          errorElement.style.marginTop = '4px';
        }
      }
    }

    clearError(optionId) {
      const optionElement = this.container.querySelector(`[data-option-id="${optionId}"]`);
      if (optionElement) {
        const errorElement = optionElement.querySelector('.error-message');
        if (errorElement) {
          errorElement.style.display = 'none';
        }
      }
    }

    clearOptionValue(optionId) {
      const optionElement = this.container.querySelector(`[data-option-id="${optionId}"]`);
      if (optionElement) {
        const input = optionElement.querySelector('.option-input, .option-select');
        if (input) {
          input.value = '';
        }
        const radios = optionElement.querySelectorAll('input[type="radio"]');
        radios.forEach(radio => radio.checked = false);
        
        // Update visual state
        optionElement.querySelectorAll('.option-value').forEach(val => {
          val.classList.remove('selected');
        });
      }
      
      delete this.selectedValues[optionId];
      this.updateCartProperties();
    }

    updateCartProperties() {
      this.updateCartPropertiesImmediately();
    }

    setupEnhancedCartIntegration() {
      console.log('🛒 Setting up standard cart integration...');
      this.interceptFormSubmission();
    }

    interceptFormSubmission() {
      const cartForms = this.findAllCartForms();
      
      cartForms.forEach(form => {
        console.log('🛒 Adding validation to form:', form.action);
        form.addEventListener('submit', this.handleFormSubmit, { capture: true });
      });
    }

    findAllCartForms() {
      const selectors = [
        'form[action*="/cart/add"]',
        'form[action="/cart/add"]',
        'form[action*="cart/add"]',
        'form.product-form',
        'form#AddToCartForm',
        'form[data-type="add-to-cart-form"]',
        'product-form form',
        '.shopify-product-form'
      ];

      const forms = [];
      selectors.forEach(selector => {
        document.querySelectorAll(selector).forEach(form => {
          if (!forms.includes(form)) {
            forms.push(form);
          }
        });
      });

      console.log('🛒 Found cart forms:', forms);
      return forms;
    }

    handleFormSubmit = (e) => {
      console.log('🛒 Individual form submit intercepted');
      
      if (!this.validateOptions()) {
        console.log('🛒 ❌ Validation failed - blocking submission');
        
        e.preventDefault();
        e.stopPropagation();
        
        const firstError = this.container.querySelector('.error-message[style*="block"]');
        if (firstError) {
          firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        
        return false;
      }
      
      console.log('🛒 ✅ Validation passed - allowing standard form submission');
      
      this.updateCartPropertiesImmediately();
      
      console.log('🛒 Allowing standard Shopify form submission...');
    }

    showSuccessMessage(message) {
      const notification = document.createElement('div');
      notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #4CAF50;
        color: white;
        padding: 16px 24px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        font-weight: 500;
      `;
      notification.textContent = message;
      
      document.body.appendChild(notification);
      
      setTimeout(() => {
        notification.remove();
      }, 3000);
    }
  }

  // Initialize the app when DOM is ready
  function initProductOptions() {
    if (window.ProductOptionsData) {
      Object.keys(window.ProductOptionsData).forEach(productId => {
        new ProductOptionsApp(productId);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProductOptions);
  } else {
    initProductOptions();
  }
})();