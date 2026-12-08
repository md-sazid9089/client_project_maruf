import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  MOVIES,
  RESOLUTION_OPTIONS,
  SERVER_PROVIDERS,
  SUBSCRIPTION_PLANS,
  TIER_ORDER,
} from './server/catalog.ts';
import {
  addMovieRequest,
  applySubscriptionCheckout,
  authenticateUser,
  createUser,
  getUserById,
  handoffToDevice,
  registerOfflineDownload,
  removeOfflineDownload,
  revokeSessionToken,
  signSessionToken,
  toggleUserLike,
  toggleUserWatchlist,
  updateUserPreferences,
  upsertWatchProgress,
  verifySessionToken,
} from './server/store.ts';
import type {
  Movie,
  PlanTierId,
  RecommendationRow,
  ResolutionId,
  ServerProviderId,
  UserProfile,
} from './server/types.ts';

dotenv.config();

interface AuthedRequest extends Request {
  authUserId?: string;
  authTokenId?: string;
}

const VALID_SERVER_IDS = new Set<string>(SERVER_PROVIDERS.map((s) => s.id));
const VALID_RESOLUTION_IDS = new Set<string>(RESOLUTION_OPTIONS.map((r) => r.id));
const VALID_MOVIE_IDS = new Set<string>(MOVIES.map((m) => m.id));
const VALID_PLAN_IDS = new Set<string>(SUBSCRIPTION_PLANS.map((p) => p.id));

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token' });
    return;
  }
  const user = getUserById(payload.sub);
  if (!user) {
    res.status(401).json({ error: 'Account not found' });
    return;
  }
  req.authUserId = payload.sub;
  req.authTokenId = payload.jti;
  next();
}

function optionalAuthUser(req: Request): UserProfile | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const payload = verifySessionToken(header.slice('Bearer '.length).trim());
  if (!payload) return null;
  return getUserById(payload.sub);
}

function computeRecommendations(user: UserProfile | null): RecommendationRow[] {
  const watchedIds = user ? Object.keys(user.watchProgress) : [];
  const likedSet = new Set(user?.likedMovieIds ?? []);
  const watchlistSet = new Set(user?.watchlist ?? []);

  const genreWeights: Record<string, number> = {};
  const moodWeights: Record<string, number> = {};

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

  const scoreMovie = (movie: Movie): number => {
    let score = 82 + Number(movie.imdbScore) * 1.1;
    for (const g of movie.genres) {
      score += (genreWeights[g] ?? 0) * 1.9;
    }
    for (const m of movie.moodTags) {
      score += (moodWeights[m] ?? 0) * 1.2;
    }
    if (movie.isOriginal) score += 1.5;
    return Math.min(99, Math.max(78, Math.round(score)));
  };

  const rows: RecommendationRow[] = [];

  // 1. Continue Watching Across Devices (if user has progress)
  if (user && Object.keys(user.watchProgress).length > 0) {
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
      .filter((item): item is NonNullable<typeof item> => item !== null);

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

  // 2. Top Picks Personalized Row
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
    title: user ? `Top Picks for ${user.name.split(' ')[0]}` : 'Top Picks on blackbull.live',
    subtitle: 'Ranked dynamically by genre affinity, director style, and completion signals',
    reasonType: 'personalized',
    movies: topPicks,
  });

  // 3. Because You Watched Row
  const anchorMovieId =
    user?.likedMovieIds[0] || user?.watchlist[0] || watchedIds[0] || 'obsidian-protocol';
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
    .map(({ _overlap: _ignored, ...rest }) => rest);

  rows.push({
    id: 'because-you-watched',
    title: `Because You Watched ${anchorMovie.title}`,
    subtitle: `Cinema sharing ${anchorMovie.genres.join(' · ')} atmosphere`,
    reasonType: 'because_watched',
    movies: similarMovies,
  });

  // 4. 4K Dolby Vision Originals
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

  // 5. Trending Tonight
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

async function startServer(): Promise<void> {
  const app = express();
  const port = 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'blackbull.live' });
  });

  // Catalog, servers, resolutions, plans
  app.get('/api/catalog', (_req, res) => {
    res.json({
      movies: MOVIES,
      servers: SERVER_PROVIDERS,
      resolutions: RESOLUTION_OPTIONS,
      plans: SUBSCRIPTION_PLANS,
    });
  });

  // Personalized Netflix-style Recommendation Engine
  app.get('/api/recommendations', (req, res) => {
    const user = optionalAuthUser(req);
    res.json({ rows: computeRecommendations(user) });
  });

  // Audience Movie Request Submission
  app.post('/api/movie-requests', (req, res) => {
    const movieTitle =
      typeof req.body?.movieTitle === 'string' ? req.body.movieTitle.trim().slice(0, 120) : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 120) : '';

    if (movieTitle.length < 2) {
      res.status(400).json({ error: 'Please enter a movie name (at least 2 characters).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const requestEntry = addMovieRequest({ movieTitle, email });
    res.status(201).json({ request: requestEntry });
  });

  // Natural-language mood discovery (Gemini-powered when GEMINI_API_KEY is available, deterministic fallback otherwise)
  app.post('/api/discover', async (req, res) => {
    const rawPrompt = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 200) : '';
    if (!rawPrompt) {
      res.json({ movies: MOVIES.slice(0, 6), explanation: 'Showing featured cinema titles.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const catalogBrief = MOVIES.map((m) => ({
          id: m.id,
          title: m.title,
          genres: m.genres,
          moodTags: m.moodTags,
          synopsis: m.synopsis,
        }));
        const result = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: `User mood/search query: "${rawPrompt}". Pick the top 5 matching movie IDs from this catalog JSON and write a concise 1-sentence editorial rationale. Return strict JSON: {"ids": string[], "explanation": string}.\nCatalog: ${JSON.stringify(catalogBrief)}`,
          config: { responseMimeType: 'application/json' },
        });
        const text = result.text ?? '';
        const parsed = JSON.parse(text) as { ids?: string[]; explanation?: string };
        const matched = (parsed.ids ?? [])
          .map((id) => MOVIES.find((m) => m.id === id))
          .filter((m): m is Movie => Boolean(m));
        if (matched.length > 0) {
          res.json({
            movies: matched,
            explanation:
              typeof parsed.explanation === 'string'
                ? parsed.explanation
                : `Curated matches for "${rawPrompt}".`,
          });
          return;
        }
      } catch {
        // Fall back to deterministic semantic matching
      }
    }

    const terms: string[] = rawPrompt.toLowerCase().split(/\s+/).filter(Boolean);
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

    res.json({
      movies: ranked.length > 0 ? ranked.slice(0, 6) : MOVIES.slice(0, 6),
      explanation:
        ranked.length > 0
          ? `Matched ${ranked.length} film${ranked.length > 1 ? 's' : ''} for "${rawPrompt}".`
          : `No exact mood keyword match for "${rawPrompt}" — showing top rated films.`,
    });
  });

  // Auth routes
  app.post('/api/auth/register', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const deviceName = typeof req.body?.deviceName === 'string' ? req.body.deviceName.trim().slice(0, 60) : undefined;

    if (name.length < 2 || name.length > 60) {
      res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    try {
      const user = createUser({ name, email, password, deviceName });
      const token = signSessionToken(user.id);
      res.status(201).json({ token, user });
    } catch (err) {
      if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
      res.status(500).json({ error: 'Unable to create account.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const user = authenticateUser(email, password);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = signSessionToken(user.id);
    res.json({ token, user });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = getUserById(req.authUserId!);
    if (!user) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }
    res.json({ user });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.authTokenId) revokeSessionToken(req.authTokenId);
    res.json({ ok: true });
  });

  // Stream manifest & server/resolution validation (iStream)
  app.get('/api/stream/:movieId', (req, res) => {
    const { movieId } = req.params;
    const movie = MOVIES.find((m) => m.id === movieId);
    if (!movie) {
      res.status(404).json({ error: 'Title not found' });
      return;
    }
    const user = optionalAuthUser(req);
    const userTier: PlanTierId = user?.planId ?? 'standard';
    const requestedServer =
      typeof req.query.server === 'string' && VALID_SERVER_IDS.has(req.query.server)
        ? (req.query.server as ServerProviderId)
        : user?.preferredServerId ?? 'alpha-us';
    const requestedRes =
      typeof req.query.resolution === 'string' && VALID_RESOLUTION_IDS.has(req.query.resolution)
        ? (req.query.resolution as ResolutionId)
        : user?.preferredResolution ?? '1080p';

    const server = SERVER_PROVIDERS.find((s) => s.id === requestedServer) ?? SERVER_PROVIDERS[0];
    const resolutionOption =
      RESOLUTION_OPTIONS.find((r) => r.id === requestedRes) ?? RESOLUTION_OPTIONS[2];

    const tierLocked = TIER_ORDER[userTier] < TIER_ORDER[resolutionOption.minTier];
    const effectiveResolution: ResolutionId = tierLocked ? '1080p' : resolutionOption.id;

    res.json({
      movie,
      server,
      requestedResolution: resolutionOption.id,
      effectiveResolution,
      tierLocked,
      userTier,
      streamEndpoint: `https://edge-${server.id}.blackbull.live/hls/${movie.id}/${effectiveResolution}/master.m3u8`,
    });
  });

  // Preferences (server provider + resolution)
  app.post('/api/preferences', requireAuth, (req: AuthedRequest, res) => {
    const preferredServerId =
      typeof req.body?.preferredServerId === 'string' && VALID_SERVER_IDS.has(req.body.preferredServerId)
        ? (req.body.preferredServerId as ServerProviderId)
        : undefined;
    const preferredResolution =
      typeof req.body?.preferredResolution === 'string' &&
      VALID_RESOLUTION_IDS.has(req.body.preferredResolution)
        ? (req.body.preferredResolution as ResolutionId)
        : undefined;

    const user = updateUserPreferences(req.authUserId!, {
      preferredServerId,
      preferredResolution,
    });
    res.json({ user });
  });

  // Watchlist & Likes
  app.post('/api/watchlist/toggle', requireAuth, (req: AuthedRequest, res) => {
    const movieId = typeof req.body?.movieId === 'string' ? req.body.movieId : '';
    if (!VALID_MOVIE_IDS.has(movieId)) {
      res.status(400).json({ error: 'Invalid movie ID' });
      return;
    }
    const user = toggleUserWatchlist(req.authUserId!, movieId);
    res.json({ user });
  });

  app.post('/api/likes/toggle', requireAuth, (req: AuthedRequest, res) => {
    const movieId = typeof req.body?.movieId === 'string' ? req.body.movieId : '';
    if (!VALID_MOVIE_IDS.has(movieId)) {
      res.status(400).json({ error: 'Invalid movie ID' });
      return;
    }
    const user = toggleUserLike(req.authUserId!, movieId);
    res.json({ user });
  });

  // Cross-Platform Sync Progress & Device Handoff
  app.post('/api/sync/progress', requireAuth, (req: AuthedRequest, res) => {
    const movieId = typeof req.body?.movieId === 'string' ? req.body.movieId : '';
    const movie = MOVIES.find((m) => m.id === movieId);
    if (!movie) {
      res.status(400).json({ error: 'Invalid movie ID' });
      return;
    }
    const rawTime = Number(req.body?.currentTimeSec);
    const currentTimeSec = Number.isFinite(rawTime)
      ? Math.max(0, Math.min(movie.durationSec, Math.floor(rawTime)))
      : 0;
    const serverId =
      typeof req.body?.serverId === 'string' && VALID_SERVER_IDS.has(req.body.serverId)
        ? (req.body.serverId as ServerProviderId)
        : 'alpha-us';
    const resolution =
      typeof req.body?.resolution === 'string' && VALID_RESOLUTION_IDS.has(req.body.resolution)
        ? (req.body.resolution as ResolutionId)
        : '1080p';
    const lastDevice =
      typeof req.body?.lastDevice === 'string' && req.body.lastDevice.trim()
        ? req.body.lastDevice.trim().slice(0, 60)
        : 'Web Browser · Desktop';

    const user = upsertWatchProgress(req.authUserId!, {
      movieId,
      currentTimeSec,
      durationSec: movie.durationSec,
      completed: currentTimeSec >= movie.durationSec - 120,
      lastDevice,
      serverId,
      resolution,
    });
    res.json({ user });
  });

  app.post('/api/sync/handoff', requireAuth, (req: AuthedRequest, res) => {
    const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId : '';
    const movieId = typeof req.body?.movieId === 'string' ? req.body.movieId : '';
    if (!deviceId || !VALID_MOVIE_IDS.has(movieId)) {
      res.status(400).json({ error: 'Valid deviceId and movieId are required' });
      return;
    }
    const user = handoffToDevice(req.authUserId!, deviceId, movieId);
    res.json({ user });
  });

  // Offline Downloads Manifest
  app.post('/api/downloads', requireAuth, (req: AuthedRequest, res) => {
    const movieId = typeof req.body?.movieId === 'string' ? req.body.movieId : '';
    const movie = MOVIES.find((m) => m.id === movieId);
    if (!movie) {
      res.status(400).json({ error: 'Invalid movie ID' });
      return;
    }
    const currentUser = getUserById(req.authUserId!)!;
    const plan = SUBSCRIPTION_PLANS.find((p) => p.id === currentUser.planId) ?? SUBSCRIPTION_PLANS[0];
    const alreadyExists = currentUser.offlineDownloads.some((d) => d.movieId === movieId);

    if (
      !alreadyExists &&
      plan.maxOfflineDownloads !== null &&
      currentUser.offlineDownloads.length >= plan.maxOfflineDownloads
    ) {
      res.status(403).json({
        error: `${plan.name} includes up to ${plan.maxOfflineDownloads} offline downloads. Upgrade your plan or remove an existing download.`,
      });
      return;
    }

    const resolution =
      typeof req.body?.resolution === 'string' && VALID_RESOLUTION_IDS.has(req.body.resolution)
        ? (req.body.resolution as ResolutionId)
        : '1080p';
    const sizeMultiplier = resolution === '2160p' ? 1.45 : resolution === '720p' ? 0.65 : 1;

    const user = registerOfflineDownload(req.authUserId!, {
      movieId,
      resolution,
      sizeGb: Number((movie.downloadSizeGb * sizeMultiplier).toFixed(1)),
      downloadedAt: new Date().toISOString(),
      deviceId: currentUser.syncedDevices[0]?.id ?? 'web-desktop',
      status: 'cached',
    });
    res.json({ user });
  });

  app.delete('/api/downloads/:movieId', requireAuth, (req: AuthedRequest, res) => {
    const { movieId } = req.params;
    if (!VALID_MOVIE_IDS.has(movieId)) {
      res.status(400).json({ error: 'Invalid movie ID' });
      return;
    }
    const user = removeOfflineDownload(req.authUserId!, movieId);
    res.json({ user });
  });

  // Payment Gateway & Tiered Subscription Checkout
  app.post('/api/billing/checkout', requireAuth, async (req: AuthedRequest, res) => {
    const planId = typeof req.body?.planId === 'string' ? req.body.planId : '';
    const billingCycle = req.body?.billingCycle === 'annual' ? 'annual' : 'monthly';
    const cardBrand = typeof req.body?.cardBrand === 'string' ? req.body.cardBrand.slice(0, 20) : 'Visa';
    const cardLast4 = typeof req.body?.cardLast4 === 'string' ? req.body.cardLast4.replace(/\D/g, '').slice(-4) : '';
    const paymentToken = typeof req.body?.paymentToken === 'string' ? req.body.paymentToken : '';

    if (!VALID_PLAN_IDS.has(planId)) {
      res.status(400).json({ error: 'Invalid subscription plan selected.' });
      return;
    }
    if (!/^\d{4}$/.test(cardLast4) || !paymentToken.startsWith('tok_bb_')) {
      res.status(400).json({ error: 'Valid tokenized payment instrument is required.' });
      return;
    }

    const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId as PlanTierId)!;
    const amountUsd = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;

    // Optional live Stripe PaymentIntent integration when STRIPE_SECRET_KEY is configured
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (stripeKey && stripeKey.startsWith('sk_')) {
      try {
        const params = new URLSearchParams({
          amount: String(Math.round(amountUsd * 100)),
          currency: 'usd',
          description: `blackbull.live ${plan.name} (${billingCycle})`,
        });
        const stripeRes = await fetch('https://api.stripe.com/v1/payment_intents', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        });
        if (!stripeRes.ok) {
          res.status(502).json({ error: 'Payment gateway authorization failed.' });
          return;
        }
      } catch {
        res.status(502).json({ error: 'Unable to reach Stripe payment gateway.' });
        return;
      }
    }

    const result = applySubscriptionCheckout(req.authUserId!, {
      planId: plan.id,
      planName: plan.name,
      billingCycle,
      amountUsd,
      cardBrand,
      cardLast4,
      defaultResolution: plan.maxResolution,
    });

    res.json({
      user: result.user,
      invoice: result.invoice,
      gatewayMode: stripeKey && stripeKey.startsWith('sk_') ? 'stripe-live' : 'verified-sandbox',
    });
  });

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`blackbull.live server listening on http://localhost:${port}`);
  });
}

startServer();
