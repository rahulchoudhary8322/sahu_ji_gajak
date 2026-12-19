import React from 'react';
import '../styles/Footer.css';

/**
 * Royal Indian Palace Footer
 * Dynamically reads Contact Details, Enabled Social Links, and Footer Configuration
 * managed via Admin Panel -> Website Management (reusing Contact & Social settings).
 */
export default function Footer({
  onOpenPolicy,
  onNavigateLink,
  contact = {},
  social = {},
  footer = {}
}) {
  const businessName = contact.business_name || 'Sahu Ji Gajak';
  const email = contact.email || 'sahujigajakbhandar123@gmail.com';
  const mobile = contact.mobile || '+91 9783935353';
  const address = contact.address || 'Jaipur, Rajasthan - 302001';
  const mapsUrl = contact.google_maps_url || '';
  const openingHours = contact.opening_hours || '';

  const logoUrl = footer.logo_url || '/assets/royal-logo-badge.png';
  const brandDescription =
    footer.brand_description ?? 'A royal treat, crafted with love and tradition.';
  const copyrightText =
    footer.copyright_text || `© 2026 ${businessName}. All Rights Reserved.`;

  const quickLinks =
    Array.isArray(footer.quick_links) && footer.quick_links.length > 0
      ? footer.quick_links.filter((l) => l.enabled !== false && l.label)
      : [
          { label: 'Home', target: '#home' },
          { label: 'Shop All', target: '#shop-all' },
          { label: 'About', target: '#about' },
          { label: 'Gallery', target: '#gallery' },
        ];

  const policyLinks =
    Array.isArray(footer.policy_links) && footer.policy_links.length > 0
      ? footer.policy_links.filter((l) => l.enabled !== false && l.label)
      : [
          { key: 'contact', label: 'Contact Us' },
          { key: 'faqs', label: 'FAQs' },
          { key: 'shipping', label: 'Shipping Info' },
          { key: 'returns', label: 'Returns & Refunds' },
        ];

  const isValidExternalUrl = (raw) => {
    try {
      const u = new URL(String(raw || '').trim());
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  };

  const facebookValid = Boolean(social.facebook?.enabled && isValidExternalUrl(social.facebook?.url));
  const instagramValid = Boolean(social.instagram?.enabled && isValidExternalUrl(social.instagram?.url));
  const youtubeValid = Boolean(social.youtube?.enabled && isValidExternalUrl(social.youtube?.url));
  const whatsappValid = Boolean(social.whatsapp?.enabled && isValidExternalUrl(social.whatsapp?.url));
  const amazonValid = Boolean(social.amazon_store?.enabled && isValidExternalUrl(social.amazon_store?.url));

  const telHref = `tel:${mobile.replace(/[^+\d]/g, '')}`;

  const handleQuickLinkClick = (e, target) => {
    if (!target) return;
    if (target.startsWith('#')) {
      e.preventDefault();
      if (onNavigateLink) {
        onNavigateLink(target);
      } else {
        window.location.hash = target;
      }
    }
  };

  return (
    <footer className="royal-footer" id="contact">
      {/* Top Ornamental Golden Border Accent */}
      <div className="footer-top-border">
        <span className="footer-border-flourish flourish-left" />
        <div className="footer-crown-center">
          <svg viewBox="0 0 40 20" fill="none">
            <path d="M4 18 L8 6 L14 12 L20 2 L26 12 L32 6 L36 18 Z" fill="#F5C65B" stroke="#FFE49E" strokeWidth="1" />
            <circle cx="20" cy="2" r="1.8" fill="#FFE49E" />
            <circle cx="8" cy="6" r="1.4" fill="#D32F2F" />
            <circle cx="32" cy="6" r="1.4" fill="#D32F2F" />
          </svg>
        </div>
        <span className="footer-border-flourish flourish-right" />
      </div>

      <div className="footer-content-container">
        <div className="footer-columns-grid">
          {/* COLUMN 1: BRAND LOGO & ENABLED SOCIAL LINKS */}
          <div className="footer-col footer-col-brand">
            <div className="footer-logo-badge">
              <img
                src={logoUrl}
                alt={businessName}
                className="footer-emblem-img"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/assets/royal-logo-badge.png';
                }}
              />
            </div>

            {brandDescription && (
              <p className="footer-brand-tagline">{brandDescription}</p>
            )}

            {(facebookValid || instagramValid || youtubeValid || whatsappValid || amazonValid) && (
              <div className="footer-social-icons">
                {facebookValid && (
                  <a href={social.facebook.url} target="_blank" rel="noopener noreferrer" className="social-icon-btn" aria-label="Facebook" title="Facebook">
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z" />
                    </svg>
                  </a>
                )}

                {instagramValid && (
                  <a href={social.instagram.url} target="_blank" rel="noopener noreferrer" className="social-icon-btn" aria-label="Instagram" title="Instagram">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="2" y="2" width="20" height="20" rx="5" />
                      <path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" />
                      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" strokeLinecap="round" />
                    </svg>
                  </a>
                )}

                {youtubeValid && (
                  <a href={social.youtube.url} target="_blank" rel="noopener noreferrer" className="social-icon-btn" aria-label="YouTube" title="YouTube">
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                    </svg>
                  </a>
                )}

                {whatsappValid && (
                  <a href={social.whatsapp.url} target="_blank" rel="noopener noreferrer" className="social-icon-btn" aria-label="WhatsApp" title="WhatsApp">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
                    </svg>
                  </a>
                )}

                {amazonValid && (
                  <a href={social.amazon_store.url} target="_blank" rel="noopener noreferrer" className="social-icon-btn" aria-label="Amazon Brand Store" title="Amazon Brand Store">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
                      <line x1="3" y1="6" x2="21" y2="6" />
                      <path d="M16 10a4 4 0 01-8 0" />
                    </svg>
                  </a>
                )}
              </div>
            )}
          </div>

          {/* COLUMN 2: QUICK LINKS */}
          <div className="footer-col">
            <h4 className="footer-col-title">Quick Links</h4>
            <div className="footer-title-divider" />
            <ul className="footer-links-list">
              {quickLinks.map((ql, idx) => (
                <li key={idx}>
                  <a
                    href={ql.target}
                    target={ql.target.startsWith('http') ? '_blank' : undefined}
                    rel={ql.target.startsWith('http') ? 'noopener noreferrer' : undefined}
                    onClick={(e) => handleQuickLinkClick(e, ql.target)}
                  >
                    {ql.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* COLUMN 3: CUSTOMER CARE / POLICY LINKS */}
          <div className="footer-col">
            <h4 className="footer-col-title">Customer Care</h4>
            <div className="footer-title-divider" />
            <ul className="footer-links-list">
              {policyLinks.map((pl, idx) => (
                <li key={pl.key || idx}>
                  <a
                    href={`#${pl.key}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenPolicy && onOpenPolicy(pl.key);
                    }}
                  >
                    {pl.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* COLUMN 4: CONTACT US (REUSED FROM CONTACT SETTINGS) */}
          <div className="footer-col footer-col-contact">
            <h4 className="footer-col-title">Contact Us</h4>
            <div className="footer-title-divider" />
            <ul className="footer-contact-list">
              {mobile && (
                <li className="contact-entry">
                  <span className="contact-icon">📞</span>
                  <a href={telHref} className="contact-text">{mobile}</a>
                </li>
              )}
              {email && (
                <li className="contact-entry">
                  <span className="contact-icon">✉️</span>
                  <a href={`mailto:${email}`} className="contact-text" style={{ wordBreak: 'break-word' }}>{email}</a>
                </li>
              )}
              {address && (
                <li className="contact-entry">
                  <span className="contact-icon">📍</span>
                  {mapsUrl ? (
                    <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="contact-text">
                      {address} ↗
                    </a>
                  ) : (
                    <span className="contact-text">{address}</span>
                  )}
                </li>
              )}
              {openingHours && (
                <li className="contact-entry">
                  <span className="contact-icon">🕒</span>
                  <span className="contact-text">{openingHours}</span>
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>

      {/* BOTTOM BAR */}
      <div className="footer-bottom-bar">
        <div className="footer-bottom-container">
          <div className="footer-copyright">{copyrightText}</div>

          <div className="footer-payment-badges">
            <span className="payment-badge" title="Payment and delivery handled by Amazon">
              <span>Payment &amp; Delivery by Amazon.in</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
