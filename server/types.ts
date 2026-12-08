export type PlanTierId = 'standard' | 'pro' | 'ultimate';

export type ResolutionId = 'auto' | '2160p' | '1080p' | '720p' | '480p';

export type ServerProviderId = 'alpha-us' | 'primestream-eu' | 'bullvault-ap' | 'nexus-latam';

export interface ServerProvider {
  id: ServerProviderId;
  name: string;
  region: string;
  latencyMs: number;
  capacityLabel: string;
  protocol: string;
  supports4K: boolean;
}

export interface ResolutionOption {
  id: ResolutionId;
  label: string;
  shortLabel: string;
  bitrateMbps: string;
  codec: string;
  minTier: PlanTierId;
  canvasScale: number;
}

export interface SubscriptionPlan {
  id: PlanTierId;
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualPrice: number;
  maxResolution: ResolutionId;
  maxResolutionLabel: string;
  simultaneousStreams: number;
  maxOfflineDownloads: number | null;
  audioSpec: string;
  features: string[];
}

export interface MovieChapter {
  title: string;
  startSec: number;
}

export interface MovieSubtitleCue {
  startSec: number;
  endSec: number;
  text: string;
}

export interface Movie {
  id: string;
  title: string;
  year: number;
  durationSec: number;
  durationLabel: string;
  maturityRating: string;
  genres: string[];
  moodTags: string[];
  director: string;
  cast: string[];
  synopsis: string;
  backdropUrl?: string;
  posterUrl?: string;
  posterPalette: {
    bgFrom: string;
    bgTo: string;
    accent: string;
    motif: 'horizon' | 'grid' | 'prism' | 'eclipse' | 'tower' | 'wave' | 'crest' | 'aperture';
  };
  isOriginal: boolean;
  maxQuality: '4K UHD' | '1080p HD';
  audioFormat: 'Dolby Atmos' | '5.1 Surround' | 'Stereo PCM';
  imdbScore: string;
  downloadSizeGb: number;
  featuredRank?: number;
  chapters: MovieChapter[];
  subtitleCues: MovieSubtitleCue[];
}

export interface WatchProgressEntry {
  movieId: string;
  currentTimeSec: number;
  durationSec: number;
  completed: boolean;
  lastDevice: string;
  serverId: ServerProviderId;
  resolution: ResolutionId;
  updatedAt: string;
}

export interface SyncedDevice {
  id: string;
  name: string;
  platform: 'Web' | 'iOS' | 'Android' | 'Smart TV';
  lastActiveAt: string;
  currentMovieId?: string;
}

export interface OfflineDownloadEntry {
  movieId: string;
  resolution: ResolutionId;
  sizeGb: number;
  downloadedAt: string;
  deviceId: string;
  status: 'cached' | 'syncing';
}

export interface BillingInvoice {
  id: string;
  planId: PlanTierId;
  planName: string;
  billingCycle: 'monthly' | 'annual';
  amountUsd: number;
  cardBrand: string;
  cardLast4: string;
  status: 'paid';
  createdAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  planId: PlanTierId;
  billingCycle: 'monthly' | 'annual';
  preferredServerId: ServerProviderId;
  preferredResolution: ResolutionId;
  watchlist: string[];
  likedMovieIds: string[];
  watchProgress: Record<string, WatchProgressEntry>;
  offlineDownloads: OfflineDownloadEntry[];
  syncedDevices: SyncedDevice[];
  invoices: BillingInvoice[];
  createdAt: string;
}

export interface RecommendationRow {
  id: string;
  title: string;
  subtitle: string;
  reasonType: 'personalized' | 'because_watched' | 'continue' | 'uhd_originals' | 'trending';
  movies: Array<Movie & { matchPercent: number; matchReason?: string }>;
}
