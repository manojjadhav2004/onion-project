export const API_BASE = (
  import.meta.env.PROD
    ? '/api'
    : import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'
).replace(/\/+$/, '');

export const PROFILE_UPLOADS_ENABLED = import.meta.env.DEV;

function readCookie(name: string) {
  if (typeof document === 'undefined') return null;

  const prefix = `${name}=`;
  const cookie = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));

  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : null;
}

export function csrfFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const method = (init.method || 'GET').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && !headers.has('X-CSRF-Token')) {
    const token = readCookie('csrfToken');
    if (token) headers.set('X-CSRF-Token', token);
  }

  return fetch(input, { ...init, headers });
}

export function resolveApiAssetUrl(value: string) {
  if (/^https?:\/\//i.test(value)) return value;

  const assetPath = value.startsWith('/api/')
    ? value
    : `/api${value.startsWith('/') ? value : `/${value}`}`;
  if (!/^https?:\/\//i.test(API_BASE)) return assetPath;
  return new URL(assetPath, API_BASE).toString();
}
