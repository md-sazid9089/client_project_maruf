import { ICONS, escapeHtml } from './utils.js';

const COMMERCIAL_SPOTS = [
  {
    id: 'spot-1',
    advertiser: 'Veloce Mobility',
    headline: 'Veloce GT-R Electric — Silent Torque at 320 km/h',
    subline: 'Reserve your autumn track preview across 18 European & North American showrooms.',
    ctaLabel: 'Explore Model',
    accentColor: '#E50914',
    secondaryColor: '#00A8E1',
    durationLabel: '0:15',
  },
  {
    id: 'spot-2',
    advertiser: 'Sennheiser Acoustic Lab',
    headline: 'Atmos Reference Bar — Mastered for Home Cinema',
    subline: '11-driver directional array tuned for 4K HDR streaming rooms.',
    ctaLabel: 'View Specs',
    accentColor: '#00A8E1',
    secondaryColor: '#38BDF8',
    durationLabel: '0:12',
  },
  {
    id: 'spot-3',
    advertiser: 'blackbull.live Studio Pass',
    headline: 'Gift 12 Months of 4K Ultra HD Cinema',
    subline: 'Instant digital voucher with unlimited offline downloads and 4-screen sync.',
    ctaLabel: 'See Plans',
    accentColor: '#E50914',
    secondaryColor: '#F59E0B',
    durationLabel: '0:10',
  },
];

const FREQUENT_SIDE_SPOTS = [
  {
    id: 'rt-1',
    sponsor: 'Veloce GT-R',
    headline: 'Midnight Electric Coupes — Book Track Day',
    cta: 'Explore Specs',
    primary: '#E50914',
    secondary: '#00A8E1',
  },
  {
    id: 'rt-2',
    sponsor: 'Atmos Studio',
    headline: 'Reference Spatial Audio Bar for 4K Rooms',
    cta: 'Shop Studio',
    primary: '#00A8E1',
    secondary: '#38BDF8',
  },
  {
    id: 'rt-3',
    sponsor: 'Apex Horizon Watch',
    headline: 'Titanium Chronograph — Precision Edition',
    cta: 'Discover Drop',
    primary: '#E50914',
    secondary: '#F59E0B',
  },
  {
    id: 'rt-4',
    sponsor: 'blackbull.live Pro',
    headline: 'Go Ad-Free in 4K UHD & Dolby Atmos',
    cta: 'Upgrade Now',
    primary: '#00A8E1',
    secondary: '#E50914',
  },
];

export function createAdManager(onOpenPlans) {
  const state = {
    commercial: {
      collapsed: false,
      spotIndex: 0,
      isPlaying: true,
      muted: true,
      customAd: null,
      showUpload: false,
    },
    side: {
      hidden: false,
      spotIndex: 0,
      isPlaying: true,
      customCreative: null,
      showLoader: false,
    },
    footer: {
      hidden: false,
      isPlaying: true,
      customGif: null,
      showLoader: false,
    },
  };

  let commercialHost = null;
  let sideHost = null;
  let footerHost = null;
  let rafId = 0;

  // Auto-rotate built-in commercial bar spots every 12s
  window.setInterval(() => {
    if (state.commercial.isPlaying && !state.commercial.customAd && !state.commercial.collapsed) {
      state.commercial.spotIndex = (state.commercial.spotIndex + 1) % COMMERCIAL_SPOTS.length;
      renderCommercial();
    }
  }, 12000);

  // Frequent 3.5-second rotation for right-side animated ad taskbar
  window.setInterval(() => {
    if (state.side.isPlaying && !state.side.customCreative && !state.side.hidden) {
      state.side.spotIndex = (state.side.spotIndex + 1) % FREQUENT_SIDE_SPOTS.length;
      renderSide();
    }
  }, 3500);

  function startAnimationLoop() {
    if (rafId) cancelAnimationFrame(rafId);

    const tick = (ts) => {
      // 1. Commercial Ad Bar Canvas
      if (commercialHost && !state.commercial.collapsed && !state.commercial.customAd) {
        const canvas = commercialHost.querySelector('#commercial-ad-canvas');
        if (canvas) {
          const ctx = canvas.getContext('2d');
          const spot = COMMERCIAL_SPOTS[state.commercial.spotIndex];
          if (ctx) {
            const w = canvas.width;
            const h = canvas.height;
            const t = state.commercial.isPlaying ? ts * 0.0012 : 1.4;
            ctx.fillStyle = '#090C13';
            ctx.fillRect(0, 0, w, h);

            const cx = w * (0.28 + 0.44 * ((Math.sin(t * 0.7) + 1) / 2));
            const grad = ctx.createRadialGradient(cx, h * 0.5, 8, cx, h * 0.5, w * 0.52);
            grad.addColorStop(0, `${spot.accentColor}55`);
            grad.addColorStop(0.55, `${spot.secondaryColor}22`);
            grad.addColorStop(1, 'transparent');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = 1;
            for (let i = 0; i < 4; i++) {
              const y = h * (0.22 + i * 0.18) + Math.sin(t + i * 0.9) * 8;
              ctx.beginPath();
              ctx.moveTo(0, y);
              ctx.bezierCurveTo(w * 0.35, y - 14, w * 0.65, y + 14, w, y);
              ctx.stroke();
            }

            const barX = ((t * 110) % (w + 140)) - 70;
            const barGrad = ctx.createLinearGradient(barX - 50, 0, barX + 50, 0);
            barGrad.addColorStop(0, 'transparent');
            barGrad.addColorStop(0.5, `${spot.secondaryColor}66`);
            barGrad.addColorStop(1, 'transparent');
            ctx.fillStyle = barGrad;
            ctx.fillRect(barX - 50, 0, 100, h);
          }
        }
      }

      // 2. Right-Side Frequent Animated Ad Canvas
      if (sideHost && !state.side.hidden && !state.side.customCreative) {
        const canvas = sideHost.querySelector('#side-ad-canvas');
        if (canvas) {
          const ctx = canvas.getContext('2d');
          const spot = FREQUENT_SIDE_SPOTS[state.side.spotIndex];
          if (ctx) {
            const w = canvas.width;
            const h = canvas.height;
            const t = state.side.isPlaying ? ts * 0.0028 : 1.0;

            ctx.fillStyle = '#070A11';
            ctx.fillRect(0, 0, w, h);

            const x1 = w * (0.5 + 0.38 * Math.sin(t * 0.9));
            const y1 = h * (0.5 + 0.3 * Math.cos(t * 1.1));
            const g1 = ctx.createRadialGradient(x1, y1, 6, x1, y1, w * 0.65);
            g1.addColorStop(0, `${spot.primary}66`);
            g1.addColorStop(0.55, `${spot.secondary}26`);
            g1.addColorStop(1, 'transparent');
            ctx.fillStyle = g1;
            ctx.fillRect(0, 0, w, h);

            for (let i = 0; i < 3; i++) {
              const offset = ((t * 90 + i * 110) % (w + 160)) - 80;
              const bar = ctx.createLinearGradient(offset - 30, 0, offset + 30, h);
              bar.addColorStop(0, 'transparent');
              bar.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
              bar.addColorStop(1, 'transparent');
              ctx.fillStyle = bar;
              ctx.fillRect(offset - 30, 0, 60, h);
            }

            const radius = 26 + ((t * 32) % 78);
            ctx.strokeStyle = `${spot.secondary}55`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(w * 0.5, h * 0.48, radius, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      // 3. Footer Ad GIF Taskbar Canvas
      if (footerHost && !state.footer.hidden && !state.footer.customGif) {
        const canvas = footerHost.querySelector('#footer-ad-canvas');
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const w = canvas.width;
            const h = canvas.height;
            const t = state.footer.isPlaying ? ts * 0.0016 : 0.8;

            ctx.fillStyle = '#090D16';
            ctx.fillRect(0, 0, w, h);

            const xShift = ((t * 95) % (w + 180)) - 90;
            const grad = ctx.createRadialGradient(xShift, h * 0.5, 4, xShift, h * 0.5, 130);
            grad.addColorStop(0, 'rgba(229, 9, 20, 0.55)');
            grad.addColorStop(0.55, 'rgba(0, 168, 225, 0.25)');
            grad.addColorStop(1, 'transparent');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, h * 0.5 + Math.sin(t * 2.2) * 8);
            ctx.bezierCurveTo(
              w * 0.35,
              h * 0.25,
              w * 0.65,
              h * 0.75,
              w,
              h * 0.5 + Math.cos(t * 2) * 8,
            );
            ctx.stroke();
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  }

  function parseSafeUrl(raw) {
    try {
      const parsed = new URL(String(raw || '').trim());
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
      const isGif = /\.(gif|webp|apng)(\?.*)?$/i.test(parsed.pathname);
      return { url: parsed.toString(), kind: isGif ? 'gif' : 'video', name: parsed.hostname };
    } catch {
      return null;
    }
  }

  function renderCommercial() {
    if (!commercialHost) return;
    const c = state.commercial;
    const spot = COMMERCIAL_SPOTS[c.spotIndex];

    if (c.collapsed) {
      commercialHost.innerHTML = `
        <div class="container-xl" style="padding-top:1.5rem;">
          <div style="display:flex;align-items:center;justify-content:space-between;border-radius:0.75rem;border:1px solid rgba(255,255,255,0.1);background:#0d111a;padding:0.625rem 1rem;font-size:0.75rem;color:#94a3b8;">
            <span>Commercial Ad Segment Hidden</span>
            <button type="button" data-comm="show" style="border:none;background:transparent;font-weight:600;color:#00a8e1;">
              Show Commercial Segment
            </button>
          </div>
        </div>
      `;
      bindCommercialEvents();
      return;
    }

    commercialHost.innerHTML = `
      <section aria-label="Commercial advertisement segment" class="container-xl commercial-ad-wrap">
        <div class="commercial-card">
          <div class="commercial-grid">
            <div class="commercial-viewport">
              ${
                c.customAd
                  ? c.customAd.kind === 'gif'
                    ? `<img src="${escapeHtml(c.customAd.url)}" alt="Commercial ad: ${escapeHtml(c.customAd.fileName)}" referrerpolicy="no-referrer" class="commercial-media" />`
                    : `<video src="${escapeHtml(c.customAd.url)}" ${c.isPlaying ? 'autoplay' : ''} loop ${c.muted ? 'muted' : ''} playsinline class="commercial-media"></video>`
                  : `
                    <canvas id="commercial-ad-canvas" width="560" height="240" class="commercial-media"></canvas>
                    <div class="commercial-overlay">
                      <div class="commercial-top-meta">
                        <span>${escapeHtml(spot.advertiser)}</span>
                        <span>${escapeHtml(spot.durationLabel)}</span>
                      </div>
                      <div>
                        <img src="/assets/aistudio/IMG_4475_04a0b0a3.png" alt="" aria-hidden="true" style="width:1.5rem;height:1.5rem;object-fit:contain;opacity:0.85;mix-blend-mode:screen;margin-bottom:0.375rem;" />
                        <p style="font-family:var(--font-display);font-size:0.875rem;font-weight:700;color:#fff;">
                          ${escapeHtml(spot.advertiser)} · Motion Spot
                        </p>
                      </div>
                    </div>
                  `
              }

              <div class="commercial-controls">
                <button type="button" data-comm="toggle-play" aria-label="${c.isPlaying ? 'Pause commercial' : 'Play commercial'}" class="icon-square-btn" style="width:2rem;height:2rem;background:rgba(0,0,0,0.72);">
                  ${c.isPlaying ? ICONS.pause : ICONS.play}
                </button>
                ${
                  c.customAd?.kind === 'video'
                    ? `<button type="button" data-comm="toggle-mute" aria-label="${c.muted ? 'Unmute commercial' : 'Mute commercial'}" class="icon-square-btn" style="width:2rem;height:2rem;background:rgba(0,0,0,0.72);">
                        ${c.muted ? ICONS.volumeX : ICONS.volume2}
                      </button>`
                    : ''
                }
              </div>
            </div>

            <div class="commercial-body">
              <div>
                <div class="commercial-header-row">
                  <div class="commercial-kicker">
                    <span class="commercial-kicker-accent">Commercial Segment</span>
                    <span aria-hidden="true">·</span>
                    <span>${
                      c.customAd
                        ? `Loaded ${escapeHtml(c.customAd.kind.toUpperCase())}: ${escapeHtml(c.customAd.fileName)}`
                        : `Spot 0${c.spotIndex + 1} / 0${COMMERCIAL_SPOTS.length}`
                    }</span>
                  </div>

                  <div style="display:flex;align-items:center;gap:0.375rem;">
                    ${
                      !c.customAd
                        ? `
                          <button type="button" data-comm="prev" aria-label="Previous commercial spot" class="icon-square-btn" style="width:2rem;height:2rem;">${ICONS.chevronLeft}</button>
                          <button type="button" data-comm="next" aria-label="Next commercial spot" class="icon-square-btn" style="width:2rem;height:2rem;">${ICONS.chevronRight}</button>
                        `
                        : ''
                    }
                    <button type="button" data-comm="hide" aria-label="Hide commercial segment" class="icon-square-btn" style="width:2rem;height:2rem;">${ICONS.x}</button>
                  </div>
                </div>

                <h3 class="commercial-title">
                  ${c.customAd ? `Commercial Preview — ${escapeHtml(c.customAd.fileName)}` : escapeHtml(spot.headline)}
                </h3>
                <p class="commercial-subline">
                  ${
                    c.customAd
                      ? 'Custom commercial GIF or motion video running in the blackbull.live ad segment bar.'
                      : escapeHtml(spot.subline)
                  }
                </p>
              </div>

              <div class="commercial-actions">
                <button type="button" data-comm="cta" class="btn-primary btn-sm">
                  ${c.customAd ? 'Go Ad-Free with Pro' : escapeHtml(spot.ctaLabel)}
                </button>
                <button type="button" data-comm="toggle-upload" class="btn-ghost btn-sm">
                  ${ICONS.film}
                  <span>Load GIF / Motion Video</span>
                </button>
                ${
                  c.customAd
                    ? `<button type="button" data-comm="restore" class="btn-ghost btn-sm">Restore Default Spot</button>`
                    : ''
                }
                <input id="comm-file-input" type="file" accept="video/mp4,video/webm,image/gif,image/webp" class="is-hidden" />
              </div>

              ${
                c.showUpload
                  ? `
                    <div class="ad-upload-drawer">
                      <button type="button" data-comm="pick-file" class="btn-blue">
                        ${ICONS.upload}
                        <span>Upload GIF / MP4 / WebM</span>
                      </button>
                      <div class="ad-url-row">
                        <input id="comm-url-input" type="url" placeholder="Or paste https:// commercial .gif or .mp4 URL..." class="ad-url-input" />
                        <button type="button" data-comm="apply-url" class="btn-ghost btn-sm">Apply</button>
                      </div>
                    </div>
                  `
                  : ''
              }
            </div>
          </div>
        </div>
      </section>
    `;
    bindCommercialEvents();
  }

  function bindCommercialEvents() {
    if (!commercialHost) return;
    commercialHost.querySelectorAll('[data-comm]').forEach((el) => {
      el.addEventListener('click', () => {
        const action = el.getAttribute('data-comm');
        const c = state.commercial;
        if (action === 'show') c.collapsed = false;
        else if (action === 'hide') c.collapsed = true;
        else if (action === 'toggle-play') c.isPlaying = !c.isPlaying;
        else if (action === 'toggle-mute') c.muted = !c.muted;
        else if (action === 'prev') {
          c.spotIndex = (c.spotIndex - 1 + COMMERCIAL_SPOTS.length) % COMMERCIAL_SPOTS.length;
        } else if (action === 'next') {
          c.spotIndex = (c.spotIndex + 1) % COMMERCIAL_SPOTS.length;
        } else if (action === 'cta') {
          onOpenPlans();
          return;
        } else if (action === 'toggle-upload') {
          c.showUpload = !c.showUpload;
        } else if (action === 'pick-file') {
          commercialHost.querySelector('#comm-file-input')?.click();
          return;
        } else if (action === 'apply-url') {
          const urlVal = commercialHost.querySelector('#comm-url-input')?.value;
          const parsed = parseSafeUrl(urlVal);
          if (parsed) {
            if (c.customAd?.url.startsWith('blob:')) URL.revokeObjectURL(c.customAd.url);
            c.customAd = { url: parsed.url, kind: parsed.kind, fileName: parsed.name };
            c.showUpload = false;
          }
        } else if (action === 'restore') {
          if (c.customAd?.url.startsWith('blob:')) URL.revokeObjectURL(c.customAd.url);
          c.customAd = null;
        }
        renderCommercial();
      });
    });

    const fileInput = commercialHost.querySelector('#comm-file-input');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const c = state.commercial;
        if (c.customAd?.url.startsWith('blob:')) URL.revokeObjectURL(c.customAd.url);
        const isGif =
          file.type === 'image/gif' || file.type === 'image/webp' || /\.gif$/i.test(file.name);
        c.customAd = {
          url: URL.createObjectURL(file),
          kind: isGif ? 'gif' : 'video',
          fileName: file.name,
        };
        c.showUpload = false;
        renderCommercial();
      });
    }
  }

  function renderSide() {
    if (!sideHost) return;
    const s = state.side;
    const spot = FREQUENT_SIDE_SPOTS[s.spotIndex];

    if (s.hidden) {
      sideHost.innerHTML = `
        <aside class="right-ad-taskbar" style="text-align:center;">
          <p style="font-size:0.75rem;color:#94a3b8;">Right Ad Taskbar minimized</p>
          <button type="button" data-side="show" style="margin-top:0.5rem;border:none;background:transparent;font-size:0.75rem;font-weight:600;color:#00a8e1;">
            Restore Side Ad Bar
          </button>
        </aside>
      `;
      bindSideEvents();
      return;
    }

    sideHost.innerHTML = `
      <aside aria-label="Right side frequent animated commercial taskbar" class="right-ad-taskbar">
        <div class="right-ad-header">
          <div style="font-size:0.75rem;color:#94a3b8;">
            <span style="font-weight:600;color:#00a8e1;">Side Ad Taskbar</span>
            <span aria-hidden="true"> · </span>
            <span class="font-mono">${s.customCreative ? 'Custom' : `0${s.spotIndex + 1}/0${FREQUENT_SIDE_SPOTS.length}`}</span>
          </div>
          <div style="display:flex;align-items:center;gap:0.25rem;">
            <button type="button" data-side="toggle-play" aria-label="${s.isPlaying ? 'Pause side ad animation' : 'Play side ad animation'}" class="icon-square-btn" style="width:1.75rem;height:1.75rem;">
              ${s.isPlaying ? ICONS.pause : ICONS.play}
            </button>
            ${
              !s.customCreative
                ? `<button type="button" data-side="next" aria-label="Next commercial spot" class="icon-square-btn" style="width:1.75rem;height:1.75rem;">${ICONS.chevronRight}</button>`
                : ''
            }
            <button type="button" data-side="hide" aria-label="Hide right side ad taskbar" class="icon-square-btn" style="width:1.75rem;height:1.75rem;">
              ${ICONS.x}
            </button>
          </div>
        </div>

        <div class="right-ad-frame">
          ${
            s.customCreative
              ? s.customCreative.kind === 'gif'
                ? `<img src="${escapeHtml(s.customCreative.url)}" alt="Side ad: ${escapeHtml(s.customCreative.name)}" referrerpolicy="no-referrer" class="commercial-media" />`
                : `<video src="${escapeHtml(s.customCreative.url)}" ${s.isPlaying ? 'autoplay' : ''} loop muted playsinline class="commercial-media"></video>`
              : `
                <canvas id="side-ad-canvas" width="360" height="270" class="commercial-media"></canvas>
                <div class="commercial-overlay">
                  <div style="display:flex;align-items:center;justify-content:space-between;">
                    <span class="font-mono" style="font-size:0.625rem;font-weight:600;letter-spacing:0.06em;color:rgba(255,255,255,0.82);text-transform:uppercase;">
                      ${escapeHtml(spot.sponsor)}
                    </span>
                    <img src="/assets/aistudio/IMG_4475_04a0b0a3.png" alt="" aria-hidden="true" class="animate-bull-icon" style="width:1.5rem;height:1.5rem;object-fit:contain;mix-blend-mode:screen;" />
                  </div>
                  <p style="font-family:var(--font-display);font-size:1rem;font-weight:700;line-height:1.3;color:#fff;">
                    ${escapeHtml(spot.headline)}
                  </p>
                </div>
              `
          }
        </div>

        ${
          !s.customCreative
            ? `
              <div class="right-ad-dots">
                ${FREQUENT_SIDE_SPOTS.map(
                  (sp, i) => `
                    <button type="button" data-side-dot="${i}" aria-label="Select side spot ${i + 1}" class="right-ad-dot ${i === s.spotIndex ? 'is-active' : ''}"></button>
                  `,
                ).join('')}
              </div>
            `
            : ''
        }

        <div class="right-ad-actions">
          <button type="button" data-side="cta" class="btn-primary btn-sm" style="width:100%;">
            ${s.customCreative ? 'Go Ad-Free with Pro' : escapeHtml(spot.cta)}
          </button>
          <button type="button" data-side="toggle-loader" class="btn-ghost btn-sm" style="width:100%;">
            ${ICONS.film}
            <span>Load Side GIF / Video</span>
          </button>
        </div>

        ${
          s.showLoader
            ? `
              <div style="margin-top:0.75rem;display:flex;flex-direction:column;gap:0.5rem;border-radius:0.75rem;border:1px solid rgba(255,255,255,0.1);background:#080a0f;padding:0.75rem;">
                <button type="button" data-side="pick-file" class="btn-blue" style="width:100%;">
                  ${ICONS.upload}
                  <span>Upload GIF / MP4</span>
                </button>
                <input id="side-file-input" type="file" accept="video/mp4,video/webm,image/gif,image/webp" class="is-hidden" />
                <div style="display:flex;align-items:center;gap:0.375rem;">
                  <input id="side-url-input" type="url" placeholder="https:// .gif or .mp4" class="ad-url-input" />
                  <button type="button" data-side="apply-url" class="btn-ghost btn-sm">Go</button>
                </div>
                ${
                  s.customCreative
                    ? `<button type="button" data-side="restore" style="border:none;background:transparent;font-size:0.6875rem;color:#94a3b8;text-align:center;">Restore Rotating Ads</button>`
                    : ''
                }
              </div>
            `
            : ''
        }
      </aside>
    `;
    bindSideEvents();
  }

  function bindSideEvents() {
    if (!sideHost) return;
    sideHost.querySelectorAll('[data-side]').forEach((el) => {
      el.addEventListener('click', () => {
        const action = el.getAttribute('data-side');
        const s = state.side;
        if (action === 'show') s.hidden = false;
        else if (action === 'hide') s.hidden = true;
        else if (action === 'toggle-play') s.isPlaying = !s.isPlaying;
        else if (action === 'next') {
          s.spotIndex = (s.spotIndex + 1) % FREQUENT_SIDE_SPOTS.length;
        } else if (action === 'cta') {
          onOpenPlans();
          return;
        } else if (action === 'toggle-loader') {
          s.showLoader = !s.showLoader;
        } else if (action === 'pick-file') {
          sideHost.querySelector('#side-file-input')?.click();
          return;
        } else if (action === 'apply-url') {
          const urlVal = sideHost.querySelector('#side-url-input')?.value;
          const parsed = parseSafeUrl(urlVal);
          if (parsed) {
            if (s.customCreative?.url.startsWith('blob:')) URL.revokeObjectURL(s.customCreative.url);
            s.customCreative = { url: parsed.url, kind: parsed.kind, name: parsed.name };
            s.showLoader = false;
          }
        } else if (action === 'restore') {
          if (s.customCreative?.url.startsWith('blob:')) URL.revokeObjectURL(s.customCreative.url);
          s.customCreative = null;
        }
        renderSide();
      });
    });

    sideHost.querySelectorAll('[data-side-dot]').forEach((el) => {
      el.addEventListener('click', () => {
        state.side.spotIndex = Number(el.getAttribute('data-side-dot')) || 0;
        renderSide();
      });
    });

    const fileInput = sideHost.querySelector('#side-file-input');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const s = state.side;
        if (s.customCreative?.url.startsWith('blob:')) URL.revokeObjectURL(s.customCreative.url);
        const isGif =
          file.type === 'image/gif' || file.type === 'image/webp' || /\.gif$/i.test(file.name);
        s.customCreative = {
          url: URL.createObjectURL(file),
          kind: isGif ? 'gif' : 'video',
          name: file.name,
        };
        s.showLoader = false;
        renderSide();
      });
    }
  }

  function renderFooterAd() {
    if (!footerHost) return;
    const f = state.footer;

    if (f.hidden) {
      footerHost.innerHTML = `
        <div class="container-xl footer-ad-inner">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.75rem;color:#94a3b8;">
            <span>Footer Commercial Ad GIF Taskbar minimized</span>
            <button type="button" data-fad="show" style="border:none;background:transparent;font-weight:600;color:#00a8e1;">
              Restore Ad GIF Taskbar
            </button>
          </div>
        </div>
      `;
      bindFooterEvents();
      return;
    }

    footerHost.innerHTML = `
      <div class="container-xl footer-ad-inner">
        <div style="display:flex;flex-direction:column;gap:0.75rem;">
          <div class="footer-ad-card">
            <div style="display:flex;align-items:center;gap:1rem;">
              <div class="footer-ad-preview">
                ${
                  f.customGif
                    ? `<img src="${escapeHtml(f.customGif.url)}" alt="Ad GIF: ${escapeHtml(f.customGif.name)}" referrerpolicy="no-referrer" class="commercial-media" />`
                    : `
                      <canvas id="footer-ad-canvas" width="240" height="80" class="commercial-media"></canvas>
                      <span class="font-mono" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:0.625rem;font-weight:600;letter-spacing:0.06em;color:rgba(255,255,255,0.9);pointer-events:none;">
                        4K PASS · AD GIF
                      </span>
                    `
                }
              </div>
              <div>
                <div style="display:flex;align-items:center;gap:0.5rem;font-size:0.6875rem;color:#94a3b8;">
                  <span style="font-weight:600;color:#00a8e1;">Footer Ad GIF Taskbar</span>
                  <span aria-hidden="true">·</span>
                  <span>${f.customGif ? escapeHtml(f.customGif.name) : 'Sponsored Commercial Banner'}</span>
                </div>
                <p style="margin-top:0.125rem;font-size:0.8125rem;font-weight:500;color:#fff;">
                  ${
                    f.customGif
                      ? 'Custom commercial GIF running in footer ad taskbar.'
                      : 'Upgrade to Bull Cinema Ultimate for ad-free 4K HDR10+ & 4-screen sync.'
                  }
                </p>
              </div>
            </div>

            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;">
              <button type="button" data-fad="toggle-play" aria-label="${f.isPlaying ? 'Pause footer ad GIF' : 'Play footer ad GIF'}" class="icon-square-btn" style="width:2rem;height:2rem;">
                ${f.isPlaying ? ICONS.pause : ICONS.play}
              </button>
              <button type="button" data-fad="toggle-loader" class="btn-ghost btn-sm">
                ${ICONS.film}
                <span>Load Ad GIF</span>
              </button>
              <button type="button" data-fad="cta" class="btn-primary btn-sm">Go Ad-Free</button>
              <button type="button" data-fad="hide" aria-label="Close footer ad GIF taskbar" class="icon-square-btn" style="width:2rem;height:2rem;">
                ${ICONS.x}
              </button>
            </div>
          </div>

          ${
            f.showLoader
              ? `
                <div class="ad-upload-drawer">
                  <button type="button" data-fad="pick-file" class="btn-blue">
                    ${ICONS.upload}
                    <span>Upload Ad GIF / WebP</span>
                  </button>
                  <input id="footer-file-input" type="file" accept="image/gif,image/webp,image/apng" class="is-hidden" />
                  <div class="ad-url-row">
                    <input id="footer-url-input" type="url" placeholder="Or paste https:// commercial .gif URL..." class="ad-url-input" />
                    <button type="button" data-fad="apply-url" class="btn-ghost btn-sm">Apply</button>
                  </div>
                  ${
                    f.customGif
                      ? `<button type="button" data-fad="restore" style="border:none;background:transparent;font-size:0.75rem;color:#94a3b8;">Reset</button>`
                      : ''
                  }
                </div>
              `
              : ''
          }
        </div>
      </div>
    `;
    bindFooterEvents();
  }

  function bindFooterEvents() {
    if (!footerHost) return;
    footerHost.querySelectorAll('[data-fad]').forEach((el) => {
      el.addEventListener('click', () => {
        const action = el.getAttribute('data-fad');
        const f = state.footer;
        if (action === 'show') f.hidden = false;
        else if (action === 'hide') f.hidden = true;
        else if (action === 'toggle-play') f.isPlaying = !f.isPlaying;
        else if (action === 'toggle-loader') f.showLoader = !f.showLoader;
        else if (action === 'cta') {
          onOpenPlans();
          return;
        } else if (action === 'pick-file') {
          footerHost.querySelector('#footer-file-input')?.click();
          return;
        } else if (action === 'apply-url') {
          const urlVal = footerHost.querySelector('#footer-url-input')?.value;
          const parsed = parseSafeUrl(urlVal);
          if (parsed) {
            if (f.customGif?.url.startsWith('blob:')) URL.revokeObjectURL(f.customGif.url);
            f.customGif = { url: parsed.url, name: parsed.name };
            f.showLoader = false;
          }
        } else if (action === 'restore') {
          if (f.customGif?.url.startsWith('blob:')) URL.revokeObjectURL(f.customGif.url);
          f.customGif = null;
        }
        renderFooterAd();
      });
    });

    const fileInput = footerHost.querySelector('#footer-file-input');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const f = state.footer;
        if (f.customGif?.url.startsWith('blob:')) URL.revokeObjectURL(f.customGif.url);
        f.customGif = { url: URL.createObjectURL(file), name: file.name };
        f.showLoader = false;
        renderFooterAd();
      });
    }
  }

  return {
    mountHomeAds(commEl, sideEl) {
      commercialHost = commEl;
      sideHost = sideEl;
      renderCommercial();
      renderSide();
      startAnimationLoop();
    },
    mountFooterAd(el) {
      footerHost = el;
      renderFooterAd();
      startAnimationLoop();
    },
    unmountHomeAds() {
      commercialHost = null;
      sideHost = null;
    },
  };
}
