import { createAdManager } from './ads.js';
import { api, loadDemoUser, resetDemoUser, setAuthToken } from './api.js';
import { renderMovieArtworkHtml, wireArtworkFallbacks } from './artwork.js';
import {
  deleteOfflineMoviePackage,
  listOfflineMoviePackages,
  saveOfflineMoviePackage,
} from './offlineStorage.js';
import { openIStreamPlayer } from './player.js';
import { ICONS, detectCardBrand, escapeHtml } from './utils.js';

const CATEGORIES = [
  { id: 'all', label: 'All Releases' },
  { id: 'originals', label: 'blackbull.live Originals' },
  { id: 'uhd', label: '4K Ultra HD' },
  { id: 'atmos', label: 'Dolby Atmos' },
  { id: '2026', label: '2026 Premieres' },
  { id: 'top-rated', label: 'Top Rated (8.3+)' },
];

const state = {
  activeSection: 'home',
  movies: [],
  moviesById: new Map(),
  servers: [],
  resolutions: [],
  plans: [],
  recommendationRows: [],
  loadingCatalog: true,
  loadError: null,
  user: null,
  selectedServerId: 'alpha-us',
  selectedResolution: '1080p',
  cachedPackages: [],
  offlineModeActive: false,
  selectedCategory: 'all',
  selectedGenre: 'All',
  showGenrePanel: true,
  moodQuery: '',
  discoverResult: null,
  discovering: false,
  heroIndex: 0,
  heroPaused: false,
  billingCycle: 'monthly',
  recentInvoice: null,
  checkoutPlan: null,
};

const dom = {
  preloader: document.getElementById('preloader'),
  skipPreloaderBtn: document.getElementById('skip-preloader-btn'),
  headerAuthBtn: document.getElementById('header-auth-btn'),
  topSearchForm: document.getElementById('top-search-form'),
  topSearchInput: document.getElementById('top-search-input'),
  topSearchClear: document.getElementById('top-search-clear'),
  mobileSearchForm: document.getElementById('mobile-search-form'),
  mobileSearchInput: document.getElementById('mobile-search-input'),
  mobileSearchClear: document.getElementById('mobile-search-clear'),
  offlineRibbon: document.getElementById('offline-ribbon'),
  offlineRibbonText: document.getElementById('offline-ribbon-text'),
  mainContent: document.getElementById('main-content'),
  footerAdRoot: document.getElementById('footer-ad-taskbar-root'),
  footerRequestForm: document.getElementById('footer-request-form'),
  footerRequestMovie: document.getElementById('footer-request-movie'),
  footerRequestEmail: document.getElementById('footer-request-email'),
  footerRequestSubmit: document.getElementById('footer-request-submit'),
  footerRequestFeedback: document.getElementById('footer-request-feedback'),
  modalRoot: document.getElementById('modal-root'),
  playerRoot: document.getElementById('player-root'),
  toastRoot: document.getElementById('toast-root'),
};

const adManager = createAdManager(() => navigate('plans'));

// Toast helper
let toastTimer = 0;
function notify(message) {
  if (!dom.toastRoot) return;
  dom.toastRoot.innerHTML = `
    <div role="status" class="toast-banner">
      <span style="color:#00a8e1;display:flex;">${ICONS.download}</span>
      <span>${escapeHtml(message)}</span>
    </div>
  `;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    if (dom.toastRoot) dom.toastRoot.innerHTML = '';
  }, 3000);
}

// Preloader controller
function initPreloader() {
  if (!dom.preloader) return;
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const hide = () => {
    dom.preloader.classList.add('is-fading');
    window.setTimeout(() => {
      dom.preloader?.remove();
    }, 500);
  };

  window.setTimeout(hide, reduced ? 280 : 1450);
  dom.skipPreloaderBtn?.addEventListener('click', hide);
}

// Computed helpers
function getOfflineIds() {
  return new Set(state.cachedPackages.map((p) => p.movieId));
}

function getHeroSlides() {
  const ranked = state.movies
    .filter((m) => typeof m.featuredRank === 'number')
    .sort((a, b) => (a.featuredRank ?? 99) - (b.featuredRank ?? 99));
  return ranked.length > 0 ? ranked.slice(0, 5) : state.movies.slice(0, 5);
}

function getAllGenres() {
  const set = new Set(['All']);
  for (const m of state.movies) {
    for (const g of m.genres) set.add(g);
  }
  return Array.from(set);
}

function getFilteredMovies() {
  const offlineIds = getOfflineIds();
  let base = state.offlineModeActive
    ? state.movies.filter((m) => offlineIds.has(m.id))
    : state.movies;

  if (state.selectedCategory === 'originals') base = base.filter((m) => m.isOriginal);
  else if (state.selectedCategory === 'uhd') base = base.filter((m) => m.maxQuality === '4K UHD');
  else if (state.selectedCategory === 'atmos') base = base.filter((m) => m.audioFormat === 'Dolby Atmos');
  else if (state.selectedCategory === '2026') base = base.filter((m) => m.year === 2026);
  else if (state.selectedCategory === 'top-rated') base = base.filter((m) => Number(m.imdbScore) >= 8.3);

  if (state.selectedGenre !== 'All') {
    base = base.filter((m) => m.genres.includes(state.selectedGenre));
  }

  const q = state.moodQuery.trim().toLowerCase();
  if (q) {
    base = base.filter((m) => {
      const hay = `${m.title} ${m.director} ${m.cast.join(' ')} ${m.genres.join(' ')} ${m.moodTags.join(' ')} ${m.synopsis}`.toLowerCase();
      return hay.includes(q);
    });
  }
  return base;
}

function hasActiveFilter() {
  return state.selectedCategory !== 'all' || state.selectedGenre !== 'All' || state.moodQuery.trim().length > 0;
}

function getCategoryShelves() {
  const offlineIds = getOfflineIds();
  const source = state.offlineModeActive
    ? state.movies.filter((m) => offlineIds.has(m.id))
    : state.movies;

  return [
    {
      id: 'cat-action-espionage',
      title: 'Action & Espionage',
      subtitle: 'High-stakes tactical thrillers, covert operations, and velocity cinema',
      genreKey: 'Action',
      movies: source.filter((m) => m.genres.includes('Action') || m.genres.includes('Espionage')),
    },
    {
      id: 'cat-scifi',
      title: 'Sci-Fi & Deep Space',
      subtitle: 'Hard science fiction, orbital epics, and speculative futures in 4K',
      genreKey: 'Sci-Fi',
      movies: source.filter((m) => m.genres.includes('Sci-Fi')),
    },
    {
      id: 'cat-crime-noir',
      title: 'Crime, Mystery & Neo-Noir',
      subtitle: 'Atmospheric detective stories, coastal fog mysteries, and high-wire heists',
      genreKey: 'Mystery',
      movies: source.filter(
        (m) => m.genres.includes('Crime') || m.genres.includes('Neo-Noir') || m.genres.includes('Mystery'),
      ),
    },
    {
      id: 'cat-drama',
      title: 'Critically Acclaimed Drama',
      subtitle: 'Character-driven prestige cinema and historical investigations',
      genreKey: 'Drama',
      movies: source.filter((m) => m.genres.includes('Drama')),
    },
  ].filter((shelf) => shelf.movies.length > 0);
}

// Header & Offline Ribbon Sync
function syncHeaderAndSearch() {
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    const target = btn.getAttribute('data-nav');
    if (btn.classList.contains('nav-link') || btn.classList.contains('mobile-nav-link')) {
      btn.classList.toggle('is-active', target === state.activeSection);
    }
  });

  if (dom.topSearchInput && dom.topSearchInput.value !== state.moodQuery) {
    dom.topSearchInput.value = state.moodQuery;
  }
  if (dom.mobileSearchInput && dom.mobileSearchInput.value !== state.moodQuery) {
    dom.mobileSearchInput.value = state.moodQuery;
  }
  dom.topSearchClear?.classList.toggle('is-hidden', !state.moodQuery);
  dom.mobileSearchClear?.classList.toggle('is-hidden', !state.moodQuery);

  if (dom.headerAuthBtn) {
    if (state.user) {
      const planShort =
        state.user.planId === 'ultimate'
          ? 'Ultimate'
          : state.user.planId === 'pro'
            ? 'Pro 4K'
            : 'Standard';
      dom.headerAuthBtn.className = 'btn-account';
      dom.headerAuthBtn.textContent = `${state.user.name.split(' ')[0]} · ${planShort}`;
    } else {
      dom.headerAuthBtn.className = 'btn-primary btn-sm';
      dom.headerAuthBtn.textContent = 'Sign In';
    }
  }

  if (dom.offlineRibbon && dom.offlineRibbonText) {
    dom.offlineRibbon.classList.toggle('is-hidden', !state.offlineModeActive);
    const count = state.cachedPackages.length;
    dom.offlineRibbonText.textContent = `Offline Mode Active — Showing ${count} locally cached title${count === 1 ? '' : 's'}.`;
  }

  if (state.user?.email && dom.footerRequestEmail && !dom.footerRequestEmail.value) {
    dom.footerRequestEmail.value = state.user.email;
  }
}

function navigate(section) {
  state.activeSection = section;
  renderMain();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Movie Card HTML
function renderMovieCardHtml(movie, opts = {}) {
  const progress = state.user?.watchProgress?.[movie.id];
  const progressPct =
    progress && progress.durationSec > 0
      ? Math.min(100, Math.round((progress.currentTimeSec / progress.durationSec) * 100))
      : 0;
  const inWatchlist = state.user?.watchlist?.includes(movie.id) || false;
  const isCached = getOfflineIds().has(movie.id);

  return `
    <article class="movie-card">
      <div class="movie-poster-box">
        <button type="button" class="movie-poster-trigger" data-open-detail="${escapeHtml(movie.id)}" aria-label="Open ${escapeHtml(movie.title)}">
          ${renderMovieArtworkHtml(movie, 'poster')}
        </button>

        <div class="movie-poster-scrim"></div>

        <div class="movie-quick-actions">
          <button type="button" class="circle-play-btn" data-play-movie="${escapeHtml(movie.id)}" aria-label="Play ${escapeHtml(movie.title)}">
            ${ICONS.play}
          </button>
          <div style="display:flex;align-items:center;gap:0.375rem;">
            <button type="button" class="circle-icon-btn" data-toggle-watchlist="${escapeHtml(movie.id)}" aria-label="${inWatchlist ? 'Remove from My List' : 'Add to My List'}">
              ${inWatchlist ? `<span style="color:#00a8e1;display:flex;">${ICONS.check}</span>` : ICONS.plus}
            </button>
            <button type="button" class="circle-icon-btn" data-open-detail="${escapeHtml(movie.id)}" aria-label="Details for ${escapeHtml(movie.title)}">
              ${ICONS.info}
            </button>
          </div>
        </div>

        ${
          progressPct > 0
            ? `<div class="card-progress-track"><div class="card-progress-fill" style="width:${progressPct}%;"></div></div>`
            : ''
        }
      </div>

      <div class="movie-card-meta">
        <button type="button" class="movie-card-title" data-open-detail="${escapeHtml(movie.id)}">
          ${escapeHtml(movie.title)}
        </button>
        <div class="movie-card-sub">
          ${
            opts.matchPercent
              ? `<span class="movie-match-pct tabular-nums">${opts.matchPercent}% Match</span><span aria-hidden="true">·</span>`
              : ''
          }
          <span>${escapeHtml(movie.durationLabel)}</span>
          <span aria-hidden="true">·</span>
          <span>${escapeHtml(movie.maxQuality)}</span>
          ${
            isCached
              ? `<span aria-hidden="true">·</span><span style="color:#00a8e1;">Offline</span>`
              : ''
          }
        </div>
        ${
          opts.matchReason
            ? `<p class="movie-match-reason">${escapeHtml(opts.matchReason)}</p>`
            : ''
        }
      </div>
    </article>
  `;
}

// Hero Slider Partial Update (smooth crossfade without destroying DOM)
function renderHeroHtml() {
  const slides = getHeroSlides();
  if (slides.length === 0) return '';
  const safeIdx = state.heroIndex % slides.length;
  const active = slides[safeIdx];
  const inWatchlist = state.user?.watchlist?.includes(active.id) || false;

  return `
    <section id="hero-slider" aria-label="Featured cinema carousel" class="hero-section">
      <div class="hero-frame">
        ${slides
          .map(
            (m, idx) => `
              <div class="hero-slide-bg ${idx === safeIdx ? 'is-active' : ''}" data-hero-bg="${idx}">
                ${renderMovieArtworkHtml(m, 'backdrop')}
                <div class="hero-scrim-h"></div>
                <div class="hero-scrim-v"></div>
              </div>
            `,
          )
          .join('')}

        <div id="hero-slide-content" class="hero-content">
          <div class="hero-meta-line">
            <span class="hero-premiere">${active.isOriginal ? 'blackbull.live Premiere' : 'Featured Cinema'}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHtml(active.year)}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHtml(active.durationLabel)}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHtml(active.genres.join(' / '))}</span>
            <span aria-hidden="true">·</span>
            <span class="hero-quality">${escapeHtml(active.maxQuality)}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHtml(active.audioFormat)}</span>
          </div>

          <h1 class="hero-title">${escapeHtml(active.title)}</h1>
          <p class="hero-synopsis">${escapeHtml(active.synopsis)}</p>

          <div class="hero-cta-row">
            <button type="button" class="btn-primary" data-play-movie="${escapeHtml(active.id)}">
              ${ICONS.play}
              <span>Play via iStream</span>
            </button>
            <button type="button" class="btn-ghost" data-toggle-watchlist="${escapeHtml(active.id)}">
              ${inWatchlist ? `<span style="color:#00a8e1;display:flex;">${ICONS.check}</span>` : ICONS.plus}
              <span>${inWatchlist ? 'In My List' : 'My List'}</span>
            </button>
            <button type="button" class="btn-ghost" data-open-detail="${escapeHtml(active.id)}">
              ${ICONS.info}
              <span>More Info</span>
            </button>
          </div>
        </div>

        ${
          slides.length > 1
            ? `
              <div class="hero-controls">
                <div class="hero-dots">
                  ${slides
                    .map(
                      (s, idx) => `
                        <button type="button" class="hero-dot ${idx === safeIdx ? 'is-active' : ''}" data-hero-dot="${idx}" aria-label="Slide ${idx + 1}: ${escapeHtml(s.title)}"></button>
                      `,
                    )
                    .join('')}
                </div>
                <div class="hero-arrows">
                  <button type="button" id="hero-prev-btn" class="icon-square-btn" aria-label="Previous featured movie">
                    ${ICONS.chevronLeft}
                  </button>
                  <button type="button" id="hero-next-btn" class="icon-square-btn" aria-label="Next featured movie">
                    ${ICONS.chevronRight}
                  </button>
                </div>
              </div>
            `
            : ''
        }
      </div>
    </section>
  `;
}

function updateHeroInPlace() {
  const slider = document.getElementById('hero-slider');
  if (!slider) return;
  const wrapper = document.createElement('div');
  wrapper.innerHTML = renderHeroHtml();
  const next = wrapper.firstElementChild;
  if (next) {
    slider.replaceWith(next);
    wireArtworkFallbacks(next, state.moviesById);
    bindHeroEvents();
  }
}

function bindHeroEvents() {
  const slider = document.getElementById('hero-slider');
  if (!slider) return;
  slider.addEventListener('mouseenter', () => {
    state.heroPaused = true;
  });
  slider.addEventListener('mouseleave', () => {
    state.heroPaused = false;
  });

  const slides = getHeroSlides();
  slider.querySelector('#hero-prev-btn')?.addEventListener('click', () => {
    state.heroIndex = (state.heroIndex - 1 + slides.length) % slides.length;
    updateHeroInPlace();
  });
  slider.querySelector('#hero-next-btn')?.addEventListener('click', () => {
    state.heroIndex = (state.heroIndex + 1) % slides.length;
    updateHeroInPlace();
  });
  slider.querySelectorAll('[data-hero-dot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.heroIndex = Number(btn.getAttribute('data-hero-dot')) || 0;
      updateHeroInPlace();
    });
  });
}

// Home View
function renderHomeView() {
  const offlineIds = getOfflineIds();
  const allGenres = getAllGenres();
  const filtered = getFilteredMovies();
  const filterActive = hasActiveFilter();
  const categoryShelves = getCategoryShelves();

  return `
    ${renderHeroHtml()}

    <!-- Brand Tagline Bar -->
    <div class="tagline-bar">
      <div class="container-xl tagline-bar-inner">
        <p class="tagline-copy">
          <span class="tagline-brand">blackbull.live</span>
          <span aria-hidden="true" style="margin:0 0.5rem;color:#475569;">·</span>
          <span class="tagline-highlight">Stream Beyond Limits</span>
          <span aria-hidden="true" style="margin:0 0.5rem;color:#475569;">·</span>
          <span class="tagline-muted">4K Cinema, Anywhere</span>
        </p>
        <span class="tagline-specs">HDR10+ · Dolby Atmos · Multi-CDN</span>
      </div>
    </div>

    <!-- Workspace Toolbar: Movie Search + Categories/Genres Toggle + Server & Resolution -->
    <section class="workspace-toolbar">
      <div class="container-xl toolbar-inner">
        <form id="home-discover-form" class="discover-form">
          <div class="discover-input-wrap">
            <span style="position:absolute;left:0.875rem;top:50%;transform:translateY(-50%);color:#94a3b8;display:flex;pointer-events:none;">
              ${ICONS.search}
            </span>
            <input
              id="home-discover-input"
              type="text"
              value="${escapeHtml(state.moodQuery)}"
              placeholder="Search movies by title, director, actor, or mood..."
              aria-label="Search movies"
              class="discover-input"
            />
            ${
              state.moodQuery
                ? `<button type="button" id="home-clear-search" class="search-clear-btn" aria-label="Clear search">${ICONS.x}</button>`
                : ''
            }
          </div>
          <button type="submit" class="btn-match" ${state.discovering ? 'disabled' : ''}>
            <span style="color:#00a8e1;display:flex;">${ICONS.sparkles}</span>
            <span>${state.discovering ? 'Finding...' : 'Match'}</span>
          </button>
          <button type="button" id="toggle-genre-panel" class="btn-panel-toggle ${state.showGenrePanel ? 'is-active' : ''}">
            Categories &amp; Genres
          </button>
        </form>

        <div class="server-res-controls">
          <div class="select-pill-box">
            <span style="color:#00a8e1;display:flex;">${ICONS.server}</span>
            <label for="bar-server">Server:</label>
            <select id="bar-server">
              ${state.servers
                .map(
                  (srv) => `
                    <option value="${escapeHtml(srv.id)}" ${srv.id === state.selectedServerId ? 'selected' : ''}>
                      ${escapeHtml(srv.name)} (${srv.latencyMs}ms)
                    </option>
                  `,
                )
                .join('')}
            </select>
          </div>

          <div class="select-pill-box">
            <span style="color:#e50914;display:flex;">${ICONS.sliders}</span>
            <label for="bar-res">Regulation:</label>
            <select id="bar-res">
              ${state.resolutions
                .map(
                  (r) => `
                    <option value="${escapeHtml(r.id)}" ${r.id === state.selectedResolution ? 'selected' : ''}>
                      ${escapeHtml(r.shortLabel)}
                    </option>
                  `,
                )
                .join('')}
            </select>
          </div>
        </div>
      </div>

      ${
        state.showGenrePanel
          ? `
            <div class="genre-panel">
              <div class="container-xl genre-panel-inner">
                <div class="filter-row-top">
                  <div class="filter-chip-group">
                    <span class="filter-group-label">Categories</span>
                    ${CATEGORIES.map(
                      (cat) => `
                        <button type="button" data-select-category="${escapeHtml(cat.id)}" class="filter-tab-btn ${state.selectedCategory === cat.id ? 'is-active-blue' : ''}">
                          ${escapeHtml(cat.label)}
                        </button>
                      `,
                    ).join('')}
                  </div>
                  ${
                    filterActive
                      ? `<button type="button" id="reset-filters-btn" class="reset-filter-btn">Reset Filters</button>`
                      : ''
                  }
                </div>

                <div class="filter-scroll-group cinema-scroll">
                  <span class="filter-group-label">Genres</span>
                  ${allGenres
                    .map(
                      (g) => `
                        <button type="button" data-select-genre="${escapeHtml(g)}" class="filter-tab-btn ${state.selectedGenre === g ? 'is-active-crimson' : ''}">
                          ${escapeHtml(g)}
                        </button>
                      `,
                    )
                    .join('')}
                </div>
              </div>
            </div>
          `
          : ''
      }
    </section>

    <!-- Commercial Ad Segment Bar Host -->
    <div id="commercial-ad-host"></div>

    <!-- Filtered / Smart Match Results -->
    ${
      state.discoverResult || filterActive
        ? `
          <section class="container-xl" style="padding-top:2rem;">
            <div class="shelf-header">
              <div>
                <h2 class="shelf-title">${state.discoverResult ? 'Smart Match Results' : 'Filtered Movies'}</h2>
                <p class="shelf-subtitle">${
                  state.discoverResult
                    ? escapeHtml(state.discoverResult.explanation)
                    : `Showing ${filtered.length} of ${state.movies.length} titles`
                }</p>
              </div>
              <button type="button" id="clear-filtered-btn" class="shelf-action-link">Clear All</button>
            </div>
            ${
              (state.discoverResult ? state.discoverResult.movies : filtered).length === 0
                ? `<div class="empty-card" style="padding:2rem;color:#94a3b8;font-size:0.875rem;">No titles match those filters. Try another category, genre, or search term.</div>`
                : `<div class="shelf-row cinema-scroll">${(state.discoverResult ? state.discoverResult.movies : filtered).map((m) => renderMovieCardHtml(m)).join('')}</div>`
            }
          </section>
        `
        : ''
    }

    <!-- 2-Column Home Layout: Recommendation Shelves + Sticky Right-Side Ad Taskbar -->
    <div class="container-xl home-grid">
      <div class="home-main-col">
        ${state.recommendationRows
          .map((row) => {
            const rowMovies = state.offlineModeActive
              ? row.movies.filter((m) => offlineIds.has(m.id))
              : row.movies;
            if (rowMovies.length === 0) return '';
            return `
              <section>
                <div class="shelf-header">
                  <div>
                    <h2 class="shelf-title">${escapeHtml(row.title)}</h2>
                    <p class="shelf-subtitle">${escapeHtml(row.subtitle)}</p>
                  </div>
                  <button type="button" class="shelf-action-link" data-nav="browse">View All</button>
                </div>
                <div class="shelf-row cinema-scroll">
                  ${rowMovies
                    .map((m) =>
                      renderMovieCardHtml(m, {
                        matchPercent: m.matchPercent,
                        matchReason: m.matchReason,
                      }),
                    )
                    .join('')}
                </div>
              </section>
            `;
          })
          .join('')}

        <!-- Category-Wise Movie Shelves -->
        <div class="category-shelves-divider">
          <div class="shelf-header" style="margin-bottom:2rem;">
            <div>
              <h2 class="shelf-title" style="font-size:1.625rem;">Browse by Category</h2>
              <p class="shelf-subtitle">Curated genre shelves ready for 4K iStream playback or offline download</p>
            </div>
            <button type="button" class="shelf-action-link" style="color:#00a8e1;" data-nav="browse">
              Explore Full Catalog
            </button>
          </div>

          <div style="display:flex;flex-direction:column;gap:3rem;">
            ${categoryShelves
              .map(
                (shelf) => `
                  <section>
                    <div class="shelf-header">
                      <div>
                        <h3 class="shelf-title" style="font-size:1.25rem;">
                          ${escapeHtml(shelf.title)}
                          <span class="font-mono tabular-nums" style="margin-left:0.375rem;font-size:0.75rem;font-weight:400;color:#64748b;">
                            (${shelf.movies.length})
                          </span>
                        </h3>
                        <p class="shelf-subtitle">${escapeHtml(shelf.subtitle)}</p>
                      </div>
                      <button type="button" class="shelf-action-link" data-jump-genre="${escapeHtml(shelf.genreKey)}">
                        See ${escapeHtml(shelf.genreKey)}
                      </button>
                    </div>
                    <div class="shelf-row cinema-scroll">
                      ${shelf.movies.map((m) => renderMovieCardHtml(m)).join('')}
                    </div>
                  </section>
                `,
              )
              .join('')}
          </div>
        </div>
      </div>

      <!-- Sticky Right-Side Frequent Animated Ad Taskbar -->
      <div id="right-ad-taskbar-host"></div>
    </div>
  `;
}

// Catalog View
function renderBrowseView() {
  const allGenres = getAllGenres();
  const filtered = getFilteredMovies();

  return `
    <section class="container-xl view-section">
      <div class="view-header">
        <div>
          <h1 class="view-title">Full Cinema Catalog</h1>
          <p class="view-subtitle">Search by title, filter by category or genre, and launch iStream playback.</p>
        </div>

        <div style="position:relative;width:100%;max-width:20rem;">
          <span style="position:absolute;left:0.875rem;top:50%;transform:translateY(-50%);color:#94a3b8;display:flex;pointer-events:none;">
            ${ICONS.search}
          </span>
          <input
            id="catalog-search-input"
            type="text"
            value="${escapeHtml(state.moodQuery)}"
            placeholder="Search catalog..."
            aria-label="Search catalog movies"
            class="discover-input"
          />
          ${
            state.moodQuery
              ? `<button type="button" id="catalog-clear-search" class="search-clear-btn" aria-label="Clear catalog search">${ICONS.x}</button>`
              : ''
          }
        </div>
      </div>

      <div style="margin-bottom:2rem;display:flex;flex-direction:column;gap:0.75rem;border-radius:0.75rem;border:1px solid var(--border-subtle);background:#0c0f16;padding:1rem;">
        <div class="filter-chip-group">
          <span class="filter-group-label">Categories</span>
          ${CATEGORIES.map(
            (cat) => `
              <button type="button" data-select-category="${escapeHtml(cat.id)}" class="filter-tab-btn ${state.selectedCategory === cat.id ? 'is-active-blue' : ''}">
                ${escapeHtml(cat.label)}
              </button>
            `,
          ).join('')}
        </div>

        <div class="filter-scroll-group cinema-scroll">
          <span class="filter-group-label">Genres</span>
          ${allGenres
            .map(
              (g) => `
                <button type="button" data-select-genre="${escapeHtml(g)}" class="filter-tab-btn ${state.selectedGenre === g ? 'is-active-crimson' : ''}">
                  ${escapeHtml(g)}
                </button>
              `,
            )
            .join('')}
        </div>
      </div>

      ${
        filtered.length === 0
          ? `<div class="empty-card"><p style="font-size:0.875rem;color:#cbd5e1;">No matching titles available in the current view.</p></div>`
          : `<div class="catalog-grid">${filtered.map((m) => renderMovieCardHtml(m)).join('')}</div>`
      }
    </section>
  `;
}

// Watchlist View
function renderWatchlistView() {
  const watchlistMovies = state.user
    ? state.movies.filter((m) => state.user.watchlist.includes(m.id))
    : [];

  return `
    <section class="container-xl view-section">
      <div class="view-header">
        <div>
          <h1 class="view-title">My Watchlist</h1>
          <p class="view-subtitle">Your personal queue synced across all linked blackbull.live devices.</p>
        </div>
      </div>

      ${
        !state.user
          ? `
            <div class="empty-card">
              <h2 style="font-size:1.25rem;font-weight:600;color:#fff;">Sign in to access your personalized watchlist</h2>
              <p style="margin:0.5rem auto 0;max-width:28rem;font-size:0.75rem;color:#94a3b8;">
                Save movies, track playback progress, and sync your queue between web, mobile, and TV.
              </p>
              <button type="button" id="watchlist-signin-btn" class="btn-primary" style="margin-top:1.5rem;">Sign In or Register</button>
            </div>
          `
          : watchlistMovies.length === 0
            ? `
              <div class="empty-card">
                <h2 style="font-size:1.25rem;font-weight:600;color:#fff;">Your watchlist is empty</h2>
                <p style="margin-top:0.5rem;font-size:0.75rem;color:#94a3b8;">
                  Add films from the catalog to keep them ready to stream or download.
                </p>
                <button type="button" class="btn-primary btn-sm" style="margin-top:1.25rem;" data-nav="browse">Explore Catalog</button>
              </div>
            `
            : `<div class="catalog-grid">${watchlistMovies.map((m) => renderMovieCardHtml(m)).join('')}</div>`
      }
    </section>
  `;
}

// Downloads & Cross-Platform Sync View
function renderDownloadsView() {
  const activePlan = state.plans.find((p) => p.id === (state.user?.planId || 'standard')) || state.plans[0];
  const totalStorageGb = state.cachedPackages.reduce((acc, item) => acc + Number(item.sizeGb || 0), 0);
  const progressList = state.user ? Object.values(state.user.watchProgress || {}) : [];
  progressList.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const resumeMovieId = progressList[0]?.movieId || state.movies[0]?.id || 'obsidian-protocol';

  return `
    <section class="container-xl view-section">
      <div class="view-header">
        <div>
          <h1 class="view-title">Offline Downloads &amp; Device Sync</h1>
          <p class="view-subtitle">
            Store films locally in encrypted browser cache for flight or commute playback, and keep timestamps synchronized across your TV, desktop, and phone.
          </p>
        </div>

        <button type="button" id="toggle-offline-mode-btn" class="btn-ghost btn-sm" style="${
          state.offlineModeActive ? 'border-color:#00a8e1;background:rgba(0,168,225,0.15);' : ''
        }">
          <span style="color:#00a8e1;display:flex;">${ICONS.wifiOff}</span>
          <span>${state.offlineModeActive ? 'Offline Mode: Active' : 'Simulate Offline Mode'}</span>
        </button>
      </div>

      <div class="metrics-grid-3">
        <div class="metric-box">
          <p style="font-size:0.75rem;color:#94a3b8;">Cached Titles</p>
          <p class="metric-value tabular-nums">
            ${state.cachedPackages.length}
            <span style="font-size:0.875rem;font-weight:400;color:#94a3b8;">
              / ${activePlan?.maxOfflineDownloads == null ? 'Unlimited' : activePlan.maxOfflineDownloads} slots
            </span>
          </p>
        </div>
        <div class="metric-box">
          <p style="font-size:0.75rem;color:#94a3b8;">Local IndexedDB Footprint</p>
          <p class="metric-value tabular-nums">${totalStorageGb.toFixed(1)} GB</p>
        </div>
        <div class="metric-box">
          <p style="font-size:0.75rem;color:#94a3b8;">Synced Cross-Platform Screens</p>
          <p class="metric-value tabular-nums">
            ${state.user ? state.user.syncedDevices.length : 0}
            <span style="font-size:0.875rem;font-weight:400;color:#94a3b8;">
              ${state.user ? 'active devices' : 'Sign in to sync'}
            </span>
          </p>
        </div>
      </div>

      <div style="margin-bottom:3rem;">
        <h2 style="margin-bottom:1rem;font-size:1.25rem;font-weight:600;color:#fff;">Downloaded Library</h2>
        ${
          state.cachedPackages.length === 0
            ? `
              <div class="empty-card">
                <span style="color:#64748b;display:inline-flex;">${ICONS.hardDrive}</span>
                <h3 style="margin-top:0.75rem;font-size:1.125rem;font-weight:600;color:#fff;">No offline films cached yet</h3>
                <p style="margin:0.25rem auto 0;max-width:28rem;font-size:0.75rem;color:#94a3b8;">
                  Open any film in the catalog and click Download to store it locally for uninterrupted playback without an internet connection.
                </p>
                <button type="button" class="btn-primary btn-sm" style="margin-top:1.25rem;" data-nav="browse">Browse Catalog</button>
              </div>
            `
            : `
              <div style="display:grid;gap:1.25rem;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));">
                ${state.cachedPackages
                  .map(
                    (pkg) => `
                      <div style="display:flex;flex-direction:column;overflow:hidden;border-radius:0.75rem;border:1px solid var(--border-subtle);background:var(--bg-surface);">
                        <div style="position:relative;height:11rem;width:100%;overflow:hidden;">
                          ${renderMovieArtworkHtml(pkg.movie, 'backdrop')}
                          <div style="position:absolute;inset:0;background:linear-gradient(0deg,#11151e,transparent);"></div>
                        </div>
                        <div style="display:flex;flex:1;flex-direction:column;justify-content:space-between;padding:1rem;">
                          <div>
                            <h3 style="font-size:1rem;font-weight:700;color:#fff;">${escapeHtml(pkg.movie.title)}</h3>
                            <p class="font-mono" style="margin-top:0.25rem;font-size:0.75rem;color:#94a3b8;">
                              ${escapeHtml(pkg.resolution)} · ${Number(pkg.sizeGb).toFixed(1)} GB · Cached ${escapeHtml(new Date(pkg.cachedAt).toLocaleDateString())}
                            </p>
                          </div>
                          <div style="margin-top:1rem;display:flex;align-items:center;gap:0.5rem;">
                            <button type="button" class="btn-blue" style="flex:1;" data-play-movie="${escapeHtml(pkg.movieId)}">
                              ${ICONS.play}
                              <span>Play Offline</span>
                            </button>
                            <button type="button" class="icon-square-btn" data-remove-offline="${escapeHtml(pkg.movieId)}" aria-label="Remove ${escapeHtml(pkg.movie.title)} from offline cache">
                              ${ICONS.trash}
                            </button>
                          </div>
                        </div>
                      </div>
                    `,
                  )
                  .join('')}
              </div>
            `
        }
      </div>

      <div>
        <h2 style="margin-bottom:1rem;font-size:1.25rem;font-weight:600;color:#fff;">Cross-Platform Device Sync</h2>
        ${
          !state.user
            ? `
              <div class="footer-ad-card" style="padding:1.5rem;background:var(--bg-surface);">
                <div>
                  <h3 style="font-size:1rem;font-weight:600;color:#fff;">Sign in to link your devices</h3>
                  <p style="margin-top:0.25rem;font-size:0.75rem;color:#94a3b8;">
                    Your playback position, server provider choice, and watchlist stay synchronized across Web, iOS, Android, and Smart TV.
                  </p>
                </div>
                <button type="button" id="downloads-signin-btn" class="btn-primary btn-sm">Sign In or Register</button>
              </div>
            `
            : `
              <div class="plans-grid">
                ${state.user.syncedDevices
                  .map((dev) => {
                    const icon =
                      dev.platform === 'Smart TV'
                        ? ICONS.tv
                        : dev.platform === 'iOS' || dev.platform === 'Android'
                          ? ICONS.smartphone
                          : ICONS.laptop;
                    const currentTitle = state.moviesById.get(dev.currentMovieId)?.title;
                    return `
                      <div style="display:flex;flex-direction:column;justify-content:space-between;border-radius:0.75rem;border:1px solid var(--border-subtle);background:var(--bg-surface);padding:1.25rem;">
                        <div style="display:flex;align-items:flex-start;gap:0.75rem;">
                          <div style="display:flex;align-items:center;justify-content:center;width:2.5rem;height:2.5rem;border-radius:0.5rem;background:rgba(0,168,225,0.15);color:#00a8e1;flex-shrink:0;">
                            ${icon}
                          </div>
                          <div>
                            <h3 style="font-size:0.875rem;font-weight:600;color:#fff;">${escapeHtml(dev.name)}</h3>
                            <p style="margin-top:0.125rem;font-size:0.75rem;color:#94a3b8;">
                              ${escapeHtml(dev.platform)} · Last synced ${escapeHtml(new Date(dev.lastActiveAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}
                            </p>
                            ${
                              currentTitle
                                ? `<p style="margin-top:0.375rem;font-size:0.75rem;color:#cbd5e1;">Queued: <strong style="color:#fff;">${escapeHtml(currentTitle)}</strong></p>`
                                : ''
                            }
                          </div>
                        </div>
                        <button type="button" class="btn-ghost btn-sm" style="margin-top:1rem;width:100%;" data-handoff-device="${escapeHtml(dev.id)}" data-handoff-movie="${escapeHtml(resumeMovieId)}">
                          <span style="color:#00a8e1;display:flex;">${ICONS.refresh}</span>
                          <span>Push Current Queue</span>
                        </button>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            `
        }
      </div>
    </section>
  `;
}

// Subscription Plans View
function renderPlansView() {
  const invoices = state.user?.invoices || [];

  return `
    <section class="container-xl view-section">
      <div class="view-header">
        <div>
          <h1 class="view-title">Subscription Tiers &amp; Access Plans</h1>
          <p class="view-subtitle">
            Unlock 4K Ultra HD regulation, multi-device simultaneous streams, and expanded offline travel storage on blackbull.live.
          </p>
        </div>

        <div class="billing-toggle">
          <button type="button" data-billing-cycle="monthly" class="billing-toggle-btn ${state.billingCycle === 'monthly' ? 'is-monthly' : ''}">
            Monthly Billing
          </button>
          <button type="button" data-billing-cycle="annual" class="billing-toggle-btn ${state.billingCycle === 'annual' ? 'is-annual' : ''}">
            Annual (Save 20%)
          </button>
        </div>
      </div>

      ${
        state.recentInvoice
          ? `
            <div style="margin-bottom:2rem;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;border-radius:0.75rem;border:1px solid rgba(0,168,225,0.4);background:rgba(0,168,225,0.1);padding:1rem 1.25rem;font-size:0.875rem;">
              <div style="display:flex;align-items:center;gap:0.75rem;">
                <span style="color:#00a8e1;display:flex;">${ICONS.receipt}</span>
                <div>
                  <p style="font-weight:600;color:#fff;">
                    Subscribed to ${escapeHtml(state.recentInvoice.planName)} (${escapeHtml(state.recentInvoice.billingCycle)})
                  </p>
                  <p class="font-mono" style="font-size:0.75rem;color:#cbd5e1;">
                    Invoice ${escapeHtml(state.recentInvoice.id)} · ${escapeHtml(state.recentInvoice.cardBrand)} •••• ${escapeHtml(state.recentInvoice.cardLast4)} · $${Number(state.recentInvoice.amountUsd).toFixed(2)}
                  </p>
                </div>
              </div>
              <button type="button" id="dismiss-invoice-btn" style="border:none;background:transparent;font-size:0.75rem;font-weight:500;color:#cbd5e1;">
                Dismiss
              </button>
            </div>
          `
          : ''
      }

      <div class="plans-grid">
        ${state.plans
          .map((plan) => {
            const isCurrent = state.user?.planId === plan.id;
            const isPro = plan.id === 'pro';
            const price = state.billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
            return `
              <div class="plan-card ${isCurrent ? 'is-current' : isPro ? 'is-pro' : ''}">
                <div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                    <h2 style="font-size:1.25rem;font-weight:700;color:#fff;">${escapeHtml(plan.name)}</h2>
                    ${
                      isCurrent
                        ? `<span class="font-mono" style="font-size:0.75rem;font-weight:600;color:#00a8e1;">Active Plan</span>`
                        : ''
                    }
                  </div>
                  <p style="margin-top:0.25rem;font-size:0.75rem;color:#94a3b8;">${escapeHtml(plan.tagline)}</p>

                  <div style="margin-top:1.25rem;display:flex;align-items:baseline;gap:0.375rem;border-bottom:1px solid var(--border-subtle);padding-bottom:1.25rem;">
                    <span class="tabular-nums" style="font-family:var(--font-display);font-size:1.875rem;font-weight:700;color:#fff;">
                      $${price.toFixed(2)}
                    </span>
                    <span style="font-size:0.75rem;color:#94a3b8;">
                      / ${state.billingCycle === 'annual' ? 'year' : 'month'}
                    </span>
                  </div>

                  <dl style="margin:1.25rem 0 0;display:flex;flex-direction:column;gap:0.625rem;font-size:0.75rem;">
                    <div style="display:flex;justify-content:space-between;">
                      <dt style="color:#94a3b8;">Max Resolution</dt>
                      <dd class="font-mono" style="margin:0;font-weight:500;color:#fff;">${escapeHtml(plan.maxResolutionLabel)}</dd>
                    </div>
                    <div style="display:flex;justify-content:space-between;">
                      <dt style="color:#94a3b8;">Simultaneous Streams</dt>
                      <dd class="font-mono tabular-nums" style="margin:0;font-weight:500;color:#fff;">${plan.simultaneousStreams} screen${plan.simultaneousStreams > 1 ? 's' : ''}</dd>
                    </div>
                    <div style="display:flex;justify-content:space-between;">
                      <dt style="color:#94a3b8;">Offline Downloads</dt>
                      <dd class="font-mono tabular-nums" style="margin:0;font-weight:500;color:#fff;">${plan.maxOfflineDownloads == null ? 'Unlimited' : `${plan.maxOfflineDownloads} titles`}</dd>
                    </div>
                    <div style="display:flex;justify-content:space-between;">
                      <dt style="color:#94a3b8;">Audio Engine</dt>
                      <dd style="margin:0;font-weight:500;color:#fff;">${escapeHtml(plan.audioSpec)}</dd>
                    </div>
                  </dl>

                  <ul style="list-style:none;margin:1.25rem 0 0;padding:1.25rem 0 0;border-top:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:0.5rem;font-size:0.75rem;color:#cbd5e1;">
                    ${plan.features
                      .map(
                        (feat) => `
                          <li style="display:flex;align-items:flex-start;gap:0.5rem;">
                            <span style="color:#00a8e1;flex-shrink:0;display:flex;margin-top:0.125rem;">${ICONS.check}</span>
                            <span>${escapeHtml(feat)}</span>
                          </li>
                        `,
                      )
                      .join('')}
                  </ul>
                </div>

                <button type="button" data-select-plan="${escapeHtml(plan.id)}" class="${
                  isCurrent ? 'btn-blue' : isPro ? 'btn-primary' : 'btn-ghost'
                }" style="margin-top:1.75rem;width:100%;">
                  ${
                    isCurrent
                      ? 'Renew / Switch Billing'
                      : state.user
                        ? `Switch to ${escapeHtml(plan.name)}`
                        : `Select ${escapeHtml(plan.name)}`
                  }
                </button>
              </div>
            `;
          })
          .join('')}
      </div>

      ${
        state.user && invoices.length > 0
          ? `
            <div style="margin-top:3rem;border-radius:1rem;border:1px solid var(--border-subtle);background:var(--bg-surface);padding:1.5rem;">
              <h3 style="font-size:1.125rem;font-weight:600;color:#fff;">Billing Invoices</h3>
              <div style="margin-top:1rem;overflow-x:auto;">
                <table class="invoice-table">
                  <thead>
                    <tr>
                      <th>Invoice ID</th>
                      <th>Plan</th>
                      <th>Payment Method</th>
                      <th>Date</th>
                      <th style="text-align:right;">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${invoices
                      .map(
                        (inv) => `
                          <tr>
                            <td class="font-mono">${escapeHtml(inv.id)}</td>
                            <td>${escapeHtml(inv.planName)} (${escapeHtml(inv.billingCycle)})</td>
                            <td class="font-mono">${escapeHtml(inv.cardBrand)} •••• ${escapeHtml(inv.cardLast4)}</td>
                            <td class="font-mono" style="color:#94a3b8;">${escapeHtml(new Date(inv.createdAt).toLocaleDateString())}</td>
                            <td class="font-mono tabular-nums" style="text-align:right;font-weight:600;color:#fff;">$${Number(inv.amountUsd).toFixed(2)}</td>
                          </tr>
                        `,
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `
          : ''
      }
    </section>
  `;
}

// Main View Dispatcher
function renderMain() {
  syncHeaderAndSearch();
  adManager.unmountHomeAds();

  if (!dom.mainContent) return;

  if (state.loadingCatalog) {
    dom.mainContent.innerHTML = `
      <div class="container-xl" style="padding-top:3rem;padding-bottom:3rem;">
        <div style="height:440px;border-radius:1rem;background:var(--bg-surface);"></div>
      </div>
    `;
    return;
  }

  if (state.loadError) {
    dom.mainContent.innerHTML = `
      <div class="container-xl" style="padding:5rem 1rem;text-align:center;">
        <h1 style="font-size:1.5rem;font-weight:700;color:#fff;">Unable to reach catalog</h1>
        <p style="margin-top:0.5rem;font-size:0.875rem;color:#94a3b8;">${escapeHtml(state.loadError)}</p>
      </div>
    `;
    return;
  }

  if (state.activeSection === 'home') {
    dom.mainContent.innerHTML = renderHomeView();
    wireArtworkFallbacks(dom.mainContent, state.moviesById);
    bindHeroEvents();
    const commHost = document.getElementById('commercial-ad-host');
    const sideHost = document.getElementById('right-ad-taskbar-host');
    adManager.mountHomeAds(commHost, sideHost);
  } else if (state.activeSection === 'browse') {
    dom.mainContent.innerHTML = renderBrowseView();
    wireArtworkFallbacks(dom.mainContent, state.moviesById);
  } else if (state.activeSection === 'watchlist') {
    dom.mainContent.innerHTML = renderWatchlistView();
    wireArtworkFallbacks(dom.mainContent, state.moviesById);
  } else if (state.activeSection === 'downloads') {
    dom.mainContent.innerHTML = renderDownloadsView();
    wireArtworkFallbacks(dom.mainContent, state.moviesById);
  } else if (state.activeSection === 'plans') {
    dom.mainContent.innerHTML = renderPlansView();
  }

  bindMainViewEvents();
}

// Bind View-Specific & Shared Action Handlers
function bindMainViewEvents() {
  if (!dom.mainContent) return;

  dom.mainContent.querySelectorAll('[data-open-detail]').forEach((el) => {
    el.addEventListener('click', () => {
      const m = state.moviesById.get(el.getAttribute('data-open-detail'));
      if (m) openMovieDetailModal(m);
    });
  });

  dom.mainContent.querySelectorAll('[data-play-movie]').forEach((el) => {
    el.addEventListener('click', () => {
      const m = state.moviesById.get(el.getAttribute('data-play-movie'));
      if (m) startStream(m);
    });
  });

  dom.mainContent.querySelectorAll('[data-toggle-watchlist]').forEach((el) => {
    el.addEventListener('click', () => {
      const movieId = el.getAttribute('data-toggle-watchlist');
      if (movieId) void toggleWatchlist(movieId);
    });
  });

  dom.mainContent.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => {
      navigate(el.getAttribute('data-nav'));
    });
  });

  dom.mainContent.querySelectorAll('[data-jump-genre]').forEach((el) => {
    el.addEventListener('click', () => {
      state.selectedGenre = el.getAttribute('data-jump-genre') || 'All';
      navigate('browse');
    });
  });

  dom.mainContent.querySelectorAll('[data-select-category]').forEach((el) => {
    el.addEventListener('click', () => {
      state.selectedCategory = el.getAttribute('data-select-category') || 'all';
      renderMain();
    });
  });

  dom.mainContent.querySelectorAll('[data-select-genre]').forEach((el) => {
    el.addEventListener('click', () => {
      state.selectedGenre = el.getAttribute('data-select-genre') || 'All';
      renderMain();
    });
  });

  dom.mainContent.querySelector('#toggle-genre-panel')?.addEventListener('click', () => {
    state.showGenrePanel = !state.showGenrePanel;
    renderMain();
  });

  const resetAll = () => {
    state.selectedCategory = 'all';
    state.selectedGenre = 'All';
    state.moodQuery = '';
    state.discoverResult = null;
    renderMain();
  };

  dom.mainContent.querySelector('#reset-filters-btn')?.addEventListener('click', resetAll);
  dom.mainContent.querySelector('#clear-filtered-btn')?.addEventListener('click', resetAll);

  // Home discover search
  const homeForm = dom.mainContent.querySelector('#home-discover-form');
  const homeInput = dom.mainContent.querySelector('#home-discover-input');
  homeInput?.addEventListener('input', (e) => {
    state.moodQuery = e.target.value;
    if (!state.moodQuery.trim()) state.discoverResult = null;
    syncHeaderAndSearch();
  });
  dom.mainContent.querySelector('#home-clear-search')?.addEventListener('click', () => {
    state.moodQuery = '';
    state.discoverResult = null;
    renderMain();
  });
  homeForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    void runMoodDiscover();
  });

  // Catalog search
  const catalogInput = dom.mainContent.querySelector('#catalog-search-input');
  catalogInput?.addEventListener('input', (e) => {
    state.moodQuery = e.target.value;
    renderMain();
    const restored = dom.mainContent.querySelector('#catalog-search-input');
    if (restored) {
      restored.focus();
      restored.setSelectionRange(restored.value.length, restored.value.length);
    }
  });
  dom.mainContent.querySelector('#catalog-clear-search')?.addEventListener('click', () => {
    state.moodQuery = '';
    renderMain();
  });

  // Server & Regulation selectors
  dom.mainContent.querySelector('#bar-server')?.addEventListener('change', (e) => {
    void updatePreferences({ preferredServerId: e.target.value });
  });
  dom.mainContent.querySelector('#bar-res')?.addEventListener('change', (e) => {
    void updatePreferences({ preferredResolution: e.target.value });
  });

  // Watchlist / Downloads auth triggers
  dom.mainContent.querySelector('#watchlist-signin-btn')?.addEventListener('click', openAuthModal);
  dom.mainContent.querySelector('#downloads-signin-btn')?.addEventListener('click', openAuthModal);

  // Downloads actions
  dom.mainContent.querySelector('#toggle-offline-mode-btn')?.addEventListener('click', () => {
    state.offlineModeActive = !state.offlineModeActive;
    renderMain();
  });

  dom.mainContent.querySelectorAll('[data-remove-offline]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-remove-offline');
      if (id) void removeOffline(id);
    });
  });

  dom.mainContent.querySelectorAll('[data-handoff-device]').forEach((el) => {
    el.addEventListener('click', () => {
      const devId = el.getAttribute('data-handoff-device');
      const movieId = el.getAttribute('data-handoff-movie');
      if (devId && movieId) void handoffDevice(devId, movieId);
    });
  });

  // Plans & Billing actions
  dom.mainContent.querySelectorAll('[data-billing-cycle]').forEach((el) => {
    el.addEventListener('click', () => {
      state.billingCycle = el.getAttribute('data-billing-cycle') || 'monthly';
      renderMain();
    });
  });
  dom.mainContent.querySelector('#dismiss-invoice-btn')?.addEventListener('click', () => {
    state.recentInvoice = null;
    renderMain();
  });
  dom.mainContent.querySelectorAll('[data-select-plan]').forEach((el) => {
    el.addEventListener('click', () => {
      const plan = state.plans.find((p) => p.id === el.getAttribute('data-select-plan'));
      if (!plan) return;
      if (!state.user) {
        openAuthModal();
        return;
      }
      notify(`Payments are disabled in this frontend demo — ${plan.name} cannot be purchased yet.`);
    });
  });
}

// Modals & Drawers
function closeModal() {
  if (dom.modalRoot) dom.modalRoot.innerHTML = '';
}

function openAuthModal() {
  if (!dom.modalRoot) return;
  let mode = 'login';

  const render = (errorMsg = '') => {
    dom.modalRoot.innerHTML = `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Account authentication">
        <div class="modal-card">
          <button type="button" id="auth-close-btn" class="icon-square-btn" style="position:absolute;top:1rem;right:1rem;" aria-label="Close sign in dialog">
            ${ICONS.x}
          </button>

          <div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:1.5rem;">
            <img src="/assets/aistudio/IMG_4475_04a0b0a3.png" alt="blackbull.live" referrerpolicy="no-referrer" style="width:2.5rem;height:2.5rem;object-fit:contain;mix-blend-mode:screen;" />
            <div>
              <h2 style="font-size:1.25rem;font-weight:700;color:#fff;">
                ${mode === 'login' ? 'Sign in to blackbull.live' : 'Create your blackbull.live account'}
              </h2>
              <p style="font-size:0.75rem;color:#94a3b8;">
                Sync watchlists, offline downloads, and 4K playback across devices
              </p>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.25rem;border-radius:0.5rem;border:1px solid var(--border-subtle);background:var(--bg-canvas);padding:0.25rem;margin-bottom:1.25rem;">
            <button type="button" data-auth-mode="login" style="border:none;border-radius:0.375rem;padding:0.5rem;font-size:0.75rem;font-weight:600;background:${mode === 'login' ? '#1b202c' : 'transparent'};color:${mode === 'login' ? '#fff' : '#94a3b8'};">
              Sign In
            </button>
            <button type="button" data-auth-mode="register" style="border:none;border-radius:0.375rem;padding:0.5rem;font-size:0.75rem;font-weight:600;background:${mode === 'register' ? '#1b202c' : 'transparent'};color:${mode === 'register' ? '#fff' : '#94a3b8'};">
              Register
            </button>
          </div>

          <form id="auth-form">
            ${
              mode === 'register'
                ? `
                  <div class="form-field">
                    <label for="auth-name" class="form-label">Full Name</label>
                    <input id="auth-name" type="text" required minlength="2" placeholder="Jordan Blake" class="form-input" />
                  </div>
                `
                : ''
            }
            <div class="form-field">
              <label for="auth-email" class="form-label">Email Address</label>
              <input id="auth-email" type="email" required placeholder="you@domain.com" class="form-input" />
            </div>
            <div class="form-field">
              <label for="auth-password" class="form-label">Password</label>
              <input id="auth-password" type="password" required minlength="8" placeholder="Minimum 8 characters" class="form-input" />
            </div>
            ${errorMsg ? `<p class="error-box">${escapeHtml(errorMsg)}</p>` : ''}
            <button type="submit" id="auth-submit-btn" class="btn-primary" style="width:100%;">
              ${mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    `;

    dom.modalRoot.querySelector('#auth-close-btn')?.addEventListener('click', closeModal);
    dom.modalRoot.querySelectorAll('[data-auth-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.getAttribute('data-auth-mode') || 'login';
        render('');
      });
    });

    dom.modalRoot.querySelector('#auth-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = dom.modalRoot.querySelector('#auth-submit-btn');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Authenticating...';
      }
      const email = dom.modalRoot.querySelector('#auth-email')?.value || '';
      const password = dom.modalRoot.querySelector('#auth-password')?.value || '';
      const name = dom.modalRoot.querySelector('#auth-name')?.value || '';

      try {
        const res =
          mode === 'register'
            ? await api.register({
                name,
                email,
                password,
                deviceName: navigator.platform || 'Web Browser',
              })
            : await api.login({ email, password });

        setAuthToken(res.token);
        state.user = res.user;
        state.selectedServerId = res.user.preferredServerId;
        state.selectedResolution = res.user.preferredResolution;
        closeModal();
        notify(`Signed in as ${res.user.name}`);
        await refreshRecommendations();
        renderMain();
      } catch (err) {
        render(err instanceof Error ? err.message : 'Authentication failed.');
      }
    });
  };

  render();
}

function openAccountDrawer() {
  if (!dom.modalRoot || !state.user) return;
  const plan = state.plans.find((p) => p.id === state.user.planId) || state.plans[0];

  dom.modalRoot.innerHTML = `
    <div class="drawer-backdrop" role="dialog" aria-modal="true" aria-label="Account settings">
      <div class="drawer-panel">
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border-subtle);padding-bottom:1rem;">
            <div style="display:flex;align-items:center;gap:0.75rem;">
              <img src="/assets/aistudio/IMG_4475_04a0b0a3.png" alt="blackbull.live" referrerpolicy="no-referrer" style="width:2.25rem;height:2.25rem;object-fit:contain;mix-blend-mode:screen;" />
              <div>
                <h2 style="font-size:1.125rem;font-weight:700;color:#fff;">${escapeHtml(state.user.name)}</h2>
                <p style="font-size:0.75rem;color:#94a3b8;">${escapeHtml(state.user.email)}</p>
              </div>
            </div>
            <button type="button" id="drawer-close-btn" class="icon-square-btn" aria-label="Close account panel">
              ${ICONS.x}
            </button>
          </div>

          <div style="margin-top:1.5rem;border-radius:0.75rem;border:1px solid var(--border-subtle);background:var(--bg-canvas);padding:1rem;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span style="font-size:0.75rem;color:#94a3b8;">Membership Tier</span>
              <span class="font-mono" style="font-size:0.75rem;font-weight:600;color:#00a8e1;">${escapeHtml(plan.name)}</span>
            </div>
            <p style="margin-top:0.375rem;font-size:0.75rem;color:#94a3b8;">
              ${escapeHtml(plan.maxResolutionLabel)} · ${plan.simultaneousStreams} screens · ${
                plan.maxOfflineDownloads == null
                  ? 'Unlimited offline downloads'
                  : `${plan.maxOfflineDownloads} offline slots`
              }
            </p>
            <button type="button" id="drawer-manage-plan" class="btn-ghost btn-sm" style="margin-top:0.75rem;width:100%;">
              Manage Subscription Plan
            </button>
          </div>

          <div class="form-field" style="margin-top:1.5rem;">
            <label for="account-server" class="form-label" style="display:flex;align-items:center;gap:0.5rem;">
              <span style="color:#00a8e1;display:flex;">${ICONS.server}</span>
              <span>Default Streaming Server Provider</span>
            </label>
            <select id="account-server" class="form-select" style="font-size:0.75rem;">
              ${state.servers
                .map(
                  (srv) => `
                    <option value="${escapeHtml(srv.id)}" ${srv.id === state.user.preferredServerId ? 'selected' : ''}>
                      ${escapeHtml(srv.name)} — ${escapeHtml(srv.region)} (${srv.latencyMs}ms)
                    </option>
                  `,
                )
                .join('')}
            </select>
          </div>

          <div class="form-field">
            <label for="account-resolution" class="form-label" style="display:flex;align-items:center;gap:0.5rem;">
              <span style="color:#e50914;display:flex;">${ICONS.sliders}</span>
              <span>Default Resolution Regulation</span>
            </label>
            <select id="account-resolution" class="form-select" style="font-size:0.75rem;">
              ${state.resolutions
                .map(
                  (r) => `
                    <option value="${escapeHtml(r.id)}" ${r.id === state.user.preferredResolution ? 'selected' : ''}>
                      ${escapeHtml(r.label)}
                    </option>
                  `,
                )
                .join('')}
            </select>
          </div>
        </div>

        <button type="button" id="drawer-logout-btn" class="btn-ghost btn-sm" style="width:100%;">
          ${ICONS.logout}
          <span>Reset Demo Data</span>
        </button>
      </div>
    </div>
  `;

  dom.modalRoot.querySelector('#drawer-close-btn')?.addEventListener('click', closeModal);
  dom.modalRoot.querySelector('#drawer-manage-plan')?.addEventListener('click', () => {
    closeModal();
    navigate('plans');
  });
  dom.modalRoot.querySelector('#account-server')?.addEventListener('change', (e) => {
    void updatePreferences({ preferredServerId: e.target.value });
  });
  dom.modalRoot.querySelector('#account-resolution')?.addEventListener('change', (e) => {
    void updatePreferences({ preferredResolution: e.target.value });
  });
  dom.modalRoot.querySelector('#drawer-logout-btn')?.addEventListener('click', async () => {
    try {
      await api.logout();
    } catch {
      // Ignore logout failures
    }
    setAuthToken(null);
    state.user = resetDemoUser();
    closeModal();
    notify('Demo data reset');
    await refreshRecommendations();
    renderMain();
  });
}

function openMovieDetailModal(movie) {
  if (!dom.modalRoot) return;
  let chosenServer = state.selectedServerId;
  let chosenRes = state.selectedResolution;

  const render = () => {
    const inWatchlist = state.user?.watchlist?.includes(movie.id) || false;
    const isLiked = state.user?.likedMovieIds?.includes(movie.id) || false;
    const isCached = getOfflineIds().has(movie.id);
    const progress = state.user?.watchProgress?.[movie.id];

    dom.modalRoot.innerHTML = `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="${escapeHtml(movie.title)}">
        <div class="modal-card modal-card-wide">
          <button type="button" id="detail-close-btn" class="circle-icon-btn" style="position:absolute;top:1rem;right:1rem;z-index:20;width:2.5rem;height:2.5rem;background:rgba(0,0,0,0.72);" aria-label="Close details">
            ${ICONS.x}
          </button>

          <div style="position:relative;height:18rem;width:100%;overflow:hidden;">
            ${renderMovieArtworkHtml(movie, 'backdrop')}
            <div style="position:absolute;inset:0;background:linear-gradient(0deg,#11151e 0%,rgba(17,21,30,0.4) 55%,transparent 100%);"></div>
            <div style="position:absolute;bottom:1.25rem;left:1.5rem;right:1.5rem;">
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;margin-bottom:0.5rem;font-size:0.75rem;color:#cbd5e1;">
                ${movie.isOriginal ? '<span style="font-weight:600;color:#e50914;">blackbull.live Original</span><span aria-hidden="true">·</span>' : ''}
                <span>${escapeHtml(movie.year)}</span>
                <span aria-hidden="true">·</span>
                <span>${escapeHtml(movie.durationLabel)}</span>
                <span aria-hidden="true">·</span>
                <span>${escapeHtml(movie.maturityRating)}</span>
                <span aria-hidden="true">·</span>
                <span style="color:#00a8e1;">${escapeHtml(movie.maxQuality)}</span>
                <span aria-hidden="true">·</span>
                <span>${escapeHtml(movie.audioFormat)}</span>
              </div>
              <h2 style="font-size:1.75rem;font-weight:700;color:#fff;">${escapeHtml(movie.title)}</h2>
            </div>
          </div>

          <div style="padding:1.5rem;display:flex;flex-direction:column;gap:1.25rem;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.75rem;">
              <button type="button" id="detail-play-btn" class="btn-primary">
                ${ICONS.play}
                <span>${progress && progress.currentTimeSec > 10 ? 'Resume Stream' : 'Play via iStream'}</span>
              </button>

              <button type="button" id="detail-watchlist-btn" class="btn-ghost btn-sm" style="${inWatchlist ? 'border-color:#00a8e1;background:rgba(0,168,225,0.15);' : ''}">
                ${inWatchlist ? `<span style="color:#00a8e1;display:flex;">${ICONS.check}</span>` : ICONS.plus}
                <span>${inWatchlist ? 'In My List' : 'Add to List'}</span>
              </button>

              <button type="button" id="detail-like-btn" class="btn-ghost btn-sm" style="${isLiked ? 'border-color:#e50914;background:rgba(229,9,20,0.15);' : ''}">
                ${ICONS.thumbsUp}
                <span>${isLiked ? 'Liked' : 'Like'}</span>
              </button>

              ${
                isCached
                  ? `
                    <button type="button" id="detail-remove-offline-btn" class="btn-ghost btn-sm">
                      ${ICONS.trash}
                      <span>Remove Offline</span>
                    </button>
                  `
                  : `
                    <button type="button" id="detail-download-btn" class="btn-ghost btn-sm">
                      ${ICONS.download}
                      <span>Download (${movie.downloadSizeGb} GB)</span>
                    </button>
                  `
              }
            </div>

            <p style="font-size:0.875rem;line-height:1.6;color:#cbd5e1;">${escapeHtml(movie.synopsis)}</p>

            <div style="display:grid;gap:0.75rem;border-top:1px solid var(--border-subtle);border-bottom:1px solid var(--border-subtle);padding:1rem 0;font-size:0.75rem;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));">
              <div>
                <span style="display:block;color:#64748b;">Director</span>
                <span style="display:block;margin-top:0.125rem;font-weight:500;color:#e2e8f0;">${escapeHtml(movie.director)}</span>
              </div>
              <div>
                <span style="display:block;color:#64748b;">Cast</span>
                <span style="display:block;margin-top:0.125rem;font-weight:500;color:#e2e8f0;">${escapeHtml(movie.cast.join(', '))}</span>
              </div>
              <div>
                <span style="display:block;color:#64748b;">Genres &amp; Score</span>
                <span style="display:block;margin-top:0.125rem;font-weight:500;color:#e2e8f0;">${escapeHtml(movie.genres.join(' · '))} · IMDb ${escapeHtml(movie.imdbScore)}</span>
              </div>
            </div>

            <div style="display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));">
              <div>
                <label for="detail-server" class="form-label" style="display:flex;align-items:center;gap:0.375rem;">
                  <span style="color:#00a8e1;display:flex;">${ICONS.server}</span>
                  <span>Server Provider</span>
                </label>
                <select id="detail-server" class="form-select" style="font-size:0.75rem;">
                  ${state.servers
                    .map(
                      (s) => `
                        <option value="${escapeHtml(s.id)}" ${s.id === chosenServer ? 'selected' : ''}>
                          ${escapeHtml(s.name)} — ${escapeHtml(s.region)} (${s.latencyMs}ms)
                        </option>
                      `,
                    )
                    .join('')}
                </select>
              </div>
              <div>
                <label for="detail-res" class="form-label">Resolution Regulation</label>
                <select id="detail-res" class="form-select" style="font-size:0.75rem;">
                  ${state.resolutions
                    .map(
                      (r) => `
                        <option value="${escapeHtml(r.id)}" ${r.id === chosenRes ? 'selected' : ''}>
                          ${escapeHtml(r.label)} — ${escapeHtml(r.bitrateMbps)}
                        </option>
                      `,
                    )
                    .join('')}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    wireArtworkFallbacks(dom.modalRoot, state.moviesById);
    dom.modalRoot.querySelector('#detail-close-btn')?.addEventListener('click', closeModal);
    dom.modalRoot.querySelector('#detail-server')?.addEventListener('change', (e) => {
      chosenServer = e.target.value;
    });
    dom.modalRoot.querySelector('#detail-res')?.addEventListener('change', (e) => {
      chosenRes = e.target.value;
    });
    dom.modalRoot.querySelector('#detail-play-btn')?.addEventListener('click', () => {
      closeModal();
      startStream(movie, chosenServer, chosenRes);
    });
    dom.modalRoot.querySelector('#detail-watchlist-btn')?.addEventListener('click', async () => {
      await toggleWatchlist(movie.id);
      if (state.user) render();
    });
    dom.modalRoot.querySelector('#detail-like-btn')?.addEventListener('click', async () => {
      await toggleLike(movie.id);
      if (state.user) render();
    });
    dom.modalRoot.querySelector('#detail-download-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Caching...';
      await downloadOffline(movie, chosenRes);
      if (state.user) render();
    });
    dom.modalRoot.querySelector('#detail-remove-offline-btn')?.addEventListener('click', async () => {
      await removeOffline(movie.id);
      render();
    });
  };

  render();
}

function openCheckoutModal(plan) {
  if (!dom.modalRoot || !state.user) return;
  const price = state.billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;

  const render = (errorMsg = '') => {
    dom.modalRoot.innerHTML = `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Subscription checkout">
        <div class="modal-card">
          <button type="button" id="checkout-close-btn" class="icon-square-btn" style="position:absolute;top:1rem;right:1rem;" aria-label="Close checkout">
            ${ICONS.x}
          </button>

          <div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:1.25rem;">
            <div style="display:flex;align-items:center;justify-content:center;width:2.5rem;height:2.5rem;border-radius:0.5rem;background:rgba(229,9,20,0.15);color:#e50914;">
              ${ICONS.creditCard}
            </div>
            <div>
              <h3 style="font-size:1.125rem;font-weight:700;color:#fff;">${escapeHtml(plan.name)} Checkout</h3>
              <p class="font-mono tabular-nums" style="font-size:0.75rem;color:#94a3b8;">
                $${price.toFixed(2)} / ${state.billingCycle === 'annual' ? 'year' : 'month'}
              </p>
            </div>
          </div>

          <form id="checkout-form">
            <div class="form-field">
              <label for="card-name" class="form-label">Cardholder Name</label>
              <input id="card-name" type="text" required value="${escapeHtml(state.user.name)}" class="form-input" />
            </div>
            <div class="form-field">
              <label for="card-number" class="form-label">Card Number</label>
              <input id="card-number" type="text" inputmode="numeric" required placeholder="4242 4242 4242 4242" class="form-input font-mono" />
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
              <div class="form-field">
                <label for="card-exp" class="form-label">Expiry (MM/YY)</label>
                <input id="card-exp" type="text" required placeholder="09/29" class="form-input font-mono" />
              </div>
              <div class="form-field">
                <label for="card-cvc" class="form-label">CVC</label>
                <input id="card-cvc" type="password" inputmode="numeric" required maxlength="4" placeholder="123" class="form-input font-mono" />
              </div>
            </div>

            ${errorMsg ? `<p class="error-box">${escapeHtml(errorMsg)}</p>` : ''}

            <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:1rem;font-size:0.6875rem;color:#94a3b8;">
              <span style="color:#00a8e1;display:flex;">${ICONS.lock}</span>
              <span>Tokenized payment verification — card numbers are never stored on disk.</span>
            </div>

            <button type="submit" id="checkout-submit-btn" class="btn-primary" style="width:100%;">
              Pay &amp; Activate ${escapeHtml(plan.name)}
            </button>
          </form>
        </div>
      </div>
    `;

    dom.modalRoot.querySelector('#checkout-close-btn')?.addEventListener('click', closeModal);
    dom.modalRoot.querySelector('#checkout-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const rawCard = dom.modalRoot.querySelector('#card-number')?.value || '';
      const expiry = dom.modalRoot.querySelector('#card-exp')?.value?.trim() || '';
      const cvc = dom.modalRoot.querySelector('#card-cvc')?.value?.trim() || '';
      const digits = rawCard.replace(/\D/g, '');

      if (digits.length < 13 || digits.length > 19) {
        render('Please enter a valid 13–19 digit card number.');
        return;
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
        render('Expiry must be formatted as MM/YY.');
        return;
      }
      if (!/^\d{3,4}$/.test(cvc)) {
        render('Security code must be 3 or 4 digits.');
        return;
      }

      const btn = dom.modalRoot.querySelector('#checkout-submit-btn');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Authorizing Payment...';
      }

      try {
        const last4 = digits.slice(-4);
        const brand = detectCardBrand(digits);
        const tokenSuffix = Math.random().toString(36).slice(2, 12);
        const paymentToken = `tok_bb_${brand.toLowerCase()}_${tokenSuffix}`;

        const res = await api.checkoutSubscription({
          planId: plan.id,
          billingCycle: state.billingCycle,
          cardBrand: brand,
          cardLast4: last4,
          paymentToken,
        });

        state.user = res.user;
        state.selectedResolution = res.user.preferredResolution;
        state.recentInvoice = res.invoice;
        closeModal();
        notify(`Plan updated to ${res.user.planId.toUpperCase()}`);
        renderMain();
      } catch (err) {
        render(err instanceof Error ? err.message : 'Checkout failed.');
      }
    });
  };

  render();
}

// Core App Actions
async function refreshRecommendations() {
  try {
    const rec = await api.getRecommendations();
    state.recommendationRows = rec.rows;
  } catch {
    // Ignore when offline
  }
}

async function runMoodDiscover() {
  if (!state.moodQuery.trim()) {
    state.discoverResult = null;
    renderMain();
    return;
  }
  state.discovering = true;
  renderMain();
  try {
    const res = await api.discoverByMood(state.moodQuery);
    state.discoverResult = res;
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Search failed.');
  } finally {
    state.discovering = false;
    renderMain();
  }
}

async function toggleWatchlist(movieId) {
  if (!state.user) {
    openAuthModal();
    return;
  }
  try {
    const res = await api.toggleWatchlist(movieId);
    state.user = res.user;
    const added = res.user.watchlist.includes(movieId);
    notify(added ? 'Added to My List' : 'Removed from My List');
    await refreshRecommendations();
    renderMain();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Unable to update My List.');
  }
}

async function toggleLike(movieId) {
  if (!state.user) {
    openAuthModal();
    return;
  }
  try {
    const res = await api.toggleLike(movieId);
    state.user = res.user;
    await refreshRecommendations();
    renderMain();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Unable to save rating.');
  }
}

async function downloadOffline(movie, resolution) {
  if (!state.user) {
    openAuthModal();
    return;
  }
  try {
    const res = await api.registerDownload(movie.id, resolution);
    const entry = res.user.offlineDownloads.find((d) => d.movieId === movie.id);
    await saveOfflineMoviePackage({
      movieId: movie.id,
      movie,
      resolution,
      sizeGb: entry?.sizeGb ?? movie.downloadSizeGb,
      cachedAt: new Date().toISOString(),
    });
    state.cachedPackages = await listOfflineMoviePackages();
    state.user = res.user;
    notify(`${movie.title} saved for offline playback`);
    renderMain();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Download limit reached.');
  }
}

async function removeOffline(movieId) {
  try {
    await deleteOfflineMoviePackage(movieId);
    state.cachedPackages = await listOfflineMoviePackages();
    if (state.user) {
      const res = await api.removeDownload(movieId);
      state.user = res.user;
    }
    notify('Removed from offline storage');
    renderMain();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Unable to remove download.');
  }
}

async function syncProgress(payload) {
  if (!state.user) return;
  try {
    const res = await api.syncProgress({
      ...payload,
      lastDevice: navigator.platform || 'Web Browser',
    });
    state.user = res.user;
  } catch {
    // Silent sync tolerance
  }
}

async function handoffDevice(deviceId, movieId) {
  if (!state.user) return;
  try {
    const res = await api.handoffDevice(deviceId, movieId);
    state.user = res.user;
    notify('Queue synced across your devices');
    if (state.activeSection === 'downloads') renderMain();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Device handoff failed.');
  }
}

async function updatePreferences(payload) {
  if (payload.preferredServerId) state.selectedServerId = payload.preferredServerId;
  if (payload.preferredResolution) state.selectedResolution = payload.preferredResolution;
  if (!state.user) return;
  try {
    const res = await api.updatePreferences(payload);
    state.user = res.user;
    notify('Streaming preferences updated');
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Failed to save preferences.');
  }
}

function startStream(movie, serverOverride, resOverride) {
  const offlineIds = getOfflineIds();
  if (state.offlineModeActive && !offlineIds.has(movie.id)) {
    notify('Offline Mode is active. Download this title first or exit Offline Mode.');
    return;
  }
  const existing = state.user?.watchProgress?.[movie.id];
  const startSec = existing && !existing.completed ? existing.currentTimeSec : 0;

  openIStreamPlayer({
    rootEl: dom.playerRoot,
    movie,
    servers: state.servers,
    resolutions: state.resolutions,
    user: state.user,
    initialServerId: serverOverride || state.selectedServerId,
    initialResolution: resOverride || state.selectedResolution,
    initialTimeSec: startSec,
    isOfflineCached: offlineIds.has(movie.id),
    offlineModeActive: state.offlineModeActive,
    onClose: () => {
      renderMain();
    },
    onSyncProgress: syncProgress,
    onHandoffDevice: handoffDevice,
    onRequestUpgrade: () => navigate('plans'),
    onDownloadOffline: downloadOffline,
  });
}

// Global Static Header & Footer Event Bindings
function bindChromeEvents() {
  document.querySelectorAll('#site-header [data-nav], #site-footer [data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigate(btn.getAttribute('data-nav'));
    });
  });

  document.querySelectorAll('[data-footer-genre]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedGenre = btn.getAttribute('data-footer-genre') || 'All';
      navigate('browse');
    });
  });

  dom.headerAuthBtn?.addEventListener('click', () => {
    if (state.user) openAccountDrawer();
    else notify('Accounts are disabled in this frontend demo build.');
  });

  const handleTopInput = (val) => {
    state.moodQuery = val;
    if (!val.trim()) state.discoverResult = null;
    syncHeaderAndSearch();
    if (state.activeSection === 'home' || state.activeSection === 'browse') {
      renderMain();
    }
  };

  dom.topSearchInput?.addEventListener('input', (e) => handleTopInput(e.target.value));
  dom.mobileSearchInput?.addEventListener('input', (e) => handleTopInput(e.target.value));

  const clearTopSearch = () => {
    state.moodQuery = '';
    state.discoverResult = null;
    syncHeaderAndSearch();
    renderMain();
  };
  dom.topSearchClear?.addEventListener('click', clearTopSearch);
  dom.mobileSearchClear?.addEventListener('click', clearTopSearch);

  const submitTopSearch = (e) => {
    e.preventDefault();
    if (state.activeSection !== 'home' && state.activeSection !== 'browse') {
      state.activeSection = 'browse';
    }
    void runMoodDiscover();
  };
  dom.topSearchForm?.addEventListener('submit', submitTopSearch);
  dom.mobileSearchForm?.addEventListener('submit', submitTopSearch);

  dom.footerRequestForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const movieTitle = dom.footerRequestMovie?.value?.trim() || '';
    const email = dom.footerRequestEmail?.value?.trim() || '';
    const feedbackEl = dom.footerRequestFeedback;
    const submitBtn = dom.footerRequestSubmit;

    const showFeedback = (msg, isSuccess) => {
      if (!feedbackEl) return;
      feedbackEl.textContent = msg;
      feedbackEl.classList.remove('is-hidden', 'is-success', 'is-error');
      feedbackEl.classList.add(isSuccess ? 'is-success' : 'is-error');
    };

    if (movieTitle.length < 2) {
      showFeedback('Please enter a movie name (at least 2 characters).', false);
      dom.footerRequestMovie?.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFeedback('Please enter a valid email address.', false);
      dom.footerRequestEmail?.focus();
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';
    }

    try {
      const res = await api.submitMovieRequest({ movieTitle, email });
      if (dom.footerRequestMovie) dom.footerRequestMovie.value = '';
      showFeedback(
        `Request ${res.request.id} saved for "${res.request.movieTitle}" — updates will be sent to ${res.request.email}.`,
        true,
      );
      notify(`Movie request submitted: ${res.request.movieTitle}`);
    } catch (err) {
      showFeedback(
        err instanceof Error ? err.message : 'Unable to submit movie request right now.',
        false,
      );
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Request Movie';
      }
    }
  });
}

// Bootstrap Application
async function bootstrap() {
  initPreloader();
  bindChromeEvents();
  adManager.mountFooterAd(dom.footerAdRoot);

  // Frontend-only demo build: a local demo profile enables watchlist,
  // likes, downloads, and sync UI without a backend or real accounts.
  state.user = loadDemoUser();

  // Hero 6s auto-advance timer
  window.setInterval(() => {
    if (state.activeSection !== 'home' || state.heroPaused || state.loadingCatalog) return;
    const slides = getHeroSlides();
    if (slides.length > 1) {
      state.heroIndex = (state.heroIndex + 1) % slides.length;
      updateHeroInPlace();
    }
  }, 6000);

  renderMain();

  try {
    const [catalogData, recData, offlineData] = await Promise.all([
      api.getCatalog(),
      api.getRecommendations(),
      listOfflineMoviePackages(),
    ]);
    state.movies = catalogData.movies;
    state.moviesById = new Map(catalogData.movies.map((m) => [m.id, m]));
    state.servers = catalogData.servers;
    state.resolutions = catalogData.resolutions;
    state.plans = catalogData.plans;
    state.recommendationRows = recData.rows;
    state.cachedPackages = offlineData;
  } catch (err) {
    state.loadError = err instanceof Error ? err.message : 'Unable to load catalog.';
  } finally {
    state.loadingCatalog = false;
    renderMain();
  }
}

bootstrap();
