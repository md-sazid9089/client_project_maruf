// Keep auth token strictly in JS memory (never localStorage or sessionStorage)
let memoryToken = null;

export function setAuthToken(token) {
  memoryToken = token;
}

export function getAuthToken() {
  return memoryToken;
}

async function apiRequest(path, init = {}) {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const response = await fetch(path, { ...init, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  getCatalog: () => apiRequest('/api/catalog'),

  getRecommendations: () => apiRequest('/api/recommendations'),

  discoverByMood: (query) =>
    apiRequest('/api/discover', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),

  register: (payload) =>
    apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload) =>
    apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () => apiRequest('/api/auth/logout', { method: 'POST' }),

  getStreamManifest: (movieId, server, resolution) =>
    apiRequest(
      `/api/stream/${encodeURIComponent(movieId)}?server=${encodeURIComponent(server)}&resolution=${encodeURIComponent(resolution)}`,
    ),

  updatePreferences: (payload) =>
    apiRequest('/api/preferences', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleWatchlist: (movieId) =>
    apiRequest('/api/watchlist/toggle', {
      method: 'POST',
      body: JSON.stringify({ movieId }),
    }),

  toggleLike: (movieId) =>
    apiRequest('/api/likes/toggle', {
      method: 'POST',
      body: JSON.stringify({ movieId }),
    }),

  syncProgress: (payload) =>
    apiRequest('/api/sync/progress', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  handoffDevice: (deviceId, movieId) =>
    apiRequest('/api/sync/handoff', {
      method: 'POST',
      body: JSON.stringify({ deviceId, movieId }),
    }),

  registerDownload: (movieId, resolution) =>
    apiRequest('/api/downloads', {
      method: 'POST',
      body: JSON.stringify({ movieId, resolution }),
    }),

  removeDownload: (movieId) =>
    apiRequest(`/api/downloads/${encodeURIComponent(movieId)}`, {
      method: 'DELETE',
    }),

  checkoutSubscription: (payload) =>
    apiRequest('/api/billing/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitMovieRequest: (payload) =>
    apiRequest('/api/movie-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
