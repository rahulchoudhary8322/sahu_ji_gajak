/**
 * Resolves backend API URLs dynamically so desktop localhost AND
 * mobile/tablet devices on the same local Wi-Fi load products reliably.
 *
 * When served by Vite (`5173` / `4173`) or behind a reverse proxy,
 * same-origin `/api/...` routes directly through the server proxy without
 * failing on device-local `localhost` or `127.0.0.1`.
 */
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
