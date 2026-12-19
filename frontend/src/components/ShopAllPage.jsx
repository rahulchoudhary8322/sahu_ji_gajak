import React, { useState, useMemo } from 'react';
import '../styles/ShopAllPage.css';
import ShowcaseProductCard from './ShowcaseProductCard';

/**
 * Explore Our Royal Collection - Shop All Page
 * - Dynamic category filters with item counts
 * - Live search, price filtering, and multi-criteria sorting
 * - Responsive 4-col desktop, 2-col mobile layout
 * - Amazon-integrated purchasing & Product Detail navigation
 */
export default function ShopAllPage({
  products = [],
  categories = [],
  selectedCategory = 'all',
  onSelectCategory,
  onSelectProduct,
  onToggleWishlist,
  wishlistItems = [],
  shopBanner = null
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState(selectedCategory || 'all');
  const [sortBy, setSortBy] = useState('featured');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  // Sync activeCategory when prop changes
  React.useEffect(() => {
    if (selectedCategory) {
      setActiveCategory(selectedCategory);
    }
  }, [selectedCategory]);

  // Extract all categories from actual product data if not passed from backend
  const derivedCategories = useMemo(() => {
    const catMap = new Map();
    catMap.set('all', { name: 'All Products', slug: 'all', count: products.length });

    products.forEach((p) => {
      const cats = Array.isArray(p.categories) ? p.categories : [p.category].filter(Boolean);
      cats.forEach((catName) => {
        const slug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        if (catMap.has(slug)) {
          catMap.get(slug).count += 1;
        } else {
          catMap.set(slug, { name: catName, slug, count: 1 });
        }
      });
    });

    return Array.from(catMap.values());
  }, [products]);

  // Combined Category list (prefer backend categories if available, else derived)
  const categoryList = useMemo(() => {
    if (categories && categories.length > 0) {
      const hasAll = categories.some((c) => c.slug === 'all');
      const list = hasAll
        ? categories
        : [{ id: 0, name: 'All Products', slug: 'all', count: products.length }, ...categories];
      return list;
    }
    return derivedCategories;
  }, [categories, derivedCategories, products.length]);

  // Filter & Sort Pipeline
  const filteredProducts = useMemo(() => {
    return products
      .filter((product) => {
        // 1. Category Filter
        if (activeCategory && activeCategory !== 'all') {
          const matchPrimary =
            product.category &&
            product.category.toLowerCase().replace(/[^a-z0-9]+/g, '-') === activeCategory;
          const matchMultiple =
            Array.isArray(product.categories) &&
            product.categories.some(
              (c) => c.toLowerCase().replace(/[^a-z0-9]+/g, '-') === activeCategory
            );
          if (!matchPrimary && !matchMultiple) return false;
        }

        // 2. Search Filter
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          const matchName = product.name?.toLowerCase().includes(q);
          const matchDesc = product.description?.toLowerCase().includes(q);
          const matchCat = product.category?.toLowerCase().includes(q);
          const matchKw = product.search_keywords?.toLowerCase().includes(q);
          if (!matchName && !matchDesc && !matchCat && !matchKw) return false;
        }

        // 3. Price Filter (applies to saved prices)
        if (minPrice !== '' && (product.price == null || product.price < Number(minPrice))) return false;
        if (maxPrice !== '' && (product.price == null || product.price > Number(maxPrice))) return false;

        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'price_low':
            return (Number(a.price) || 0) - (Number(b.price) || 0);
          case 'price_high':
            return (Number(b.price) || 0) - (Number(a.price) || 0);
          case 'newest':
            return (b.id || 0) - (a.id || 0);
          case 'featured':
          default:
            return (Number(Boolean(b.featured)) - Number(Boolean(a.featured))) || ((a.id || 0) - (b.id || 0));
        }
      });
  }, [products, activeCategory, searchTerm, minPrice, maxPrice, sortBy]);

  const handleCategoryClick = (slug) => {
    setActiveCategory(slug);
    if (onSelectCategory) onSelectCategory(slug);
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setActiveCategory('all');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('featured');
    if (onSelectCategory) onSelectCategory('all');
  };

  const isFiltered =
    activeCategory !== 'all' ||
    searchTerm.trim() !== '' ||
    minPrice !== '' ||
    maxPrice !== '';

  const bannerTitle = shopBanner?.title || 'Explore Our Royal Collection';
  const bannerSubtitle = shopBanner?.subtitle || 'Discover the Authentic Taste of Tradition';
  const bannerBgStyle = shopBanner?.image_url
    ? {
        backgroundImage: `linear-gradient(180deg, rgba(28, 4, 4, 0.72) 0%, rgba(42, 4, 4, 0.85) 100%), url('${shopBanner.image_url}')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center'
      }
    : undefined;

  return (
    <div className="shop-all-page" id="shop-all">
      {/* Royal Palace Banner Header */}
      <section className="shop-hero-banner" style={bannerBgStyle}>
        <div className="shop-banner-bg" aria-hidden="true" />
        <div className="shop-banner-flourish flank-left" aria-hidden="true" />
        <div className="shop-banner-flourish flank-right" aria-hidden="true" />

        <div className="shop-banner-content">
          <div className="shop-royal-badge">
            <div className="badge-crown">
              <svg viewBox="0 0 60 26" fill="none">
                <path
                  d="M6 22 L12 7 L23 15 L30 2 L37 15 L48 7 L54 22 Z"
                  fill="url(#shopCrownGold)"
                  stroke="#FFE49E"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <rect x="8" y="22" width="44" height="3" rx="1.5" fill="url(#shopCrownGold)" />
                <circle cx="30" cy="2" r="2.2" fill="#FFE49E" />
                <circle cx="12" cy="7" r="1.8" fill="#D32F2F" />
                <circle cx="48" cy="7" r="1.8" fill="#D32F2F" />
                <defs>
                  <linearGradient id="shopCrownGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFF2B8" />
                    <stop offset="50%" stopColor="#F5C65B" />
                    <stop offset="100%" stopColor="#C4932B" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <h1 className="shop-main-heading">{bannerTitle}</h1>
          </div>

          <div className="shop-subtitle-wrapper">
            <span className="gold-dash dash-left" />
            <p className="shop-subtitle">{bannerSubtitle}</p>
            <span className="gold-dash dash-right" />
          </div>
        </div>
      </section>

      {/* Main Container */}
      <div className="shop-main-container">
        {/* Controls Bar: Search, Category Pills, Filter Controls */}
        <div className="shop-controls-bar">
          {/* Top Row: Search Input & Sort Selector */}
          <div className="search-sort-row">
            {/* Live Search Input */}
            <div className="shop-search-wrapper">
              <svg className="search-icon-svg" viewBox="0 0 24 24" fill="none">
                <circle cx="11" cy="11" r="7" stroke="#D4A33D" strokeWidth="2" />
                <path d="M16.5 16.5L21.5 21.5" stroke="#D4A33D" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                placeholder="Search royal sweets, til gajak, rewari, chikki..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="shop-search-input"
                aria-label="Search Products"
              />
              {searchTerm && (
                <button
                  className="search-clear-btn"
                  onClick={() => setSearchTerm('')}
                  title="Clear search"
                  aria-label="Clear Search"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Sort Dropdown */}
            <div className="shop-sort-wrapper">
              <label htmlFor="shop-sort-select" className="sort-label">Sort By:</label>
              <select
                id="shop-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="shop-sort-select"
              >
                <option value="featured">👑 Featured First</option>
                <option value="price_low">₹ Price: Low to High</option>
                <option value="price_high">₹ Price: High to Low</option>
                <option value="newest">✦ Newest Arrivals</option>
              </select>
            </div>
          </div>

          {/* Middle Row: Category Filter Pills */}
          <div className="category-pills-row" role="tablist" aria-label="Product Categories">
            {categoryList.map((cat) => {
              const isActive = activeCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  role="tab"
                  aria-selected={isActive}
                  className={`category-pill ${isActive ? 'active' : ''}`}
                  onClick={() => handleCategoryClick(cat.slug)}
                >
                  <span className="pill-dot">✦</span>
                  <span className="pill-name">{cat.name}</span>
                  {typeof cat.count === 'number' && (
                    <span className="pill-count">({cat.count})</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Bottom Row: Price Filter & Results Counter */}
          <div className="filter-summary-row">
            <div className="price-filter-group">
              <span className="filter-group-label">Price Range:</span>
              <div className="price-inputs">
                <span className="price-curr">₹</span>
                <input
                  type="number"
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="price-num-input"
                  min="0"
                />
                <span className="price-sep">–</span>
                <span className="price-curr">₹</span>
                <input
                  type="number"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="price-num-input"
                  min="0"
                />
              </div>

              {isFiltered && (
                <button className="reset-filters-btn" onClick={handleResetFilters}>
                  ↺ Reset All
                </button>
              )}
            </div>

            {/* Results Count Banner */}
            <div className="results-counter">
              <span className="counter-icon">❖</span>
              <span>
                Showing <strong>{filteredProducts.length}</strong> of {products.length} Royal Delicacies
              </span>
            </div>
          </div>
        </div>

        {/* Product Cards Grid: Exactly 4 per row on Desktop */}
        {filteredProducts.length > 0 ? (
          <div className="shop-products-grid">
            {filteredProducts.map((product) => (
              <ShowcaseProductCard
                key={product.id}
                product={product}
                isWishlisted={wishlistItems.some((w) => w.id === product.id)}
                onSelectProduct={onSelectProduct}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        ) : (
          /* Empty State */
          <div className="shop-empty-state">
            <div className="empty-icon-crest">✦</div>
            <h3 className="empty-title">No Royal Delicacies Found</h3>
            <p className="empty-desc">
              We couldn't find any sweets matching your criteria. Try adjusting your search or category filter.
            </p>
            <button className="empty-reset-btn" onClick={handleResetFilters}>
              Explore All Delicacies
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

