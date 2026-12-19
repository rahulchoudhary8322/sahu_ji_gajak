import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import '../styles/ProductDetailPage.css';
import AmazonPurchaseActions from './AmazonPurchaseActions';
import ShowcaseProductCard from './ShowcaseProductCard';
import { getRelatedProducts } from '../utils/recommendations';
import { decodeHtmlEntities, formatNetWeight } from '../utils/textSanitizer';

/**
 * Royal Product Detail Page (Genuine Admin-Saved Showcase + Amazon Redirect)
 * - Displays only real data entered by the administrator
 * - Hides all empty optional sections cleanly
 * - Redirects BUY NOW & View Product on Amazon ↗ directly to the product's saved Amazon URL
 */
export default function ProductDetailPage({
  product,
  allProducts = [],
  onBack,
  onNavigateHome,
  onNavigateShop,
  onSelectProduct,
  onToggleWishlist,
  wishlistItems = []
}) {
  if (!product) return null;

  const FALLBACK_PRODUCT_IMAGE = '/assets/uploads/woocommerce-placeholder.webp';

  const galleryMedia = useMemo(() => {
    const items = [];
    const seen = new Set();

    if (Array.isArray(product.gallery_items) && product.gallery_items.length > 0) {
      product.gallery_items.forEach((entry) => {
        const url = typeof entry === 'string' ? entry : entry?.url;
        if (url && !seen.has(url)) {
          seen.add(url);
          items.push({
            url,
            alt: (typeof entry === 'object' && entry?.alt) ? entry.alt : (product.image_alt || product.name)
          });
        }
      });
    }

    if (product.image && !seen.has(product.image)) {
      seen.add(product.image);
      items.unshift({
        url: product.image,
        alt: product.image_alt || product.name
      });
    }

    if (Array.isArray(product.gallery)) {
      product.gallery.forEach((url) => {
        if (url && !seen.has(url)) {
          seen.add(url);
          items.push({ url, alt: product.name });
        }
      });
    }

    if (items.length === 0) {
      items.push({ url: FALLBACK_PRODUCT_IMAGE, alt: product.name });
    }
    return items;
  }, [product]);

  const [activeMedia, setActiveMedia] = useState(galleryMedia[0]);
  const [isZoomOpen, setIsZoomOpen] = useState(false);

  // Clean decoded product copy & genuine net weight
  const productName = decodeHtmlEntities(product.name);
  const productCategory = decodeHtmlEntities(product.category);
  const productShortDesc = decodeHtmlEntities(product.short_description);
  const productDescription = decodeHtmlEntities(product.description);
  const netWeight = formatNetWeight(product);

  // Build available bottom tabs strictly from non-empty genuine admin data
  const keyFeatures = Array.isArray(product.key_features)
    ? product.key_features.map(decodeHtmlEntities).filter(Boolean)
    : [];
  const ingredients = Array.isArray(product.ingredients)
    ? product.ingredients.map(decodeHtmlEntities).filter(Boolean)
    : [];
  const hasDescriptionContent = Boolean(productDescription || productShortDesc || keyFeatures.length > 0);
  const hasFoodDetails = Boolean(
    netWeight ||
    product.shelf_life ||
    product.storage_instructions ||
    product.dietary_type ||
    product.allergen_info ||
    product.nutritional_info ||
    product.manufacturer ||
    product.manufacturer_address ||
    product.country_of_origin ||
    product.fssai_license
  );

  const availableTabs = useMemo(() => {
    const tabs = [];
    if (hasDescriptionContent) tabs.push({ id: 'description', label: '✦ Description & Features' });
    if (ingredients.length > 0) tabs.push({ id: 'ingredients', label: '🌿 Ingredients' });
    if (hasFoodDetails) tabs.push({ id: 'details', label: '📋 Product & Food Details' });
    return tabs;
  }, [hasDescriptionContent, ingredients.length, hasFoodDetails]);

  const [activeTab, setActiveTab] = useState(availableTabs[0]?.id || '');

  useEffect(() => {
    setActiveMedia(galleryMedia[0]);
    setActiveTab(availableTabs[0]?.id || '');
    setIsZoomOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product, galleryMedia, availableTabs]);

  // Pricing only when supplied by admin (MRP / Selling Price)
  const mrpVal = product.mrp != null ? Number(product.mrp) : (product.regular_price != null ? Number(product.regular_price) : null);
  const sellVal = product.selling_price != null ? Number(product.selling_price) : (product.price != null ? Number(product.price) : null);
  const displayPrice = sellVal && sellVal > 0 ? sellVal : (mrpVal && mrpVal > 0 ? mrpVal : null);
  const hasDisplayPrice = displayPrice !== null && displayPrice > 0;
  const showMrpComparison = Boolean(hasDisplayPrice && mrpVal && mrpVal > displayPrice);

  const isWishlisted = wishlistItems.some((w) => w.id === product.id);

  // Genuine published recommendations: prioritize same category, fallback to other categories
  const relatedProducts = useMemo(
    () => getRelatedProducts(product, allProducts, 8),
    [product, allProducts]
  );

  const relatedTrackRef = useRef(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const updateRelatedScrollState = useCallback(() => {
    const el = relatedTrackRef.current;
    if (!el) {
      setCanScrollPrev(false);
      setCanScrollNext(false);
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollPrev(el.scrollLeft > 4);
    setCanScrollNext(maxScroll > 4 && el.scrollLeft < maxScroll - 4);
  }, []);

  useEffect(() => {
    const el = relatedTrackRef.current;
    if (el) el.scrollTo({ left: 0, behavior: 'auto' });
    const raf = window.requestAnimationFrame(updateRelatedScrollState);
    window.addEventListener('resize', updateRelatedScrollState);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateRelatedScrollState);
    };
  }, [relatedProducts, updateRelatedScrollState]);

  const handleScrollRelated = (direction) => {
    const el = relatedTrackRef.current;
    if (!el) return;
    const distance = Math.max(240, Math.round(el.clientWidth * 0.85));
    el.scrollBy({
      left: direction === 'next' ? distance : -distance,
      behavior: 'smooth'
    });
  };

  return (
    <div className="product-detail-page">
      {/* Royal Breadcrumbs Bar */}
      <div className="product-breadcrumbs-bar">
        <div className="breadcrumbs-container">
          <button className="breadcrumb-link" onClick={onNavigateHome}>
            Home
          </button>
          <span className="breadcrumb-sep">/</span>
          <button className="breadcrumb-link" onClick={onNavigateShop || onBack}>
            Shop All
          </button>
          {productCategory && (
            <>
              <span className="breadcrumb-sep">/</span>
              <span className="breadcrumb-cat">{productCategory}</span>
            </>
          )}
          <span className="breadcrumb-sep">/</span>
          <span className="breadcrumb-current">{productName}</span>
        </div>
      </div>

      <div className="product-detail-container">
        {/* TOP SECTION: 2-COLUMN DISPLAY */}
        <div className="product-showcase-grid">
          {/* LEFT COLUMN: MAIN IMAGE, GALLERY THUMBNAILS & OPTIONAL VIDEO */}
          <div className="showcase-left-col">
            <div className="main-image-frame" onClick={() => setIsZoomOpen(true)}>
              <img
                src={activeMedia?.url || FALLBACK_PRODUCT_IMAGE}
                alt={activeMedia?.alt || product.name}
                className="main-display-image"
                loading="eager"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                }}
              />

              {product.featured && (
                <div className="frame-badges">
                  <span className="frame-badge badge-bestseller">Featured</span>
                </div>
              )}

              <div className="zoom-hint-pill" title="Click to expand">
                <svg viewBox="0 0 24 24" fill="none" className="zoom-icon">
                  <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
                  <path d="M16.5 16.5L21.5 21.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M11 8V14M8 11H14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <span>Click to Zoom</span>
              </div>

              <span className="frame-corner c-tl" />
              <span className="frame-corner c-tr" />
              <span className="frame-corner c-bl" />
              <span className="frame-corner c-br" />
            </div>

            {galleryMedia.length > 1 && (
              <div className="thumbnails-row">
                {galleryMedia.map((item, idx) => (
                  <button
                    key={idx}
                    className={`thumb-btn ${activeMedia?.url === item.url ? 'active' : ''}`}
                    onClick={() => setActiveMedia(item)}
                    title={item.alt || `View image ${idx + 1}`}
                  >
                    <img
                      src={item.url}
                      alt={item.alt || `${product.name} thumbnail ${idx + 1}`}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                      }}
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Optional Admin-Uploaded Product Video */}
            {product.video_url && (
              <div className="product-video-showcase" style={{ marginTop: '14px', borderRadius: '10px', overflow: 'hidden', border: '1px solid rgba(212,175,55,0.3)', background: '#140505' }}>
                <video
                  src={product.video_url}
                  controls
                  playsInline
                  preload="metadata"
                  style={{ width: '100%', maxHeight: '320px', display: 'block' }}
                />
              </div>
            )}

            {/* Genuine Food Attribute Seals (rendered only if admin supplied them) */}
            {(product.dietary_type || product.country_of_origin || product.fssai_license) && (
              <div className="heritage-trust-strip">
                {product.dietary_type && (
                  <div className="trust-item">
                    <span className="trust-icon">{product.dietary_type === 'Vegetarian' ? '🟢' : '🔴'}</span>
                    <div className="trust-text">
                      <strong>{product.dietary_type}</strong>
                      <span>Dietary Type</span>
                    </div>
                  </div>
                )}
                {product.country_of_origin && (
                  <div className="trust-item">
                    <span className="trust-icon">📍</span>
                    <div className="trust-text">
                      <strong>{product.country_of_origin}</strong>
                      <span>Country of Origin</span>
                    </div>
                  </div>
                )}
                {product.fssai_license && (
                  <div className="trust-item">
                    <span className="trust-icon">🛡️</span>
                    <div className="trust-text">
                      <strong>FSSAI Licensed</strong>
                      <span>{product.fssai_license}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: GENUINE PRODUCT INFO & AMAZON REDIRECT */}
          <div className="showcase-right-col">
            <div className="product-meta-header">
              {productCategory && (
                <span className="product-category-tag">{productCategory}</span>
              )}
              {product.dietary_type && (
                <span className="product-origin-tag">✦ {decodeHtmlEntities(product.dietary_type)}</span>
              )}
            </div>

            <h1 className="product-title">{productName}</h1>

            {product.sku && (
              <div className="product-rating-strip">
                <span className="sku-label">SKU: {product.sku}</span>
              </div>
            )}

            {/* Optional Price Box (shown only when admin saved MRP or Selling Price) */}
            {hasDisplayPrice && (
              <div className="product-pricing-card">
                <div className="price-row">
                  <span className="price-curr">₹</span>
                  <span className="price-val">{displayPrice}</span>
                  {showMrpComparison && (
                    <span className="price-original-val">MRP ₹{mrpVal}</span>
                  )}
                </div>
                <p className="price-tax-note">
                  Final price, availability and delivery are subject to Amazon.
                </p>
              </div>
            )}

            {/* Net Weight (genuine saved product weight) */}
            {netWeight && (
              <div className="option-section-block">
                <div className="option-label-row">
                  <span className="option-label">Net Weight:</span>
                  <span className="option-selected-hint"><strong>{netWeight}</strong></span>
                </div>
              </div>
            )}

            {/* Short Description (if supplied) */}
            {productShortDesc && (
              <p className="product-short-desc">{productShortDesc}</p>
            )}

            {/* Amazon Purchase Actions + Wishlist */}
            <div className="purchasing-actions-block">
              <AmazonPurchaseActions
                product={product}
                variant="detail"
                extraAction={
                  <button
                    className={`btn-wishlist-toggle ${isWishlisted ? 'active' : ''}`}
                    onClick={() => onToggleWishlist && onToggleWishlist(product)}
                    title={isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
                    aria-label="Wishlist"
                  >
                    <svg viewBox="0 0 24 24" fill={isWishlisted ? '#D32F2F' : 'none'}>
                      <path
                        d="M12 21.35L10.55 20.03C5.4 15.36 2 12.28 2 8.5C2 5.42 4.42 3 7.5 3C9.24 3 10.91 3.81 12 5.09C13.09 3.81 14.76 3 16.5 3C19.58 3 22 5.42 22 8.5C22 12.28 18.6 15.36 13.45 20.04L12 21.35Z"
                        stroke={isWishlisted ? '#D32F2F' : '#8A5D18'}
                        strokeWidth="2"
                      />
                    </svg>
                  </button>
                }
              />
            </div>
          </div>
        </div>

        {/* BOTTOM SECTION: GENUINE PRODUCT INFORMATION TABS (HIDDEN WHEN EMPTY) */}
        {availableTabs.length > 0 && (
          <section className="product-information-tabs-section">
            <div className="tabs-nav-bar" role="tablist">
              {availableTabs.map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="tab-content-panel">
              {activeTab === 'description' && hasDescriptionContent && (
                <div className="tab-pane-fade">
                  {(productDescription || productShortDesc) && (
                    <>
                      <h3 className="tab-pane-title">Product Description</h3>
                      <p className="tab-pane-text" style={{ whiteSpace: 'pre-line' }}>
                        {productDescription || productShortDesc}
                      </p>
                    </>
                  )}
                  {keyFeatures.length > 0 && (
                    <div style={{ marginTop: (productDescription || productShortDesc) ? '18px' : '0' }}>
                      <h3 className="tab-pane-title">Key Features</h3>
                      <ul className="key-features-list">
                        {keyFeatures.map((feat, idx) => (
                          <li key={idx}>{feat}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'ingredients' && ingredients.length > 0 && (
                <div className="tab-pane-fade">
                  <h3 className="tab-pane-title">Ingredients</h3>
                  <div className="ingredients-pill-grid">
                    {ingredients.map((ing, idx) => (
                      <div key={idx} className="royal-ingredient-card">
                        <span className="ing-icon">✦</span>
                        <span className="ing-name">{ing}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'details' && hasFoodDetails && (
                <div className="tab-pane-fade">
                  <h3 className="tab-pane-title">Food &amp; Manufacturer Information</h3>
                  <div className="details-specs-table">
                    {netWeight && (
                      <div className="spec-row">
                        <span className="spec-key">Net Weight:</span>
                        <span className="spec-val">{netWeight}</span>
                      </div>
                    )}
                    {product.dietary_type && (
                      <div className="spec-row">
                        <span className="spec-key">Dietary Type:</span>
                        <span className="spec-val">{decodeHtmlEntities(product.dietary_type)}</span>
                      </div>
                    )}
                    {product.shelf_life && (
                      <div className="spec-row">
                        <span className="spec-key">Shelf Life:</span>
                        <span className="spec-val">{decodeHtmlEntities(product.shelf_life)}</span>
                      </div>
                    )}
                    {product.storage_instructions && (
                      <div className="spec-row">
                        <span className="spec-key">Storage Instructions:</span>
                        <span className="spec-val">{decodeHtmlEntities(product.storage_instructions)}</span>
                      </div>
                    )}
                    {product.allergen_info && (
                      <div className="spec-row">
                        <span className="spec-key">Allergen Information:</span>
                        <span className="spec-val">{decodeHtmlEntities(product.allergen_info)}</span>
                      </div>
                    )}
                    {product.nutritional_info && (
                      <div className="spec-row">
                        <span className="spec-key">Nutritional Information:</span>
                        <span className="spec-val" style={{ whiteSpace: 'pre-line' }}>{decodeHtmlEntities(product.nutritional_info)}</span>
                      </div>
                    )}
                    {product.manufacturer && (
                      <div className="spec-row">
                        <span className="spec-key">Manufacturer / Packer Name:</span>
                        <span className="spec-val">{decodeHtmlEntities(product.manufacturer)}</span>
                      </div>
                    )}
                    {product.manufacturer_address && (
                      <div className="spec-row">
                        <span className="spec-key">Manufacturer Address:</span>
                        <span className="spec-val" style={{ whiteSpace: 'pre-line' }}>{decodeHtmlEntities(product.manufacturer_address)}</span>
                      </div>
                    )}
                    {product.country_of_origin && (
                      <div className="spec-row">
                        <span className="spec-key">Country of Origin:</span>
                        <span className="spec-val">{decodeHtmlEntities(product.country_of_origin)}</span>
                      </div>
                    )}
                    {product.fssai_license && (
                      <div className="spec-row">
                        <span className="spec-key">FSSAI License Number:</span>
                        <span className="spec-val">{decodeHtmlEntities(product.fssai_license)}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* RELATED PRODUCTS: "YOU MAY ALSO LIKE" */}
        {relatedProducts.length > 0 && (
          <section className="related-products-section" aria-label="You May Also Like">
            <div className="related-header">
              <div className="related-title-group">
                <div className="related-crest">❖</div>
                <h2 className="related-title">You May Also Like</h2>
                <p className="related-subtitle">
                  Authentic Handcrafted Selections{product.category ? ` • ${product.category} & More` : ''}
                </p>
              </div>
              <button
                type="button"
                className="btn-view-all-products"
                onClick={() => onNavigateShop && onNavigateShop('all')}
              >
                <span>View All Products</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>

            <div className="related-carousel-wrapper">
              {canScrollPrev && (
                <button
                  type="button"
                  className="related-nav-btn prev"
                  onClick={() => handleScrollRelated('prev')}
                  aria-label="Scroll related products left"
                  title="Previous products"
                >
                  ‹
                </button>
              )}

              <div
                ref={relatedTrackRef}
                className="related-track"
                onScroll={updateRelatedScrollState}
              >
                {relatedProducts.map((rel) => (
                  <ShowcaseProductCard
                    key={rel.id}
                    product={rel}
                    isWishlisted={wishlistItems.some((w) => w.id === rel.id)}
                    onSelectProduct={onSelectProduct}
                    onToggleWishlist={onToggleWishlist}
                    showFullViewDetailsButton={true}
                    className="related-showcase-card"
                  />
                ))}
              </div>

              {canScrollNext && (
                <button
                  type="button"
                  className="related-nav-btn next"
                  onClick={() => handleScrollRelated('next')}
                  aria-label="Scroll related products right"
                  title="More products"
                >
                  ›
                </button>
              )}
            </div>
          </section>
        )}
      </div>

      {/* FULL RESOLUTION CLICK-TO-ZOOM MODAL */}
      {isZoomOpen && (
        <div className="image-zoom-overlay" onClick={() => setIsZoomOpen(false)}>
          <div className="zoom-modal-container" onClick={(e) => e.stopPropagation()}>
            <button
              className="zoom-close-btn"
              onClick={() => setIsZoomOpen(false)}
              aria-label="Close Zoom"
            >
              ✕
            </button>
            <img
              src={activeMedia?.url || FALLBACK_PRODUCT_IMAGE}
              alt={activeMedia?.alt || product.name}
              className="zoomed-image-large"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
              }}
            />
            <div className="zoom-caption">
              <strong>{product.name}</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
