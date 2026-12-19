<?php
/**
 * SHREE SHAHI GAJAK - CUSTOM ADMIN PANEL
 * Website Management API (Contact, Social Media, Footer, Banners, Hero Assets, Snapshot Export)
 * Protected by admin_require_auth()
 */

require_once __DIR__ . '/config.php';

$auth = admin_require_auth();
$adminUser = $auth['user'];
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = $_GET['action'] ?? 'get';

$input = [];
if ($method === 'POST' || $method === 'PUT') {
    $raw = file_get_contents('php://input');
    if (!empty($raw)) {
        $input = json_decode($raw, true) ?: [];
    }
}

define('SAHUJI_WEBSITE_OPTION', 'sahuji_website_settings');
define('SAHUJI_FRONTEND_PUBLIC', realpath(__DIR__ . '/../../../../OneDrive/Desktop/sahu ji gajak/frontend/public')
    ?: 'C:/Users/sahil/OneDrive/Desktop/sahu ji gajak/frontend/public');

function normalize_media_url_for_frontend($rawUrl) {
    $url = trim((string)$rawUrl);
    if ($url === '') {
        return '';
    }
    if (preg_match('#wp-content/uploads/(.+)$#', $url, $matches)) {
        $relPath = $matches[1];
        $wpSource = WP_PATH . '/wp-content/uploads/' . $relPath;
        $publicDest = SAHUJI_FRONTEND_PUBLIC . '/assets/uploads/' . $relPath;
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
    }
    return $url;
}

function validate_optional_http_url($rawUrl, $label = 'URL') {
    $trimmed = trim((string)$rawUrl);
    if ($trimmed === '') {
        return ['valid' => true, 'url' => '', 'empty' => true];
    }
    if (strpos($trimmed, '#') === 0 || strpos($trimmed, '/') === 0) {
        // Internal relative path / anchor allowed for banner button destinations
        if (preg_match('/^[\x20-\x7E]+$/', $trimmed)) {
            return ['valid' => true, 'url' => $trimmed, 'empty' => false];
        }
        return ['valid' => false, 'error' => "$label contains invalid characters."];
    }
    $parts = parse_url($trimmed);
    if ($parts === false || empty($parts['scheme']) || empty($parts['host'])) {
        return ['valid' => false, 'error' => "Please enter a valid $label starting with https:// or http://"];
    }
    $scheme = strtolower($parts['scheme']);
    if ($scheme !== 'https' && $scheme !== 'http') {
        return ['valid' => false, 'error' => "Unsafe protocol in $label. Only https:// or http:// links are allowed."];
    }
    return ['valid' => true, 'url' => $trimmed, 'empty' => false];
}

function validate_strict_external_url($rawUrl, $label = 'URL') {
    $trimmed = trim((string)$rawUrl);
    if ($trimmed === '') {
        return ['valid' => true, 'url' => '', 'empty' => true];
    }
    $parts = parse_url($trimmed);
    if ($parts === false || empty($parts['scheme']) || empty($parts['host'])) {
        return ['valid' => false, 'error' => "Please enter a complete $label (for example https://...)"];
    }
    $scheme = strtolower($parts['scheme']);
    if ($scheme !== 'https' && $scheme !== 'http') {
        return ['valid' => false, 'error' => "Unsafe URL protocol for $label. Only https:// or http:// is allowed."];
    }
    return ['valid' => true, 'url' => $trimmed, 'empty' => false];
}

function validate_phone_number($rawPhone, $label = 'Phone number', $required = false) {
    $trimmed = trim((string)$rawPhone);
    if ($trimmed === '') {
        if ($required) {
            return ['valid' => false, 'error' => "$label is required."];
        }
        return ['valid' => true, 'value' => ''];
    }
    $digits = preg_replace('/\D/', '', $trimmed);
    if (strlen($digits) < 8 || strlen($digits) > 15 || !preg_match('/^[+\d\s\-()]+$/', $trimmed)) {
        return ['valid' => false, 'error' => "Please enter a valid $label (8–15 digits, e.g. +91 9783935353)."];
    }
    return ['valid' => true, 'value' => $trimmed];
}

function get_default_website_settings() {
    return [
        'contact' => [
            'business_name' => get_bloginfo('name') ?: 'Sahu Ji Gajak',
            'email' => 'sahujigajakbhandar123@gmail.com',
            'mobile' => '+91 9783935353',
            'whatsapp' => '+91 9783935353',
            'address' => 'Jaipur, Rajasthan - 302001',
            'google_maps_url' => '',
            'opening_hours' => '',
        ],
        'social' => [
            'instagram' => ['url' => '', 'enabled' => false],
            'facebook' => ['url' => '', 'enabled' => false],
            'youtube' => ['url' => '', 'enabled' => false],
            'whatsapp' => ['url' => 'https://wa.me/919783935353', 'enabled' => true],
            'amazon_store' => ['url' => '', 'enabled' => false],
        ],
        'footer' => [
            'logo_url' => '/assets/royal-logo-badge.png',
            'logo_id' => 0,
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
                'image_id' => 0,
                'button_text' => '',
                'button_url' => '',
                'enabled' => true,
                'display_order' => 1,
                'is_system' => true,
            ],
            [
                'id' => 'heritage-banner',
                'banner_type' => 'promotional',
                'device_target' => 'all',
                'title' => 'A Legacy of Tradition',
                'subtitle' => 'For generations, Sahu Ji Gajak has been synonymous with purity, taste and tradition. Made with the finest ingredients and traditional recipes, our gajak brings the royal taste of India to your home.',
                'image_url' => '/assets/heritage/heritage-plate.jpg',
                'image_id' => 0,
                'button_text' => 'Know More',
                'button_url' => '#about',
                'enabled' => true,
                'display_order' => 2,
                'is_system' => true,
            ],
            [
                'id' => 'shop-all-banner',
                'banner_type' => 'inner_page',
                'device_target' => 'all',
                'title' => 'Explore Our Royal Collection',
                'subtitle' => 'Discover the Authentic Taste of Tradition',
                'image_url' => '',
                'image_id' => 0,
                'button_text' => '',
                'button_url' => '',
                'enabled' => true,
                'display_order' => 3,
                'is_system' => true,
            ],
        ],
        'hero_animation' => [
            'enabled' => true,
            'desktop' => [
                'frame_count' => 120,
                'scroll_prompt_text' => 'Scroll to Enter Royal Darbar',
                'custom_frames' => [],
            ],
            'mobile' => [
                'frame_count' => 121,
                'scroll_prompt_text' => 'Scroll to Enter Royal Darbar',
                'custom_frames' => [],
            ],
        ],
        'updated_at' => current_time('mysql'),
    ];
}

function get_website_settings_merged() {
    $defaults = get_default_website_settings();
    $saved = get_option(SAHUJI_WEBSITE_OPTION, null);
    if (!is_array($saved) || empty($saved)) {
        update_option(SAHUJI_WEBSITE_OPTION, $defaults, false);
        return $defaults;
    }

    $merged = [
        'contact' => array_merge($defaults['contact'], is_array($saved['contact'] ?? null) ? $saved['contact'] : []),
        'social' => [],
        'footer' => array_merge($defaults['footer'], is_array($saved['footer'] ?? null) ? $saved['footer'] : []),
        'banners' => isset($saved['banners']) && is_array($saved['banners']) ? $saved['banners'] : $defaults['banners'],
        'hero_animation' => [
            'enabled' => isset($saved['hero_animation']['enabled']) ? (bool)$saved['hero_animation']['enabled'] : true,
            'desktop' => array_merge(
                $defaults['hero_animation']['desktop'],
                is_array($saved['hero_animation']['desktop'] ?? null) ? $saved['hero_animation']['desktop'] : []
            ),
            'mobile' => array_merge(
                $defaults['hero_animation']['mobile'],
                is_array($saved['hero_animation']['mobile'] ?? null) ? $saved['hero_animation']['mobile'] : []
            ),
        ],
        'updated_at' => $saved['updated_at'] ?? current_time('mysql'),
    ];

    foreach ($defaults['social'] as $plat => $defVal) {
        $sVal = is_array($saved['social'][$plat] ?? null) ? $saved['social'][$plat] : [];
        $merged['social'][$plat] = [
            'url' => (string)($sVal['url'] ?? $defVal['url']),
            'enabled' => isset($sVal['enabled']) ? (bool)$sVal['enabled'] : $defVal['enabled'],
        ];
    }

    usort($merged['banners'], function ($a, $b) {
        return ((int)($a['display_order'] ?? 0)) <=> ((int)($b['display_order'] ?? 0));
    });

    return $merged;
}

function build_public_website_payload($settings) {
    $socialPublic = [];
    foreach ($settings['social'] as $platform => $item) {
        $url = trim((string)($item['url'] ?? ''));
        $enabled = !empty($item['enabled']);
        $check = validate_strict_external_url($url, $platform);
        $isValid = ($enabled && !$check['empty'] && $check['valid']);
        $socialPublic[$platform] = [
            'enabled' => $isValid,
            'url' => $isValid ? $check['url'] : '',
        ];
    }

    $bannersPublic = [];
    foreach ($settings['banners'] as $b) {
        if (empty($b['enabled'])) {
            continue;
        }
        $imgUrl = normalize_media_url_for_frontend($b['image_url'] ?? '');
        $bannersPublic[] = [
            'id' => (string)($b['id'] ?? ''),
            'banner_type' => (string)($b['banner_type'] ?? 'promotional'),
            'device_target' => (string)($b['device_target'] ?? 'all'),
            'title' => (string)($b['title'] ?? ''),
            'subtitle' => (string)($b['subtitle'] ?? ''),
            'image_url' => $imgUrl,
            'button_text' => (string)($b['button_text'] ?? ''),
            'button_url' => (string)($b['button_url'] ?? ''),
            'enabled' => true,
            'display_order' => (int)($b['display_order'] ?? 0),
        ];
    }

    $desktopCustom = [];
    foreach (($settings['hero_animation']['desktop']['custom_frames'] ?? []) as $k => $v) {
        $desktopCustom[(string)$k] = normalize_media_url_for_frontend($v);
    }
    $mobileCustom = [];
    foreach (($settings['hero_animation']['mobile']['custom_frames'] ?? []) as $k => $v) {
        $mobileCustom[(string)$k] = normalize_media_url_for_frontend($v);
    }

    $footer = $settings['footer'];
    $footer['logo_url'] = normalize_media_url_for_frontend($footer['logo_url'] ?? '') ?: '/assets/royal-logo-badge.png';

    return [
        'status' => 'success',
        'updated_at' => $settings['updated_at'] ?? current_time('mysql'),
        'contact' => $settings['contact'],
        'social' => $socialPublic,
        'footer' => $footer,
        'banners' => $bannersPublic,
        'hero_animation' => [
            'enabled' => (bool)($settings['hero_animation']['enabled'] ?? true),
            'desktop' => [
                'frame_count' => (int)($settings['hero_animation']['desktop']['frame_count'] ?? 120),
                'scroll_prompt_text' => (string)($settings['hero_animation']['desktop']['scroll_prompt_text'] ?? 'Scroll to Enter Royal Darbar'),
                'custom_frames' => (object)$desktopCustom,
            ],
            'mobile' => [
                'frame_count' => (int)($settings['hero_animation']['mobile']['frame_count'] ?? 121),
                'scroll_prompt_text' => (string)($settings['hero_animation']['mobile']['scroll_prompt_text'] ?? 'Scroll to Enter Royal Darbar'),
                'custom_frames' => (object)$mobileCustom,
            ],
        ],
    ];
}

function write_public_website_snapshot($settings) {
    $dataDir = SAHUJI_FRONTEND_PUBLIC . '/data';
    if (!is_dir($dataDir)) {
        @mkdir($dataDir, 0777, true);
    }
    $payload = build_public_website_payload($settings);
    $dest = $dataDir . '/website-settings.json';
    return @file_put_contents($dest, json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) !== false;
}

// ========================================================
// 1. GET ALL WEBSITE MANAGEMENT SETTINGS
// ========================================================
if ($action === 'get') {
    $settings = get_website_settings_merged();
    json_success(['settings' => $settings]);
}

// ========================================================
// 2. SAVE CONTACT DETAILS
// ========================================================
if ($action === 'save_contact') {
    if ($method !== 'POST') json_error('Method not allowed. Use POST.', 405);

    $businessName = sanitize_text_field(trim((string)($input['business_name'] ?? '')));
    $email = trim((string)($input['email'] ?? ''));
    $mobileRes = validate_phone_number($input['mobile'] ?? '', 'Mobile number', true);
    $whatsappRes = validate_phone_number($input['whatsapp'] ?? '', 'WhatsApp number', false);
    $address = sanitize_textarea_field(trim((string)($input['address'] ?? '')));
    $mapsRes = validate_strict_external_url($input['google_maps_url'] ?? '', 'Google Maps link');
    $openingHours = sanitize_text_field(trim((string)($input['opening_hours'] ?? '')));

    if ($businessName === '') json_error('Business name is required.', 400);
    if ($email === '' || !is_email($email)) json_error('Please enter a valid email address.', 400);
    if (!$mobileRes['valid']) json_error($mobileRes['error'], 400);
    if (!$whatsappRes['valid']) json_error($whatsappRes['error'], 400);
    if (!$mapsRes['valid']) json_error($mapsRes['error'], 400);

    $settings = get_website_settings_merged();
    $settings['contact'] = [
        'business_name' => $businessName,
        'email' => sanitize_email($email),
        'mobile' => $mobileRes['value'],
        'whatsapp' => $whatsappRes['value'],
        'address' => $address,
        'google_maps_url' => $mapsRes['url'],
        'opening_hours' => $openingHours,
    ];
    $settings['updated_at'] = current_time('mysql');

    update_option(SAHUJI_WEBSITE_OPTION, $settings, false);
    update_option('blogname', $businessName);
    update_option('woocommerce_store_phone', $mobileRes['value']);
    if ($address !== '') {
        update_option('woocommerce_store_address', $address);
    }

    write_public_website_snapshot($settings);
    json_success(['settings' => $settings], 'Contact details saved successfully.');
}

// ========================================================
// 3. SAVE SOCIAL MEDIA LINKS
// ========================================================
if ($action === 'save_social') {
    if ($method !== 'POST') json_error('Method not allowed. Use POST.', 405);

    $platforms = [
        'instagram' => 'Instagram URL',
        'facebook' => 'Facebook URL',
        'youtube' => 'YouTube URL',
        'whatsapp' => 'WhatsApp URL',
        'amazon_store' => 'Amazon Store URL',
    ];

    $cleanSocial = [];
    foreach ($platforms as $key => $label) {
        $entry = is_array($input[$key] ?? null) ? $input[$key] : [];
        $enabled = !empty($entry['enabled']);
        $urlRaw = trim((string)($entry['url'] ?? ''));

        $check = validate_strict_external_url($urlRaw, $label);
        if (!$check['valid']) {
            json_error($check['error'], 400);
        }
        if ($enabled && $check['empty']) {
            json_error("Please enter a valid $label before enabling it.", 400);
        }
        $cleanSocial[$key] = [
            'url' => $check['url'],
            'enabled' => ($enabled && !$check['empty']),
        ];
    }

    $settings = get_website_settings_merged();
    $settings['social'] = $cleanSocial;
    $settings['updated_at'] = current_time('mysql');
    update_option(SAHUJI_WEBSITE_OPTION, $settings, false);
    write_public_website_snapshot($settings);

    json_success(['settings' => $settings], 'Social media links saved successfully.');
}

// ========================================================
// 4. SAVE FOOTER SETTINGS (REUSES SAVED CONTACT & SOCIAL)
// ========================================================
if ($action === 'save_footer') {
    if ($method !== 'POST') json_error('Method not allowed. Use POST.', 405);

    $logoUrl = normalize_media_url_for_frontend($input['logo_url'] ?? '/assets/royal-logo-badge.png');
    $logoId = isset($input['logo_id']) ? (int)$input['logo_id'] : 0;
    $brandDesc = sanitize_textarea_field(trim((string)($input['brand_description'] ?? '')));
    $copyright = sanitize_text_field(trim((string)($input['copyright_text'] ?? '')));

    if ($copyright === '') {
        json_error('Copyright text is required.', 400);
    }

    $quickLinks = [];
    foreach ((array)($input['quick_links'] ?? []) as $ql) {
        $lbl = sanitize_text_field(trim((string)($ql['label'] ?? '')));
        $tgt = trim((string)($ql['target'] ?? ''));
        $urlCheck = validate_optional_http_url($tgt, 'Quick link destination');
        if (!$urlCheck['valid']) json_error($urlCheck['error'], 400);
        if ($lbl !== '' && $tgt !== '') {
            $quickLinks[] = [
                'label' => $lbl,
                'target' => $urlCheck['url'],
                'enabled' => !isset($ql['enabled']) || (bool)$ql['enabled'],
            ];
        }
    }

    $allowedPolicyKeys = ['contact', 'faqs', 'shipping', 'returns', 'about'];
    $policyLinks = [];
    foreach ((array)($input['policy_links'] ?? []) as $pl) {
        $pKey = sanitize_key((string)($pl['key'] ?? ''));
        $lbl = sanitize_text_field(trim((string)($pl['label'] ?? '')));
        if (in_array($pKey, $allowedPolicyKeys, true) && $lbl !== '') {
            $policyLinks[] = [
                'key' => $pKey,
                'label' => $lbl,
                'enabled' => !isset($pl['enabled']) || (bool)$pl['enabled'],
            ];
        }
    }

    $settings = get_website_settings_merged();
    $settings['footer'] = [
        'logo_url' => $logoUrl !== '' ? $logoUrl : '/assets/royal-logo-badge.png',
        'logo_id' => $logoId,
        'brand_description' => $brandDesc,
        'copyright_text' => $copyright,
        'quick_links' => $quickLinks,
        'policy_links' => $policyLinks,
    ];
    $settings['updated_at'] = current_time('mysql');
    update_option(SAHUJI_WEBSITE_OPTION, $settings, false);
    write_public_website_snapshot($settings);

    json_success(['settings' => $settings], 'Footer settings saved successfully.');
}

// ========================================================
// 5. SAVE BANNERS
// ========================================================
if ($action === 'save_banners') {
    if ($method !== 'POST') json_error('Method not allowed. Use POST.', 405);

    $allowedTypes = ['homepage_desktop', 'homepage_mobile', 'promotional', 'collection', 'festival', 'inner_page'];
    $allowedDevices = ['all', 'desktop', 'mobile'];
    $rawBanners = isset($input['banners']) && is_array($input['banners']) ? $input['banners'] : [];
    $cleanBanners = [];

    foreach ($rawBanners as $idx => $b) {
        $id = sanitize_title((string)($b['id'] ?? 'banner-' . ($idx + 1)));
        if ($id === '') $id = 'banner-' . ($idx + 1);
        $bType = in_array(($b['banner_type'] ?? ''), $allowedTypes, true) ? $b['banner_type'] : 'promotional';
        $devTarget = in_array(($b['device_target'] ?? ''), $allowedDevices, true) ? $b['device_target'] : 'all';
        $title = sanitize_text_field(trim((string)($b['title'] ?? '')));
        $subtitle = sanitize_textarea_field(trim((string)($b['subtitle'] ?? '')));
        $imgUrl = normalize_media_url_for_frontend($b['image_url'] ?? '');
        $imgId = isset($b['image_id']) ? (int)$b['image_id'] : 0;
        $btnText = sanitize_text_field(trim((string)($b['button_text'] ?? '')));
        $btnUrlCheck = validate_optional_http_url($b['button_url'] ?? '', 'Banner button URL');
        if (!$btnUrlCheck['valid']) {
            json_error($btnUrlCheck['error'], 400);
        }
        if ($bType !== 'inner_page' && !empty($b['enabled']) && $imgUrl === '' && empty($b['is_system'])) {
            json_error("Banner '" . ($title ?: $id) . "' requires an image before enabling.", 400);
        }

        $cleanBanners[] = [
            'id' => $id,
            'banner_type' => $bType,
            'device_target' => $devTarget,
            'title' => $title,
            'subtitle' => $subtitle,
            'image_url' => $imgUrl,
            'image_id' => $imgId,
            'button_text' => $btnText,
            'button_url' => $btnUrlCheck['url'],
            'enabled' => !empty($b['enabled']),
            'display_order' => isset($b['display_order']) ? (int)$b['display_order'] : ($idx + 1),
            'is_system' => !empty($b['is_system']),
        ];
    }

    usort($cleanBanners, function ($a, $b) {
        return $a['display_order'] <=> $b['display_order'];
    });

    $settings = get_website_settings_merged();
    $settings['banners'] = $cleanBanners;
    $settings['updated_at'] = current_time('mysql');
    update_option(SAHUJI_WEBSITE_OPTION, $settings, false);
    write_public_website_snapshot($settings);

    json_success(['settings' => $settings], 'Banners updated successfully.');
}

// ========================================================
// 6. SAVE HERO SCROLL ANIMATION ASSETS
// ========================================================
if ($action === 'save_hero_animation') {
    if ($method !== 'POST') json_error('Method not allowed. Use POST.', 405);

    $enabled = isset($input['enabled']) ? (bool)$input['enabled'] : true;
    $desktopIn = is_array($input['desktop'] ?? null) ? $input['desktop'] : [];
    $mobileIn = is_array($input['mobile'] ?? null) ? $input['mobile'] : [];

    $cleanFrames = function ($rawFrames, $maxCount) {
        $out = [];
        if (is_array($rawFrames)) {
            foreach ($rawFrames as $frameNum => $url) {
                $num = (int)$frameNum;
                $cleanUrl = normalize_media_url_for_frontend($url);
                if ($num >= 1 && $num <= $maxCount && $cleanUrl !== '') {
                    $out[(string)$num] = $cleanUrl;
                }
            }
        }
        return $out;
    };

    $settings = get_website_settings_merged();
    $settings['hero_animation'] = [
        'enabled' => $enabled,
        'desktop' => [
            'frame_count' => 120,
            'scroll_prompt_text' => sanitize_text_field(trim((string)($desktopIn['scroll_prompt_text'] ?? 'Scroll to Enter Royal Darbar'))) ?: 'Scroll to Enter Royal Darbar',
            'custom_frames' => $cleanFrames($desktopIn['custom_frames'] ?? [], 120),
        ],
        'mobile' => [
            'frame_count' => 121,
            'scroll_prompt_text' => sanitize_text_field(trim((string)($mobileIn['scroll_prompt_text'] ?? 'Scroll to Enter Royal Darbar'))) ?: 'Scroll to Enter Royal Darbar',
            'custom_frames' => $cleanFrames($mobileIn['custom_frames'] ?? [], 121),
        ],
    ];
    $settings['updated_at'] = current_time('mysql');
    update_option(SAHUJI_WEBSITE_OPTION, $settings, false);
    write_public_website_snapshot($settings);

    json_success(['settings' => $settings], 'Hero scroll animation assets saved successfully.');
}

// ========================================================
// 7. UPLOAD BANNER / LOGO / FRAME IMAGE TO WP MEDIA LIBRARY & MIRROR TO FRONTEND
// ========================================================
if ($action === 'upload_media') {
    if ($method !== 'POST') json_error('Method not allowed. Use POST.', 405);
    if (empty($_FILES['image']) && empty($_FILES['file'])) {
        json_error('No image file was provided.', 400);
    }
    $fileKey = !empty($_FILES['image']) ? 'image' : 'file';

    require_once ABSPATH . 'wp-admin/includes/image.php';
    require_once ABSPATH . 'wp-admin/includes/file.php';
    require_once ABSPATH . 'wp-admin/includes/media.php';

    $attachmentId = media_handle_upload($fileKey, 0);
    if (is_wp_error($attachmentId)) {
        json_error('Image upload failed: ' . $attachmentId->get_error_message(), 500);
    }

    $wpUrl = wp_get_attachment_image_url($attachmentId, 'full') ?: wp_get_attachment_url($attachmentId);
    $frontendUrl = normalize_media_url_for_frontend($wpUrl);

    json_success([
        'id' => (int)$attachmentId,
        'url' => $frontendUrl,
        'wp_url' => $wpUrl,
        'message' => 'Image uploaded to WordPress Media Library successfully.'
    ]);
}

// ========================================================
// 8. LIST WORDPRESS MEDIA LIBRARY IMAGES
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
            'url' => normalize_media_url_for_frontend($fullUrl),
            'thumbnail_url' => $thumbUrl,
            'alt' => (string)(get_post_meta($att->ID, '_wp_attachment_image_alt', true) ?: ''),
        ];
    }

    json_success([
        'media' => $mediaItems,
        'total' => count($mediaItems),
    ]);
}

// ========================================================
// 9. EXPORT SANITIZED PUBLIC SNAPSHOTS FOR VERCEL DEMO
// ========================================================
if ($action === 'export_snapshot') {
    if ($method !== 'POST') json_error('Method not allowed. Use POST.', 405);

    $settings = get_website_settings_merged();
    $webOk = write_public_website_snapshot($settings);

    // Also refresh products-catalog.json via public catalog serializer logic? Call local PHP serializer cleanly via curl or direct include if available
    $dataDir = SAHUJI_FRONTEND_PUBLIC . '/data';
    $prodOk = false;
    $backendProductsFile = 'C:/Users/sahil/OneDrive/Desktop/sahu ji gajak/backend/api/products.php';
    if (file_exists($backendProductsFile)) {
        $ch = curl_init('http://127.0.0.1:8000/api/products');
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 10);
        $prodRaw = curl_exec($ch);
        $prodCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($prodCode === 200 && $prodRaw) {
            $decoded = json_decode($prodRaw, true);
            if (is_array($decoded) && ($decoded['status'] ?? '') === 'success') {
                $prodOk = @file_put_contents($dataDir . '/products-catalog.json', $prodRaw) !== false;
            }
        }
    }

    json_success([
        'website_snapshot_written' => $webOk,
        'products_snapshot_written' => $prodOk,
    ], 'Public website settings snapshot exported for Vercel client demo.');
}

json_error("Unknown website management action: {$action}", 400);
