export const getApiBase = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL.replace(/\/+$/, '');
  }
  return 'https://farmcall2-o.onrender.com';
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

export async function apiRequest(path, { method = 'GET', body, timeoutMs = 25000 } = {}) {
  const apiBase = getApiBase();
  const token = localStorage.getItem('farmcall_token');

  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
  };

  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      method,
      headers,
      signal: controller.signal,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timerId);
  }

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
