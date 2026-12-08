import { escapeHtml } from './utils.js';

function renderMotifShapes(motif, accent) {
  const safeAccent = escapeHtml(accent);
  if (motif === 'eclipse') {
    return `
      <circle cx="120" cy="128" r="56" fill="none" stroke="${safeAccent}" stroke-width="1.5" opacity="0.65"></circle>
      <circle cx="120" cy="128" r="42" fill="#080A0F"></circle>
      <ellipse cx="120" cy="128" rx="86" ry="18" fill="none" stroke="#F4F6FA" stroke-width="0.9" opacity="0.35" transform="rotate(-18 120 128)"></ellipse>
    `;
  }
  if (motif === 'prism') {
    return `
      <polygon points="120,46 196,210 44,210" fill="none" stroke="${safeAccent}" stroke-width="1.4" opacity="0.7"></polygon>
      <polygon points="120,76 174,196 66,196" fill="none" stroke="#F4F6FA" stroke-width="0.8" opacity="0.35"></polygon>
      <line x1="20" y1="150" x2="220" y2="112" stroke="${safeAccent}" stroke-width="1" opacity="0.5"></line>
    `;
  }
  if (motif === 'grid') {
    return `
      <path d="M0 180 H240 M0 210 H240 M0 245 H240 M40 160 L0 320 M90 160 L55 320 M150 160 L185 320 M200 160 L240 320" stroke="${safeAccent}" stroke-width="0.9" opacity="0.45"></path>
      <rect x="88" y="68" width="64" height="92" fill="none" stroke="#F4F6FA" stroke-width="1" opacity="0.35"></rect>
    `;
  }
  if (motif === 'wave') {
    return `
      <path d="M0 140 Q60 100 120 140 T240 140" fill="none" stroke="${safeAccent}" stroke-width="1.5" opacity="0.65"></path>
      <path d="M0 162 Q60 122 120 162 T240 162" fill="none" stroke="#F4F6FA" stroke-width="0.9" opacity="0.4"></path>
      <path d="M0 184 Q60 144 120 184 T240 184" fill="none" stroke="${safeAccent}" stroke-width="0.8" opacity="0.3"></path>
    `;
  }
  if (motif === 'tower') {
    return `
      <line x1="80" y1="40" x2="80" y2="250" stroke="#F4F6FA" stroke-width="1" opacity="0.35"></line>
      <line x1="160" y1="40" x2="160" y2="250" stroke="#F4F6FA" stroke-width="1" opacity="0.35"></line>
      <rect x="96" y="72" width="48" height="148" fill="none" stroke="${safeAccent}" stroke-width="1.5" opacity="0.7"></rect>
    `;
  }
  return `
    <circle cx="120" cy="130" r="64" fill="none" stroke="#F4F6FA" stroke-width="0.8" opacity="0.3"></circle>
    <circle cx="120" cy="130" r="38" fill="none" stroke="${safeAccent}" stroke-width="1.5" opacity="0.7"></circle>
    <line x1="24" y1="130" x2="216" y2="130" stroke="${safeAccent}" stroke-width="0.9" opacity="0.45"></line>
  `;
}

export function renderFallbackPosterHtml(movie) {
  const { bgFrom, bgTo, accent, motif } = movie.posterPalette;
  const gradId = `glow-${escapeHtml(movie.id)}-${Math.random().toString(36).slice(2, 6)}`;
  return `
    <div class="artwork-svg-card" style="background: linear-gradient(155deg, ${escapeHtml(bgFrom)} 0%, ${escapeHtml(bgTo)} 100%);">
      <svg viewBox="0 0 240 320" class="artwork-svg-motif" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="${gradId}" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stop-color="${escapeHtml(accent)}" stop-opacity="0.45"></stop>
            <stop offset="100%" stop-color="${escapeHtml(accent)}" stop-opacity="0"></stop>
          </radialGradient>
        </defs>
        <rect width="240" height="320" fill="url(#${gradId})"></rect>
        ${renderMotifShapes(motif, accent)}
      </svg>
      <div class="artwork-svg-top">
        <span>${escapeHtml(movie.director)}</span>
        <span class="font-mono">${escapeHtml(movie.year)}</span>
      </div>
      <div class="artwork-svg-bottom">
        <div class="artwork-svg-accent-line" style="background-color: ${escapeHtml(accent)};"></div>
        <p class="artwork-svg-title">${escapeHtml(movie.title)}</p>
        <p class="artwork-svg-genres">${escapeHtml(movie.genres.slice(0, 2).join(' · '))}</p>
      </div>
    </div>
  `;
}

export function renderMovieArtworkHtml(movie, variant = 'poster') {
  const src = variant === 'backdrop' ? movie.backdropUrl || movie.posterUrl : movie.posterUrl;
  if (src) {
    return `
      <div class="artwork-slot" data-fallback-movie="${escapeHtml(movie.id)}" style="width:100%;height:100%;">
        <img
          src="${escapeHtml(src)}"
          alt="${escapeHtml(movie.title)} (${escapeHtml(movie.year)})"
          referrerpolicy="no-referrer"
          class="movie-artwork-img"
          data-artwork-img="${escapeHtml(movie.id)}"
        />
      </div>
    `;
  }
  return renderFallbackPosterHtml(movie);
}

export function wireArtworkFallbacks(rootEl, moviesById) {
  if (!rootEl) return;
  const imgs = rootEl.querySelectorAll('img[data-artwork-img]');
  imgs.forEach((img) => {
    img.addEventListener(
      'error',
      () => {
        const movieId = img.getAttribute('data-artwork-img');
        const movie = moviesById.get(movieId);
        const slot = img.closest('.artwork-slot');
        if (movie && slot) {
          slot.innerHTML = renderFallbackPosterHtml(movie);
        }
      },
      { once: true },
    );
  });
}
