// Add this JavaScript to your existing product-options.js file
// or add it as a separate script after your main script

(function() {
  'use strict';

  // Image Popup Manager
  class ImagePopupManager {
    constructor() {
      this.init();
    }

    init() {
      this.setupEventListeners();
      this.createPopupHTML();
    }

    setupEventListeners() {
      // Use event delegation to handle dynamically created images
      document.addEventListener('click', (e) => {
        if (e.target.classList.contains('option-image')) {
          e.preventDefault();
          e.stopPropagation();
          this.openPopup(e.target);
        }
      });

      // Close popup on escape key
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          this.closePopup();
        }
      });
    }

    createPopupHTML() {
      // Create popup container if it doesn't exist
      if (!document.getElementById('image-popup-overlay')) {
        const popupHTML = `
          <div id="image-popup-overlay" class="image-popup-overlay" style="display: none;">
            <div class="image-popup-container">
              <button class="image-popup-close" aria-label="Close image popup">&times;</button>
              <div class="image-popup-content">
                <img id="image-popup-img" class="image-popup-img" src="" alt="">
                <div class="image-popup-info">
                  <h3 id="image-popup-title"></h3>
                  <p id="image-popup-description"></p>
                </div>
              </div>
            </div>
          </div>
        `;
        document.body.insertAdjacentHTML('beforeend', popupHTML);

        // Add event listeners to popup elements
        const overlay = document.getElementById('image-popup-overlay');
        const closeBtn = document.querySelector('.image-popup-close');

        overlay.addEventListener('click', (e) => {
          if (e.target === overlay) {
            this.closePopup();
          }
        });

        closeBtn.addEventListener('click', () => {
          this.closePopup();
        });
      }
    }

    openPopup(imageElement) {
      const overlay = document.getElementById('image-popup-overlay');
      const popupImg = document.getElementById('image-popup-img');
      const popupTitle = document.getElementById('image-popup-title');
      const popupDescription = document.getElementById('image-popup-description');

      // Get image info
      const imageSrc = imageElement.src;
      const imageAlt = imageElement.alt;
      
      // Find the option value info
      const optionValue = imageElement.closest('.option-value');
      const optionLabel = optionValue ? optionValue.querySelector('.option-label')?.textContent : '';
      const optionGroup = imageElement.closest('.option-group');
      const optionGroupLabel = optionGroup ? optionGroup.querySelector('.option-label')?.textContent : '';

      // Set popup content
      popupImg.src = imageSrc;
      popupImg.alt = imageAlt;
      popupTitle.textContent = optionLabel || imageAlt;
      popupDescription.textContent = optionGroupLabel ? `${optionGroupLabel} option` : '';

      // Show popup with animation
      overlay.style.display = 'flex';
      setTimeout(() => {
        overlay.classList.add('show');
      }, 10);

      // Prevent body scroll
      document.body.style.overflow = 'hidden';
    }

    closePopup() {
      const overlay = document.getElementById('image-popup-overlay');
      if (overlay) {
        overlay.classList.remove('show');
        setTimeout(() => {
          overlay.style.display = 'none';
        }, 300);
      }

      // Restore body scroll
      document.body.style.overflow = '';
    }
  }

  // Initialize popup manager when DOM is ready
  function initImagePopup() {
    new ImagePopupManager();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initImagePopup);
  } else {
    initImagePopup();
  }
})();