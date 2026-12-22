/**
 * TenantOS API Client
 * Handles multi-tenant subdomain resolution, auth tokens, and error normalization.
 */

const DEFAULT_TENANT = 'abc';
const TOKEN_STORAGE_KEY = 'tenantos_token';
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/**
 * Extracts the tenant slug from the current window hostname.
 * Examples:
 *  - abc.tenantos.io       -> "abc"
 *  - abc.localhost:5173    -> "abc"
 *  - localhost             -> "abc" (fallback for local dev)
 */
export const getTenantSubdomain = () => {
  const hostname = window.location.hostname.toLowerCase();

  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return DEFAULT_TENANT;
  }

  const parts = hostname.split('.');
  // Handles both abc.localhost (2 parts) and abc.tenantos.io (3+ parts)
  if (parts.length >= 2 && parts[parts.length - 1] === 'localhost') {
    return parts[0] || DEFAULT_TENANT;
  }
  if (parts.length > 2) {
    return parts[0] || DEFAULT_TENANT;
  }

  return DEFAULT_TENANT;
};

/**
 * Builds a query string from a plain object, skipping null/undefined values.
 */
const buildQueryString = (params = {}) => {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value));
    }
  });
  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

const parseResponseBody = async (response) => {
  const rawText = await response.text();
  if (!rawText) return null;

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(rawText);
    } catch {
      return rawText;
    }
  }

  return rawText;
};

/**
 * Core fetch wrapper with automatic tenant context and Authorization headers.
 */
export const apiRequest = async (endpoint, options = {}) => {
  const { params, headers: customHeaders, body, tenantId: overrideTenantId, ...rest } = options;
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const tenantId = (overrideTenantId || getTenantSubdomain()).toLowerCase();

  const headers = {
    'Content-Type': 'application/json',
    'X-Tenant-ID': tenantId,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...customHeaders,
  };

  const url = `${BASE_URL}${endpoint}${buildQueryString(params)}`;

  const response = await fetch(url, {
    ...rest,
    headers,
    body: body && typeof body === 'object' ? JSON.stringify(body) : body,
  });

  const data = await parseResponseBody(response);

  if (!response.ok) {
    const message =
      (typeof data === 'object' && (data?.message || data?.error)) ||
      (typeof data === 'string' && data.trim()) ||
      `Request failed with status ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
};

/**
 * Convenience HTTP helpers for clean usage across AuthContext and pages.
 */
export const api = {
  get: (endpoint, options) => apiRequest(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body, options) =>
    apiRequest(endpoint, { ...options, method: 'POST', body }),
  put: (endpoint, body, options) =>
    apiRequest(endpoint, { ...options, method: 'PUT', body }),
  patch: (endpoint, body, options) =>
    apiRequest(endpoint, { ...options, method: 'PATCH', body }),
  delete: (endpoint, options) =>
    apiRequest(endpoint, { ...options, method: 'DELETE' }),
};

export default api;