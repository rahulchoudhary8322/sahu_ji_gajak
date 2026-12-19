import React, { useState, useEffect } from 'react';
import { parseAmazonProductUrl } from '../utils/amazonLink';

const EMPTY_FEATURES = ['', '', '', '', ''];

function generateSlug(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function generateAutoSku(title) {
  const prefix = String(title || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4) || 'GAJ';
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `SSG-${prefix}-${rand}`;
}

export default function ProductModal({
  isOpen,
  productId,
  onClose,
  onSaved,
  token,
  categoriesList = [],
  onCategoryCreated
}) {
  const [activeTab, setActiveTab] = useState('basic');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [error, setError] = useState('');

  // Local categories list (updates immediately when creating a category inline)
  const [localCategories, setLocalCategories] = useState(categoriesList);
  useEffect(() => {
    setLocalCategories(categoriesList);
  }, [categoriesList]);

  // Tab 1: Basic Product Details
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [skuTouched, setSkuTouched] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [netWeightValue, setNetWeightValue] = useState('');
  const [netWeightUnit, setNetWeightUnit] = useState('g');
  const [regularPrice, setRegularPrice] = useState(''); // Optional MRP
  const [salePrice, setSalePrice] = useState(''); // Optional Selling Price
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [featured, setFeatured] = useState(false);
  const [status, setStatus] = useState('publish');

  // Tab 2: Food Product Information (no dummy defaults)
  const [ingredients, setIngredients] = useState('');
  const [keyFeatures, setKeyFeatures] = useState(EMPTY_FEATURES);
  const [shelfLife, setShelfLife] = useState('');
  const [storageInstructions, setStorageInstructions] = useState('');
  const [dietaryType, setDietaryType] = useState('Vegetarian');
  const [allergenInfo, setAllergenInfo] = useState('');
  const [manufacturerName, setManufacturerName] = useState('');
  const [manufacturerAddress, setManufacturerAddress] = useState('');
  const [countryOfOrigin, setCountryOfOrigin] = useState('');
  const [fssaiLicense, setFssaiLicense] = useState('');
  const [nutritionalInfo, setNutritionalInfo] = useState('');

  // Tab 3: Images & Media
  const [image, setImage] = useState({ id: 0, url: '', alt: '' });
  const [gallery, setGallery] = useState([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [isDraggingMain, setIsDraggingMain] = useState(false);
  const [isDraggingGallery, setIsDraggingGallery] = useState(false);
  const [mediaLibraryTarget, setMediaLibraryTarget] = useState(null); // null | 'main' | 'gallery'
  const [mediaLibraryItems, setMediaLibraryItems] = useState([]);
  const [loadingMediaLibrary, setLoadingMediaLibrary] = useState(false);

  // Tab 4: Amazon Product Link
  const [amazonUrl, setAmazonUrl] = useState('');
  const [amazonFieldError, setAmazonFieldError] = useState('');

  // Tab 5: SEO Information
  const [seoTitle, setSeoTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [searchKeywords, setSearchKeywords] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);

  // Load product detail or reset form
  useEffect(() => {
    if (!isOpen) return;

    if (productId > 0) {
      setLoading(true);
      setError('');
      setAmazonFieldError('');
      fetch(`/wordpress/shree-shahi-admin/api/products.php?action=detail&id=${productId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'X-Admin-Token': token
        }
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.status === 'success' && data.product) {
            const p = data.product;
            setName(p.name || '');
            setSku(p.sku || '');
            setSkuTouched(true);
            setSelectedCategories(p.categories ? p.categories.map((c) => c.id) : []);
            setNetWeightValue(p.net_weight_value !== null && p.net_weight_value !== undefined ? String(p.net_weight_value) : '');
            setNetWeightUnit(p.net_weight_unit === 'kg' ? 'kg' : 'g');
            setRegularPrice(p.regular_price !== null && p.regular_price !== undefined ? String(p.regular_price) : '');
            setSalePrice(p.sale_price !== null && p.sale_price !== undefined ? String(p.sale_price) : '');
            setShortDescription(p.short_description || '');
            setDescription(p.description || '');
            setFeatured(Boolean(p.featured));
            setStatus(p.status === 'draft' ? 'draft' : 'publish');

            setIngredients(p.ingredients || '');
            const loadedFeatures = Array.isArray(p.key_features) ? [...p.key_features] : [];
            while (loadedFeatures.length < 5) loadedFeatures.push('');
            setKeyFeatures(loadedFeatures.slice(0, 5));
            setShelfLife(p.shelf_life || '');
            setStorageInstructions(p.storage_instructions || '');
            setDietaryType(p.dietary_type === 'Non-Vegetarian' ? 'Non-Vegetarian' : 'Vegetarian');
            setAllergenInfo(p.allergen_info || '');
            setManufacturerName(p.manufacturer_name || '');
            setManufacturerAddress(p.manufacturer_address || '');
            setCountryOfOrigin(p.country_of_origin || '');
            setFssaiLicense(p.fssai_license || '');
            setNutritionalInfo(p.nutritional_info || '');

            setImage({
              id: p.image?.id || 0,
              url: p.image?.url || '',
              alt: p.image?.alt || ''
            });
            setGallery(
              Array.isArray(p.gallery)
                ? p.gallery.map((g) => ({ id: g.id, url: g.url, alt: g.alt || '' }))
                : []
            );
            setVideoUrl(p.video_url || '');

            setAmazonUrl(p.amazon_url || '');
            setAmazonFieldError('');

            setSeoTitle(p.seo_title || '');
            setMetaDescription(p.meta_description || '');
            setSearchKeywords(p.search_keywords || '');
            setSlug(p.slug || '');
            setSlugTouched(true);
            setActiveTab('basic');
          } else {
            setError(data.message || 'Failed to load product details.');
          }
        })
        .catch(() => {
          setError('Network error fetching product details.');
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      setName('');
      setSku('');
      setSkuTouched(false);
      setSelectedCategories([]);
      setNewCategoryName('');
      setNetWeightValue('');
      setNetWeightUnit('g');
      setRegularPrice('');
      setSalePrice('');
      setShortDescription('');
      setDescription('');
      setFeatured(false);
      setStatus('publish');

      setIngredients('');
      setKeyFeatures([...EMPTY_FEATURES]);
      setShelfLife('');
      setStorageInstructions('');
      setDietaryType('Vegetarian');
      setAllergenInfo('');
      setManufacturerName('');
      setManufacturerAddress('');
      setCountryOfOrigin('');
      setFssaiLicense('');
      setNutritionalInfo('');

      setImage({ id: 0, url: '', alt: '' });
      setGallery([]);
      setVideoUrl('');
      setMediaLibraryTarget(null);

      setAmazonUrl('');
      setAmazonFieldError('');

      setSeoTitle('');
      setMetaDescription('');
      setSearchKeywords('');
      setSlug('');
      setSlugTouched(false);
      setActiveTab('basic');
      setError('');
    }
  }, [isOpen, productId, token]);

  if (!isOpen) return null;

  // Auto-generate SKU and Slug from Product Title until manually edited
  const handleNameChange = (val) => {
    setName(val);
    if (!slugTouched) {
      setSlug(generateSlug(val));
    }
    if (!skuTouched && val.trim().length >= 3) {
      setSku(generateAutoSku(val));
    }
  };

  // Inline Create New Category without leaving modal
  const handleCreateNewCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    setCreatingCategory(true);
    setError('');

    try {
      const res = await fetch('/wordpress/shree-shahi-admin/api/products.php?action=category_save', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'X-Admin-Token': token,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name: trimmed })
      });
      const data = await res.json();
      if (res.ok && data.status === 'success' && data.id) {
        const createdCat = {
          id: data.id,
          name: data.name || trimmed,
          slug: generateSlug(trimmed),
          count: 0
        };
        setLocalCategories((prev) => {
          const exists = prev.some((c) => c.id === createdCat.id);
          return exists ? prev : [...prev, createdCat].sort((a, b) => a.name.localeCompare(b.name));
        });
        setSelectedCategories((prev) => (prev.includes(createdCat.id) ? prev : [...prev, createdCat.id]));
        setNewCategoryName('');
        if (onCategoryCreated) onCategoryCreated(createdCat);
      } else {
        setError(data.message || 'Could not create category.');
      }
    } catch {
      setError('Network error while creating category.');
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleSelectCategoryDropdown = (catIdStr) => {
    const cid = parseInt(catIdStr, 10);
    if (!cid) return;
    setSelectedCategories((prev) => (prev.includes(cid) ? prev : [...prev, cid]));
  };

  const handleRemoveCategoryChip = (cid) => {
    setSelectedCategories((prev) => prev.filter((id) => id !== cid));
  };

  // Upload image helper (supports single main image or multiple gallery images)
  const uploadImageFiles = async (files, isGallery = false) => {
    const fileList = Array.from(files || []).filter((f) => f.type.startsWith('image/'));
    if (fileList.length === 0) return;

    setUploadingImage(true);
    setError('');
    try {
      for (const file of fileList) {
        const formData = new FormData();
        formData.append('image', file);
        const res = await fetch('/wordpress/shree-shahi-admin/api/products.php?action=upload_image', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'X-Admin-Token': token
          },
          body: formData
        });
        const data = await res.json();
        if (res.ok && data.status === 'success') {
          if (isGallery) {
            setGallery((prev) => [...prev, { id: data.id, url: data.url, alt: data.alt || '' }]);
          } else {
            setImage({ id: data.id, url: data.url, alt: data.alt || '' });
          }
        } else {
          setError(data.message || 'Image upload failed.');
          break;
        }
      }
    } catch {
      setError('Network error while uploading image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleUploadVideo = async (file) => {
    if (!file) return;
    setUploadingVideo(true);
    setError('');
    const formData = new FormData();
    formData.append('video', file);
    try {
      const res = await fetch('/wordpress/shree-shahi-admin/api/products.php?action=upload_video', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'X-Admin-Token': token
        },
        body: formData
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setVideoUrl(data.url || '');
      } else {
        setError(data.message || 'Video upload failed.');
      }
    } catch {
      setError('Network error while uploading video.');
    } finally {
      setUploadingVideo(false);
    }
  };

  const openMediaLibrary = async (target) => {
    setMediaLibraryTarget(target);
    setLoadingMediaLibrary(true);
    try {
      const res = await fetch('/wordpress/shree-shahi-admin/api/products.php?action=media_list', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'X-Admin-Token': token
        }
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setMediaLibraryItems(data.media || []);
      }
    } catch {
      setError('Could not load Media Library.');
    } finally {
      setLoadingMediaLibrary(false);
    }
  };

  const handlePickFromLibrary = (item) => {
    if (mediaLibraryTarget === 'main') {
      setImage({ id: item.id, url: item.url, alt: item.alt || '' });
    } else if (mediaLibraryTarget === 'gallery') {
      setGallery((prev) =>
        prev.some((g) => g.id === item.id)
          ? prev
          : [...prev, { id: item.id, url: item.thumbnail_url || item.url, alt: item.alt || '' }]
      );
    }
    setMediaLibraryTarget(null);
  };

  const moveGalleryItem = (index, direction) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= gallery.length) return;
    setGallery((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  // Submit Save (Publish or Draft)
  const submitProduct = async (targetStatus) => {
    setError('');

    if (!name.trim()) {
      setError('Product Title is required.');
      setActiveTab('basic');
      return;
    }

    if (selectedCategories.length === 0) {
      setError('Please select or create a Product Category.');
      setActiveTab('basic');
      return;
    }

    if (regularPrice !== '' && salePrice !== '' && Number(salePrice) > Number(regularPrice)) {
      setError('Selling Price cannot exceed MRP.');
      setActiveTab('basic');
      return;
    }

    const amazonCheck = parseAmazonProductUrl(amazonUrl);
    if (!amazonCheck.empty && !amazonCheck.valid) {
      setAmazonFieldError(amazonCheck.error);
      setError(amazonCheck.error);
      setActiveTab('amazon');
      return;
    }
    if (targetStatus === 'publish' && amazonCheck.empty) {
      const msg = 'Please enter a valid Amazon Product Link before publishing (or click Save as Draft).';
      setAmazonFieldError(msg);
      setError(msg);
      setActiveTab('amazon');
      return;
    }

    setSaving(true);

    const galleryAlts = {};
    gallery.forEach((g) => {
      if (g.id) galleryAlts[g.id] = g.alt || '';
    });

    const payload = {
      id: productId || 0,
      name: name.trim(),
      sku: sku.trim(),
      slug: slug.trim(),
      status: targetStatus,
      featured,
      category_ids: selectedCategories,
      net_weight_value: netWeightValue,
      net_weight_unit: netWeightUnit,
      regular_price: regularPrice,
      sale_price: salePrice,
      short_description: shortDescription,
      description,
      ingredients,
      key_features: keyFeatures,
      shelf_life: shelfLife,
      storage_instructions: storageInstructions,
      dietary_type: dietaryType,
      allergen_info: allergenInfo,
      manufacturer_name: manufacturerName,
      manufacturer_address: manufacturerAddress,
      country_of_origin: countryOfOrigin,
      fssai_license: fssaiLicense,
      nutritional_info: nutritionalInfo,
      image_id: image.id || 0,
      image_alt: image.alt || '',
      gallery_image_ids: gallery.map((g) => g.id).filter(Boolean),
      gallery_alts: galleryAlts,
      video_url: videoUrl.trim(),
      amazon_url: amazonCheck.valid ? amazonCheck.url : '',
      seo_title: seoTitle.trim(),
      meta_description: metaDescription.trim(),
      search_keywords: searchKeywords.trim()
    };

    try {
      const res = await fetch('/wordpress/shree-shahi-admin/api/products.php?action=save', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'X-Admin-Token': token,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        onSaved();
        onClose();
      } else {
        setError(data.message || 'Failed to save product in WooCommerce.');
      }
    } catch {
      setError('Network connection error while saving product.');
    } finally {
      setSaving(false);
    }
  };

  const liveAmazon = parseAmazonProductUrl(amazonUrl);

  return (
    <div className="royal-modal-overlay" onClick={onClose}>
      <div className="royal-modal-container product-modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div className="royal-modal-header">
          <div className="modal-title-wrap">
            <span className="modal-title-icon">🍯</span>
            <div>
              <h2 className="modal-title">
                {productId > 0 ? `Edit Product #${productId}: ${name || 'Product'}` : 'Add New Product'}
              </h2>
              <span className="modal-subtitle">
                SAHUJI GAJAK Showcase Catalog • WooCommerce Backend
              </span>
            </div>
          </div>
          <button className="btn-close-modal" onClick={onClose} aria-label="Close">✕</button>
        </div>

        {/* 5 Clean Tabs */}
        <div className="modal-tab-nav">
          <button
            type="button"
            className={`modal-tab-btn ${activeTab === 'basic' ? 'active' : ''}`}
            onClick={() => setActiveTab('basic')}
          >
            1. Basic Details
          </button>
          <button
            type="button"
            className={`modal-tab-btn ${activeTab === 'food' ? 'active' : ''}`}
            onClick={() => setActiveTab('food')}
          >
            2. Food Info
          </button>
          <button
            type="button"
            className={`modal-tab-btn ${activeTab === 'media' ? 'active' : ''}`}
            onClick={() => setActiveTab('media')}
          >
            3. Images &amp; Media ({gallery.length + (image.id ? 1 : 0)})
          </button>
          <button
            type="button"
            className={`modal-tab-btn ${activeTab === 'amazon' ? 'active' : ''}`}
            onClick={() => setActiveTab('amazon')}
          >
            4. Amazon Link
          </button>
          <button
            type="button"
            className={`modal-tab-btn ${activeTab === 'seo' ? 'active' : ''}`}
            onClick={() => setActiveTab('seo')}
          >
            5. SEO Info
          </button>
        </div>

        {loading ? (
          <div className="modal-loading-body">
            <div className="royal-spinner"></div>
            <p>Loading product details...</p>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitProduct(status);
            }}
            className="royal-modal-form"
          >
            {error && (
              <div className="royal-alert royal-alert-error" style={{ margin: '12px 24px 0' }}>
                <span>⚠️ {error}</span>
              </div>
            )}

            {/* ================= TAB 1: BASIC PRODUCT DETAILS ================= */}
            {activeTab === 'basic' && (
              <div className="modal-tab-pane">
                <div className="form-grid-2">
                  <div className="form-group full-width">
                    <label className="form-label">
                      Product Title <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. SAHUJI Burfi Gajak with Almonds and Pistachios"
                      value={name}
                      onChange={(e) => handleNameChange(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">SKU (Auto-generated, Editable)</label>
                    <div className="sku-input-row">
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Auto-generated from title"
                        value={sku}
                        onChange={(e) => {
                          setSku(e.target.value);
                          setSkuTouched(true);
                        }}
                      />
                      <button
                        type="button"
                        className="btn-inline-subtle"
                        onClick={() => {
                          setSku(generateAutoSku(name));
                          setSkuTouched(true);
                        }}
                        title="Generate new SKU"
                      >
                        ↻
                      </button>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Net Weight</label>
                    <div className="net-weight-row">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        className="form-input"
                        placeholder="e.g. 450"
                        value={netWeightValue}
                        onChange={(e) => setNetWeightValue(e.target.value)}
                      />
                      <select
                        className="form-select weight-unit-select"
                        value={netWeightUnit}
                        onChange={(e) => setNetWeightUnit(e.target.value)}
                      >
                        <option value="g">grams (g)</option>
                        <option value="kg">kg</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">
                      Product Category <span className="req">*</span>
                    </label>
                    <div className="category-select-create-grid">
                      <select
                        className="form-select"
                        value=""
                        onChange={(e) => handleSelectCategoryDropdown(e.target.value)}
                      >
                        <option value="">-- Select a Category to Add --</option>
                        {localCategories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>

                      <div className="inline-create-category">
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Create new category name..."
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn-create-cat-inline"
                          onClick={handleCreateNewCategory}
                          disabled={creatingCategory || !newCategoryName.trim()}
                        >
                          {creatingCategory ? 'Adding...' : '+ Create Category'}
                        </button>
                      </div>
                    </div>

                    {selectedCategories.length > 0 && (
                      <div className="categories-pill-selector" style={{ marginTop: 10 }}>
                        {selectedCategories.map((cid) => {
                          const catObj = localCategories.find((c) => c.id === cid);
                          return (
                            <button
                              type="button"
                              key={cid}
                              className="category-toggle-chip selected"
                              onClick={() => handleRemoveCategoryChip(cid)}
                              title="Click to remove category"
                            >
                              ✓ {catObj ? catObj.name : `Category #${cid}`} ✕
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="form-group">
                    <label className="form-label">MRP (₹) (Optional)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="form-input"
                      placeholder="Optional"
                      value={regularPrice}
                      onChange={(e) => setRegularPrice(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Selling Price (₹) (Optional)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="form-input"
                      placeholder="Optional"
                      value={salePrice}
                      onChange={(e) => setSalePrice(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Featured Product</label>
                    <select
                      className="form-select"
                      value={featured ? 'yes' : 'no'}
                      onChange={(e) => setFeatured(e.target.value === 'yes')}
                    >
                      <option value="no">No</option>
                      <option value="yes">Yes — Featured on Storefront</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Product Status</label>
                    <select
                      className="form-select"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      <option value="publish">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">Short Description</label>
                    <textarea
                      className="form-textarea"
                      rows="2"
                      placeholder="Brief genuine summary of the product..."
                      value={shortDescription}
                      onChange={(e) => setShortDescription(e.target.value)}
                    />
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">Detailed Product Description</label>
                    <textarea
                      className="form-textarea"
                      rows="4"
                      placeholder="Detailed genuine description of taste, preparation, and packaging..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 2: FOOD PRODUCT INFORMATION ================= */}
            {activeTab === 'food' && (
              <div className="modal-tab-pane">
                <div className="form-grid-2">
                  <div className="form-group full-width">
                    <label className="form-label">Ingredients (Comma or line separated)</label>
                    <textarea
                      className="form-textarea"
                      rows="3"
                      placeholder="Enter exact ingredients from packaging (e.g. Sesame Seeds, Jaggery, Desi Ghee...)"
                      value={ingredients}
                      onChange={(e) => setIngredients(e.target.value)}
                    />
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">Five Key Feature Bullet Points</label>
                    <div className="key-features-stack">
                      {keyFeatures.map((feat, idx) => (
                        <input
                          key={idx}
                          type="text"
                          className="form-input"
                          placeholder={`Key Feature ${idx + 1}`}
                          value={feat}
                          onChange={(e) => {
                            const updated = [...keyFeatures];
                            updated[idx] = e.target.value;
                            setKeyFeatures(updated);
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Shelf Life</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. 4 months from the date of packing"
                      value={shelfLife}
                      onChange={(e) => setShelfLife(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Dietary Type</label>
                    <select
                      className="form-select"
                      value={dietaryType}
                      onChange={(e) => setDietaryType(e.target.value)}
                    >
                      <option value="Vegetarian">Vegetarian</option>
                      <option value="Non-Vegetarian">Non-Vegetarian</option>
                    </select>
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">Storage Instructions</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Store in a cool, dry place away from moisture and direct sunlight."
                      value={storageInstructions}
                      onChange={(e) => setStorageInstructions(e.target.value)}
                    />
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">Allergen Information</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Contains Sesame Seeds, Milk Solids, Almonds, Pistachios"
                      value={allergenInfo}
                      onChange={(e) => setAllergenInfo(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Manufacturer / Packer Name</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Manufacturer / Packer Name"
                      value={manufacturerName}
                      onChange={(e) => setManufacturerName(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Country of Origin</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. India"
                      value={countryOfOrigin}
                      onChange={(e) => setCountryOfOrigin(e.target.value)}
                    />
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">Manufacturer Address</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Manufacturer / Packer full address"
                      value={manufacturerAddress}
                      onChange={(e) => setManufacturerAddress(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">FSSAI License Number</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="14-digit FSSAI Lic. No."
                      value={fssaiLicense}
                      onChange={(e) => setFssaiLicense(e.target.value)}
                    />
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">Nutritional Information (Optional)</label>
                    <textarea
                      className="form-textarea"
                      rows="3"
                      placeholder="e.g. Per 100g: Energy 557.1 kcal | Protein 16.9g | Carbs 45.3g | Fat 34.3g"
                      value={nutritionalInfo}
                      onChange={(e) => setNutritionalInfo(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 3: IMAGES & MEDIA ================= */}
            {activeTab === 'media' && (
              <div className="modal-tab-pane">
                <div className="media-management-section">
                  {/* Main Product Image */}
                  <div className="media-block">
                    <h4 className="media-subheading">Main Product Image</h4>
                    <div
                      className={`dropzone-area ${isDraggingMain ? 'dragging' : ''}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingMain(true);
                      }}
                      onDragLeave={() => setIsDraggingMain(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingMain(false);
                        uploadImageFiles(e.dataTransfer.files, false);
                      }}
                    >
                      <div className="main-image-row">
                        <div className="image-preview-box">
                          {image.url ? (
                            <img src={image.url} alt={image.alt || 'Main Product Preview'} />
                          ) : (
                            <div className="no-image-placeholder">Drop Image Here</div>
                          )}
                        </div>
                        <div className="image-controls" style={{ flex: 1 }}>
                          <div className="media-btn-group">
                            <label className="btn-upload-label">
                              {uploadingImage ? 'Uploading...' : image.id ? '🔄 Replace Image' : '📁 Upload / Drop Image'}
                              <input
                                type="file"
                                accept="image/*"
                                style={{ display: 'none' }}
                                onChange={(e) => {
                                  uploadImageFiles(e.target.files, false);
                                  e.target.value = '';
                                }}
                                disabled={uploadingImage}
                              />
                            </label>
                            <button
                              type="button"
                              className="btn-royal-outline-sm"
                              onClick={() => openMediaLibrary('main')}
                            >
                              🖼️ Select from Media Library
                            </button>
                            {image.id > 0 && (
                              <button
                                type="button"
                                className="btn-remove-image"
                                onClick={() => setImage({ id: 0, url: '', alt: '' })}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                          <div className="form-group" style={{ marginTop: 8 }}>
                            <label className="form-label">Image ALT Text</label>
                            <input
                              type="text"
                              className="form-input"
                              placeholder="Describe this product image for accessibility & SEO"
                              value={image.alt}
                              onChange={(e) => setImage((prev) => ({ ...prev, alt: e.target.value }))}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Gallery Images */}
                  <div className="media-block">
                    <div className="gallery-header-row">
                      <h4 className="media-subheading">Product Gallery Images ({gallery.length})</h4>
                      <div className="media-btn-group">
                        <label className="btn-gallery-upload-label">
                          ➕ Upload Gallery Images
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            style={{ display: 'none' }}
                            onChange={(e) => {
                              uploadImageFiles(e.target.files, true);
                              e.target.value = '';
                            }}
                            disabled={uploadingImage}
                          />
                        </label>
                        <button
                          type="button"
                          className="btn-royal-outline-sm"
                          onClick={() => openMediaLibrary('gallery')}
                        >
                          🖼️ Add from Media Library
                        </button>
                      </div>
                    </div>

                    <div
                      className={`dropzone-area gallery-dropzone ${isDraggingGallery ? 'dragging' : ''}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingGallery(true);
                      }}
                      onDragLeave={() => setIsDraggingGallery(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingGallery(false);
                        uploadImageFiles(e.dataTransfer.files, true);
                      }}
                    >
                      {gallery.length === 0 ? (
                        <p className="empty-gallery-text">
                          Drag &amp; drop multiple gallery photos here, or upload / select from WordPress Media Library.
                        </p>
                      ) : (
                        <div className="gallery-rich-grid">
                          {gallery.map((g, idx) => (
                            <div key={`${g.id}-${idx}`} className="gallery-rich-card">
                              <div className="gallery-item-card">
                                <img src={g.url} alt={g.alt || `Gallery ${idx + 1}`} />
                                <button
                                  type="button"
                                  className="btn-del-gallery-item"
                                  onClick={() => setGallery((prev) => prev.filter((_, i) => i !== idx))}
                                  title="Remove image"
                                >
                                  ✕
                                </button>
                              </div>
                              <div className="gallery-reorder-row">
                                <button
                                  type="button"
                                  className="btn-reorder"
                                  disabled={idx === 0}
                                  onClick={() => moveGalleryItem(idx, -1)}
                                  title="Move Left"
                                >
                                  ←
                                </button>
                                <span className="gallery-order-num">#{idx + 1}</span>
                                <button
                                  type="button"
                                  className="btn-reorder"
                                  disabled={idx === gallery.length - 1}
                                  onClick={() => moveGalleryItem(idx, 1)}
                                  title="Move Right"
                                >
                                  →
                                </button>
                              </div>
                              <input
                                type="text"
                                className="form-input gallery-alt-input"
                                placeholder="Image ALT text"
                                value={g.alt || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setGallery((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, alt: val } : item))
                                  );
                                }}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Optional Product Video */}
                  <div className="media-block">
                    <h4 className="media-subheading">Product Video (Optional)</h4>
                    <div className="amazon-url-input-row">
                      <input
                        type="url"
                        className="form-input"
                        placeholder="Paste MP4 video URL or upload a video file"
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                      />
                      <label className="btn-upload-label" style={{ whiteSpace: 'nowrap' }}>
                        {uploadingVideo ? 'Uploading...' : '🎬 Upload Video'}
                        <input
                          type="file"
                          accept="video/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            if (e.target.files[0]) handleUploadVideo(e.target.files[0]);
                            e.target.value = '';
                          }}
                          disabled={uploadingVideo}
                        />
                      </label>
                      {videoUrl && (
                        <button
                          type="button"
                          className="btn-remove-image"
                          onClick={() => setVideoUrl('')}
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 4: AMAZON PRODUCT LINK ================= */}
            {activeTab === 'amazon' && (
              <div className="modal-tab-pane">
                <div className="amazon-integration-card">
                  <div className="amazon-card-header">
                    <div className="amazon-card-title-wrap">
                      <span className="amazon-card-badge">AMAZON.IN</span>
                      <h4 className="amazon-card-title">Amazon Product Link</h4>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="amazon-product-link-input">
                      Amazon Product Link {status === 'publish' && <span className="req">*</span>}
                    </label>
                    <div className="amazon-url-input-row">
                      <input
                        id="amazon-product-link-input"
                        type="url"
                        className={`form-input ${amazonFieldError ? 'input-invalid' : ''}`}
                        placeholder="https://www.amazon.in/dp/PRODUCTASIN"
                        value={amazonUrl}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAmazonUrl(val);
                          const check = parseAmazonProductUrl(val);
                          if (check.empty || check.valid) {
                            setAmazonFieldError('');
                          } else {
                            setAmazonFieldError(check.error);
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="btn-verify-amazon"
                        disabled={!liveAmazon.valid}
                        onClick={() => {
                          if (liveAmazon.valid) {
                            window.open(liveAmazon.url, '_blank', 'noopener,noreferrer');
                          }
                        }}
                      >
                        Open Amazon Link ↗
                      </button>
                    </div>

                    {amazonFieldError ? (
                      <span className="amazon-status-msg is-error">⚠️ {amazonFieldError}</span>
                    ) : liveAmazon.valid ? (
                      <span className="amazon-status-msg is-valid">
                        ✓ Valid Amazon.in product listing verified.
                      </span>
                    ) : (
                      <span className="amazon-status-msg is-hint">
                        Example: https://www.amazon.in/dp/PRODUCTASIN — Required to publish. Draft products may be saved without a link. Generic Amazon store links are rejected.
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 5: SEO INFORMATION ================= */}
            {activeTab === 'seo' && (
              <div className="modal-tab-pane">
                <div className="form-grid-2">
                  <div className="form-group full-width">
                    <label className="form-label">SEO Title</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Custom search engine title"
                      value={seoTitle}
                      onChange={(e) => setSeoTitle(e.target.value)}
                    />
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">Meta Description</label>
                    <textarea
                      className="form-textarea"
                      rows="3"
                      placeholder="Concise search summary for Google / social previews..."
                      value={metaDescription}
                      onChange={(e) => setMetaDescription(e.target.value)}
                    />
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">Search Keywords</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. burfi gajak, sahuji gajak, jaipur gajak"
                      value={searchKeywords}
                      onChange={(e) => setSearchKeywords(e.target.value)}
                    />
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">SEO-friendly Product URL Slug (Auto-generated, Editable)</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. burfi-gajak"
                      value={slug}
                      onChange={(e) => {
                        setSlug(e.target.value);
                        setSlugTouched(true);
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="royal-modal-footer">
              <button type="button" className="btn-royal-outline" onClick={onClose} disabled={saving}>
                Cancel
              </button>
              <div className="footer-right-btns">
                <button
                  type="button"
                  className="btn-royal-outline"
                  disabled={saving}
                  onClick={() => submitProduct('draft')}
                >
                  {saving ? 'Saving...' : 'Save as Draft'}
                </button>
                <button
                  type="button"
                  className="btn-royal-gold"
                  disabled={saving}
                  onClick={() => submitProduct('publish')}
                >
                  {saving ? 'Publishing...' : 'Publish Product'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* WordPress Media Library Picker Sub-Modal */}
        {mediaLibraryTarget && (
          <div className="media-library-overlay" onClick={() => setMediaLibraryTarget(null)}>
            <div className="media-library-modal" onClick={(e) => e.stopPropagation()}>
              <div className="royal-modal-header">
                <h3 className="modal-title" style={{ fontSize: 16 }}>
                  Select from WordPress Media Library
                </h3>
                <button type="button" className="btn-close-modal" onClick={() => setMediaLibraryTarget(null)}>✕</button>
              </div>
              <div className="media-library-body">
                {loadingMediaLibrary ? (
                  <p style={{ textAlign: 'center', padding: 24 }}>Loading Media Library...</p>
                ) : mediaLibraryItems.length === 0 ? (
                  <p style={{ textAlign: 'center', padding: 24 }}>No images in Media Library yet.</p>
                ) : (
                  <div className="media-library-grid">
                    {mediaLibraryItems.map((m) => (
                      <button
                        type="button"
                        key={m.id}
                        className="media-library-item"
                        onClick={() => handlePickFromLibrary(m)}
                        title={m.title || 'Select image'}
                      >
                        <img src={m.thumbnail_url || m.url} alt={m.alt || m.title} />
                        <span className="media-lib-title">{m.title || `#${m.id}`}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
