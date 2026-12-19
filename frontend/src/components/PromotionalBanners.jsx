import React from 'react';
import '../styles/PromotionalBanners.css';

/**
 * Renders enabled Homepage Desktop/Mobile, Promotional, and Festival banners
 * configured through Admin Panel -> Website Management -> Banner Management.
 * Renders nothing unless at least one matching custom banner with an image is enabled.
 */
export default function PromotionalBanners({
  banners = [],
  onNavigateUrl
}) {
  const displayable = (banners || []).filter((b) => {
    if (!b?.enabled || !b?.image_url) return false;
    return (
      b.banner_type === 'homepage_desktop' ||
      b.banner_type === 'homepage_mobile' ||
      b.banner_type === 'promotional' ||
      b.banner_type === 'festival'
    ) && b.id !== 'heritage-banner';
  });

  if (displayable.length === 0) return null;

  const handleAction = (url) => {
    if (!url) return;
    if (onNavigateUrl) {
      onNavigateUrl(url);
    } else if (url.startsWith('#')) {
      window.location.hash = url;
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <section className="royal-promo-banners-section" aria-label="Featured Banners">
      <div className="royal-promo-banners-container">
        {displayable.map((banner) => {
          const deviceClass =
            banner.banner_type === 'homepage_desktop' || banner.device_target === 'desktop'
              ? 'promo-desktop-only'
              : banner.banner_type === 'homepage_mobile' || banner.device_target === 'mobile'
              ? 'promo-mobile-only'
              : 'promo-all-devices';

          return (
            <div key={banner.id} className={`royal-promo-banner-card ${deviceClass}`}>
              <img
                src={banner.image_url}
                alt={banner.title || 'Sahu Ji Gajak Promotional Banner'}
                className="royal-promo-banner-img"
                loading="lazy"
              />
              {(banner.title || banner.subtitle || (banner.button_text && banner.button_url)) && (
                <div className="royal-promo-banner-overlay">
                  {banner.banner_type === 'festival' && (
                    <span className="promo-festival-tag">✦ Festival Special</span>
                  )}
                  {banner.title && <h3 className="promo-banner-title">{banner.title}</h3>}
                  {banner.subtitle && <p className="promo-banner-subtitle">{banner.subtitle}</p>}
                  {banner.button_text && banner.button_url && (
                    <button
                      type="button"
                      className="promo-banner-cta"
                      onClick={() => handleAction(banner.button_url)}
                    >
                      <span>{banner.button_text}</span>
                      <span aria-hidden="true">→</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
