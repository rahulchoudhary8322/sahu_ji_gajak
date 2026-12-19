/**
 * Shared Amazon.in product link validation & ASIN extraction helper.
 * Never falls back to hardcoded URLs or a shared Brand Store URL.
 */
export function parseAmazonProductUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, url: '', asin: '' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, url: '', asin: '' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, url: '', asin: '' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'amazon.in' && host !== 'www.amazon.in') {
    return { valid: false, url: '', asin: '' };
  }

  const path = parsed.pathname || '';
  if (
    path === '/' ||
    /^\/stores(\/|$)/i.test(path) ||
    /^\/s(\/|$)/i.test(path) ||
    /^\/b(\/|$)/i.test(path) ||
    /^\/gp\/browse/i.test(path)
  ) {
    return { valid: false, url: '', asin: '' };
  }

  const asinMatch = path.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?#]|$)/i);
  if (!asinMatch) {
    return { valid: false, url: '', asin: '' };
  }

  parsed.protocol = 'https:';
  return {
    valid: true,
    url: parsed.toString(),
    asin: asinMatch[1].toUpperCase()
  };
}

/**
 * Resolves whether a product is purchasable on Amazon.
 * Returns { isAvailable, url, asin, isOutOfStock }.
 */
export function getProductAmazonAction(product) {
  if (!product) {
    return { isAvailable: false, url: '', asin: '' };
  }

  const parsed = parseAmazonProductUrl(product.amazon_url);
  if (!parsed.valid || product.amazon_available === false) {
    return {
      isAvailable: false,
      url: '',
      asin: parsed.asin || ''
    };
  }

  return {
    isAvailable: true,
    url: parsed.url,
    asin: parsed.asin
  };
}
