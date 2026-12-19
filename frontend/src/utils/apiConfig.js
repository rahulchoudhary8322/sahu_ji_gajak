/**
 * Resolves backend API URLs dynamically so desktop localhost AND
 * mobile/tablet devices on the same local Wi-Fi load products reliably,
 * while temporary static deployments (e.g. Vercel without VITE_API_BASE_URL)
 * use the exported catalog snapshot cleanly without 404 console errors.
 */
function isPrivateNetworkHost(hostname = '') {
  const h = String(hostname).toLowerCase();
  if (!h) return false;
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1') return true;
  if (/^192\.168\.\d+\.\d+$/.test(h)) return true;
  if (/^10\.\d+\.\d+\.\d+$/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(h)) return true;
  return false;
}

export function hasConfiguredLiveBackend() {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) {
    return true;
  }
  if (typeof window !== 'undefined') {
    const { port, hostname } = window.location;
    if (port === '5173' || port === '4173' || isPrivateNetworkHost(hostname)) {
      return true;
    }
  }
  return false;
}

export function getCatalogUrl() {
  return hasConfiguredLiveBackend()
    ? getApiUrl('/api/products')
    : '/data/products-catalog.json';
}

export function getWebsiteSettingsUrl() {
  return hasConfiguredLiveBackend()
    ? getApiUrl('/api/website')
    : '/data/website-settings.json';
}

export function getApiUrl(endpoint = '') {
  const cleanPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) {
    return `${String(import.meta.env.VITE_API_BASE_URL).replace(/\/+$/, '')}${cleanPath}`;
  }

  if (typeof window !== 'undefined') {
    const { port, protocol, hostname } = window.location;
    if (port === '5173' || port === '4173' || !port || port === '80' || port === '443') {
      return cleanPath;
    }
    return `${protocol}//${hostname}:8000${cleanPath}`;
  }

  return cleanPath;
}
