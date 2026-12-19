<?php
/**
 * SHREE SHAHI GAJAK - CUSTOM ADMIN PANEL
 * Products & Categories Management API (WooCommerce Native)
 */

require_once __DIR__ . '/config.php';

/**
 * Validate an Amazon.in product URL and extract its 10-character ASIN.
 * Rejects invalid URLs, unsafe protocols, and generic storefront/search links.
 */
function validate_and_extract_amazon_product($rawUrl) {
    $trimmed = trim((string)$rawUrl);
    if ($trimmed === '') {
        return ['valid' => false, 'empty' => true, 'url' => '', 'asin' => '', 'error' => ''];
    }

    $parts = parse_url($trimmed);
    if ($parts === false || empty($parts['scheme']) || empty($parts['host'])) {
        return [
            'valid' => false,
            'empty' => false,
            'url' => $trimmed,
            'asin' => '',
            'error' => 'Invalid Amazon Product URL. Please enter a complete https://www.amazon.in/... product URL.'
        ];
    }

    $scheme = strtolower($parts['scheme']);
    if ($scheme !== 'https' && $scheme !== 'http') {
        return [
            'valid' => false,
            'empty' => false,
            'url' => $trimmed,
            'asin' => '',
            'error' => 'Unsafe URL protocol. Only https:// Amazon.in links are permitted.'
        ];
    }

    $host = strtolower($parts['host']);
    if ($host !== 'amazon.in' && $host !== 'www.amazon.in') {
        return [
            'valid' => false,
            'empty' => false,
            'url' => $trimmed,
            'asin' => '',
            'error' => 'URL must point directly to amazon.in or www.amazon.in.'
        ];
    }

    $path = $parts['path'] ?? '/';
    if (
        $path === '/' ||
        preg_match('#^/stores(/|$)#i', $path) ||
        preg_match('#^/s(/|$)#i', $path) ||
        preg_match('#^/b(/|$)#i', $path) ||
        preg_match('#^/gp/browse#i', $path)
    ) {
        return [
            'valid' => false,
            'empty' => false,
            'url' => $trimmed,
            'asin' => '',
            'error' => 'Generic Amazon storefront or search links are not allowed. Enter the specific product listing URL.'
        ];
    }

    if (!preg_match('~/(?:dp|gp/product|gp/aw/d)/([A-Z0-9]{10})(?:[/?#]|$)~i', $path, $m)) {
        return [
            'valid' => false,
            'empty' => false,
            'url' => $trimmed,
            'asin' => '',
            'error' => 'Could not extract a valid 10-character Amazon ASIN (/dp/ASIN or /gp/product/ASIN) from this URL.'
        ];
    }

    $asin = strtoupper($m[1]);
    $normalized = preg_replace('#^http://#i', 'https://', $trimmed);

    return [
        'valid' => true,
        'empty' => false,
        'url' => $normalized,
        'asin' => $asin,
        'error' => ''
    ];
}

// Strict Single Administrator Access Check
$auth = admin_require_auth();

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? ($method === 'POST' ? 'save' : 'list');

// Read JSON input for POST/PUT if Content-Type is application/json
$input = [];
if ($method === 'POST' || $method === 'PUT') {
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    if (strpos($contentType, 'application/json') !== false) {
        $raw = file_get_contents('php://input');
        if (!empty($raw)) {
            $input = json_decode($raw, true) ?: [];
        }
    } else {
        // Form post or multipart
        $input = $_POST;
    }
}

// ========================================================
// 1. ACTION: LIST PRODUCTS (GET)
// ========================================================
if ($action === 'list') {
    $search = trim($_GET['search'] ?? '');
    $categoryFilter = trim($_GET['category'] ?? '');
    $typeFilter = trim($_GET['type'] ?? '');
    $stockFilter = trim($_GET['stock_status'] ?? '');
    $featuredFilter = trim($_GET['featured'] ?? '');
    $sortBy = trim($_GET['sort_by'] ?? 'date_desc');
    $page = max(1, (int)($_GET['page'] ?? 1));
    $limit = min(100, max(5, (int)($_GET['limit'] ?? 15)));

    // Base query args for wc_get_products
    $queryArgs = [
        'limit' => -1, // Get all matching for custom filtering and accurate stats
        'paginate' => false,
        'status' => ['publish', 'draft', 'pending', 'private'],
    ];

    if (!empty($search)) {
        $queryArgs['s'] = $search;
    }

    if (!empty($categoryFilter) && $categoryFilter !== 'all') {
        $queryArgs['category'] = [$categoryFilter];
    }

    if (!empty($typeFilter) && $typeFilter !== 'all') {
        $queryArgs['type'] = [$typeFilter];
    }

    if (!empty($stockFilter) && $stockFilter !== 'all') {
        $queryArgs['stock_status'] = $stockFilter;
    }

    if ($featuredFilter === '1' || $featuredFilter === 'featured') {
        $queryArgs['featured'] = true;
    }

    $allMatchingProducts = wc_get_products($queryArgs);

    // Compute Global Stats across all products
    $allWcProducts = wc_get_products(['limit' => -1, 'status' => ['publish', 'draft', 'pending', 'private']]);
    $totalCount = count($allWcProducts);
    $inStockCount = 0;
    $lowStockCount = 0;
    $outOfStockCount = 0;
    $variableCount = 0;
    $publishedCount = 0;
    $draftCount = 0;
    $featuredCount = 0;

    foreach ($allWcProducts as $p) {
        $pStatus = $p->get_status();
        if ($pStatus === 'publish') $publishedCount++;
        elseif ($pStatus === 'draft') $draftCount++;
        if ($p->is_featured()) $featuredCount++;

        $status = $p->get_stock_status();
        $qty = $p->get_stock_quantity();
        if ($p->is_type('variable')) {
            $variableCount++;
        }
        if ($status === 'outofstock' || ($qty !== null && $qty <= 0)) {
            $outOfStockCount++;
        } else {
            $inStockCount++;
            if ($qty !== null && $qty > 0 && $qty <= 10) {
                $lowStockCount++;
            }
        }
    }

    // Sort matching products
    usort($allMatchingProducts, function($a, $b) use ($sortBy) {
        switch ($sortBy) {
            case 'price_asc':
                return (float)$a->get_price() <=> (float)$b->get_price();
            case 'price_desc':
                return (float)$b->get_price() <=> (float)$a->get_price();
            case 'name_asc':
                return strcasecmp($a->get_name(), $b->get_name());
            case 'name_desc':
                return strcasecmp($b->get_name(), $a->get_name());
            case 'stock_asc':
                return (int)$a->get_stock_quantity() <=> (int)$b->get_stock_quantity();
            case 'stock_desc':
                return (int)$b->get_stock_quantity() <=> (int)$a->get_stock_quantity();
            case 'date_asc':
                $da = $a->get_date_created() ? $a->get_date_created()->getTimestamp() : 0;
                $db = $b->get_date_created() ? $b->get_date_created()->getTimestamp() : 0;
                return $da <=> $db;
            case 'date_desc':
            default:
                $da = $a->get_date_created() ? $a->get_date_created()->getTimestamp() : 0;
                $db = $b->get_date_created() ? $b->get_date_created()->getTimestamp() : 0;
                return $db <=> $da;
        }
    });

    $filteredTotal = count($allMatchingProducts);
    $totalPages = max(1, (int)ceil($filteredTotal / $limit));
    $offset = ($page - 1) * $limit;
    $pagedProducts = array_slice($allMatchingProducts, $offset, $limit);

    $items = [];
    foreach ($pagedProducts as $p) {
        $imgId = $p->get_image_id();
        $imgUrl = $imgId ? wp_get_attachment_image_url($imgId, 'medium') : '';
        if (empty($imgUrl)) {
            $imgUrl = wc_placeholder_img_src('medium');
        }

        // Categories
        $catIds = $p->get_category_ids();
        $cats = [];
        foreach ($catIds as $cid) {
            $term = get_term($cid, 'product_cat');
            if ($term && !is_wp_error($term)) {
                $cats[] = [
                    'id' => $term->term_id,
                    'name' => html_entity_decode($term->name, ENT_QUOTES, 'UTF-8'),
                    'slug' => $term->slug
                ];
            }
        }

        $type = $p->get_type();
        $variationsCount = 0;
        $variationsSummary = '';

        if ($p->is_type('variable')) {
            $children = $p->get_children();
            $variationsCount = count($children);
            $prices = $p->get_variation_prices();
            if (!empty($prices['price'])) {
                $minP = min($prices['price']);
                $maxP = max($prices['price']);
                $variationsSummary = ($minP == $maxP) ? '₹' . number_format($minP, 2) : '₹' . number_format($minP, 2) . ' - ₹' . number_format($maxP, 2);
            }
        }

        $pid = $p->get_id();
        $nwVal = get_post_meta($pid, '_net_weight_value', true);
        $nwUnit = get_post_meta($pid, '_net_weight_unit', true) ?: 'g';
        if ($nwVal === '' && $p->get_weight()) {
            $wKg = (float)$p->get_weight();
            if ($wKg > 0 && $wKg < 1) {
                $nwVal = (string)round($wKg * 1000);
                $nwUnit = 'g';
            } elseif ($wKg >= 1) {
                $nwVal = (string)$wKg;
                $nwUnit = 'kg';
            }
        }
        $mrpMeta = get_post_meta($pid, '_product_mrp', true);
        $sellMeta = get_post_meta($pid, '_product_selling_price', true);
        $displayRegPrice = ($mrpMeta !== '') ? (float)$mrpMeta : ($p->get_regular_price() !== '' ? (float)$p->get_regular_price() : null);
        $displaySalePrice = ($sellMeta !== '') ? (float)$sellMeta : ($p->get_sale_price() !== '' ? (float)$p->get_sale_price() : null);

        $items[] = [
            'id' => $pid,
            'name' => html_entity_decode($p->get_name(), ENT_QUOTES, 'UTF-8'),
            'slug' => $p->get_slug(),
            'sku' => $p->get_sku() ?: '—',
            'type' => $type,
            'status' => $p->get_status(),
            'price' => (float)$p->get_price(),
            'regular_price' => $displayRegPrice,
            'sale_price' => $displaySalePrice,
            'on_sale' => ($displayRegPrice && $displaySalePrice && $displayRegPrice > $displaySalePrice),
            'featured' => $p->is_featured(),
            'image' => [
                'id' => (int)$imgId,
                'url' => $imgUrl
            ],
            'categories' => $cats,
            'net_weight_value' => $nwVal !== '' ? $nwVal : null,
            'net_weight_unit' => $nwUnit,
            'weight' => $p->get_weight() ? (float)$p->get_weight() : null,
            'amazon_url' => (string)(get_post_meta($pid, '_amazon_url', true) ?: ''),
            'amazon_enabled' => (get_post_meta($pid, '_amazon_enabled', true) === 'yes'),
            'date_created' => $p->get_date_created() ? $p->get_date_created()->date('Y-m-d H:i:s') : null,
        ];
    }

    json_success([
        'stats' => [
            'total' => $totalCount,
            'published' => $publishedCount,
            'draft' => $draftCount,
            'featured' => $featuredCount,
            'in_stock' => $inStockCount,
            'low_stock' => $lowStockCount,
            'out_of_stock' => $outOfStockCount,
            'variable' => $variableCount
        ],
        'products' => $items,
        'pagination' => [
            'current_page' => $page,
            'total_pages' => $totalPages,
            'total_items' => $filteredTotal,
            'limit' => $limit
        ]
    ]);
}

// ========================================================
// 2. ACTION: GET PRODUCT DETAIL (GET)
// ========================================================
if ($action === 'detail') {
    $id = (int)($_GET['id'] ?? 0);
    if ($id <= 0) {
        json_error('Valid product ID is required.', 400);
    }

    $product = wc_get_product($id);
    if (!$product) {
        json_error('Product not found in WooCommerce register.', 404);
    }

    $imgId = $product->get_image_id();
    $imgUrl = $imgId ? wp_get_attachment_image_url($imgId, 'large') : '';
    $imgAlt = $imgId ? (string)(get_post_meta($imgId, '_wp_attachment_image_alt', true) ?: '') : '';

    // Gallery images with ALT text in saved order
    $galleryIds = $product->get_gallery_image_ids();
    $gallery = [];
    foreach ($galleryIds as $gid) {
        $url = wp_get_attachment_image_url($gid, 'medium');
        if ($url) {
            $gallery[] = [
                'id' => (int)$gid,
                'url' => $url,
                'alt' => (string)(get_post_meta($gid, '_wp_attachment_image_alt', true) ?: '')
            ];
        }
    }

    // Categories
    $catIds = $product->get_category_ids();
    $cats = [];
    foreach ($catIds as $cid) {
        $term = get_term($cid, 'product_cat');
        if ($term && !is_wp_error($term)) {
            $cats[] = [
                'id' => $term->term_id,
                'name' => html_entity_decode($term->name, ENT_QUOTES, 'UTF-8'),
                'slug' => $term->slug
            ];
        }
    }

    // Variations & Attributes
    $variations = [];
    $attributes = [];

    $rawAttributes = $product->get_attributes();
    foreach ($rawAttributes as $attrKey => $attrObj) {
        if (is_a($attrObj, 'WC_Product_Attribute')) {
            $attributes[] = [
                'name' => $attrObj->get_name(),
                'slug' => sanitize_title($attrObj->get_name()),
                'options' => $attrObj->get_options(),
                'visible' => $attrObj->get_visible(),
                'variation' => $attrObj->get_variation(),
            ];
        }
    }

    if ($product->is_type('variable')) {
        $children = $product->get_children();
        foreach ($children as $cid) {
            $var = wc_get_product($cid);
            if (!$var) continue;

            $varImgId = $var->get_image_id();
            $varImgUrl = $varImgId ? wp_get_attachment_image_url($varImgId, 'medium') : $imgUrl;

            $variations[] = [
                'id' => $var->get_id(),
                'sku' => $var->get_sku() ?: '',
                'regular_price' => (float)$var->get_regular_price(),
                'sale_price' => $var->get_sale_price() ? (float)$var->get_sale_price() : null,
                'price' => (float)$var->get_price(),
                'manage_stock' => $var->get_manage_stock(),
                'stock_quantity' => $var->get_stock_quantity(),
                'stock_status' => $var->get_stock_status(),
                'weight' => $var->get_weight() ? (float)$var->get_weight() : null,
                'attributes' => $var->get_attributes(),
                'image' => [
                    'id' => (int)$varImgId,
                    'url' => $varImgUrl
                ]
            ];
        }
    }

    $pid = $product->get_id();
    $nwVal = (string)get_post_meta($pid, '_net_weight_value', true);
    $nwUnit = (string)(get_post_meta($pid, '_net_weight_unit', true) ?: 'g');
    if ($nwVal === '' && $product->get_weight()) {
        $wKg = (float)$product->get_weight();
        if ($wKg > 0 && $wKg < 1) {
            $nwVal = (string)round($wKg * 1000);
            $nwUnit = 'g';
        } elseif ($wKg >= 1) {
            $nwVal = (string)$wKg;
            $nwUnit = 'kg';
        }
    }

    $mrpMeta = get_post_meta($pid, '_product_mrp', true);
    $sellMeta = get_post_meta($pid, '_product_selling_price', true);
    $rawReg = ($mrpMeta !== '') ? $mrpMeta : $product->get_regular_price();
    $rawSale = ($sellMeta !== '') ? $sellMeta : $product->get_sale_price();

    $rawIngredients = get_post_meta($pid, '_product_ingredients', true);
    $decodedIngredients = json_decode((string)$rawIngredients, true);
    $ingredientsText = is_array($decodedIngredients)
        ? implode(', ', $decodedIngredients)
        : (string)$rawIngredients;

    $rawFeatures = get_post_meta($pid, '_product_key_features', true);
    $decodedFeatures = json_decode((string)$rawFeatures, true);
    $keyFeatures = is_array($decodedFeatures) ? array_values($decodedFeatures) : [];
    while (count($keyFeatures) < 5) {
        $keyFeatures[] = '';
    }
    $keyFeatures = array_slice($keyFeatures, 0, 5);

    json_success([
        'product' => [
            'id' => $pid,
            'name' => html_entity_decode($product->get_name(), ENT_QUOTES, 'UTF-8'),
            'slug' => $product->get_slug(),
            'sku' => $product->get_sku(),
            'type' => $product->get_type(),
            'status' => $product->get_status(),
            'featured' => $product->is_featured(),
            'description' => $product->get_description(),
            'short_description' => $product->get_short_description(),
            'regular_price' => $rawReg !== '' ? (float)$rawReg : null,
            'sale_price' => $rawSale !== '' ? (float)$rawSale : null,
            'price' => (float)$product->get_price(),
            'net_weight_value' => $nwVal,
            'net_weight_unit' => $nwUnit,
            'weight' => $product->get_weight() ? (float)$product->get_weight() : null,
            'ingredients' => $ingredientsText,
            'key_features' => $keyFeatures,
            'shelf_life' => (string)(get_post_meta($pid, '_product_shelf_life', true) ?: ''),
            'storage_instructions' => (string)(get_post_meta($pid, '_product_storage_instructions', true) ?: ''),
            'dietary_type' => (string)(get_post_meta($pid, '_product_dietary_type', true) ?: 'Vegetarian'),
            'allergen_info' => (string)(get_post_meta($pid, '_product_allergen_info', true) ?: ''),
            'manufacturer_name' => (string)(get_post_meta($pid, '_product_manufacturer', true) ?: ''),
            'manufacturer_address' => (string)(get_post_meta($pid, '_product_manufacturer_address', true) ?: ''),
            'country_of_origin' => (string)(get_post_meta($pid, '_product_country_of_origin', true) ?: ''),
            'fssai_license' => (string)(get_post_meta($pid, '_product_fssai_license', true) ?: ''),
            'nutritional_info' => (string)(get_post_meta($pid, '_product_nutritional_info', true) ?: ''),
            'image' => [
                'id' => (int)$imgId,
                'url' => $imgUrl,
                'alt' => $imgAlt
            ],
            'gallery' => $gallery,
            'video_url' => (string)(get_post_meta($pid, '_product_video_url', true) ?: ''),
            'categories' => $cats,
            'amazon_url' => (string)(get_post_meta($pid, '_amazon_url', true) ?: ''),
            'seo_title' => (string)(get_post_meta($pid, '_product_seo_title', true) ?: ''),
            'meta_description' => (string)(get_post_meta($pid, '_product_meta_description', true) ?: ''),
            'search_keywords' => (string)(get_post_meta($pid, '_product_search_keywords', true) ?: ''),
            'date_created' => $product->get_date_created() ? $product->get_date_created()->date('Y-m-d H:i:s') : null,
            'date_modified' => $product->get_date_modified() ? $product->get_date_modified()->date('Y-m-d H:i:s') : null,
        ]
    ]);
}

// ========================================================
// 3. ACTION: SAVE PRODUCT (CREATE OR UPDATE) (POST)
// ========================================================
if ($action === 'save') {
    if ($method !== 'POST') {
        json_error('Method not allowed. Use POST.', 405);
    }

    $id = isset($input['id']) ? (int)$input['id'] : 0;
    $name = sanitize_text_field(trim((string)($input['name'] ?? '')));
    $type = 'simple';
    $sku = sanitize_text_field(trim((string)($input['sku'] ?? '')));
    $slugInput = sanitize_title(trim((string)($input['slug'] ?? '')));
    $status = in_array(($input['status'] ?? 'publish'), ['publish', 'draft', 'pending'], true) ? $input['status'] : 'publish';
    $featured = !empty($input['featured']);
    $description = wp_kses_post((string)($input['description'] ?? ''));
    $shortDescription = sanitize_textarea_field((string)($input['short_description'] ?? ''));

    // Optional MRP & Selling Price (accepts regular_price/sale_price or mrp/selling_price)
    $rawMrp = $input['regular_price'] ?? ($input['mrp'] ?? '');
    $rawSelling = $input['sale_price'] ?? ($input['selling_price'] ?? '');
    $mrpInput = $rawMrp !== '' ? trim((string)$rawMrp) : '';
    $sellingInput = $rawSelling !== '' ? trim((string)$rawSelling) : '';
    if ($mrpInput !== '' && (!is_numeric($mrpInput) || (float)$mrpInput < 0)) {
        json_error('MRP must be a valid non-negative number.', 400);
    }
    if ($sellingInput !== '' && (!is_numeric($sellingInput) || (float)$sellingInput < 0)) {
        json_error('Selling Price must be a valid non-negative number.', 400);
    }
    if ($mrpInput !== '' && $sellingInput !== '' && (float)$sellingInput > (float)$mrpInput) {
        json_error('Selling Price cannot exceed MRP.', 400);
    }

    // Net Weight (value + g/kg unit)
    $netWeightValue = isset($input['net_weight_value']) && $input['net_weight_value'] !== '' ? trim((string)$input['net_weight_value']) : '';
    $netWeightUnit = ($input['net_weight_unit'] ?? 'g') === 'kg' ? 'kg' : 'g';
    if ($netWeightValue !== '' && (!is_numeric($netWeightValue) || (float)$netWeightValue < 0)) {
        json_error('Net Weight must be a valid positive number.', 400);
    }
    $wcWeightKg = '';
    if ($netWeightValue !== '') {
        $wcWeightKg = $netWeightUnit === 'kg' ? (string)(float)$netWeightValue : (string)((float)$netWeightValue / 1000);
    }

    $categoryIds = array_values(array_filter(array_map('intval', (array)($input['category_ids'] ?? []))));
    $imageId = isset($input['image_id']) ? (int)$input['image_id'] : 0;
    $imageAlt = sanitize_text_field((string)($input['image_alt'] ?? ''));
    $rawGalleryIds = $input['gallery_image_ids'] ?? ($input['gallery_ids'] ?? []);
    $galleryIds = array_values(array_filter(array_map('intval', (array)$rawGalleryIds)));
    $galleryAlts = isset($input['gallery_alts']) && is_array($input['gallery_alts']) ? $input['gallery_alts'] : [];
    $videoUrl = esc_url_raw(trim((string)($input['video_url'] ?? '')));

    // Food Product Information (Tab 2)
    $rawIngredients = $input['ingredients'] ?? '';
    $ingredientsArr = [];
    if (is_array($rawIngredients)) {
        $ingredientsArr = array_values(array_filter(array_map(function($item) {
            return sanitize_text_field(trim((string)$item));
        }, $rawIngredients)));
    } else {
        $ingredientsRaw = trim((string)$rawIngredients);
        if ($ingredientsRaw !== '') {
            $ingredientsArr = array_values(array_filter(array_map(function($item) {
                return sanitize_text_field(trim($item));
            }, preg_split('/[\r\n,]+/', $ingredientsRaw))));
        }
    }
    $keyFeaturesInput = isset($input['key_features']) && is_array($input['key_features']) ? $input['key_features'] : [];
    $keyFeaturesClean = [];
    foreach ($keyFeaturesInput as $kf) {
        $t = sanitize_text_field(trim((string)$kf));
        if ($t !== '') $keyFeaturesClean[] = $t;
    }
    $keyFeaturesClean = array_slice($keyFeaturesClean, 0, 5);

    $shelfLife = sanitize_text_field((string)($input['shelf_life'] ?? ''));
    $storageInstructions = sanitize_textarea_field((string)($input['storage_instructions'] ?? ''));
    $dietaryType = in_array(($input['dietary_type'] ?? ''), ['Vegetarian', 'Non-Vegetarian'], true) ? $input['dietary_type'] : '';
    $allergenInfo = sanitize_textarea_field((string)($input['allergen_info'] ?? ''));
    $manufacturerName = sanitize_text_field((string)($input['manufacturer_name'] ?? ''));
    $manufacturerAddress = sanitize_textarea_field((string)($input['manufacturer_address'] ?? ''));
    $countryOfOrigin = sanitize_text_field((string)($input['country_of_origin'] ?? ''));
    $fssaiLicense = sanitize_text_field((string)($input['fssai_license'] ?? ''));
    $nutritionalInfo = sanitize_textarea_field((string)($input['nutritional_info'] ?? ''));

    // SEO Information (Tab 5)
    $seoTitle = sanitize_text_field((string)($input['seo_title'] ?? ''));
    $metaDescription = sanitize_textarea_field((string)($input['meta_description'] ?? ''));
    $searchKeywords = sanitize_text_field((string)($input['search_keywords'] ?? ''));

    // Amazon Product Link (Tab 4): required for Published products, optional for Drafts
    $amazonUrlInput = trim((string)($input['amazon_url'] ?? ''));
    $amazonCheck = validate_and_extract_amazon_product($amazonUrlInput);
    if (!$amazonCheck['empty'] && !$amazonCheck['valid']) {
        json_error($amazonCheck['error'], 400);
    }
    if ($status === 'publish' && $amazonCheck['empty']) {
        json_error('A valid Amazon.in product link is required before publishing. Save as Draft if the Amazon link is not ready yet.', 400);
    }
    $cleanAmazonUrl = $amazonCheck['valid'] ? $amazonCheck['url'] : '';
    $cleanAmazonAsin = $amazonCheck['valid'] ? $amazonCheck['asin'] : '';
    $cleanAmazonEnabled = ($cleanAmazonUrl !== '') ? 'yes' : 'no';

    if (empty($name)) {
        json_error('Product Title is required.', 400);
    }
    if (empty($categoryIds)) {
        json_error('Product Category is required.', 400);
    }

    // Instantiate or load product
    if ($id > 0) {
        $product = wc_get_product($id);
        if (!$product) {
            json_error('Product not found for update.', 404);
        }
        if ($product->get_type() !== 'simple') {
            wp_set_object_terms($id, 'simple', 'product_type');
            $product = wc_get_product($id);
        }
    } else {
        $product = new WC_Product_Simple();
    }

    if ($sku === '') {
        $baseCode = strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $name), 0, 4) ?: 'GAJ');
        $sku = 'SSG-' . $baseCode . '-' . strtoupper(substr(md5(uniqid((string)mt_rand(), true)), 0, 4));
    }

    // Ensure unique SKU when colliding with a different product
    $existingSkuId = wc_get_product_id_by_sku($sku);
    if ($existingSkuId && (int)$existingSkuId !== (int)$id) {
        $sku = $sku . '-' . rand(10, 99);
    }

    $product->set_name($name);
    if ($slugInput !== '') {
        $product->set_slug($slugInput);
    } elseif ($id === 0) {
        $product->set_slug(sanitize_title($name));
    }
    $product->set_status($status);
    $product->set_featured($featured);
    $product->set_description($description);
    $product->set_short_description($shortDescription);
    $product->set_sku($sku);

    // Pricing mapping preserving optional MRP vs Selling Price distinction
    if ($mrpInput !== '' && $sellingInput !== '') {
        $product->set_regular_price($mrpInput);
        $product->set_sale_price($sellingInput !== $mrpInput ? $sellingInput : '');
    } elseif ($mrpInput !== '') {
        $product->set_regular_price($mrpInput);
        $product->set_sale_price('');
    } elseif ($sellingInput !== '') {
        $product->set_regular_price($sellingInput);
        $product->set_sale_price('');
    } else {
        $product->set_regular_price('');
        $product->set_sale_price('');
    }

    $product->set_manage_stock(false);
    $product->set_stock_status('instock');
    $product->set_weight($wcWeightKg);
    $product->set_category_ids($categoryIds);
    $product->set_image_id($imageId > 0 ? $imageId : '');
    $product->set_gallery_image_ids($galleryIds);

    // Save parent product
    $savedId = $product->save();
    if (!$savedId) {
        json_error('Failed to save product in WooCommerce.', 500);
    }

    // Persist showcase, food, media, Amazon, and SEO metadata
    update_post_meta($savedId, '_product_mrp', $mrpInput);
    update_post_meta($savedId, '_product_selling_price', $sellingInput);
    update_post_meta($savedId, '_net_weight_value', $netWeightValue);
    update_post_meta($savedId, '_net_weight_unit', $netWeightUnit);

    update_post_meta($savedId, '_product_ingredients', !empty($ingredientsArr) ? json_encode($ingredientsArr, JSON_UNESCAPED_UNICODE) : '');
    update_post_meta($savedId, '_product_key_features', !empty($keyFeaturesClean) ? json_encode($keyFeaturesClean, JSON_UNESCAPED_UNICODE) : '');
    update_post_meta($savedId, '_product_shelf_life', $shelfLife);
    update_post_meta($savedId, '_product_storage_instructions', $storageInstructions);
    update_post_meta($savedId, '_product_dietary_type', $dietaryType);
    update_post_meta($savedId, '_product_allergen_info', $allergenInfo);
    update_post_meta($savedId, '_product_manufacturer', $manufacturerName);
    update_post_meta($savedId, '_product_manufacturer_address', $manufacturerAddress);
    update_post_meta($savedId, '_product_country_of_origin', $countryOfOrigin);
    update_post_meta($savedId, '_product_fssai_license', $fssaiLicense);
    update_post_meta($savedId, '_product_nutritional_info', $nutritionalInfo);

    update_post_meta($savedId, '_product_video_url', $videoUrl);
    if ($imageId > 0) {
        update_post_meta($imageId, '_wp_attachment_image_alt', $imageAlt);
    }
    foreach ($galleryAlts as $gidStr => $altVal) {
        $gidInt = (int)$gidStr;
        if ($gidInt > 0) {
            update_post_meta($gidInt, '_wp_attachment_image_alt', sanitize_text_field((string)$altVal));
        }
    }

    update_post_meta($savedId, '_amazon_url', $cleanAmazonUrl);
    update_post_meta($savedId, '_amazon_asin', $cleanAmazonAsin);
    update_post_meta($savedId, '_amazon_enabled', $cleanAmazonEnabled);

    update_post_meta($savedId, '_product_seo_title', $seoTitle);
    update_post_meta($savedId, '_product_meta_description', $metaDescription);
    update_post_meta($savedId, '_product_search_keywords', $searchKeywords);
    wc_delete_product_transients($savedId);

    json_success([
        'product_id' => $savedId,
        'slug' => $product->get_slug(),
        'sku' => $sku,
        'amazon_url' => $cleanAmazonUrl,
        'amazon_asin' => $cleanAmazonAsin,
        'amazon_enabled' => ($cleanAmazonEnabled === 'yes'),
        'message' => $id > 0 ? 'Product updated successfully.' : ($status === 'publish' ? 'Product published successfully.' : 'Product saved as draft.')
    ]);
}

// ========================================================
// 4. ACTION: DELETE PRODUCT (POST)
// ========================================================
if ($action === 'delete') {
    if ($method !== 'POST') {
        json_error('Method not allowed. Use POST.', 405);
    }

    $id = (int)($input['id'] ?? 0);
    if ($id <= 0) {
        json_error('Valid product ID is required for deletion.', 400);
    }

    $product = wc_get_product($id);
    if (!$product) {
        json_error('Product not found in WooCommerce.', 404);
    }

    $productName = $product->get_name();
    $force = !empty($input['force']); // If true, permanently delete; if false, move to trash

    $result = $product->delete($force);
    if (!$result) {
        json_error('Failed to delete product from database.', 500);
    }

    json_success([
        'deleted_id' => $id,
        'product_name' => $productName,
        'message' => "Product '{$productName}' deleted successfully."
    ]);
}

// ========================================================
// 5. ACTION: TOGGLE FEATURED (POST)
// ========================================================
if ($action === 'toggle_featured') {
    if ($method !== 'POST') {
        json_error('Method not allowed.', 405);
    }

    $id = (int)($input['id'] ?? 0);
    $product = wc_get_product($id);
    if (!$product) {
        json_error('Product not found.', 404);
    }

    $newFeatured = !$product->is_featured();
    $product->set_featured($newFeatured);
    $product->save();

    json_success([
        'id' => $id,
        'featured' => $newFeatured,
        'message' => $newFeatured ? 'Product marked as featured.' : 'Product removed from featured.'
    ]);
}

// ========================================================
// 6. ACTION: BULK ACTION (POST)
// ========================================================
if ($action === 'bulk_action') {
    if ($method !== 'POST') {
        json_error('Method not allowed.', 405);
    }

    $actionType = trim($input['action_type'] ?? '');
    $productIds = isset($input['product_ids']) ? array_map('intval', (array)$input['product_ids']) : [];

    if (empty($actionType) || empty($productIds)) {
        json_error('Action type and list of product IDs are required.', 400);
    }

    $processed = 0;
    foreach ($productIds as $pid) {
        $p = wc_get_product($pid);
        if (!$p) continue;

        switch ($actionType) {
            case 'delete':
                $p->delete(true);
                $processed++;
                break;
            case 'set_instock':
                $p->set_stock_status('instock');
                $p->save();
                $processed++;
                break;
            case 'set_outofstock':
                $p->set_stock_status('outofstock');
                $p->save();
                $processed++;
                break;
            case 'mark_featured':
                $p->set_featured(true);
                $p->save();
                $processed++;
                break;
            case 'unmark_featured':
                $p->set_featured(false);
                $p->save();
                $processed++;
                break;
        }
    }

    json_success([
        'action' => $actionType,
        'processed' => $processed,
        'message' => "Successfully processed {$processed} product(s)."
    ]);
}

// ========================================================
// 7. ACTION: UPLOAD PRODUCT IMAGE (POST MULTIPART)
// ========================================================
if ($action === 'upload_image') {
    if ($method !== 'POST') {
        json_error('Method not allowed.', 405);
    }

    if (empty($_FILES['image']) && empty($_FILES['file'])) {
        json_error('No image file was provided in the upload request.', 400);
    }

    $fileKey = !empty($_FILES['image']) ? 'image' : 'file';

    require_once ABSPATH . 'wp-admin/includes/image.php';
    require_once ABSPATH . 'wp-admin/includes/file.php';
    require_once ABSPATH . 'wp-admin/includes/media.php';

    $attachmentId = media_handle_upload($fileKey, 0);

    if (is_wp_error($attachmentId)) {
        json_error('Image upload failed: ' . $attachmentId->get_error_message(), 500);
    }

    $url = wp_get_attachment_image_url($attachmentId, 'full');
    $thumbUrl = wp_get_attachment_image_url($attachmentId, 'medium');
    $alt = (string)(get_post_meta($attachmentId, '_wp_attachment_image_alt', true) ?: '');

    json_success([
        'id' => $attachmentId,
        'url' => $url,
        'thumbnail_url' => $thumbUrl,
        'alt' => $alt,
        'message' => 'Image uploaded to media library successfully.'
    ]);
}

// ========================================================
// 7B. ACTION: LIST MEDIA LIBRARY IMAGES (GET)
// ========================================================
if ($action === 'media_list') {
    $attachments = get_posts([
        'post_type' => 'attachment',
        'post_mime_type' => 'image',
        'post_status' => 'inherit',
        'posts_per_page' => 60,
        'orderby' => 'date',
        'order' => 'DESC',
    ]);

    $mediaItems = [];
    foreach ($attachments as $att) {
        $fullUrl = wp_get_attachment_image_url($att->ID, 'full') ?: wp_get_attachment_url($att->ID);
        $thumbUrl = wp_get_attachment_image_url($att->ID, 'medium') ?: $fullUrl;
        $mediaItems[] = [
            'id' => (int)$att->ID,
            'title' => html_entity_decode($att->post_title, ENT_QUOTES, 'UTF-8'),
            'url' => $fullUrl,
            'thumbnail_url' => $thumbUrl,
            'alt' => (string)(get_post_meta($att->ID, '_wp_attachment_image_alt', true) ?: '')
        ];
    }

    json_success([
        'media' => $mediaItems,
        'total' => count($mediaItems)
    ]);
}

// ========================================================
// 7C. ACTION: UPLOAD OPTIONAL PRODUCT VIDEO (POST MULTIPART)
// ========================================================
if ($action === 'upload_video') {
    if ($method !== 'POST') {
        json_error('Method not allowed.', 405);
    }
    if (empty($_FILES['video']) && empty($_FILES['file'])) {
        json_error('No video file provided.', 400);
    }
    $fileKey = !empty($_FILES['video']) ? 'video' : 'file';
    require_once ABSPATH . 'wp-admin/includes/file.php';
    require_once ABSPATH . 'wp-admin/includes/media.php';
    $attachmentId = media_handle_upload($fileKey, 0);
    if (is_wp_error($attachmentId)) {
        json_error('Video upload failed: ' . $attachmentId->get_error_message(), 500);
    }
    json_success([
        'id' => (int)$attachmentId,
        'url' => wp_get_attachment_url($attachmentId),
        'message' => 'Product video uploaded successfully.'
    ]);
}

// ========================================================
// 8. ACTION: EXPORT CSV (GET)
// ========================================================
if ($action === 'export_csv') {
    $products = wc_get_products(['limit' => -1]);

    header('Content-Type: text/csv; charset=UTF-8');
    header('Content-Disposition: attachment; filename="shree_shahi_products_' . date('Y_m_d_His') . '.csv"');
    header('Pragma: no-cache');
    header('Expires: 0');

    // UTF-8 BOM for Microsoft Excel compatibility
    echo "\xEF\xBB\xBF";

    $output = fopen('php://output', 'w');
    fputcsv($output, [
        'Product ID',
        'SKU',
        'Name',
        'Type',
        'Status',
        'Featured',
        'Categories',
        'Regular Price (INR)',
        'Sale Price (INR)',
        'Active Price (INR)',
        'Stock Status',
        'Stock Quantity',
        'Weight (kg)',
        'Variations Count',
        'Date Created'
    ]);

    foreach ($products as $p) {
        $catNames = [];
        foreach ($p->get_category_ids() as $cid) {
            $t = get_term($cid, 'product_cat');
            if ($t && !is_wp_error($t)) {
                $catNames[] = $t->name;
            }
        }

        $varCount = $p->is_type('variable') ? count($p->get_children()) : 0;

        fputcsv($output, [
            $p->get_id(),
            $p->get_sku(),
            $p->get_name(),
            $p->get_type(),
            $p->get_status(),
            $p->is_featured() ? 'Yes' : 'No',
            implode(' | ', $catNames),
            $p->get_regular_price(),
            $p->get_sale_price(),
            $p->get_price(),
            $p->get_stock_status(),
            $p->get_stock_quantity() ?? 'N/A',
            $p->get_weight(),
            $varCount,
            $p->get_date_created() ? $p->get_date_created()->date('Y-m-d H:i:s') : ''
        ]);
    }

    fclose($output);
    exit();
}

// ========================================================
// 9. ACTION: CATEGORIES LIST (GET)
// ========================================================
if ($action === 'categories_list') {
    $terms = get_terms([
        'taxonomy' => 'product_cat',
        'hide_empty' => false,
        'orderby' => 'name',
        'order' => 'ASC'
    ]);

    $categories = [];
    if (!is_wp_error($terms)) {
        foreach ($terms as $t) {
            $thumbId = get_term_meta($t->term_id, 'thumbnail_id', true);
            $thumbUrl = $thumbId ? wp_get_attachment_image_url($thumbId, 'medium') : '';
            if (empty($thumbUrl)) {
                $thumbUrl = wc_placeholder_img_src('medium');
            }

            $categories[] = [
                'id' => $t->term_id,
                'name' => html_entity_decode($t->name, ENT_QUOTES, 'UTF-8'),
                'slug' => $t->slug,
                'description' => html_entity_decode($t->description, ENT_QUOTES, 'UTF-8'),
                'parent' => (int)$t->parent,
                'count' => (int)$t->count,
                'thumbnail_id' => (int)$thumbId,
                'thumbnail_url' => $thumbUrl
            ];
        }
    }

    json_success([
        'categories' => $categories,
        'total' => count($categories)
    ]);
}

// ========================================================
// 10. ACTION: CATEGORY SAVE (CREATE OR UPDATE) (POST)
// ========================================================
if ($action === 'category_save') {
    if ($method !== 'POST') {
        json_error('Method not allowed.', 405);
    }

    $termId = isset($input['id']) ? (int)$input['id'] : 0;
    $name = trim($input['name'] ?? '');
    $slug = trim($input['slug'] ?? '');
    $description = trim($input['description'] ?? '');
    $parent = isset($input['parent']) ? (int)$input['parent'] : 0;
    $thumbnailId = isset($input['thumbnail_id']) ? (int)$input['thumbnail_id'] : 0;

    if (empty($name)) {
        json_error('Category name is required.', 400);
    }

    $args = [
        'description' => $description,
        'parent' => $parent
    ];
    if (!empty($slug)) {
        $args['slug'] = sanitize_title($slug);
    }

    if ($termId > 0) {
        $args['name'] = $name;
        $result = wp_update_term($termId, 'product_cat', $args);
        if (is_wp_error($result)) {
            json_error('Failed to update category: ' . $result->get_error_message(), 400);
        }
        $savedTermId = $termId;
    } else {
        $result = wp_insert_term($name, 'product_cat', $args);
        if (is_wp_error($result)) {
            json_error('Failed to create category: ' . $result->get_error_message(), 400);
        }
        $savedTermId = (int)$result['term_id'];
    }

    if ($thumbnailId > 0) {
        update_term_meta($savedTermId, 'thumbnail_id', $thumbnailId);
    } elseif (isset($input['thumbnail_id']) && $thumbnailId === 0) {
        delete_term_meta($savedTermId, 'thumbnail_id');
    }

    json_success([
        'id' => $savedTermId,
        'name' => $name,
        'message' => $termId > 0 ? "Category '{$name}' updated." : "Category '{$name}' created."
    ]);
}

// ========================================================
// 11. ACTION: CATEGORY DELETE (POST)
// ========================================================
if ($action === 'category_delete') {
    if ($method !== 'POST') {
        json_error('Method not allowed.', 405);
    }

    $termId = (int)($input['id'] ?? 0);
    if ($termId <= 0) {
        json_error('Valid category term ID is required.', 400);
    }

    $term = get_term($termId, 'product_cat');
    if (!$term || is_wp_error($term)) {
        json_error('Category not found.', 404);
    }

    $termName = $term->name;
    $res = wp_delete_term($termId, 'product_cat');
    if (!$res || is_wp_error($res)) {
        json_error('Failed to delete category.', 500);
    }

    // Clean thumbnail meta
    delete_term_meta($termId, 'thumbnail_id');

    json_success([
        'deleted_id' => $termId,
        'name' => $termName,
        'message' => "Category '{$termName}' deleted successfully."
    ]);
}

// Fallback: Unknown action
json_error("Unknown products action: {$action}", 400);

