import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Navbar from './components/Navbar';
import ScrollAnimation from './components/ScrollAnimation';
import RoyalCollection from './components/RoyalCollection';
import VideoSection from './components/VideoSection';
import HeritageSection from './components/HeritageSection';
import Footer from './components/Footer';
import WishlistDrawer from './components/WishlistDrawer';
import ProductModal from './components/ProductModal';
import VideoModal from './components/VideoModal';
import PolicyModal from './components/PolicyModal';
import ShopAllPage from './components/ShopAllPage';
import ProductDetailPage from './components/ProductDetailPage';
import WishlistPage from './components/WishlistPage';
import PromotionalBanners from './components/PromotionalBanners';
import { getApiUrl, getCatalogUrl, getWebsiteSettingsUrl, hasConfiguredLiveBackend } from './utils/apiConfig';
import './styles/Navbar.css';
import './styles/RoyalCollection.css';
import './styles/VideoSection.css';
import './styles/HeritageSection.css';
import './styles/Footer.css';
import './styles/ShopAllPage.css';
import './styles/ProductDetailPage.css';
import './styles/WishlistPage.css';

// Live catalog is fetched dynamically from the backend WooCommerce API (no dummy/hardcoded products)
const DEFAULT_PRODUCTS = [];

const DEFAULT_WEBSITE_SETTINGS = {
  contact: {
    business_name: 'Sahu Ji Gajak',
    email: 'sahujigajakbhandar123@gmail.com',
    mobile: '+91 9783935353',
    whatsapp: '+91 9783935353',
    address: 'Jaipur, Rajasthan - 302001',
    google_maps_url: '',
    opening_hours: '',
  },
  social: {
    instagram: { enabled: false, url: '' },
    facebook: { enabled: false, url: '' },
    youtube: { enabled: false, url: '' },
    whatsapp: { enabled: true, url: 'https://wa.me/919783935353' },
    amazon_store: { enabled: false, url: '' },
  },
  footer: {
    logo_url: '/assets/royal-logo-badge.png',
    brand_description: 'A royal treat, crafted with love and tradition.',
    copyright_text: '© 2026 Sahu Ji Gajak. All Rights Reserved.',
    quick_links: [],
    policy_links: [],
  },
  banners: [],
  hero_animation: null,
};

export default function App() {
  const urlParams = new URLSearchParams(window.location.search);
  const viewMode = urlParams.get('view');

  // Navigation Route: 'home', 'shop', 'product', or 'wishlist'
  // Old cart/checkout/order-confirmation routes redirect safely to home.
  const [currentRoute, setCurrentRoute] = useState(() => {
    if (window.location.hash.startsWith('#product-') || urlParams.get('product')) return 'product';
    if (window.location.hash === '#shop-all' || urlParams.get('page') === 'shop') return 'shop';
    if (window.location.hash === '#wishlist' || urlParams.get('page') === 'wishlist') return 'wishlist';
    return 'home';
  });

  const [activeProductId, setActiveProductId] = useState(() => {
    if (urlParams.get('product')) return Number(urlParams.get('product'));
    if (window.location.hash.startsWith('#product-')) {
      const match = window.location.hash.match(/#product-(\d+)/);
      return match ? Number(match[1]) : null;
    }
    return null;
  });

  const [shopCategory, setShopCategory] = useState(urlParams.get('cat') || 'all');
  const [products, setProducts] = useState(DEFAULT_PRODUCTS);
  const [categories, setCategories] = useState([]);
  const [isCatalogLoading, setIsCatalogLoading] = useState(true);
  const [websiteSettings, setWebsiteSettings] = useState(DEFAULT_WEBSITE_SETTINGS);

  // Wishlist state
  const [wishlistItems, setWishlistItems] = useState(() => {
    try {
      const saved = localStorage.getItem('shahi_wishlist');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [activePolicy, setActivePolicy] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Sync Document Title & Meta Description based on active page/product
  useEffect(() => {
    let metaEl = document.querySelector('meta[name="description"]');
    if (!metaEl) {
      metaEl = document.createElement('meta');
      metaEl.setAttribute('name', 'description');
      document.head.appendChild(metaEl);
    }

    if (currentRoute === 'home') {
      document.title = 'Shree Shahi Gajak | Royal Heritage of Traditional Sweets';
      metaEl.setAttribute('content', 'Shree Shahi Gajak (SAHUJI) traditional handcrafted Rajasthani gajak showcase.');
    } else if (currentRoute === 'shop') {
      document.title = 'Explore Our Royal Collection | Shree Shahi Gajak';
      metaEl.setAttribute('content', 'Browse SAHUJI authentic handcrafted gajak varieties available via Amazon.in.');
    } else if (currentRoute === 'wishlist') {
      document.title = 'Your Royal Wishlist | Shree Shahi Gajak';
      metaEl.setAttribute('content', 'Saved favorite gajak varieties on Shree Shahi Gajak.');
    } else if (currentRoute === 'product' && selectedProduct) {
      document.title = selectedProduct.seo_title || `${selectedProduct.name} | Shree Shahi Gajak`;
      metaEl.setAttribute(
        'content',
        selectedProduct.meta_description || selectedProduct.short_description || selectedProduct.description || selectedProduct.name
      );
    }
  }, [currentRoute, selectedProduct]);

  // Section navigation helper (for Gallery, About, Contact on home page)
  const handleNavigateSection = useCallback((sectionId) => {
    setActiveProductId(null);
    const scrollTarget = () => {
      const el = document.getElementById(sectionId) || document.querySelector(`#${sectionId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    if (currentRoute !== 'home') {
      setCurrentRoute('home');
      window.location.hash = `#${sectionId}`;
      setTimeout(scrollTarget, 120);
    } else {
      window.location.hash = `#${sectionId}`;
      scrollTarget();
    }
  }, [currentRoute]);

  // Sync Route with URL hash & query params
  useEffect(() => {
    const handleLocationChange = () => {
      const hash = window.location.hash;
      const params = new URLSearchParams(window.location.search);

      if (
        hash.startsWith('#order-confirmation') ||
        hash.startsWith('#order-success') ||
        hash === '#checkout' ||
        params.get('page') === 'checkout' ||
        hash === '#cart' ||
        params.get('page') === 'cart' ||
        params.get('page') === 'order-confirmation'
      ) {
        setCurrentRoute('home');
        window.location.hash = '#home';
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else if (hash.startsWith('#product-')) {
        const match = hash.match(/#product-(\d+)/);
        if (match) {
          setActiveProductId(Number(match[1]));
          setCurrentRoute('product');
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
      } else if (hash === '#shop-all' || params.get('page') === 'shop') {
        setCurrentRoute('shop');
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else if (hash === '#wishlist' || params.get('page') === 'wishlist') {
        setCurrentRoute('wishlist');
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else if (hash === '#about' || hash === '#gallery' || hash === '#contact') {
        const sectionId = hash.substring(1);
        handleNavigateSection(sectionId);
      } else if (hash === '#home' || hash === '' || hash === '#shop') {
        if (hash === '#shop') {
          // If hash is #shop and on homepage, smooth scroll to #shop section
          const target = document.querySelector('#shop');
          if (target && currentRoute === 'home') {
            target.scrollIntoView({ behavior: 'smooth' });
          } else {
            setCurrentRoute('shop');
            window.scrollTo({ top: 0, behavior: 'instant' });
          }
        } else {
          setCurrentRoute('home');
        }
      }
    };

    window.addEventListener('hashchange', handleLocationChange);
    return () => window.removeEventListener('hashchange', handleLocationChange);
  }, [currentRoute, handleNavigateSection]);

  // Fetch products & categories dynamically from backend API (or static demo snapshot when no public backend is configured)
  useEffect(() => {
    let active = true;
    setIsCatalogLoading(true);
    fetch(getCatalogUrl())
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        if (data.status === 'success' && Array.isArray(data.data)) {
          setProducts(data.data);
          if (Array.isArray(data.categories)) {
            setCategories(data.categories);
          }
        }
      })
      .catch((err) => {
        console.warn('Backend API products fetch notice:', err.message);
      })
      .finally(() => {
        if (active) setIsCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Fetch Website Management settings (Contact, Social, Footer, Banners, Hero assets)
  useEffect(() => {
    let active = true;
    fetch(getWebsiteSettingsUrl())
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!active || data?.status !== 'success') return;
        setWebsiteSettings((prev) => ({
          contact: data.contact || prev.contact,
          social: data.social || prev.social,
          footer: data.footer || prev.footer,
          banners: Array.isArray(data.banners) ? data.banners : prev.banners,
          hero_animation: data.hero_animation || prev.hero_animation,
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Show royal notification toast
  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 3200);
  }, []);

  // Sync wishlist with localStorage
  useEffect(() => {
    try {
      localStorage.setItem('shahi_wishlist', JSON.stringify(wishlistItems));
    } catch (e) {
      console.warn('Could not save wishlist to localStorage', e);
    }
  }, [wishlistItems]);

  // Wishlist Toggle (Local State + Backend Session Sync)
  const handleToggleWishlist = useCallback((product) => {
    setWishlistItems((prev) => {
      const exists = prev.some((item) => item.id === product.id);
      if (exists) {
        showToast(`Removed "${product.name}" from your Wishlist`);
        if (hasConfiguredLiveBackend()) {
          fetch(getApiUrl('/api/wishlist'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'remove', id: product.id })
          }).catch(() => {});
        }
        return prev.filter((item) => item.id !== product.id);
      } else {
        showToast(`💖 Added "${product.name}" to your Wishlist!`);
        if (hasConfiguredLiveBackend()) {
          fetch(getApiUrl('/api/wishlist'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'add', product })
          }).catch(() => {});
        }
        return [...prev, product];
      }
    });
  }, [showToast]);

  const handleRemoveFromWishlist = useCallback((productId) => {
    setWishlistItems((prev) => prev.filter((item) => item.id !== productId));
    if (hasConfiguredLiveBackend()) {
      fetch(getApiUrl('/api/wishlist'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove', id: productId })
      }).catch(() => {});
    }
  }, []);

  const handleClearWishlist = useCallback(() => {
    setWishlistItems([]);
    if (hasConfiguredLiveBackend()) {
      fetch(getApiUrl('/api/wishlist'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clear' })
      }).catch(() => {});
    }
    showToast('Your royal wishlist has been cleared');
  }, [showToast]);

  // Navigation handlers
  const handleNavigateHome = useCallback(() => {
    setCurrentRoute('home');
    setActiveProductId(null);
    window.location.hash = '#home';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavigateShop = useCallback((categorySlug = 'all') => {
    setCurrentRoute('shop');
    setShopCategory(categorySlug);
    setActiveProductId(null);
    window.location.hash = '#shop-all';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavigateWishlist = useCallback(() => {
    setCurrentRoute('wishlist');
    setActiveProductId(null);
    window.location.hash = '#wishlist';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenProduct = useCallback((product) => {
    setSelectedProduct(product);
    setActiveProductId(product.id);
    setCurrentRoute('product');
    window.location.hash = `#product-${product.id}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Active product calculation
  const activeProduct = useMemo(() => {
    if (activeProductId) {
      return products.find((p) => p.id === Number(activeProductId)) || selectedProduct || products[0];
    }
    return selectedProduct || products[0];
  }, [products, activeProductId, selectedProduct]);

  const totalWishlistCount = wishlistItems.length;

  return (
    <div className="royal-app-wrapper">
      {/* 1. ROYAL NAVBAR */}
      {(!viewMode || viewMode === 'hero' || viewMode === 'nav') && (
        <Navbar
          activeItem={
            currentRoute === 'shop'
              ? 'Shop All'
              : currentRoute === 'product'
              ? 'Shop All'
              : currentRoute === 'wishlist'
              ? 'Wishlist'
              : 'Home'
          }
          wishlistCount={totalWishlistCount}
          onOpenWishlist={() => setIsWishlistOpen(true)}
          onNavigateHome={handleNavigateHome}
          onNavigateShop={() => handleNavigateShop('all')}
          onNavigateWishlist={handleNavigateWishlist}
          onNavigateSection={handleNavigateSection}
          onSelectCategory={(slug) => handleNavigateShop(slug)}
          contact={websiteSettings.contact}
        />
      )}

      {/* MAIN WEBSITE CONTENT */}
      <main>
        {/* ====================================================
            ROUTE 1: ROYAL HOMEPAGE
            (Preserves all 5 existing working sections 100%)
           ==================================================== */}
        {currentRoute === 'home' && (
          <>
            {/* 2. HERO DARBAR ANIMATION */}
            {(!viewMode || viewMode === 'hero') && (
              <ScrollAnimation heroConfig={websiteSettings.hero_animation} />
            )}

            {/* OPTIONAL HOMEPAGE / PROMOTIONAL / FESTIVAL BANNERS */}
            {(!viewMode || viewMode === 'all') && (
              <PromotionalBanners
                banners={websiteSettings.banners}
                onNavigateUrl={(url) => {
                  if (url === '#shop-all') handleNavigateShop('all');
                  else if (url.startsWith('#')) handleNavigateSection(url.slice(1));
                  else window.open(url, '_blank', 'noopener,noreferrer');
                }}
              />
            )}

            {/* 3. OUR ROYAL COLLECTION: 8 PRODUCTS (4 + 4 DESKTOP) */}
            {(!viewMode || viewMode === 'shop' || viewMode === 'all') && (
              <RoyalCollection
                products={products.slice(0, 8)}
                isLoading={isCatalogLoading}
                onToggleWishlist={handleToggleWishlist}
                wishlistItems={wishlistItems}
                onSelectProduct={handleOpenProduct}
                collectionBanner={(websiteSettings.banners || []).find(
                  (b) => b.enabled && (b.banner_type === 'collection' || b.id === 'collection-bg')
                )}
              />
            )}

            {/* 4. THE ART OF MAKING GAJAK: VIDEO SECTION */}
            {(!viewMode || viewMode === 'gallery' || viewMode === 'all') && (
              <VideoSection onSelectVideo={(v) => setSelectedVideo(v)} />
            )}

            {/* 5. A LEGACY OF TRADITION: HERITAGE SECTION */}
            {(!viewMode || viewMode === 'heritage' || viewMode === 'all') && (
              <HeritageSection
                onOpenAbout={() => setActivePolicy('about')}
                heritageBanner={(websiteSettings.banners || []).find(
                  (b) => b.enabled && b.id === 'heritage-banner'
                )}
              />
            )}
          </>
        )}

        {/* ====================================================
            ROUTE 2: SHOP ALL PAGE
           ==================================================== */}
        {currentRoute === 'shop' && (
          <ShopAllPage
            products={products}
            categories={categories}
            selectedCategory={shopCategory}
            onSelectCategory={(slug) => setShopCategory(slug)}
            onSelectProduct={handleOpenProduct}
            onToggleWishlist={handleToggleWishlist}
            wishlistItems={wishlistItems}
            shopBanner={(websiteSettings.banners || []).find(
              (b) => b.enabled && (b.id === 'shop-all-banner' || b.banner_type === 'inner_page')
            )}
          />
        )}

        {/* ====================================================
            ROUTE 3: PRODUCT DETAIL PAGE
           ==================================================== */}
        {currentRoute === 'product' && activeProduct && (
          <ProductDetailPage
            product={activeProduct}
            allProducts={products}
            onBack={() => handleNavigateShop(shopCategory)}
            onNavigateHome={handleNavigateHome}
            onNavigateShop={() => handleNavigateShop('all')}
            onSelectProduct={handleOpenProduct}
            onToggleWishlist={handleToggleWishlist}
            wishlistItems={wishlistItems}
          />
        )}

        {/* ====================================================
            ROUTE 5: COMPLETE ROYAL WISHLIST PAGE
           ==================================================== */}
        {currentRoute === 'wishlist' && (
          <WishlistPage
            items={wishlistItems}
            onRemoveFromWishlist={handleRemoveFromWishlist}
            onClearWishlist={handleClearWishlist}
            onNavigateShop={() => handleNavigateShop('all')}
            onNavigateHome={handleNavigateHome}
            onSelectProduct={handleOpenProduct}
          />
        )}
      </main>

      {/* 6. ROYAL FOOTER */}
      {(!viewMode || viewMode === 'footer' || viewMode === 'all') && (
        <Footer
          onOpenPolicy={(type) => setActivePolicy(type)}
          onNavigateLink={(target) => {
            if (target === '#shop-all' || target === '#shop') handleNavigateShop('all');
            else if (target === '#home') handleNavigateHome();
            else if (target.startsWith('#')) handleNavigateSection(target.slice(1));
          }}
          contact={websiteSettings.contact}
          social={websiteSettings.social}
          footer={websiteSettings.footer}
        />
      )}

      {/* DRAWERS & MODALS (Cart & direct checkout disabled; Amazon handles purchases) */}
      <WishlistDrawer
        isOpen={isWishlistOpen}
        onClose={() => setIsWishlistOpen(false)}
        items={wishlistItems}
        onRemoveFromWishlist={handleRemoveFromWishlist}
        onNavigateWishlist={handleNavigateWishlist}
        onSelectProduct={(item) => {
          setIsWishlistOpen(false);
          handleOpenProduct(item);
        }}
      />

      {/* Direct Modal View (Fallback) */}
      <ProductModal
        product={selectedProduct && currentRoute === 'home' ? null : null}
        onClose={() => setSelectedProduct(null)}
      />

      <VideoModal
        video={selectedVideo}
        onClose={() => setSelectedVideo(null)}
      />

      <PolicyModal
        type={activePolicy}
        onClose={() => setActivePolicy(null)}
        contact={websiteSettings.contact}
      />

      {/* Royal Toast Notification */}
      {toastMessage && (
        <div className="royal-toast-notification" role="status" aria-live="polite">
          <div className="toast-content">
            <span className="toast-sparkle">✦</span>
            <span className="toast-text">{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}
