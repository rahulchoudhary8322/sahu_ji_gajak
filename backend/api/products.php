<?php
/**
 * WooCommerce Products API Endpoint
 * Shree Shahi Gajak
 * 
 * Dynamically queries WordPress / WooCommerce database 'gachak'
 * with fallback to curated catalogue if database connection is unavailable.
 */

if (!headers_sent()) {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Content-Type: application/json; charset=UTF-8');
}

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once __DIR__ . '/../config/config.php';

// Image mapper helper to ensure clean local or CDN paths with automatic sync from WordPress uploads
function mirrorWordPressUpload($rawUrl) {
    if (empty($rawUrl)) {
        return '';
    }
    if (preg_match('/wp-content\/uploads\/(.+)$/', $rawUrl, $matches)) {
        $relPath = $matches[1];
        $publicDest = __DIR__ . '/../../frontend/public/assets/uploads/' . $relPath;
        $wpSource = WP_PATH . '/wp-content/uploads/' . $relPath;

        if (!file_exists($publicDest) && file_exists($wpSource)) {
            $destDir = dirname($publicDest);
            if (!is_dir($destDir)) {
                @mkdir($destDir, 0777, true);
            }
            @copy($wpSource, $publicDest);
        }

        if (file_exists($publicDest)) {
            return '/assets/uploads/' . $relPath;
        }
        if (file_exists($wpSource)) {
            $reqHost = $_SERVER['HTTP_HOST'] ?? 'localhost';
            $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
            return preg_replace('#^https?://(?:localhost|127\.0\.0\.1)(?::\d+)?#i', $scheme . '://' . $reqHost, $rawUrl);
        }
    }
    return $rawUrl;
}

function cleanShowcaseText($raw) {
    $text = trim(strip_tags((string)$raw));
    if ($text === '') {
        return '';
    }
    $decoded = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    // Second pass handles double-encoded WooCommerce entities cleanly
    return trim(html_entity_decode($decoded, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
}

function formatProductImage($rawUrl, $productName = '') {
    $mirrored = mirrorWordPressUpload($rawUrl);
    return $mirrored !== '' ? $mirrored : '/assets/uploads/woocommerce-placeholder.webp';
}

// Format WooCommerce numeric weight (kg) or string weight cleanly for storefront display
function formatProductWeight($rawWeight, $variations = []) {
    if (!empty($variations) && !empty($variations[0]['weight'])) {
        return $variations[0]['weight'];
    }
    $w = trim((string)$rawWeight);
    if ($w === '') {
        return '';
    }
    if (is_numeric($w)) {
        $kg = (float)$w;
        if ($kg > 0 && $kg < 1) {
            return round($kg * 1000) . 'g';
        }
        if ($kg >= 1) {
            return rtrim(rtrim(number_format($kg, 2, '.', ''), '0'), '.') . 'kg';
        }
    }
    return $w;
}

/**
 * Validates an Amazon.in product URL and extracts its 10-character ASIN.
 */
function validateAmazonProductUrl($rawUrl) {
    $trimmed = trim((string)$rawUrl);
    if ($trimmed === '') {
        return ['valid' => false, 'url' => '', 'asin' => ''];
    }
    $parts = parse_url($trimmed);
    if ($parts === false || empty($parts['scheme']) || empty($parts['host'])) {
        return ['valid' => false, 'url' => '', 'asin' => ''];
    }
    $scheme = strtolower($parts['scheme']);
    if ($scheme !== 'https' && $scheme !== 'http') {
        return ['valid' => false, 'url' => '', 'asin' => ''];
    }
    $host = strtolower($parts['host']);
    if ($host !== 'amazon.in' && $host !== 'www.amazon.in') {
        return ['valid' => false, 'url' => '', 'asin' => ''];
    }
    $path = $parts['path'] ?? '/';
    if (
        $path === '/' ||
        preg_match('#^/stores(/|$)#i', $path) ||
        preg_match('#^/s(/|$)#i', $path) ||
        preg_match('#^/b(/|$)#i', $path) ||
        preg_match('#^/gp/browse#i', $path)
    ) {
        return ['valid' => false, 'url' => '', 'asin' => ''];
    }
    if (!preg_match('~/(?:dp|gp/product|gp/aw/d)/([A-Z0-9]{10})(?:[/?#]|$)~i', $path, $m)) {
        return ['valid' => false, 'url' => '', 'asin' => ''];
    }
    return [
        'valid' => true,
        'url' => preg_replace('#^http://#i', 'https://', $trimmed),
        'asin' => strtoupper($m[1])
    ];
}

// No dummy fallback products: empty database returns an empty catalog
$fallbackProducts = [];

$products = [];
$dbCategories = [];

try {
    $pdo = new PDO(
        'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
        DB_USER,
        DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_TIMEOUT => 3
        ]
    );

    // 1. Fetch WooCommerce categories
    $catQuery = "
        SELECT t.term_id as id, t.name, t.slug, tt.count
        FROM wp_terms t
        JOIN wp_term_taxonomy tt ON t.term_id = tt.term_id
        WHERE tt.taxonomy = 'product_cat' AND tt.count > 0 AND t.slug != 'uncategorized'
        ORDER BY tt.count DESC, t.name ASC
    ";
    $rawCats = $pdo->query($catQuery)->fetchAll();
    foreach ($rawCats as $rc) {
        $dbCategories[] = [
            'id' => (int)$rc['id'],
            'name' => html_entity_decode($rc['name'], ENT_QUOTES, 'UTF-8'),
            'slug' => $rc['slug'],
            'count' => (int)$rc['count']
        ];
    }

    // 2. Fetch WooCommerce published products
    $prodQuery = "
        SELECT 
            p.ID as id,
            p.post_title as name,
            p.post_name as slug,
            p.post_excerpt as short_description,
            p.post_content as description,
            p.post_date as created_at
        FROM wp_posts p
        WHERE p.post_type = 'product' AND p.post_status = 'publish'
        ORDER BY p.menu_order ASC, p.ID ASC
    ";
    $rawProducts = $pdo->query($prodQuery)->fetchAll();

    foreach ($rawProducts as $rp) {
        $id = (int)$rp['id'];

        // Metadata
        $mStmt = $pdo->prepare("SELECT meta_key, meta_value FROM wp_postmeta WHERE post_id = ?");
        $mStmt->execute([$id]);
        $meta = $mStmt->fetchAll(PDO::FETCH_KEY_PAIR);

        $mrpMeta = isset($meta['_product_mrp']) && $meta['_product_mrp'] !== '' ? (float)$meta['_product_mrp'] : null;
        $sellMeta = isset($meta['_product_selling_price']) && $meta['_product_selling_price'] !== '' ? (float)$meta['_product_selling_price'] : null;
        $regularPrice = $mrpMeta !== null
            ? $mrpMeta
            : (isset($meta['_regular_price']) && $meta['_regular_price'] !== '' ? (float)$meta['_regular_price'] : null);
        $salePrice = $sellMeta !== null
            ? $sellMeta
            : (isset($meta['_sale_price']) && $meta['_sale_price'] !== '' ? (float)$meta['_sale_price'] : null);
        $price = $salePrice !== null
            ? $salePrice
            : ($regularPrice !== null
                ? $regularPrice
                : (isset($meta['_price']) && $meta['_price'] !== '' ? (float)$meta['_price'] : null));

        // Thumbnail & ALT text
        $thumbId = $meta['_thumbnail_id'] ?? null;
        $imageUrl = null;
        $imageAlt = '';
        if ($thumbId) {
            $tStmt = $pdo->prepare("SELECT guid FROM wp_posts WHERE ID = ?");
            $tStmt->execute([$thumbId]);
            $imageUrl = $tStmt->fetchColumn();
            $aStmt = $pdo->prepare("SELECT meta_value FROM wp_postmeta WHERE post_id = ? AND meta_key = '_wp_attachment_image_alt' LIMIT 1");
            $aStmt->execute([$thumbId]);
            $imageAlt = trim((string)$aStmt->fetchColumn());
        }
        $hasImage = !empty($imageUrl);
        $cleanImage = formatProductImage($imageUrl, $rp['name']);

        // Featured flag from WooCommerce product_visibility taxonomy
        $fStmt = $pdo->prepare("
            SELECT 1
            FROM wp_terms t
            JOIN wp_term_taxonomy tt ON t.term_id = tt.term_id
            JOIN wp_term_relationships tr ON tt.term_taxonomy_id = tr.term_taxonomy_id
            WHERE tr.object_id = ? AND tt.taxonomy = 'product_visibility' AND t.slug = 'featured'
            LIMIT 1
        ");
        $fStmt->execute([$id]);
        $isFeatured = (bool)$fStmt->fetchColumn();

        // Categories
        $cStmt = $pdo->prepare("
            SELECT t.name, t.slug
            FROM wp_terms t
            JOIN wp_term_taxonomy tt ON t.term_id = tt.term_id
            JOIN wp_term_relationships tr ON tt.term_taxonomy_id = tr.term_taxonomy_id
            WHERE tr.object_id = ? AND tt.taxonomy = 'product_cat'
        ");
        $cStmt->execute([$id]);
        $prodCats = $cStmt->fetchAll();
        $catNames = array_map(function($c) { return html_entity_decode($c['name'], ENT_QUOTES, 'UTF-8'); }, $prodCats);
        $primaryCategory = !empty($catNames) ? $catNames[0] : 'Royal Gajak';

        // Genuine saved descriptions only (safely stripped and HTML-entity decoded)
        $rawDesc = cleanShowcaseText($rp['description']);
        $rawShort = cleanShowcaseText($rp['short_description']);

        // Net weight formatted from dedicated meta or _weight
        $nwVal = trim((string)($meta['_net_weight_value'] ?? ''));
        $nwUnit = trim((string)($meta['_net_weight_unit'] ?? 'g')) ?: 'g';
        $formattedWeight = $nwVal !== ''
            ? ($nwVal . $nwUnit)
            : formatProductWeight($meta['_weight'] ?? '', []);

        // Food Product Information (Tab 2)
        $ingredients = [];
        if (!empty($meta['_product_ingredients'])) {
            $decodedIng = json_decode($meta['_product_ingredients'], true);
            if (is_array($decodedIng) && !empty($decodedIng)) {
                $ingredients = array_values(array_filter(array_map('cleanShowcaseText', $decodedIng)));
            } else {
                $ingredients = array_values(array_filter(array_map('cleanShowcaseText', explode(',', $meta['_product_ingredients']))));
            }
        }
        $keyFeatures = [];
        if (!empty($meta['_product_key_features'])) {
            $decodedFeat = json_decode($meta['_product_key_features'], true);
            if (is_array($decodedFeat)) {
                $keyFeatures = array_values(array_filter(array_map('cleanShowcaseText', $decodedFeat)));
            }
        }

        // Gallery with genuine WooCommerce attachments & ALT text (no placeholder mixing)
        $gallery = [];
        $galleryItems = [];
        if ($hasImage) {
            $gallery[] = $cleanImage;
            $galleryItems[] = [
                'url' => $cleanImage,
                'alt' => $imageAlt !== '' ? $imageAlt : html_entity_decode($rp['name'], ENT_QUOTES, 'UTF-8')
            ];
        } else {
            $gallery[] = $cleanImage;
        }
        $rawGallery = $meta['_product_image_gallery'] ?? '';
        if (!empty($rawGallery)) {
            $gIds = array_filter(array_map('trim', explode(',', $rawGallery)));
            foreach ($gIds as $gid) {
                $gStmt = $pdo->prepare("SELECT guid FROM wp_posts WHERE ID = ?");
                $gStmt->execute([(int)$gid]);
                $gUrl = $gStmt->fetchColumn();
                if ($gUrl) {
                    $gClean = formatProductImage($gUrl, $rp['name']);
                    if ($gClean && !in_array($gClean, $gallery, true)) {
                        $gaStmt = $pdo->prepare("SELECT meta_value FROM wp_postmeta WHERE post_id = ? AND meta_key = '_wp_attachment_image_alt' LIMIT 1");
                        $gaStmt->execute([(int)$gid]);
                        $gAlt = trim((string)$gaStmt->fetchColumn());
                        $gallery[] = $gClean;
                        $galleryItems[] = [
                            'url' => $gClean,
                            'alt' => $gAlt !== '' ? $gAlt : html_entity_decode($rp['name'], ENT_QUOTES, 'UTF-8')
                        ];
                    }
                }
            }
        }

        $videoUrl = mirrorWordPressUpload($meta['_product_video_url'] ?? '');

        // Amazon Product Link: published products use Amazon by default once valid URL is present
        $amazonCheck = validateAmazonProductUrl($meta['_amazon_url'] ?? '');
        $amazonAvailable = $amazonCheck['valid'];

        $products[] = [
            'id' => $id,
            'name' => html_entity_decode($rp['name'], ENT_QUOTES, 'UTF-8'),
            'slug' => $rp['slug'],
            'sku' => !empty($meta['_sku']) ? $meta['_sku'] : ('SSG-' . $id),
            'category' => $primaryCategory,
            'categories' => $catNames,
            'featured' => $isFeatured,
            'price' => $price,
            'mrp' => $regularPrice,
            'selling_price' => $salePrice,
            'regular_price' => $regularPrice,
            'original_price' => ($regularPrice !== null && $price !== null && $regularPrice > $price) ? $regularPrice : null,
            'sale_price' => $salePrice,
            'weight' => $formattedWeight,
            'net_weight_value' => $nwVal !== '' ? $nwVal : null,
            'net_weight_unit' => $nwUnit,
            'image' => $cleanImage,
            'image_alt' => $imageAlt !== '' ? $imageAlt : html_entity_decode($rp['name'], ENT_QUOTES, 'UTF-8'),
            'gallery' => array_values(array_unique($gallery)),
            'gallery_items' => $galleryItems,
            'video_url' => $videoUrl !== '' ? $videoUrl : null,
            'short_description' => $rawShort,
            'description' => $rawDesc,
            'ingredients' => $ingredients,
            'key_features' => $keyFeatures,
            'shelf_life' => !empty($meta['_product_shelf_life']) ? cleanShowcaseText($meta['_product_shelf_life']) : null,
            'storage_instructions' => !empty($meta['_product_storage_instructions']) ? cleanShowcaseText($meta['_product_storage_instructions']) : null,
            'dietary_type' => !empty($meta['_product_dietary_type']) ? cleanShowcaseText($meta['_product_dietary_type']) : null,
            'allergen_info' => !empty($meta['_product_allergen_info']) ? cleanShowcaseText($meta['_product_allergen_info']) : null,
            'nutritional_info' => !empty($meta['_product_nutritional_info']) ? cleanShowcaseText($meta['_product_nutritional_info']) : null,
            'manufacturer' => !empty($meta['_product_manufacturer']) ? cleanShowcaseText($meta['_product_manufacturer']) : null,
            'manufacturer_address' => !empty($meta['_product_manufacturer_address']) ? cleanShowcaseText($meta['_product_manufacturer_address']) : null,
            'country_of_origin' => !empty($meta['_product_country_of_origin']) ? cleanShowcaseText($meta['_product_country_of_origin']) : null,
            'fssai_license' => !empty($meta['_product_fssai_license']) ? cleanShowcaseText($meta['_product_fssai_license']) : null,
            'seo_title' => !empty($meta['_product_seo_title']) ? cleanShowcaseText($meta['_product_seo_title']) : null,
            'meta_description' => !empty($meta['_product_meta_description']) ? cleanShowcaseText($meta['_product_meta_description']) : null,
            'search_keywords' => !empty($meta['_product_search_keywords']) ? cleanShowcaseText($meta['_product_search_keywords']) : null,
            'amazon_url' => $amazonCheck['valid'] ? $amazonCheck['url'] : '',
            'amazon_available' => $amazonAvailable,
            'is_bestseller' => $isFeatured,
        ];
    }

} catch (Exception $e) {
    $products = $fallbackProducts;
    $dbCategories = [];
}

// 3. Handle query parameters (id, category, search, sort)
$productId = isset($_GET['id']) ? (int)$_GET['id'] : null;
if ($productId) {
    foreach ($products as $p) {
        if ($p['id'] === $productId) {
            echo json_encode([
                'status' => 'success',
                'data' => $p
            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
            exit();
        }
    }
    http_response_code(404);
    echo json_encode(['status' => 'error', 'message' => 'Product not found']);
    exit();
}

// Filter by category
$filterCategory = isset($_GET['category']) ? trim($_GET['category']) : '';
if (!empty($filterCategory) && strtolower($filterCategory) !== 'all') {
    $products = array_values(array_filter($products, function($p) use ($filterCategory) {
        if (strcasecmp($p['category'], $filterCategory) === 0) return true;
        foreach ($p['categories'] as $cat) {
            if (strcasecmp($cat, $filterCategory) === 0) return true;
        }
        return false;
    }));
}

// Filter by search query (includes saved SEO search keywords)
$searchQuery = isset($_GET['q']) ? trim($_GET['q']) : '';
if (!empty($searchQuery)) {
    $products = array_values(array_filter($products, function($p) use ($searchQuery) {
        return stripos($p['name'], $searchQuery) !== false || 
               stripos($p['description'], $searchQuery) !== false ||
               stripos($p['category'], $searchQuery) !== false ||
               (!empty($p['search_keywords']) && stripos($p['search_keywords'], $searchQuery) !== false);
    }));
}

// Price range filters
if (isset($_GET['min_price'])) {
    $minP = (float)$_GET['min_price'];
    $products = array_values(array_filter($products, function($p) use ($minP) {
        return $p['price'] !== null && $p['price'] >= $minP;
    }));
}
if (isset($_GET['max_price'])) {
    $maxP = (float)$_GET['max_price'];
    $products = array_values(array_filter($products, function($p) use ($maxP) {
        return $p['price'] !== null && $p['price'] <= $maxP;
    }));
}

// Sorting
$sortBy = isset($_GET['sort']) ? trim($_GET['sort']) : '';
if ($sortBy === 'price_asc') {
    usort($products, function($a, $b) { return ($a['price'] ?? 0) <=> ($b['price'] ?? 0); });
} elseif ($sortBy === 'price_desc') {
    usort($products, function($a, $b) { return ($b['price'] ?? 0) <=> ($a['price'] ?? 0); });
} elseif ($sortBy === 'newest') {
    usort($products, function($a, $b) { return $b['id'] <=> $a['id']; });
}

echo json_encode([
    'status' => 'success',
    'count' => count($products),
    'categories' => $dbCategories,
    'data' => $products
], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
