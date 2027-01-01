const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const TOKEN_KEY = 'smartfarm_jwt_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error('Cannot reach backend server. Ensure Node.js/Express is running on port 5000 and MongoDB is connected.');
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    if (!res.ok) throw new Error('Failed to generate report.');
    return res.text();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // Auth
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request('/auth/me'),
  updateProfile: (body) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),
  saveLocation: (body) => request('/auth/location', { method: 'PUT', body: JSON.stringify(body) }),

  // Fields
  getFields: (params = {}) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'All') sp.set(k, v);
    });
    const qs = sp.toString();
    return request(`/fields${qs ? `?${qs}` : ''}`);
  },
  getField: (id) => request(`/fields/${id}`),
  createField: (body) => request('/fields', { method: 'POST', body: JSON.stringify(body) }),
  updateField: (id, body) => request(`/fields/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteField: (id) => request(`/fields/${id}`, { method: 'DELETE' }),

  // Tractors
  getTractors: (params = {}) => {
    const sp = new URLSearchParams();
    if (params.scope) sp.set('scope', params.scope);
    const qs = sp.toString();
    return request(`/tractors${qs ? `?${qs}` : ''}`);
  },
  createTractor: (body) => request('/tractors', { method: 'POST', body: JSON.stringify(body) }),
  updateTractor: (id, body) => request(`/tractors/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  assignTractor: (id, body) => request(`/tractors/${id}/assign`, { method: 'PATCH', body: JSON.stringify(body) }),
  updateTractorLocation: (id, body) =>
    request(`/tractors/${id}/location`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteTractor: (id) => request(`/tractors/${id}`, { method: 'DELETE' }),

  // Admin
  adminStats: () => request('/admin/stats'),
  adminUsers: () => request('/admin/users'),
  adminUpdateUser: (id, body) => request(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  adminDeleteUser: (id) => request(`/admin/users/${id}`, { method: 'DELETE' }),
  adminDownloadReport: async (type) => {
    const csv = await request(`/admin/reports/${type}`);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-farming-${type}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
