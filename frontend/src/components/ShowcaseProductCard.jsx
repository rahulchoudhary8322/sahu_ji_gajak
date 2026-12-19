import React from 'react';
import AmazonPurchaseActions from './AmazonPurchaseActions';
import { decodeHtmlEntities, formatNetWeight } from '../utils/textSanitizer';

/**
 * Shared Royal Showcase Product Card
 * Reused across ShopAllPage and ProductDetailPage ("You May Also Like")
 * to maintain visual and behavioral consistency.
 */
export default function ShowcaseProductCard({
  product,
  isWishlisted = false,
  onSelectProduct,
  onToggleWishlist,
  showFullViewDetailsButton = false,
  className = ''
}) {
  if (!product) return null;

  const cleanName = decodeHtmlEntities(product.name);
  const cleanCategory = decodeHtmlEntities(product.category);
  const netWeight = formatNetWeight(product);
  const displayPrice = product.selling_price ?? product.price;
  const displayMrp = product.mrp ?? product.regular_price;
  const showMrpComparison =
    Number(displayMrp) > 0 &&
    Number(displayPrice) > 0 &&
    Number(displayMrp) > Number(displayPrice);

  const handleOpenDetails = (e) => {
    if (e) e.stopPropagation();
    if (onSelectProduct) onSelectProduct(product);
  };

  return (
    <div
      className={`shop-product-card ${className}`.trim()}
      onClick={handleOpenDetails}
    >
      {/* Card Corner Accents */}
      <span className="card-corner c-tl" aria-hidden="true" />
      <span className="card-corner c-tr" aria-hidden="true" />

      {/* Wishlist Button */}
      <button
        type="button"
        className={`card-wishlist-btn ${isWishlisted ? 'active' : ''}`}
        title={isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
        onClick={(e) => {
          e.stopPropagation();
          onToggleWishlist && onToggleWishlist(product);
        }}
        aria-label="Wishlist"
      >
        <svg viewBox="0 0 24 24" fill={isWishlisted ? '#D32F2F' : 'none'}>
          <path
            d="M12 21.35L10.55 20.03C5.4 15.36 2 12.28 2 8.5C2 5.42 4.42 3 7.5 3C9.24 3 10.91 3.81 12 5.09C13.09 3.81 14.76 3 16.5 3C19.58 3 22 5.42 22 8.5C22 12.28 18.6 15.36 13.45 20.04L12 21.35Z"
            stroke={isWishlisted ? '#D32F2F' : '#9E6D18'}
            strokeWidth="1.8"
          />
        </svg>
      </button>

      {/* Product Image Frame */}
      <div className="product-image-container">
        <img
          src={product.image || '/assets/uploads/woocommerce-placeholder.webp'}
          alt={product.image_alt || product.name}
          className="product-card-img"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = '/assets/uploads/woocommerce-placeholder.webp';
          }}
        />

        {product.featured && (
          <span className="product-badge badge-royal">Featured</span>
        )}
      </div>

      {/* Product Details */}
      <div className="product-card-body">
        <span className="product-card-category">{cleanCategory}</span>
        <h3 className="product-card-name" title={cleanName}>
          {cleanName}
        </h3>

        {/* Price & Weight Row */}
        {(Number(displayPrice) > 0 || netWeight) && (
          <div className="product-price-row">
            {Number(displayPrice) > 0 && (
              <div className="price-tag-group">
                <span className="price-currency">₹</span>
                <span className="price-amount">{displayPrice}</span>
                {showMrpComparison && (
                  <span className="price-original">₹{displayMrp}</span>
                )}
              </div>
            )}
            {netWeight && (
              <span className="product-weight-pill">
                {netWeight}
              </span>
            )}
          </div>
        )}

        {/* Amazon Purchase Actions & View Details */}
        <div className={`product-card-actions ${showFullViewDetailsButton ? 'is-stacked-related' : ''}`}>
          <AmazonPurchaseActions
            product={product}
            variant="card"
            extraAction={
              !showFullViewDetailsButton ? (
                <button
                  type="button"
                  className="btn-view-details"
                  onClick={handleOpenDetails}
                  title="View Details"
                  aria-label={`View details for ${product.name}`}
                >
                  <svg viewBox="0 0 20 20" fill="none">
                    <path
                      d="M7 4L13 10L7 16"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              ) : null
            }
          />
          {showFullViewDetailsButton && (
            <button
              type="button"
              className="btn-related-view-details"
              onClick={handleOpenDetails}
            >
              View Details
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
