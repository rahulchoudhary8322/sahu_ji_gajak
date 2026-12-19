import React, { useState, useEffect, useCallback } from 'react';

const API_BASE = '/wordpress/shree-shahi-admin/api/website.php';

const SOCIAL_PLATFORMS = [
  { key: 'instagram', label: 'Instagram', placeholder: 'https://www.instagram.com/yourhandle/' },
  { key: 'facebook', label: 'Facebook', placeholder: 'https://www.facebook.com/yourpage/' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://www.youtube.com/@yourchannel' },
  { key: 'whatsapp', label: 'WhatsApp', placeholder: 'https://wa.me/919783935353' },
  { key: 'amazon_store', label: 'Amazon Store', placeholder: 'https://www.amazon.in/stores/page/...' },
];

const BANNER_TYPES = [
  { value: 'homepage_desktop', label: 'Homepage Banner (Desktop)' },
  { value: 'homepage_mobile', label: 'Homepage Banner (Mobile)' },
  { value: 'promotional', label: 'Promotional Banner' },
  { value: 'collection', label: 'Collection Banner' },
  { value: 'festival', label: 'Festival Banner' },
  { value: 'inner_page', label: 'Inner-Page Banner' },
];

const DEVICE_TARGETS = [
  { value: 'all', label: 'All Devices' },
  { value: 'desktop', label: 'Desktop & Tablet Only' },
  { value: 'mobile', label: 'Mobile Only' },
];

const FRONTEND_ORIGIN = typeof window !== 'undefined'
  ? `${window.location.protocol}//${window.location.hostname}:5173`
  : 'http://localhost:5173';

function isValidUrlClient(val, allowInternal = false) {
  const trimmed = String(val || '').trim();
  if (!trimmed) return true;
  if (allowInternal && (trimmed.startsWith('#') || trimmed.startsWith('/'))) return true;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidPhoneClient(val) {
  const trimmed = String(val || '').trim();
  if (!trimmed) return true;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15 && /^[+\d\s\-()]+$/.test(trimmed);
}

function resolvePreviewUrl(url) {
  const u = String(url || '').trim();
  if (!u) return '';
  if (u.startsWith('http://') || u.startsWith('https://') || u.startsWith('data:')) return u;
  if (u.startsWith('/')) return `${FRONTEND_ORIGIN}${u}`;
  return u;
}

export default function WebsiteManagementView({ token }) {
  const [activeTab, setActiveTab] = useState('contact');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [uploadingKey, setUploadingKey] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'success'|'error', text }

  const [contact, setContact] = useState({
    business_name: 'Sahu Ji Gajak',
    email: 'sahujigajakbhandar123@gmail.com',
    mobile: '+91 9783935353',
    whatsapp: '+91 9783935353',
    address: '',
    google_maps_url: '',
    opening_hours: '',
  });

  const [social, setSocial] = useState({
    instagram: { url: '', enabled: false },
    facebook: { url: '', enabled: false },
    youtube: { url: '', enabled: false },
    whatsapp: { url: 'https://wa.me/919783935353', enabled: true },
    amazon_store: { url: '', enabled: false },
  });

  const [footer, setFooter] = useState({
    logo_url: '/assets/royal-logo-badge.png',
    logo_id: 0,
    brand_description: '',
    copyright_text: '',
    quick_links: [],
    policy_links: [],
  });

  const [banners, setBanners] = useState([]);
  const [bannerToDelete, setBannerToDelete] = useState(null);

  const [heroAnim, setHeroAnim] = useState({
    enabled: true,
    desktop: { frame_count: 120, scroll_prompt_text: 'Scroll to Enter Royal Darbar', custom_frames: {} },
    mobile: { frame_count: 121, scroll_prompt_text: 'Scroll to Enter Royal Darbar', custom_frames: {} },
  });
  const [previewDesktopFrame, setPreviewDesktopFrame] = useState(1);
  const [previewMobileFrame, setPreviewMobileFrame] = useState(1);

  // Media Library Picker state
  const [mediaModal, setMediaModal] = useState({ open: false, onSelect: null, title: 'Select Image from WordPress Media Library' });
  const [mediaList, setMediaList] = useState([]);
  const [mediaLoading, setMediaLoading] = useState(false);

  const authHeaders = useCallback((isJson = true) => {
    const h = {
      'Authorization': `Bearer ${token}`,
      'X-Admin-Token': token,
    };
    if (isJson) h['Content-Type'] = 'application/json';
    return h;
  }, [token]);

  const showSuccess = (text) => setFeedback({ type: 'success', text });
  const showError = (text) => setFeedback({ type: 'error', text });

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}?action=get`, { headers: authHeaders(false) });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Failed to load website settings.');
      }
      const s = data.settings;
      if (s?.contact) setContact(s.contact);
      if (s?.social) setSocial(s.social);
      if (s?.footer) setFooter(s.footer);
      if (Array.isArray(s?.banners)) setBanners(s.banners);
      if (s?.hero_animation) {
        setHeroAnim({
          enabled: s.hero_animation.enabled !== false,
          desktop: {
            frame_count: s.hero_animation.desktop?.frame_count || 120,
            scroll_prompt_text: s.hero_animation.desktop?.scroll_prompt_text || 'Scroll to Enter Royal Darbar',
            custom_frames: s.hero_animation.desktop?.custom_frames || {},
          },
          mobile: {
            frame_count: s.hero_animation.mobile?.frame_count || 121,
            scroll_prompt_text: s.hero_animation.mobile?.scroll_prompt_text || 'Scroll to Enter Royal Darbar',
            custom_frames: s.hero_animation.mobile?.custom_frames || {},
          },
        });
      }
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const openMediaLibrary = async (title, onSelect) => {
    setMediaModal({ open: true, title, onSelect });
    setMediaLoading(true);
    try {
      const res = await fetch(`${API_BASE}?action=media_list`, { headers: authHeaders(false) });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setMediaList(data.media || []);
      }
    } catch {
      setMediaList([]);
    } finally {
      setMediaLoading(false);
    }
  };

  const handleImageUpload = async (file, key, onUploaded) => {
    if (!file) return;
    setUploadingKey(key);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetch(`${API_BASE}?action=upload_media`, {
        method: 'POST',
        headers: authHeaders(false),
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Image upload failed.');
      }
      onUploaded({ id: data.id, url: data.url });
      showSuccess('Image uploaded and mirrored cleanly. Click Save Changes to apply.');
    } catch (err) {
      showError(err.message);
    } finally {
      setUploadingKey('');
    }
  };

  const postAction = async (action, payload) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE}?action=${action}`, {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Failed to save changes.');
      }
      if (data.settings) {
        if (data.settings.contact) setContact(data.settings.contact);
        if (data.settings.social) setSocial(data.settings.social);
        if (data.settings.footer) setFooter(data.settings.footer);
        if (Array.isArray(data.settings.banners)) setBanners(data.settings.banners);
        if (data.settings.hero_animation) setHeroAnim(data.settings.hero_animation);
      }
      showSuccess(data.message || 'Changes saved successfully.');
    } catch (err) {
      showError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // 1. Save Contact
  const handleSaveContact = (e) => {
    e.preventDefault();
    if (!contact.business_name.trim()) return showError('Business name is required.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim())) {
      return showError('Please enter a valid email address.');
    }
    if (!contact.mobile.trim() || !isValidPhoneClient(contact.mobile)) {
      return showError('Please enter a valid mobile number (8–15 digits).');
    }
    if (contact.whatsapp.trim() && !isValidPhoneClient(contact.whatsapp)) {
      return showError('Please enter a valid WhatsApp number (8–15 digits).');
    }
    if (!isValidUrlClient(contact.google_maps_url, false)) {
      return showError('Google Maps link must start with https:// or http://.');
    }
    postAction('save_contact', contact);
  };

  // 2. Save Social
  const handleSaveSocial = (e) => {
    e.preventDefault();
    for (const plat of SOCIAL_PLATFORMS) {
      const item = social[plat.key] || { url: '', enabled: false };
      if (!isValidUrlClient(item.url, false)) {
        return showError(`Please enter a valid ${plat.label} URL starting with https:// or http://.`);
      }
      if (item.enabled && !String(item.url || '').trim()) {
        return showError(`Please enter a ${plat.label} URL before enabling visibility.`);
      }
    }
    postAction('save_social', social);
  };

  // 3. Save Footer
  const handleSaveFooter = (e) => {
    e.preventDefault();
    if (!String(footer.copyright_text || '').trim()) {
      return showError('Copyright text is required.');
    }
    for (const ql of footer.quick_links || []) {
      if (!isValidUrlClient(ql.target, true)) {
        return showError(`Quick link "${ql.label}" has an invalid URL.`);
      }
    }
    postAction('save_footer', footer);
  };

  // 4. Save Banners
  const handleSaveBanners = (e) => {
    e.preventDefault();
    for (const b of banners) {
      if (!isValidUrlClient(b.button_url, true)) {
        return showError(`Banner "${b.title || b.id}" has an invalid destination URL.`);
      }
      if (b.enabled && b.banner_type !== 'inner_page' && !b.is_system && !String(b.image_url || '').trim()) {
        return showError(`Please upload or select an image for "${b.title || b.id}" before enabling it.`);
      }
    }
    postAction('save_banners', { banners });
  };

  const handleSaveHeroAnim = (e) => {
    e.preventDefault();
    postAction('save_hero_animation', heroAnim);
  };

  const handleExportSnapshot = async () => {
    setExporting(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE}?action=export_snapshot`, {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Snapshot export failed.');
      }
      showSuccess('Static catalog & website settings snapshot exported to frontend/public/data/.');
    } catch (err) {
      showError(err.message);
    } finally {
      setExporting(false);
    }
  };

  const handleAddBanner = () => {
    const nextOrder = banners.length > 0 ? Math.max(...banners.map((b) => Number(b.display_order) || 0)) + 1 : 1;
    setBanners((prev) => [
      ...prev,
      {
        id: `banner-${Date.now()}`,
        banner_type: 'promotional',
        device_target: 'all',
        title: '',
        subtitle: '',
        image_url: '',
        image_id: 0,
        button_text: '',
        button_url: '',
        enabled: false,
        display_order: nextOrder,
        is_system: false,
      },
    ]);
  };

  const updateBannerField = (idx, field, value) => {
    setBanners((prev) => prev.map((b, i) => (i === idx ? { ...b, [field]: value } : b)));
  };

  const confirmDeleteBanner = () => {
    if (bannerToDelete === null) return;
    setBanners((prev) => prev.filter((_, idx) => idx !== bannerToDelete));
    setBannerToDelete(null);
  };

  const setHeroCustomFrame = (mode, frameNum, url) => {
    setHeroAnim((prev) => ({
      ...prev,
      [mode]: {
        ...prev[mode],
        custom_frames: {
          ...(prev[mode].custom_frames || {}),
          [String(frameNum)]: url,
        },
      },
    }));
  };

  const resetHeroCustomFrame = (mode, frameNum) => {
    setHeroAnim((prev) => {
      const next = { ...(prev[mode].custom_frames || {}) };
      delete next[String(frameNum)];
      return {
        ...prev,
        [mode]: { ...prev[mode], custom_frames: next },
      };
    });
  };

  const getHeroPreviewSrc = (mode, frameNum) => {
    const custom = heroAnim[mode]?.custom_frames?.[String(frameNum)];
    if (custom) return resolvePreviewUrl(custom);
    const padded = String(frameNum).padStart(3, '0');
    return mode === 'mobile'
      ? `${FRONTEND_ORIGIN}/mobile-frames/frames/ezgif-frame-${padded}.jpg`
      : `${FRONTEND_ORIGIN}/hero-frames/ezgif-frame-${padded}.jpg`;
  };

  if (loading) {
    return (
      <div className="shahi-card" style={{ padding: '40px', textAlign: 'center' }}>
        <p style={{ fontFamily: 'Cinzel, serif', color: '#4A0808', fontSize: 16 }}>Loading Website Management Settings...</p>
      </div>
    );
  }

  return (
    <div className="webmgmt-container">
      {/* Header Bar */}
      <div className="shahi-card webmgmt-topbar">
        <div>
          <h2 className="webmgmt-heading">🌐 Website Management</h2>
          <p className="webmgmt-subtext">
            Manage store contact info, social channels, footer, banners, and hero animation assets centrally.
          </p>
        </div>
        <button
          type="button"
          className="btn-royal-outline-sm"
          onClick={handleExportSnapshot}
          disabled={exporting}
          title="Update public static JSON snapshots for Vercel client demo"
        >
          {exporting ? 'Exporting...' : '📦 Export Demo Snapshot'}
        </button>
      </div>

      {/* Feedback Message */}
      {feedback && (
        <div className={`webmgmt-alert ${feedback.type === 'error' ? 'is-error' : 'is-success'}`}>
          <span>{feedback.type === 'error' ? '⚠️' : '✅'} {feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss">✕</button>
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <div className="webmgmt-tabs-bar">
        {[
          { id: 'contact', label: '📞 Contact Details' },
          { id: 'social', label: '📱 Social Media' },
          { id: 'footer', label: '🏛️ Footer Management' },
          { id: 'banners', label: '🖼️ Banner & Hero Assets' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`webmgmt-tab-btn ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => {
              setActiveTab(t.id);
              setFeedback(null);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ============================================================
          TAB 1: CONTACT DETAILS
         ============================================================ */}
      {activeTab === 'contact' && (
        <form className="shahi-card webmgmt-panel" onSubmit={handleSaveContact}>
          <div className="webmgmt-panel-header">
            <h3>Business Contact Information</h3>
            <span className="webmgmt-sync-note">Automatically updates Footer, Contact Modal, &amp; Mobile Drawer</span>
          </div>

          <div className="webmgmt-grid-2">
            <div className="form-group">
              <label>Business Name <span className="req">*</span></label>
              <input
                type="text"
                value={contact.business_name}
                onChange={(e) => setContact({ ...contact, business_name: e.target.value })}
                placeholder="Sahu Ji Gajak"
                required
              />
            </div>

            <div className="form-group">
              <label>Email Address <span className="req">*</span></label>
              <input
                type="email"
                value={contact.email}
                onChange={(e) => setContact({ ...contact, email: e.target.value })}
                placeholder="sahujigajakbhandar123@gmail.com"
                required
              />
            </div>

            <div className="form-group">
              <label>Mobile Number <span className="req">*</span></label>
              <input
                type="text"
                value={contact.mobile}
                onChange={(e) => setContact({ ...contact, mobile: e.target.value })}
                placeholder="+91 9783935353"
                required
              />
            </div>

            <div className="form-group">
              <label>WhatsApp Number</label>
              <input
                type="text"
                value={contact.whatsapp}
                onChange={(e) => setContact({ ...contact, whatsapp: e.target.value })}
                placeholder="+91 9783935353"
              />
            </div>

            <div className="form-group">
              <label>Google Maps Link</label>
              <input
                type="url"
                value={contact.google_maps_url}
                onChange={(e) => setContact({ ...contact, google_maps_url: e.target.value })}
                placeholder="https://maps.google.com/..."
              />
            </div>

            <div className="form-group">
              <label>Business Opening Hours</label>
              <input
                type="text"
                value={contact.opening_hours}
                onChange={(e) => setContact({ ...contact, opening_hours: e.target.value })}
                placeholder="e.g. Mon – Sun: 9:00 AM – 9:00 PM"
              />
            </div>
          </div>

          <div className="form-group" style={{ marginTop: 12 }}>
            <label>Business Address</label>
            <textarea
              rows={3}
              value={contact.address}
              onChange={(e) => setContact({ ...contact, address: e.target.value })}
              placeholder="Enter complete store / heritage address"
            />
          </div>

          <div className="webmgmt-actions-row">
            <button type="submit" className="btn-royal-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {/* ============================================================
          TAB 2: SOCIAL MEDIA MANAGEMENT
         ============================================================ */}
      {activeTab === 'social' && (
        <form className="shahi-card webmgmt-panel" onSubmit={handleSaveSocial}>
          <div className="webmgmt-panel-header">
            <h3>Social Media Channels</h3>
            <span className="webmgmt-sync-note">Only enabled platforms with valid URLs appear on the storefront</span>
          </div>

          <div className="webmgmt-social-list">
            {SOCIAL_PLATFORMS.map((plat) => {
              const item = social[plat.key] || { url: '', enabled: false };
              return (
                <div key={plat.key} className="webmgmt-social-row">
                  <div className="social-plat-label">
                    <strong>{plat.label}</strong>
                    <span className={`status-pill ${item.enabled && item.url ? 'pill-on' : 'pill-off'}`}>
                      {item.enabled && item.url ? 'Visible on Site' : 'Hidden'}
                    </span>
                  </div>
                  <input
                    type="url"
                    value={item.url}
                    placeholder={plat.placeholder}
                    onChange={(e) =>
                      setSocial((prev) => ({
                        ...prev,
                        [plat.key]: { ...item, url: e.target.value },
                      }))
                    }
                  />
                  <label className="webmgmt-switch-label">
                    <input
                      type="checkbox"
                      checked={Boolean(item.enabled)}
                      onChange={(e) =>
                        setSocial((prev) => ({
                          ...prev,
                          [plat.key]: { ...item, enabled: e.target.checked },
                        }))
                      }
                    />
                    <span>Show on Website</span>
                  </label>
                </div>
              );
            })}
          </div>

          <div className="webmgmt-actions-row">
            <button type="submit" className="btn-royal-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {/* ============================================================
          TAB 3: FOOTER MANAGEMENT
         ============================================================ */}
      {activeTab === 'footer' && (
        <form className="shahi-card webmgmt-panel" onSubmit={handleSaveFooter}>
          <div className="webmgmt-panel-header">
            <h3>Footer Content &amp; Links</h3>
            <span className="webmgmt-sync-note">Reuses saved Contact Details &amp; Social Media links automatically</span>
          </div>

          {/* Linked Contact & Social Reuse Box */}
          <div className="webmgmt-reused-box">
            <div>
              <strong>Linked Contact Info:</strong> {contact.business_name} • {contact.mobile} • {contact.email} • {contact.address}
              <button type="button" className="btn-link-inline" onClick={() => setActiveTab('contact')}>
                Edit Contact →
              </button>
            </div>
            <div>
              <strong>Active Social Links:</strong>{' '}
              {SOCIAL_PLATFORMS.filter((p) => social[p.key]?.enabled && social[p.key]?.url).map((p) => p.label).join(', ') || 'None enabled'}
              <button type="button" className="btn-link-inline" onClick={() => setActiveTab('social')}>
                Edit Social →
              </button>
            </div>
          </div>

          <div className="webmgmt-grid-2">
            {/* Footer Logo */}
            <div className="form-group">
              <label>Footer Logo</label>
              <div className="webmgmt-logo-box">
                <div className="webmgmt-logo-preview">
                  <img
                    src={resolvePreviewUrl(footer.logo_url || '/assets/royal-logo-badge.png')}
                    alt="Footer Logo Preview"
                  />
                </div>
                <div className="media-btn-group">
                  <label className="btn-royal-outline-sm" style={{ cursor: 'pointer' }}>
                    {uploadingKey === 'footer_logo' ? 'Uploading...' : 'Upload Logo'}
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        handleImageUpload(file, 'footer_logo', ({ id, url }) =>
                          setFooter((prev) => ({ ...prev, logo_id: id, logo_url: url }))
                        );
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn-inline-subtle"
                    onClick={() =>
                      openMediaLibrary('Select Footer Logo', (m) =>
                        setFooter((prev) => ({ ...prev, logo_id: m.id, logo_url: m.url }))
                      )
                    }
                  >
                    Media Library
                  </button>
                  <button
                    type="button"
                    className="btn-inline-subtle"
                    onClick={() => setFooter((prev) => ({ ...prev, logo_id: 0, logo_url: '/assets/royal-logo-badge.png' }))}
                  >
                    Reset Default
                  </button>
                </div>
              </div>
            </div>

            <div className="form-group">
              <label>Copyright Text <span className="req">*</span></label>
              <input
                type="text"
                value={footer.copyright_text}
                onChange={(e) => setFooter({ ...footer, copyright_text: e.target.value })}
                placeholder="© 2026 Sahu Ji Gajak. All Rights Reserved."
                required
              />
              <label style={{ marginTop: 12 }}>Brand Description / Tagline</label>
              <textarea
                rows={3}
                value={footer.brand_description}
                onChange={(e) => setFooter({ ...footer, brand_description: e.target.value })}
              />
            </div>
          </div>

          <div className="webmgmt-grid-2" style={{ marginTop: 18 }}>
            {/* Quick Links */}
            <div className="webmgmt-links-card">
              <div className="links-card-head">
                <strong>Quick Links</strong>
                <button
                  type="button"
                  className="btn-inline-subtle"
                  onClick={() =>
                    setFooter((prev) => ({
                      ...prev,
                      quick_links: [...(prev.quick_links || []), { label: '', target: '#shop-all', enabled: true }],
                    }))
                  }
                >
                  + Add Link
                </button>
              </div>
              {(footer.quick_links || []).map((ql, idx) => (
                <div key={idx} className="webmgmt-link-row">
                  <input
                    type="checkbox"
                    checked={ql.enabled !== false}
                    onChange={(e) => {
                      const next = [...footer.quick_links];
                      next[idx] = { ...ql, enabled: e.target.checked };
                      setFooter({ ...footer, quick_links: next });
                    }}
                  />
                  <input
                    type="text"
                    placeholder="Label"
                    value={ql.label}
                    onChange={(e) => {
                      const next = [...footer.quick_links];
                      next[idx] = { ...ql, label: e.target.value };
                      setFooter({ ...footer, quick_links: next });
                    }}
                  />
                  <input
                    type="text"
                    placeholder="#home or https://..."
                    value={ql.target}
                    onChange={(e) => {
                      const next = [...footer.quick_links];
                      next[idx] = { ...ql, target: e.target.value };
                      setFooter({ ...footer, quick_links: next });
                    }}
                  />
                  <button
                    type="button"
                    className="btn-remove-mini"
                    onClick={() =>
                      setFooter({ ...footer, quick_links: footer.quick_links.filter((_, i) => i !== idx) })
                    }
                    title="Remove link"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            {/* Policy Links */}
            <div className="webmgmt-links-card">
              <div className="links-card-head">
                <strong>Customer Care / Policy Links</strong>
              </div>
              {(footer.policy_links || []).map((pl, idx) => (
                <div key={pl.key || idx} className="webmgmt-link-row">
                  <input
                    type="checkbox"
                    checked={pl.enabled !== false}
                    onChange={(e) => {
                      const next = [...footer.policy_links];
                      next[idx] = { ...pl, enabled: e.target.checked };
                      setFooter({ ...footer, policy_links: next });
                    }}
                  />
                  <span className="policy-key-tag">{pl.key}</span>
                  <input
                    type="text"
                    value={pl.label}
                    onChange={(e) => {
                      const next = [...footer.policy_links];
                      next[idx] = { ...pl, label: e.target.value };
                      setFooter({ ...footer, policy_links: next });
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="webmgmt-actions-row">
            <button type="submit" className="btn-royal-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {/* ============================================================
          TAB 4: BANNER & HERO SCROLL ANIMATION MANAGEMENT
         ============================================================ */}
      {activeTab === 'banners' && (
        <div className="webmgmt-banners-stack">
          <form className="shahi-card webmgmt-panel" onSubmit={handleSaveBanners}>
            <div className="webmgmt-panel-header">
              <div>
                <h3>Website Banners &amp; Promotional Assets</h3>
                <span className="webmgmt-sync-note">Manage Desktop/Mobile, Promotional, Collection, Festival &amp; Inner-Page banners</span>
              </div>
              <button type="button" className="btn-royal-outline-sm" onClick={handleAddBanner}>
                + Add Banner
              </button>
            </div>

            <div className="webmgmt-banner-cards">
              {banners.map((b, idx) => (
                <div key={b.id || idx} className={`webmgmt-banner-card ${b.enabled ? '' : 'is-disabled'}`}>
                  <div className="banner-preview-col">
                    <div className="banner-thumb-frame">
                      {b.image_url ? (
                        <img src={resolvePreviewUrl(b.image_url)} alt={b.title || 'Banner preview'} />
                      ) : (
                        <span className="banner-no-img">No image selected</span>
                      )}
                    </div>
                    <div className="media-btn-group" style={{ marginTop: 8 }}>
                      <label className="btn-royal-outline-sm" style={{ cursor: 'pointer', flex: 1, textAlign: 'center' }}>
                        {uploadingKey === `banner_${idx}` ? 'Uploading...' : 'Upload'}
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            handleImageUpload(file, `banner_${idx}`, ({ id, url }) => {
                              updateBannerField(idx, 'image_id', id);
                              updateBannerField(idx, 'image_url', url);
                            });
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        className="btn-inline-subtle"
                        onClick={() =>
                          openMediaLibrary(`Select Image for ${b.title || 'Banner'}`, (m) => {
                            updateBannerField(idx, 'image_id', m.id);
                            updateBannerField(idx, 'image_url', m.url);
                          })
                        }
                      >
                        Media Library
                      </button>
                      {b.image_url && (
                        <button
                          type="button"
                          className="btn-inline-subtle"
                          onClick={() => {
                            updateBannerField(idx, 'image_id', 0);
                            updateBannerField(idx, 'image_url', '');
                          }}
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="banner-fields-col">
                    <div className="webmgmt-grid-3">
                      <div className="form-group">
                        <label>Banner Slot / Type</label>
                        <select
                          value={b.banner_type}
                          disabled={Boolean(b.is_system)}
                          onChange={(e) => updateBannerField(idx, 'banner_type', e.target.value)}
                        >
                          {BANNER_TYPES.map((bt) => (
                            <option key={bt.value} value={bt.value}>{bt.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Device Target</label>
                        <select
                          value={b.device_target}
                          onChange={(e) => updateBannerField(idx, 'device_target', e.target.value)}
                        >
                          {DEVICE_TARGETS.map((dt) => (
                            <option key={dt.value} value={dt.value}>{dt.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Display Order</label>
                        <input
                          type="number"
                          min="1"
                          value={b.display_order}
                          onChange={(e) => updateBannerField(idx, 'display_order', Number(e.target.value) || 1)}
                        />
                      </div>
                    </div>

                    <div className="webmgmt-grid-2">
                      <div className="form-group">
                        <label>Banner Title</label>
                        <input
                          type="text"
                          value={b.title}
                          onChange={(e) => updateBannerField(idx, 'title', e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label>Banner Subtitle / Copy</label>
                        <input
                          type="text"
                          value={b.subtitle}
                          onChange={(e) => updateBannerField(idx, 'subtitle', e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label>Optional Button Text</label>
                        <input
                          type="text"
                          value={b.button_text}
                          placeholder="e.g. Explore Collection"
                          onChange={(e) => updateBannerField(idx, 'button_text', e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label>Optional Destination URL</label>
                        <input
                          type="text"
                          value={b.button_url}
                          placeholder="#shop-all or https://..."
                          onChange={(e) => updateBannerField(idx, 'button_url', e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="banner-card-footer">
                      <label className="webmgmt-switch-label">
                        <input
                          type="checkbox"
                          checked={Boolean(b.enabled)}
                          onChange={(e) => updateBannerField(idx, 'enabled', e.target.checked)}
                        />
                        <span>{b.enabled ? 'Enabled on Website' : 'Disabled'}</span>
                      </label>

                      {!b.is_system ? (
                        <button
                          type="button"
                          className="btn-danger-outline-sm"
                          onClick={() => setBannerToDelete(idx)}
                        >
                          Remove Banner
                        </button>
                      ) : (
                        <span className="system-slot-tag">Core Section Slot</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="webmgmt-actions-row">
              <button type="submit" className="btn-royal-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes (Banners)'}
              </button>
            </div>
          </form>

          {/* HERO SCROLL ANIMATION ASSET MANAGER (SEPARATE DESKTOP & MOBILE ASSETS) */}
          <form className="shahi-card webmgmt-panel" onSubmit={handleSaveHeroAnim}>
            <div className="webmgmt-panel-header">
              <div>
                <h3>👑 Hero Scroll Animation Assets (Desktop &amp; Mobile)</h3>
                <span className="webmgmt-sync-note">
                  Preserves existing 120-frame desktop &amp; 121-frame mobile scroll sequencing cleanly
                </span>
              </div>
              <label className="webmgmt-switch-label">
                <input
                  type="checkbox"
                  checked={heroAnim.enabled !== false}
                  onChange={(e) => setHeroAnim({ ...heroAnim, enabled: e.target.checked })}
                />
                <span>Hero Scroll Animation Active</span>
              </label>
            </div>

            <div className="webmgmt-grid-2">
              {/* Desktop 120 Frames */}
              <div className="hero-device-card">
                <h4>💻 Desktop &amp; Tablet Sequence ({heroAnim.desktop.frame_count} Frames)</h4>
                <div className="form-group">
                  <label>Scroll Prompt Label</label>
                  <input
                    type="text"
                    value={heroAnim.desktop.scroll_prompt_text}
                    onChange={(e) =>
                      setHeroAnim({ ...heroAnim, desktop: { ...heroAnim.desktop, scroll_prompt_text: e.target.value } })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Inspect / Replace Frame # (1–{heroAnim.desktop.frame_count})</label>
                  <div className="sku-input-row">
                    <input
                      type="number"
                      min="1"
                      max={heroAnim.desktop.frame_count}
                      value={previewDesktopFrame}
                      onChange={(e) =>
                        setPreviewDesktopFrame(Math.min(120, Math.max(1, Number(e.target.value) || 1)))
                      }
                    />
                    <label className="btn-royal-outline-sm" style={{ cursor: 'pointer' }}>
                      {uploadingKey === 'hero_desktop' ? 'Uploading...' : 'Replace Frame'}
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          handleImageUpload(f, 'hero_desktop', ({ url }) =>
                            setHeroCustomFrame('desktop', previewDesktopFrame, url)
                          );
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn-inline-subtle"
                      onClick={() =>
                        openMediaLibrary(`Replace Desktop Frame #${previewDesktopFrame}`, (m) =>
                          setHeroCustomFrame('desktop', previewDesktopFrame, m.url)
                        )
                      }
                    >
                      Media Library
                    </button>
                    {heroAnim.desktop.custom_frames?.[String(previewDesktopFrame)] && (
                      <button
                        type="button"
                        className="btn-danger-outline-sm"
                        onClick={() => resetHeroCustomFrame('desktop', previewDesktopFrame)}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
                <div className="hero-frame-preview-box">
                  <img src={getHeroPreviewSrc('desktop', previewDesktopFrame)} alt={`Desktop Frame ${previewDesktopFrame}`} />
                  <small>
                    Frame #{previewDesktopFrame} ({heroAnim.desktop.custom_frames?.[String(previewDesktopFrame)] ? 'Custom Override' : 'Original Sequence'})
                  </small>
                </div>
              </div>

              {/* Mobile 121 Frames */}
              <div className="hero-device-card">
                <h4>📱 Mobile Sequence ({heroAnim.mobile.frame_count} Frames)</h4>
                <div className="form-group">
                  <label>Mobile Scroll Prompt Label</label>
                  <input
                    type="text"
                    value={heroAnim.mobile.scroll_prompt_text}
                    onChange={(e) =>
                      setHeroAnim({ ...heroAnim, mobile: { ...heroAnim.mobile, scroll_prompt_text: e.target.value } })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Inspect / Replace Mobile Frame # (1–{heroAnim.mobile.frame_count})</label>
                  <div className="sku-input-row">
                    <input
                      type="number"
                      min="1"
                      max={heroAnim.mobile.frame_count}
                      value={previewMobileFrame}
                      onChange={(e) =>
                        setPreviewMobileFrame(Math.min(121, Math.max(1, Number(e.target.value) || 1)))
                      }
                    />
                    <label className="btn-royal-outline-sm" style={{ cursor: 'pointer' }}>
                      {uploadingKey === 'hero_mobile' ? 'Uploading...' : 'Replace Frame'}
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          handleImageUpload(f, 'hero_mobile', ({ url }) =>
                            setHeroCustomFrame('mobile', previewMobileFrame, url)
                          );
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn-inline-subtle"
                      onClick={() =>
                        openMediaLibrary(`Replace Mobile Frame #${previewMobileFrame}`, (m) =>
                          setHeroCustomFrame('mobile', previewMobileFrame, m.url)
                        )
                      }
                    >
                      Media Library
                    </button>
                    {heroAnim.mobile.custom_frames?.[String(previewMobileFrame)] && (
                      <button
                        type="button"
                        className="btn-danger-outline-sm"
                        onClick={() => resetHeroCustomFrame('mobile', previewMobileFrame)}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
                <div className="hero-frame-preview-box is-mobile">
                  <img src={getHeroPreviewSrc('mobile', previewMobileFrame)} alt={`Mobile Frame ${previewMobileFrame}`} />
                  <small>
                    Frame #{previewMobileFrame} ({heroAnim.mobile.custom_frames?.[String(previewMobileFrame)] ? 'Custom Override' : 'Original Sequence'})
                  </small>
                </div>
              </div>
            </div>

            <div className="webmgmt-actions-row">
              <button type="submit" className="btn-royal-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes (Hero Animation)'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Banner Removal Modal */}
      {bannerToDelete !== null && (
        <div className="media-library-overlay" onClick={() => setBannerToDelete(null)}>
          <div className="media-library-modal" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="media-library-header">
              <h4>Remove Banner?</h4>
              <button type="button" onClick={() => setBannerToDelete(null)}>✕</button>
            </div>
            <div style={{ padding: 20 }}>
              <p style={{ margin: '0 0 18px', color: '#374151', fontSize: 14 }}>
                Remove <strong>{banners[bannerToDelete]?.title || 'this banner'}</strong> from Website Management? Click Save Changes after confirming to persist removal.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn-inline-subtle" onClick={() => setBannerToDelete(null)}>Cancel</button>
                <button type="button" className="btn-royal-primary" onClick={confirmDeleteBanner}>Remove Banner</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WordPress Media Library Modal */}
      {mediaModal.open && (
        <div className="media-library-overlay" onClick={() => setMediaModal({ open: false, onSelect: null, title: '' })}>
          <div className="media-library-modal" onClick={(e) => e.stopPropagation()}>
            <div className="media-library-header">
              <h4>{mediaModal.title}</h4>
              <button type="button" onClick={() => setMediaModal({ open: false, onSelect: null, title: '' })}>✕</button>
            </div>
            <div className="media-library-body">
              {mediaLoading ? (
                <p style={{ padding: 20, textAlign: 'center' }}>Loading WordPress Media Library...</p>
              ) : mediaList.length === 0 ? (
                <p style={{ padding: 20, textAlign: 'center' }}>No images found in Media Library yet.</p>
              ) : (
                <div className="media-library-grid">
                  {mediaList.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className="media-library-item"
                      onClick={() => {
                        mediaModal.onSelect && mediaModal.onSelect(m);
                        setMediaModal({ open: false, onSelect: null, title: '' });
                      }}
                    >
                      <img src={m.thumbnail_url || m.url} alt={m.alt || m.title} />
                      <span>{m.title || `#${m.id}`}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
