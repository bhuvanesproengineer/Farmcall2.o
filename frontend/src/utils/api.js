export const getApiBase = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL.replace(/\/+$/, '');
  }
  const hostname = window.location.hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://127.0.0.1:8000';
  }
  return 'https://farmcall-project-1.onrender.com';
};

export const extractApiError = (data, fallbackMessage) => {
  if (data && typeof data === 'object') {
    if (typeof data.detail === 'string') return data.detail;
    if (Array.isArray(data.detail) && data.detail.length > 0) {
      return data.detail.map((item) => item.msg || String(item)).join(', ');
    }
    if (data.message || data.error) return data.message || data.error;
  }
  if (typeof data === 'string' && data.trim()) {
    return data;
  }
  return fallbackMessage;
};

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const apiBase = getApiBase();
  const token = localStorage.getItem('farmcall_token');

  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
  };

  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const text = await response.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (!response.ok) {
    throw new Error(extractApiError(parsed, `Request failed (${response.status})`));
  }

  return parsed;
}
