<?php
/**
 * SAHUJI GAJAK
 * Public Website Management Settings API Endpoint
 * Reads public contact, social links, footer config, enabled banners & hero asset config
 * from WordPress wp_options (`sahuji_website_settings`) without exposing private credentials.
 */

if (!headers_sent()) {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Content-Type: application/json; charset=UTF-8');
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once __DIR__ . '/../config/config.php';

function mirrorWebsiteAssetUrl($rawUrl) {
    $trimmed = trim((string)$rawUrl);
    if ($trimmed === '') {
        return '';
    }
    if (preg_match('#wp-content/uploads/(.+)$#', $trimmed, $matches)) {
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
            return preg_replace('#^https?://(?:localhost|127\.0\.0\.1)(?::\d+)?#i', $scheme . '://' . $reqHost, $trimmed);
        }
    }
    return $trimmed;
}

function isValidPublicUrl($rawUrl) {
    $trimmed = trim((string)$rawUrl);
    if ($trimmed === '') return false;
    $parts = parse_url($trimmed);
    if ($parts === false || empty($parts['scheme']) || empty($parts['host'])) return false;
    $scheme = strtolower($parts['scheme']);
    return ($scheme === 'https' || $scheme === 'http');
}

function getDefaultPublicWebsiteSettings() {
    return [
        'contact' => [
            'business_name' => 'Sahu Ji Gajak',
            'email' => 'sahujigajakbhandar123@gmail.com',
            'mobile' => '+91 9783935353',
            'whatsapp' => '+91 9783935353',
            'address' => 'Jaipur, Rajasthan - 302001',
            'google_maps_url' => '',
            'opening_hours' => '',
        ],
        'social' => [
            'instagram' => ['enabled' => false, 'url' => ''],
            'facebook' => ['enabled' => false, 'url' => ''],
            'youtube' => ['enabled' => false, 'url' => ''],
            'whatsapp' => ['enabled' => true, 'url' => 'https://wa.me/919783935353'],
            'amazon_store' => ['enabled' => false, 'url' => ''],
        ],
        'footer' => [
            'logo_url' => '/assets/royal-logo-badge.png',
            'brand_description' => 'A royal treat, crafted with love and tradition.',
            'copyright_text' => '© 2026 Sahu Ji Gajak. All Rights Reserved.',
            'quick_links' => [
                ['label' => 'Home', 'target' => '#home', 'enabled' => true],
                ['label' => 'Shop All', 'target' => '#shop-all', 'enabled' => true],
                ['label' => 'About', 'target' => '#about', 'enabled' => true],
                ['label' => 'Gallery', 'target' => '#gallery', 'enabled' => true],
            ],
            'policy_links' => [
                ['key' => 'contact', 'label' => 'Contact Us', 'enabled' => true],
                ['key' => 'faqs', 'label' => 'FAQs', 'enabled' => true],
                ['key' => 'shipping', 'label' => 'Shipping Info', 'enabled' => true],
                ['key' => 'returns', 'label' => 'Returns & Refunds', 'enabled' => true],
            ],
        ],
        'banners' => [
            [
                'id' => 'collection-bg',
                'banner_type' => 'collection',
                'device_target' => 'all',
                'title' => 'Our Royal Collection',
                'subtitle' => 'Taste the Royal Tradition',
                'image_url' => '/assets/royal-palace-bg.jpg',
                'button_text' => '',
                'button_url' => '',
                'enabled' => true,
                'display_order' => 1,
            ],
            [
                'id' => 'heritage-banner',
                'banner_type' => 'promotional',
                'device_target' => 'all',
                'title' => 'A Legacy of Tradition',
                'subtitle' => 'For generations, Sahu Ji Gajak has been synonymous with purity, taste and tradition. Made with the finest ingredients and traditional recipes, our gajak brings the royal taste of India to your home.',
                'image_url' => '/assets/heritage/heritage-plate.jpg',
                'button_text' => 'Know More',
                'button_url' => '#about',
                'enabled' => true,
                'display_order' => 2,
            ],
            [
                'id' => 'shop-all-banner',
                'banner_type' => 'inner_page',
                'device_target' => 'all',
                'title' => 'Explore Our Royal Collection',
                'subtitle' => 'Discover the Authentic Taste of Tradition',
                'image_url' => '',
                'button_text' => '',
                'button_url' => '',
                'enabled' => true,
                'display_order' => 3,
            ],
        ],
        'hero_animation' => [
            'enabled' => true,
            'desktop' => [
                'frame_count' => 120,
                'scroll_prompt_text' => 'Scroll to Enter Royal Darbar',
                'custom_frames' => (object)[],
            ],
            'mobile' => [
                'frame_count' => 121,
                'scroll_prompt_text' => 'Scroll to Enter Royal Darbar',
                'custom_frames' => (object)[],
            ],
        ],
    ];
}

$response = array_merge(['status' => 'success'], getDefaultPublicWebsiteSettings());

try {
    $pdo = new PDO(
        'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
        DB_USER,
        DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_TIMEOUT => 3,
        ]
    );

    $stmt = $pdo->prepare("SELECT option_value FROM wp_options WHERE option_name = 'sahuji_website_settings' LIMIT 1");
    $stmt->execute();
    $rawOpt = $stmt->fetchColumn();

    if ($rawOpt) {
        $saved = @unserialize($rawOpt);
        if (is_array($saved)) {
            if (is_array($saved['contact'] ?? null)) {
                $response['contact'] = array_merge($response['contact'], [
                    'business_name' => (string)($saved['contact']['business_name'] ?? $response['contact']['business_name']),
                    'email' => (string)($saved['contact']['email'] ?? $response['contact']['email']),
                    'mobile' => (string)($saved['contact']['mobile'] ?? $response['contact']['mobile']),
                    'whatsapp' => (string)($saved['contact']['whatsapp'] ?? $response['contact']['whatsapp']),
                    'address' => (string)($saved['contact']['address'] ?? $response['contact']['address']),
                    'google_maps_url' => isValidPublicUrl($saved['contact']['google_maps_url'] ?? '') ? trim($saved['contact']['google_maps_url']) : '',
                    'opening_hours' => (string)($saved['contact']['opening_hours'] ?? ''),
                ]);
            }

            if (is_array($saved['social'] ?? null)) {
                foreach ($response['social'] as $plat => $def) {
                    $sItem = is_array($saved['social'][$plat] ?? null) ? $saved['social'][$plat] : [];
                    $url = trim((string)($sItem['url'] ?? ''));
                    $valid = !empty($sItem['enabled']) && isValidPublicUrl($url);
                    $response['social'][$plat] = [
                        'enabled' => $valid,
                        'url' => $valid ? $url : '',
                    ];
                }
            }

            if (is_array($saved['footer'] ?? null)) {
                $f = $saved['footer'];
                $response['footer'] = [
                    'logo_url' => mirrorWebsiteAssetUrl($f['logo_url'] ?? '') ?: '/assets/royal-logo-badge.png',
                    'brand_description' => (string)($f['brand_description'] ?? $response['footer']['brand_description']),
                    'copyright_text' => (string)($f['copyright_text'] ?? $response['footer']['copyright_text']),
                    'quick_links' => is_array($f['quick_links'] ?? null) ? array_values(array_filter($f['quick_links'], function ($l) {
                        return !empty($l['enabled']) && !empty($l['label']);
                    })) : $response['footer']['quick_links'],
                    'policy_links' => is_array($f['policy_links'] ?? null) ? array_values(array_filter($f['policy_links'], function ($l) {
                        return !empty($l['enabled']) && !empty($l['label']);
                    })) : $response['footer']['policy_links'],
                ];
            }

            if (isset($saved['banners']) && is_array($saved['banners'])) {
                $bannersOut = [];
                foreach ($saved['banners'] as $b) {
                    if (empty($b['enabled'])) continue;
                    $bannersOut[] = [
                        'id' => (string)($b['id'] ?? ''),
                        'banner_type' => (string)($b['banner_type'] ?? 'promotional'),
                        'device_target' => (string)($b['device_target'] ?? 'all'),
                        'title' => (string)($b['title'] ?? ''),
                        'subtitle' => (string)($b['subtitle'] ?? ''),
                        'image_url' => mirrorWebsiteAssetUrl($b['image_url'] ?? ''),
                        'button_text' => (string)($b['button_text'] ?? ''),
                        'button_url' => (string)($b['button_url'] ?? ''),
                        'enabled' => true,
                        'display_order' => (int)($b['display_order'] ?? 0),
                    ];
                }
                usort($bannersOut, function ($a, $b) {
                    return $a['display_order'] <=> $b['display_order'];
                });
                $response['banners'] = $bannersOut;
            }

            if (is_array($saved['hero_animation'] ?? null)) {
                $ha = $saved['hero_animation'];
                $dFrames = [];
                foreach (($ha['desktop']['custom_frames'] ?? []) as $k => $v) {
                    $u = mirrorWebsiteAssetUrl($v);
                    if ($u !== '') $dFrames[(string)$k] = $u;
                }
                $mFrames = [];
                foreach (($ha['mobile']['custom_frames'] ?? []) as $k => $v) {
                    $u = mirrorWebsiteAssetUrl($v);
                    if ($u !== '') $mFrames[(string)$k] = $u;
                }
                $response['hero_animation'] = [
                    'enabled' => isset($ha['enabled']) ? (bool)$ha['enabled'] : true,
                    'desktop' => [
                        'frame_count' => 120,
                        'scroll_prompt_text' => (string)($ha['desktop']['scroll_prompt_text'] ?? 'Scroll to Enter Royal Darbar'),
                        'custom_frames' => (object)$dFrames,
                    ],
                    'mobile' => [
                        'frame_count' => 121,
                        'scroll_prompt_text' => (string)($ha['mobile']['scroll_prompt_text'] ?? 'Scroll to Enter Royal Darbar'),
                        'custom_frames' => (object)$mFrames,
                    ],
                ];
            }
        }
    }
} catch (Exception $e) {
    // Keep clean defaults when DB temporarily unavailable
}

echo json_encode($response, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
