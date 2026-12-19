import React from 'react';
import '../styles/ProductModal.css';
import AmazonPurchaseActions from './AmazonPurchaseActions';

/**
 * Royal Product Detail Modal
 * Shows real product details and routes purchasing to Amazon.in.
 */
export default function ProductModal({ product, onClose }) {
  if (!product) return null;

  const hasPrice = Number(product.price) > 0;

  return (
    <div className="product-modal-overlay" onClick={onClose}>
      <div className="product-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Close Button */}
        <button className="modal-close-btn" onClick={onClose} aria-label="Close Product View">✕</button>

        <div className="modal-grid">
          {/* Left Column: Image & Badges */}
          <div className="modal-image-col">
            <div className="modal-image-wrapper">
              <img
                src={product.image || '/assets/uploads/woocommerce-placeholder.webp'}
                alt={product.image_alt || product.name}
                className="modal-product-img"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/assets/uploads/woocommerce-placeholder.webp';
                }}
              />
            </div>
          </div>

          {/* Right Column: Details & Amazon Purchasing */}
          <div className="modal-info-col">
            <span className="modal-category">{product.category}</span>
            <h2 className="modal-title">{product.name}</h2>

            {hasPrice && (
              <div className="modal-price-box">
                <span className="modal-currency">₹</span>
                <span className="modal-current-price">{product.price}</span>
                {product.original_price && (
                  <span className="modal-original-price">₹{product.original_price}</span>
                )}
                {product.weight && <span className="modal-tax-note">({product.weight})</span>}
              </div>
            )}

            {(product.description || product.short_description) && (
              <p className="modal-description">{product.description || product.short_description}</p>
            )}

            {product.ingredients && product.ingredients.length > 0 && (
              <div className="modal-section-block">
                <label className="section-label">Ingredients:</label>
                <div className="ingredients-pill-row">
                  {product.ingredients.map((ing, idx) => (
                    <span key={idx} className="ingredient-pill">
                      ✦ {ing}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <AmazonPurchaseActions product={product} variant="detail" />
          </div>
        </div>
      </div>
    </div>
  );
}

