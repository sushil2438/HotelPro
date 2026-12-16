export const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

const TOKEN_STORAGE_KEY = 'hotelpro_cross_origin_token';

const BUNDLED_ROOM_ASSETS = new Set([
  '/uploads/rooms/standard-queen.jpg',
  '/uploads/rooms/deluxe-king.jpg',
  '/uploads/rooms/executive-suite.jpg',
  '/uploads/rooms/ocean-view-twin.jpg',
]);

export function setAuthToken(token) {
  if (!API_BASE_URL || typeof sessionStorage === 'undefined') return;
  if (token) {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
}

export function getAuthToken() {
  if (!API_BASE_URL || typeof sessionStorage === 'undefined') return null;
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function clearAuthToken() {
  if (typeof sessionStorage === 'undefined') return;
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function resolveAssetUrl(src) {
  if (!src) return '/uploads/rooms/standard-queen.jpg';
  if (/^(https?:|data:|blob:)/i.test(src)) return src;
  if (BUNDLED_ROOM_ASSETS.has(src)) return src;
  return API_BASE_URL ? `${API_BASE_URL}${src.startsWith('/') ? '' : '/'}${src}` : src;
}

export async function apiRequest(path, options = {}) {
  const { body, headers = {}, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const token = getAuthToken();

  const res = await fetch(url, {
    credentials: 'include',
    ...rest,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}
