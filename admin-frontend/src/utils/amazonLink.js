/**
 * Validates an Amazon.in product URL and extracts its 10-character ASIN.
 * Rejects unsafe schemes, non-amazon.in hosts, and generic storefront/search URLs.
 */
export function parseAmazonProductUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, empty: true, url: '', asin: '', error: '' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      empty: false,
      url: trimmed,
      asin: '',
      error: 'Enter a valid URL starting with https://www.amazon.in/...'
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      empty: false,
      url: trimmed,
      asin: '',
      error: 'Unsafe URL protocol. Only https:// Amazon.in links are allowed.'
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'amazon.in' && host !== 'www.amazon.in') {
    return {
      valid: false,
      empty: false,
      url: trimmed,
      asin: '',
      error: 'URL must be a direct amazon.in product link (e.g. https://www.amazon.in/.../dp/ASIN).'
    };
  }

  const path = parsed.pathname || '';
  if (
    path === '/' ||
    /^\/stores(\/|$)/i.test(path) ||
    /^\/s(\/|$)/i.test(path) ||
    /^\/b(\/|$)/i.test(path) ||
    /^\/gp\/browse/i.test(path)
  ) {
    return {
      valid: false,
      empty: false,
      url: trimmed,
      asin: '',
      error: 'Generic Amazon storefront or search URLs are not allowed. Paste the specific product page URL.'
    };
  }

  const asinMatch = path.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?#]|$)/i);
  if (!asinMatch) {
    return {
      valid: false,
      empty: false,
      url: trimmed,
      asin: '',
      error: 'Could not extract a valid 10-character Amazon ASIN (missing /dp/ASIN or /gp/product/ASIN).'
    };
  }

  parsed.protocol = 'https:';
  return {
    valid: true,
    empty: false,
    url: parsed.toString(),
    asin: asinMatch[1].toUpperCase(),
    error: ''
  };
}
