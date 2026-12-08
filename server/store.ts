import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  BillingInvoice,
  OfflineDownloadEntry,
  PlanTierId,
  ResolutionId,
  ServerProviderId,
  SyncedDevice,
  UserProfile,
  WatchProgressEntry,
} from './types.ts';

interface StoredUserRecord extends UserProfile {
  passwordHash: string;
}

export interface MovieRequestEntry {
  id: string;
  movieTitle: string;
  email: string;
  createdAt: string;
}

interface StoreFileSchema {
  users: Record<string, StoredUserRecord>;
  emailToId: Record<string, string>;
  movieRequests?: MovieRequestEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'blackbull-store.json');

// Verify path confinement inside DATA_DIR
if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path configuration');
}

// Ephemeral in-memory fallback secret if SESSION_SECRET env var is unset
const EPHEMERAL_SIGNING_KEY = crypto.randomBytes(32).toString('hex');
const REVOKED_TOKEN_IDS = new Set<string>();

function getSigningKey(): string {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.trim().length >= 16) {
    return envSecret.trim();
  }
  return EPHEMERAL_SIGNING_KEY;
}

function ensureStoreFile(): StoreFileSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const empty: StoreFileSchema = { users: {}, emailToId: {}, movieRequests: [] };
    fs.writeFileSync(STORE_PATH, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoreFileSchema;
    return {
      users: parsed.users ?? {},
      emailToId: parsed.emailToId ?? {},
      movieRequests: parsed.movieRequests ?? [],
    };
  } catch {
    return { users: {}, emailToId: {}, movieRequests: [] };
  }
}

function saveStore(data: StoreFileSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = path.resolve(DATA_DIR, `blackbull-store.${crypto.randomUUID()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp store path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export interface TokenPayload {
  sub: string;
  jti: string;
  exp: number;
}

export function signSessionToken(userId: string): string {
  const payload: TokenPayload = {
    sub: userId,
    jti: crypto.randomUUID(),
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningKey()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload.sub || !payload.jti || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    if (REVOKED_TOKEN_IDS.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function revokeSessionToken(jti: string): void {
  REVOKED_TOKEN_IDS.add(jti);
}

export function sanitizeUser(record: StoredUserRecord): UserProfile {
  const { passwordHash: _ignored, ...safe } = record;
  return safe;
}

export function createUser(input: {
  name: string;
  email: string;
  password: string;
  deviceName?: string;
}): UserProfile {
  const store = ensureStoreFile();
  const normalizedEmail = input.email.trim().toLowerCase();
  if (store.emailToId[normalizedEmail]) {
    throw new Error('EMAIL_EXISTS');
  }
  const id = `usr_${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  const initialDevices: SyncedDevice[] = [
    {
      id: `dev_${crypto.randomUUID().slice(0, 8)}`,
      name: input.deviceName || 'Web Browser · Desktop',
      platform: 'Web',
      lastActiveAt: now,
      currentMovieId: 'obsidian-protocol',
    },
    {
      id: 'dev_mobile_sync',
      name: 'iPhone · blackbull.live iOS',
      platform: 'iOS',
      lastActiveAt: now,
    },
    {
      id: 'dev_tv_living',
      name: 'Living Room 4K Smart TV',
      platform: 'Smart TV',
      lastActiveAt: now,
    },
  ];

  const record: StoredUserRecord = {
    id,
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash: hashPassword(input.password),
    planId: 'pro',
    billingCycle: 'monthly',
    preferredServerId: 'alpha-us',
    preferredResolution: '2160p',
    watchlist: ['obsidian-protocol', 'orbital-horizon'],
    likedMovieIds: ['obsidian-protocol'],
    watchProgress: {
      'obsidian-protocol': {
        movieId: 'obsidian-protocol',
        currentTimeSec: 1420,
        durationSec: 7920,
        completed: false,
        lastDevice: 'Living Room 4K Smart TV',
        serverId: 'alpha-us',
        resolution: '2160p',
        updatedAt: now,
      },
    },
    offlineDownloads: [],
    syncedDevices: initialDevices,
    invoices: [],
    createdAt: now,
  };

  store.users[id] = record;
  store.emailToId[normalizedEmail] = id;
  saveStore(store);
  return sanitizeUser(record);
}

export function authenticateUser(email: string, password: string): UserProfile | null {
  const store = ensureStoreFile();
  const normalizedEmail = email.trim().toLowerCase();
  const userId = store.emailToId[normalizedEmail];
  if (!userId) return null;
  const record = store.users[userId];
  if (!record) return null;
  if (!verifyPassword(password, record.passwordHash)) return null;
  return sanitizeUser(record);
}

export function getUserById(userId: string): UserProfile | null {
  const store = ensureStoreFile();
  const record = store.users[userId];
  return record ? sanitizeUser(record) : null;
}

export function updateUserPreferences(
  userId: string,
  updates: {
    preferredServerId?: ServerProviderId;
    preferredResolution?: ResolutionId;
  },
): UserProfile {
  const store = ensureStoreFile();
  const record = store.users[userId];
  if (!record) throw new Error('USER_NOT_FOUND');
  if (updates.preferredServerId) record.preferredServerId = updates.preferredServerId;
  if (updates.preferredResolution) record.preferredResolution = updates.preferredResolution;
  saveStore(store);
  return sanitizeUser(record);
}

export function toggleUserWatchlist(userId: string, movieId: string): UserProfile {
  const store = ensureStoreFile();
  const record = store.users[userId];
  if (!record) throw new Error('USER_NOT_FOUND');
  if (record.watchlist.includes(movieId)) {
    record.watchlist = record.watchlist.filter((id) => id !== movieId);
  } else {
    record.watchlist = [movieId, ...record.watchlist];
  }
  saveStore(store);
  return sanitizeUser(record);
}

export function toggleUserLike(userId: string, movieId: string): UserProfile {
  const store = ensureStoreFile();
  const record = store.users[userId];
  if (!record) throw new Error('USER_NOT_FOUND');
  if (record.likedMovieIds.includes(movieId)) {
    record.likedMovieIds = record.likedMovieIds.filter((id) => id !== movieId);
  } else {
    record.likedMovieIds = [movieId, ...record.likedMovieIds];
  }
  saveStore(store);
  return sanitizeUser(record);
}

export function upsertWatchProgress(
  userId: string,
  entry: Omit<WatchProgressEntry, 'updatedAt'>,
): UserProfile {
  const store = ensureStoreFile();
  const record = store.users[userId];
  if (!record) throw new Error('USER_NOT_FOUND');
  const now = new Date().toISOString();
  record.watchProgress[entry.movieId] = {
    ...entry,
    updatedAt: now,
  };
  record.preferredServerId = entry.serverId;
  record.preferredResolution = entry.resolution;
  record.syncedDevices = record.syncedDevices.map((d, idx) =>
    idx === 0
      ? {
          ...d,
          name: entry.lastDevice || d.name,
          lastActiveAt: now,
          currentMovieId: entry.movieId,
        }
      : d,
  );
  saveStore(store);
  return sanitizeUser(record);
}

export function registerOfflineDownload(
  userId: string,
  entry: OfflineDownloadEntry,
): UserProfile {
  const store = ensureStoreFile();
  const record = store.users[userId];
  if (!record) throw new Error('USER_NOT_FOUND');
  const filtered = record.offlineDownloads.filter((d) => d.movieId !== entry.movieId);
  record.offlineDownloads = [entry, ...filtered];
  saveStore(store);
  return sanitizeUser(record);
}

export function removeOfflineDownload(userId: string, movieId: string): UserProfile {
  const store = ensureStoreFile();
  const record = store.users[userId];
  if (!record) throw new Error('USER_NOT_FOUND');
  record.offlineDownloads = record.offlineDownloads.filter((d) => d.movieId !== movieId);
  saveStore(store);
  return sanitizeUser(record);
}

export function handoffToDevice(
  userId: string,
  deviceId: string,
  movieId: string,
): UserProfile {
  const store = ensureStoreFile();
  const record = store.users[userId];
  if (!record) throw new Error('USER_NOT_FOUND');
  const now = new Date().toISOString();
  record.syncedDevices = record.syncedDevices.map((d) =>
    d.id === deviceId ? { ...d, lastActiveAt: now, currentMovieId: movieId } : d,
  );
  saveStore(store);
  return sanitizeUser(record);
}

export function applySubscriptionCheckout(
  userId: string,
  input: {
    planId: PlanTierId;
    planName: string;
    billingCycle: 'monthly' | 'annual';
    amountUsd: number;
    cardBrand: string;
    cardLast4: string;
    defaultResolution: ResolutionId;
  },
): { user: UserProfile; invoice: BillingInvoice } {
  const store = ensureStoreFile();
  const record = store.users[userId];
  if (!record) throw new Error('USER_NOT_FOUND');

  const invoice: BillingInvoice = {
    id: `inv_${crypto.randomUUID().slice(0, 10).toUpperCase()}`,
    planId: input.planId,
    planName: input.planName,
    billingCycle: input.billingCycle,
    amountUsd: input.amountUsd,
    cardBrand: input.cardBrand,
    cardLast4: input.cardLast4,
    status: 'paid',
    createdAt: new Date().toISOString(),
  };

  record.planId = input.planId;
  record.billingCycle = input.billingCycle;
  record.preferredResolution = input.defaultResolution;
  record.invoices = [invoice, ...record.invoices].slice(0, 20);
  saveStore(store);

  return { user: sanitizeUser(record), invoice };
}

export function addMovieRequest(input: {
  movieTitle: string;
  email: string;
}): MovieRequestEntry {
  const store = ensureStoreFile();
  const entry: MovieRequestEntry = {
    id: `req_${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    movieTitle: input.movieTitle,
    email: input.email,
    createdAt: new Date().toISOString(),
  };
  store.movieRequests = [entry, ...(store.movieRequests ?? [])].slice(0, 200);
  saveStore(store);
  return entry;
}
