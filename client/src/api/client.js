const API_BASE = import.meta.env.VITE_API_URL || '';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status})`);
  }

  return payload;
}

export function getGoogleLoginUrl() {
  return `${API_BASE}/auth/google`;
}

export function getAuthStatus() {
  return request('/auth/me');
}

export function signupUser(data) {
  return request('/auth/signup', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function loginUser(data) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function logoutUser() {
  return request('/auth/logout', { method: 'POST' });
}

export function changePassword(data) {
  return request('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function forgotPassword(email) {
  return request('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(data) {
  return request('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function fetchLms() {
  return request('/api/lms');
}

export function createLm(data) {
  return request('/api/lms', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateLm(id, data) {
  return request(`/api/lms/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteLm(id) {
  return request(`/api/lms/${id}`, { method: 'DELETE' });
}

export function fetchBusinesses() {
  return request('/api/businesses');
}

export function createBusiness(data) {
  return request('/api/businesses', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateBusiness(id, data) {
  return request(`/api/businesses/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteBusiness(id) {
  return request(`/api/businesses/${id}`, { method: 'DELETE' });
}

export function fetchClubNorms(financialYear) {
  const query = financialYear
    ? `?financialYear=${encodeURIComponent(financialYear)}`
    : '';
  return request(`/api/club-norms${query}`);
}

export function fetchMbgNorms(financialYear) {
  const query = financialYear
    ? `?financialYear=${encodeURIComponent(financialYear)}`
    : '';
  return request(`/api/mbg-norms${query}`);
}

export function updateMbgNorms(payload) {
  return request('/api/mbg-norms', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function fetchMbgSummary(financialYear) {
  const query = financialYear
    ? `?financialYear=${encodeURIComponent(financialYear)}`
    : '';
  return request(`/api/mbg/summary${query}`);
}

export function fetchMbgLms({ financialYear, search = '', status = 'all' } = {}) {
  const params = new URLSearchParams();
  if (financialYear) params.set('financialYear', financialYear);
  if (search) params.set('search', search);
  if (status) params.set('status', status);
  const query = params.toString();
  return request(`/api/mbg/lms${query ? `?${query}` : ''}`);
}

export function fetchLmMbg(lmId, financialYear) {
  const query = financialYear
    ? `?financialYear=${encodeURIComponent(financialYear)}`
    : '';
  return request(`/api/mbg/lms/${encodeURIComponent(lmId)}${query}`);
}

export function fetchPolicyMasters() {
  return request('/api/policy-masters');
}

export function createClubNorm(data) {
  return request('/api/club-norms', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateClubNorm(id, data) {
  return request(`/api/club-norms/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteClubNorm(id) {
  return request(`/api/club-norms/${id}`, { method: 'DELETE' });
}

export function seedDefaultClubNorms(financialYear) {
  return request('/api/club-norms/seed-defaults', {
    method: 'POST',
    body: JSON.stringify({ financialYear }),
  });
}

export function fetchAgencyAnalytics(financialYear, month = '') {
  const params = new URLSearchParams();
  if (financialYear) {
    params.set('financialYear', financialYear);
  }
  if (month) {
    params.set('month', month);
  }
  const query = params.toString();
  return request(`/api/analytics/agency${query ? `?${query}` : ''}`);
}

export function fetchLmAnalytics(lmId, financialYear, month = '') {
  const params = new URLSearchParams();
  if (financialYear) {
    params.set('financialYear', financialYear);
  }
  if (month) {
    params.set('month', month);
  }
  const query = params.toString();
  return request(`/api/analytics/lm/${lmId}${query ? `?${query}` : ''}`);
}

export function fetchReportsData(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      params.set(key, String(val));
    }
  });
  const query = params.toString();
  return request(`/api/analytics/reports${query ? `?${query}` : ''}`);
}
