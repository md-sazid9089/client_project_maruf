// Frontend-only demo API layer.
// This build of blackbull.live ships WITHOUT the Express backend, so every
// endpoint below is implemented locally: data lives in localStorage and no
// network requests are made. The original server-backed implementation (fetch
// calls to /api/*) is preserved in git history and in server.ts — to reconnect
// the real backend later, restore the network implementation of this module
// and keep the exported surface unchanged.
import {
  MOVIES,
  RESOLUTION_OPTIONS,
  SERVER_PROVIDERS,
  SUBSCRIPTION_PLANS,
  TIER_ORDER,
} from './staticCatalog.js';

export const IS_DEMO_BUILD = true;

const STORAGE_KEY = 'blackbull_demo_user_v1';
const REQUESTS_KEY = 'blackbull_demo_movie_requests_v1';

// Kept for API compatibility; tokens are not used in the demo build.
let memoryToken = null;

export function setAuthToken(token) {
  memoryToken = token;
}

export function getAuthToken() {
  return memoryToken;
}

function createDefaultDemoUser() {
  const now = new Date().toISOString();
  return {
    id: 'demo_user',
    name: 'Demo Viewer',
    email: 'demo@blackbull.live',
    planId: 'pro',
    billingCycle: 'monthly',
    preferredServerId: 'alpha-us',
    preferredResolution: '2160p',
    watchlist: ['obsidian-protocol', 'orbital-horizon'],
    likedMovieIds: ['obsidian-protocol'],
    watchProgress: {},
    offlineDownloads: [],
    syncedDevices: [
      {
        id: 'dev_web_demo',
        name: 'Web Browser · Demo',
        platform: 'Web',
        lastActiveAt: now,
      },
    ],
    invoices: [],
    createdAt: now,
    demo: true,
  };
}

export function loadDemoUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.id === 'demo_user') return parsed;
    }
  } catch {
    // fall through to fresh profile
  }
  const fresh = createDefaultDemoUser();
  saveDemoUser(fresh);
  return fresh;
}

export function saveDemoUser(user) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  } catch {
    // storage quota or private mode — keep in-memory copy only
  }
}

export function resetDemoUser() {
  const fresh = createDefaultDemoUser();
  saveDemoUser(fresh);
  return fresh;
}

function respond(value) {
  return Promise.resolve(structuredClone(value));
}

function resolveUser() {
  return respond({ user: loadDemoUser() });
}

function mutateUser(fn) {
  const user = loadDemoUser();
  const result = fn(user);
  saveDemoUser(user);
  return respond(result ?? { user });
}

// Local port of the server recommendation engine (server.ts computeRecommendations).
function computeRecommendations(user) {
  const watchedIds = user ? Object.keys(user.watchProgress || {}) : [];
  const likedSet = new Set(user?.likedMovieIds ?? []);
  const watchlistSet = new Set(user?.watchlist ?? []);

  const genreWeights = {};
  const moodWeights = {};

  for (const movie of MOVIES) {
    let weight = 0;
    if (likedSet.has(movie.id)) weight += 3;
    if (watchlistSet.has(movie.id)) weight += 2;
    if (watchedIds.includes(movie.id)) weight += 1.5;
    if (weight > 0) {
      for (const g of movie.genres) genreWeights[g] = (genreWeights[g] ?? 0) + weight;
      for (const m of movie.moodTags) moodWeights[m] = (moodWeights[m] ?? 0) + weight;
    }
  }

  const scoreMovie = (movie) => {
    let score = 82 + Number(movie.imdbScore) * 1.1;
    for (const g of movie.genres) score += (genreWeights[g] ?? 0) * 1.9;
    for (const m of movie.moodTags) score += (moodWeights[m] ?? 0) * 1.2;
    if (movie.isOriginal) score += 1.5;
    return Math.min(99, Math.max(78, Math.round(score)));
  };

  const rows = [];

  if (user && Object.keys(user.watchProgress || {}).length > 0) {
    const progressEntries = Object.values(user.watchProgress)
      .filter((p) => !p.completed && p.currentTimeSec > 10)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const continueMovies = progressEntries
      .map((entry) => {
        const movie = MOVIES.find((m) => m.id === entry.movieId);
        if (!movie) return null;
        const minsLeft = Math.max(1, Math.round((entry.durationSec - entry.currentTimeSec) / 60));
        return {
          ...movie,
          matchPercent: scoreMovie(movie),
          matchReason: `Synced from ${entry.lastDevice} · ${minsLeft}m left`,
        };
      })
      .filter((item) => item !== null);

    if (continueMovies.length > 0) {
      rows.push({
        id: 'continue-watching',
        title: 'Continue Watching Across Devices',
        subtitle: 'Instant timestamp sync across your web, mobile, and living room screens',
        reasonType: 'continue',
        movies: continueMovies,
      });
    }
  }

  const topPicks = [...MOVIES]
    .map((m) => ({
      ...m,
      matchPercent: scoreMovie(m),
      matchReason:
        likedSet.size > 0 || watchlistSet.size > 0
          ? `Tailored to your ${Object.keys(genreWeights).slice(0, 2).join(' & ') || 'cinema'} taste`
          : 'Curated flagship selection',
    }))
    .sort((a, b) => b.matchPercent - a.matchPercent)
    .slice(0, 8);

  rows.push({
    id: 'top-picks',
    title: 'Top Picks for Demo Viewer',
    subtitle: 'Ranked dynamically by genre affinity, director style, and completion signals',
    reasonType: 'personalized',
    movies: topPicks,
  });

  const anchorMovieId =
    user?.likedMovieIds?.[0] || user?.watchlist?.[0] || watchedIds[0] || 'obsidian-protocol';
  const anchorMovie = MOVIES.find((m) => m.id === anchorMovieId) ?? MOVIES[0];
  const anchorGenres = new Set(anchorMovie.genres);
  const similarMovies = MOVIES.filter((m) => m.id !== anchorMovie.id)
    .map((m) => {
      const overlap = m.genres.filter((g) => anchorGenres.has(g)).length;
      return {
        ...m,
        matchPercent: Math.min(99, 80 + overlap * 7 + (m.isOriginal ? 3 : 0)),
        matchReason: `Shared ${m.genres.find((g) => anchorGenres.has(g)) ?? m.genres[0]} DNA`,
        _overlap: overlap,
      };
    })
    .sort((a, b) => b._overlap - a._overlap || b.matchPercent - a.matchPercent)
    .slice(0, 7)
    .map(({ _overlap, ...rest }) => rest);

  rows.push({
    id: 'because-you-watched',
    title: `Because You Watched ${anchorMovie.title}`,
    subtitle: `Cinema sharing ${anchorMovie.genres.join(' · ')} atmosphere`,
    reasonType: 'because_watched',
    movies: similarMovies,
  });

  const originals = MOVIES.filter((m) => m.isOriginal).map((m) => ({
    ...m,
    matchPercent: scoreMovie(m),
    matchReason: `${m.maxQuality} · ${m.audioFormat}`,
  }));

  rows.push({
    id: 'uhd-originals',
    title: 'blackbull.live 4K Originals',
    subtitle: 'Mastered in 2160p HDR10+ with Dolby Atmos multi-CDN delivery',
    reasonType: 'uhd_originals',
    movies: originals,
  });

  const trending = [...MOVIES]
    .sort((a, b) => Number(b.imdbScore) - Number(a.imdbScore))
    .slice(0, 8)
    .map((m) => ({
      ...m,
      matchPercent: scoreMovie(m),
      matchReason: `IMDb ${m.imdbScore}`,
    }));

  rows.push({
    id: 'trending',
    title: 'Trending Worldwide',
    subtitle: 'Most streamed titles across global edge nodes tonight',
    reasonType: 'trending',
    movies: trending,
  });

  return rows;
}

// Keyword matching fallback, identical to the server's non-Gemini path.
function discoverLocal(rawPrompt) {
  const query = String(rawPrompt ?? '').trim().slice(0, 200);
  if (!query) {
    return { movies: MOVIES.slice(0, 6), explanation: 'Showing featured cinema titles.' };
  }
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const ranked = [...MOVIES]
    .map((m) => {
      const haystack =
        `${m.title} ${m.genres.join(' ')} ${m.moodTags.join(' ')} ${m.director} ${m.synopsis}`.toLowerCase();
      let hits = 0;
      for (const term of terms) {
        if (haystack.includes(term)) hits += 1;
      }
      return { movie: m, hits };
    })
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .map((entry) => entry.movie);

  return {
    movies: ranked.length > 0 ? ranked.slice(0, 6) : MOVIES.slice(0, 6),
    explanation:
      ranked.length > 0
        ? `Matched ${ranked.length} film${ranked.length > 1 ? 's' : ''} for "${query}".`
        : `No exact mood keyword match for "${query}" — showing top rated films.`,
  };
}

function unavailable(feature) {
  return Promise.reject(new Error(`${feature} is disabled in this frontend demo build.`));
}

export const api = {
  getCatalog: () =>
    respond({
      movies: MOVIES,
      servers: SERVER_PROVIDERS,
      resolutions: RESOLUTION_OPTIONS,
      plans: SUBSCRIPTION_PLANS,
    }),

  getRecommendations: () => {
    let user = null;
    try {
      user = loadDemoUser();
    } catch {
      user = null;
    }
    return respond({ rows: computeRecommendations(user) });
  },

  discoverByMood: (query) => respond(discoverLocal(query)),

  // Accounts are disabled in the demo build — no passwords are ever collected or stored.
  register: () => unavailable('Accounts'),
  login: () => unavailable('Accounts'),
  logout: () => respond({ ok: true }),

  getStreamManifest: (movieId, serverId, resolutionId) => {
    const movie = MOVIES.find((m) => m.id === movieId);
    if (!movie) return Promise.reject(new Error('Title not found'));
    const user = loadDemoUser();
    const userTier = user?.planId ?? 'standard';
    const server =
      SERVER_PROVIDERS.find((s) => s.id === (serverId || user?.preferredServerId)) ??
      SERVER_PROVIDERS[0];
    const resolutionOption =
      RESOLUTION_OPTIONS.find((r) => r.id === (resolutionId || user?.preferredResolution)) ??
      RESOLUTION_OPTIONS[2];
    const tierLocked = TIER_ORDER[userTier] < TIER_ORDER[resolutionOption.minTier];
    const effectiveResolution = tierLocked ? '1080p' : resolutionOption.id;
    return respond({
      movie,
      server,
      requestedResolution: resolutionOption.id,
      effectiveResolution,
      tierLocked,
      userTier,
      streamEndpoint: `https://edge-${server.id}.blackbull.live/hls/${movie.id}/${effectiveResolution}/master.m3u8`,
    });
  },

  updatePreferences: (payload) =>
    mutateUser((user) => {
      if (payload?.preferredServerId) user.preferredServerId = payload.preferredServerId;
      if (payload?.preferredResolution) user.preferredResolution = payload.preferredResolution;
    }),

  toggleWatchlist: (movieId) =>
    mutateUser((user) => {
      if (user.watchlist.includes(movieId)) {
        user.watchlist = user.watchlist.filter((id) => id !== movieId);
      } else {
        user.watchlist = [movieId, ...user.watchlist];
      }
    }),

  toggleLike: (movieId) =>
    mutateUser((user) => {
      if (user.likedMovieIds.includes(movieId)) {
        user.likedMovieIds = user.likedMovieIds.filter((id) => id !== movieId);
      } else {
        user.likedMovieIds = [movieId, ...user.likedMovieIds];
      }
    }),

  syncProgress: (payload) =>
    mutateUser((user) => {
      const movie = MOVIES.find((m) => m.id === payload?.movieId);
      if (!movie) return;
      const now = new Date().toISOString();
      const currentTimeSec = Math.max(
        0,
        Math.min(movie.durationSec, Math.floor(Number(payload.currentTimeSec) || 0)),
      );
      user.watchProgress[payload.movieId] = {
        movieId: payload.movieId,
        currentTimeSec,
        durationSec: movie.durationSec,
        completed: currentTimeSec >= movie.durationSec - 120,
        lastDevice: payload.lastDevice || 'Web Browser · Demo',
        serverId: payload.serverId || user.preferredServerId,
        resolution: payload.resolution || user.preferredResolution,
        updatedAt: now,
      };
      if (payload.serverId) user.preferredServerId = payload.serverId;
      if (payload.resolution) user.preferredResolution = payload.resolution;
      user.syncedDevices = user.syncedDevices.map((d, idx) =>
        idx === 0
          ? { ...d, lastActiveAt: now, currentMovieId: payload.movieId }
          : d,
      );
    }),

  handoffDevice: (deviceId, movieId) =>
    mutateUser((user) => {
      const now = new Date().toISOString();
      user.syncedDevices = user.syncedDevices.map((d) =>
        d.id === deviceId ? { ...d, lastActiveAt: now, currentMovieId: movieId } : d,
      );
    }),

  registerDownload: (movieId, resolution) => {
    const user = loadDemoUser();
    const movie = MOVIES.find((m) => m.id === movieId);
    if (!movie) return Promise.reject(new Error('Invalid movie ID'));
    const plan = SUBSCRIPTION_PLANS.find((p) => p.id === user.planId) ?? SUBSCRIPTION_PLANS[0];
    const alreadyExists = user.offlineDownloads.some((d) => d.movieId === movieId);
    if (
      !alreadyExists &&
      plan.maxOfflineDownloads !== null &&
      user.offlineDownloads.length >= plan.maxOfflineDownloads
    ) {
      return Promise.reject(
        new Error(
          `${plan.name} includes up to ${plan.maxOfflineDownloads} offline downloads. Upgrade your plan or remove an existing download.`,
        ),
      );
    }
    const res = VALID_RESOLUTION(resolution) ? resolution : '1080p';
    const sizeMultiplier = res === '2160p' ? 1.45 : res === '720p' ? 0.65 : 1;
    user.offlineDownloads = [
      {
        movieId,
        resolution: res,
        sizeGb: Number((movie.downloadSizeGb * sizeMultiplier).toFixed(1)),
        downloadedAt: new Date().toISOString(),
        deviceId: user.syncedDevices[0]?.id ?? 'web-demo',
        status: 'cached',
      },
      ...user.offlineDownloads.filter((d) => d.movieId !== movieId),
    ];
    saveDemoUser(user);
    return respond({ user });
  },

  removeDownload: (movieId) =>
    mutateUser((user) => {
      user.offlineDownloads = user.offlineDownloads.filter((d) => d.movieId !== movieId);
    }),

  // Payments are disabled in the demo build — no card data is collected or processed.
  checkoutSubscription: () => unavailable('Payments'),

  submitMovieRequest: ({ movieTitle, email }) => {
    const title = String(movieTitle ?? '').trim().slice(0, 120);
    const mail = String(email ?? '').trim().toLowerCase().slice(0, 120);
    if (title.length < 2) {
      return Promise.reject(new Error('Please enter a movie name (at least 2 characters).'));
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
      return Promise.reject(new Error('Please enter a valid email address.'));
    }
    const entry = {
      id: `req_${Math.random().toString(16).slice(2, 10).toUpperCase()}`,
      movieTitle: title,
      email: mail,
      createdAt: new Date().toISOString(),
    };
    try {
      const existing = JSON.parse(localStorage.getItem(REQUESTS_KEY) || '[]');
      existing.unshift(entry);
      localStorage.setItem(REQUESTS_KEY, JSON.stringify(existing.slice(0, 50)));
    } catch {
      // storage unavailable — still confirm to the user
    }
    return respond({ request: entry });
  },
};

function VALID_RESOLUTION(id) {
  return RESOLUTION_OPTIONS.some((r) => r.id === id);
}
