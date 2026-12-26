const RAW_API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
export const API_BASE = RAW_API_BASE.replace(/\/+$/, '');
const TOKEN_STORAGE_KEY = 'cs_native_token';

function isNativePlatform() {
  return Boolean(
    typeof window !== 'undefined' &&
      window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === 'function' &&
      window.Capacitor.isNativePlatform()
  );
}

export function setNativeAuthToken(token) {
  if (!isNativePlatform()) return;
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {}
}

function getNativeAuthToken() {
  if (!isNativePlatform()) return null;
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const { method = 'GET', body, isFormData = false, headers = {} } = options;

  const nativeToken = getNativeAuthToken();
  const config = {
    method,
    credentials: 'include',
    headers: {
      ...(nativeToken ? { Authorization: `Bearer ${nativeToken}` } : {}),
      ...headers,
    },
  };

  if (body !== undefined) {
    if (isFormData) {
      config.body = body;
    } else {
      config.headers['Content-Type'] = 'application/json';
      config.body = JSON.stringify(body);
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, config);
  } catch {
    throw new ApiError(0, 'Unable to connect to the server. Please check your network and VITE_API_BASE_URL configuration.');
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error || `Request failed with status ${response.status}`,
      data?.details || null
    );
  }

  if (data === null) {
    throw new ApiError(
      response.status,
      'Server returned an unexpected non-JSON response. Please verify VITE_API_BASE_URL points to the backend API.'
    );
  }

  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body, opts) => request(path, { method: 'POST', body, ...opts }),
  put: (path, body, opts) => request(path, { method: 'PUT', body, ...opts }),
  del: (path) => request(path, { method: 'DELETE' }),
  downloadUrl: (path) => `${API_BASE}${path}`,
};
