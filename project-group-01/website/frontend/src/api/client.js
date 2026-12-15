const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function getStoredToken() {
  return localStorage.getItem('voltcraft_token');
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('voltcraft_token', token);
  } else {
    localStorage.removeItem('voltcraft_token');
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(payload.message || `Request failed (${response.status})`);
    err.status = response.status;
    err.code = payload.code;
    throw err;
  }
  return payload;
}

export function formatMoney(amount) {
  return `$${Number(amount || 0).toFixed(2)}`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}
