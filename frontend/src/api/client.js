const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export class ApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const { method = 'GET', body, isFormData = false, headers = {} } = options;

  const config = {
    method,
    credentials: 'include',
    headers: { ...headers },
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
    throw new ApiError(0, 'Unable to connect to the server. Please make sure the backend is running.');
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

  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body, opts) => request(path, { method: 'POST', body, ...opts }),
  put: (path, body, opts) => request(path, { method: 'PUT', body, ...opts }),
  del: (path) => request(path, { method: 'DELETE' }),
  downloadUrl: (path) => `${API_BASE}${path}`,
};
