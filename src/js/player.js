import { api } from './api.js';
import { ICONS, escapeHtml, formatTime } from './utils.js';

const TIER_RANK = { standard: 1, pro: 2, ultimate: 3 };

export function openIStreamPlayer({
  rootEl,
  movie,
  servers,
  resolutions,
  user,
  initialServerId,
  initialResolution,
  initialTimeSec,
  isOfflineCached,
  offlineModeActive,
  onClose,
  onSyncProgress,
  onHandoffDevice,
  onRequestUpgrade,
  onDownloadOffline,
}) {
  let isPlaying = true;
  let currentTimeSec = initialTimeSec || 0;
  let serverId = initialServerId;
  let resolutionId = initialResolution;
  let subtitlesOn = true;
  let muted = true;
  let isFullscreen = false;
  let activePanel = 'none';
  let tierWarning = null;
  let streamEndpoint = '';
  let cachedImg = null;
  let audioCtx = null;
  let gainNode = null;
  let rafId = 0;
  let noticeTimeout = 0;

  const userTier = user?.planId || 'standard';

  const getServer = () => servers.find((s) => s.id === serverId) || servers[0];
  const getResolution = () => resolutions.find((r) => r.id === resolutionId) || resolutions[0];

  // Load artwork image for 60fps cinema canvas viewport
  const imgSrc = movie.backdropUrl || movie.posterUrl;
  if (imgSrc) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imgSrc;
    img.onload = () => {
      cachedImg = img;
    };
  }

  function fetchManifest() {
    if (offlineModeActive && isOfflineCached) {
      streamEndpoint = `indexeddb://blackbull-offline/${movie.id}/${resolutionId}`;
      updateMetaUi();
      return;
    }
    api
      .getStreamManifest(movie.id, serverId, resolutionId)
      .then((manifest) => {
        streamEndpoint = manifest.streamEndpoint;
        if (manifest.tierLocked) {
          resolutionId = manifest.effectiveResolution;
          tierWarning = '4K Ultra HD requires BlackBull Pro 4K or Ultimate.';
        } else {
          tierWarning = null;
        }
        updateMetaUi();
        renderActiveDrawer();
        renderTierWarning();
      })
      .catch(() => {
        streamEndpoint = `https://edge-${serverId}.blackbull.live/hls/${movie.id}/${resolutionId}/master.m3u8`;
        updateMetaUi();
      });
  }

  function showNotice(msg) {
    const el = rootEl.querySelector('#player-switch-notice');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('is-hidden');
    clearTimeout(noticeTimeout);
    noticeTimeout = window.setTimeout(() => {
      el.classList.add('is-hidden');
    }, 1600);
  }

  function toggleAmbientAudio() {
    if (muted) {
      if (gainNode && audioCtx) {
        gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.08);
      }
      return;
    }
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext;
        audioCtx = new Ctx();
        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        gainNode = audioCtx.createGain();
        osc1.type = 'sine';
        osc1.frequency.value = 110;
        osc2.type = 'triangle';
        osc2.frequency.value = 164.81;
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        gainNode.gain.value = 0.03;
        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc1.start();
        osc2.start();
      } else {
        audioCtx.resume();
        gainNode?.gain.setTargetAtTime(0.03, audioCtx.currentTime, 0.12);
      }
    } catch {
      // AudioContext unavailable
    }
  }

  function getActiveSubtitle() {
    if (!subtitlesOn) return '';
    const loopSec = currentTimeSec % 40;
    const cue =
      movie.subtitleCues.find((c) => currentTimeSec >= c.startSec && currentTimeSec <= c.endSec) ||
      movie.subtitleCues.find((c) => loopSec >= c.startSec && loopSec <= c.endSec);
    return cue ? cue.text : '';
  }

  function renderTierWarning() {
    const el = rootEl.querySelector('#player-tier-warning');
    if (!el) return;
    if (!tierWarning) {
      el.classList.add('is-hidden');
      return;
    }
    el.classList.remove('is-hidden');
    el.querySelector('#player-tier-text').textContent = tierWarning;
  }

  function updateMetaUi() {
    const srv = getServer();
    const res = getResolution();
    const srvLabel = rootEl.querySelector('#player-top-server');
    const resLabel = rootEl.querySelector('#player-top-res');
    const btnSrv = rootEl.querySelector('#player-btn-server-text');
    const btnRes = rootEl.querySelector('#player-btn-res-text');
    if (srvLabel) {
      srvLabel.textContent =
        offlineModeActive && isOfflineCached
          ? 'Offline Cache Playback'
          : `${srv.name} (${srv.latencyMs}ms)`;
    }
    if (resLabel) resLabel.textContent = res.shortLabel;
    if (btnSrv) btnSrv.textContent = `Server: ${srv.name}`;
    if (btnRes) btnRes.textContent = `Quality: ${res.shortLabel}`;
  }

  function updateTransportUi() {
    const playBtn = rootEl.querySelector('#player-play-btn');
    const centerPlay = rootEl.querySelector('#player-center-play');
    const muteBtn = rootEl.querySelector('#player-mute-btn');
    const subBtn = rootEl.querySelector('#player-sub-btn');
    const fsBtn = rootEl.querySelector('#player-fs-btn');
    const timeText = rootEl.querySelector('#player-time-readout');
    const scrubber = rootEl.querySelector('#player-scrubber');
    const subBox = rootEl.querySelector('#player-subtitles');

    if (playBtn) {
      playBtn.innerHTML = isPlaying ? ICONS.pause : ICONS.play;
      playBtn.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
    }
    if (centerPlay) {
      centerPlay.classList.toggle('is-hidden', isPlaying);
    }
    if (muteBtn) {
      muteBtn.innerHTML = muted ? ICONS.volumeX : ICONS.volume2;
      muteBtn.style.color = muted ? '#cbd5e1' : '#00a8e1';
    }
    if (subBtn) {
      subBtn.style.borderColor = subtitlesOn ? 'rgba(0,168,225,0.5)' : 'rgba(255,255,255,0.1)';
      subBtn.style.background = subtitlesOn ? 'rgba(0,168,225,0.15)' : 'rgba(255,255,255,0.05)';
      subBtn.style.color = subtitlesOn ? '#ffffff' : '#94a3b8';
    }
    if (fsBtn) {
      fsBtn.innerHTML = isFullscreen ? ICONS.minimize : ICONS.maximize;
    }
    if (timeText) {
      timeText.textContent = `${formatTime(currentTimeSec)} / ${formatTime(movie.durationSec)}`;
    }
    if (scrubber) {
      const pct = Math.min(100, (currentTimeSec / movie.durationSec) * 100);
      scrubber.value = String(currentTimeSec);
      scrubber.style.background = `linear-gradient(90deg, #E50914 ${pct}%, rgba(255,255,255,0.16) ${pct}%)`;
    }
    if (subBox) {
      const text = getActiveSubtitle();
      if (text) {
        subBox.textContent = text;
        subBox.classList.remove('is-hidden');
      } else {
        subBox.classList.add('is-hidden');
      }
    }

    rootEl.querySelectorAll('[data-chapter-start]').forEach((btn) => {
      const start = Number(btn.getAttribute('data-chapter-start'));
      btn.style.background = currentTimeSec >= start ? 'rgba(255,255,255,0.12)' : 'transparent';
      btn.style.color = currentTimeSec >= start ? '#ffffff' : '#94a3b8';
    });
  }

  function renderActiveDrawer() {
    const drawerHost = rootEl.querySelector('#player-drawer-host');
    if (!drawerHost) return;

    if (activePanel === 'none') {
      drawerHost.innerHTML = '';
      return;
    }

    if (activePanel === 'servers') {
      drawerHost.innerHTML = `
        <div class="player-drawer">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;">
            <h3 style="font-size:0.875rem;font-weight:600;color:#fff;">Server Provider Routing</h3>
            <button type="button" data-close-drawer style="border:none;background:transparent;font-size:0.75rem;color:#94a3b8;">Close</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:0.5rem;">
            ${servers
              .map((srv) => {
                const selected = srv.id === serverId;
                return `
                  <button type="button" data-pick-server="${escapeHtml(srv.id)}" style="display:flex;align-items:flex-start;justify-content:space-between;width:100%;border-radius:0.5rem;padding:0.75rem;text-align:left;border:1px solid ${selected ? '#00a8e1' : 'rgba(255,255,255,0.1)'};background:${selected ? 'rgba(0,168,225,0.12)' : 'rgba(255,255,255,0.02)'};">
                    <div>
                      <div style="display:flex;align-items:center;gap:0.375rem;font-size:0.75rem;font-weight:600;color:#fff;">
                        <span>${escapeHtml(srv.name)}</span>
                        ${selected ? `<span style="color:#00a8e1;">${ICONS.check}</span>` : ''}
                      </div>
                      <p style="margin-top:0.125rem;font-size:0.6875rem;color:#94a3b8;">${escapeHtml(srv.region)} · ${escapeHtml(srv.protocol)}</p>
                    </div>
                    <div class="font-mono tabular-nums" style="text-align:right;font-size:0.6875rem;color:#cbd5e1;">
                      <div>${srv.latencyMs}ms</div>
                      <div style="font-size:0.625rem;color:#64748b;">${srv.supports4K ? '4K Ready' : '1080p'}</div>
                    </div>
                  </button>
                `;
              })
              .join('')}
          </div>
          ${streamEndpoint ? `<p class="font-mono" style="margin-top:0.75rem;font-size:0.625rem;color:#64748b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escapeHtml(streamEndpoint)}">${escapeHtml(streamEndpoint)}</p>` : ''}
          <p style="margin-top:0.5rem;font-size:0.625rem;color:#f59e0b;">Demo build — playback is simulated. No real video stream is delivered.</p>
        </div>
      `;
    } else if (activePanel === 'resolution') {
      drawerHost.innerHTML = `
        <div class="player-drawer">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;">
            <h3 style="font-size:0.875rem;font-weight:600;color:#fff;">Resolution Regulation</h3>
            <button type="button" data-close-drawer style="border:none;background:transparent;font-size:0.75rem;color:#94a3b8;">Close</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:0.5rem;">
            ${resolutions
              .map((opt) => {
                const selected = opt.id === resolutionId;
                const locked = TIER_RANK[userTier] < TIER_RANK[opt.minTier];
                return `
                  <button type="button" data-pick-res="${escapeHtml(opt.id)}" style="display:flex;align-items:center;justify-content:space-between;width:100%;border-radius:0.5rem;padding:0.75rem;text-align:left;border:1px solid ${selected ? '#e50914' : 'rgba(255,255,255,0.1)'};background:${selected ? 'rgba(229,9,20,0.12)' : 'rgba(255,255,255,0.02)'};">
                    <div>
                      <div style="font-size:0.75rem;font-weight:600;color:#fff;">${escapeHtml(opt.label)}</div>
                      <p class="font-mono" style="margin-top:0.125rem;font-size:0.6875rem;color:#94a3b8;">${escapeHtml(opt.bitrateMbps)} · ${escapeHtml(opt.codec)}</p>
                    </div>
                    <div style="font-size:0.6875rem;">
                      ${
                        locked
                          ? '<span style="font-weight:600;color:#e50914;">Pro</span>'
                          : selected
                            ? `<span style="color:#e50914;">${ICONS.check}</span>`
                            : ''
                      }
                    </div>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      `;
    } else if (activePanel === 'sync' && user) {
      drawerHost.innerHTML = `
        <div class="player-drawer">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;">
            <h3 style="font-size:0.875rem;font-weight:600;color:#fff;">Cross-Platform Sync</h3>
            <button type="button" data-close-drawer style="border:none;background:transparent;font-size:0.75rem;color:#94a3b8;">Close</button>
          </div>
          <p style="margin-bottom:0.75rem;font-size:0.75rem;color:#94a3b8;">
            Timestamp (${formatTime(currentTimeSec)}) syncs across your signed-in screens.
          </p>
          <div style="display:flex;flex-direction:column;gap:0.5rem;">
            ${user.syncedDevices
              .map((dev) => {
                const icon =
                  dev.platform === 'Smart TV'
                    ? ICONS.tv
                    : dev.platform === 'iOS' || dev.platform === 'Android'
                      ? ICONS.smartphone
                      : ICONS.laptop;
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;border-radius:0.5rem;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.02);padding:0.625rem;">
                    <div style="display:flex;align-items:center;gap:0.625rem;">
                      <span style="color:#00a8e1;">${icon}</span>
                      <div>
                        <p style="font-size:0.75rem;font-weight:500;color:#fff;">${escapeHtml(dev.name)}</p>
                        <p style="font-size:0.6875rem;color:#94a3b8;">${escapeHtml(dev.platform)}</p>
                      </div>
                    </div>
                    <button type="button" data-handoff-dev="${escapeHtml(dev.id)}" data-handoff-name="${escapeHtml(dev.name)}" style="border-radius:0.375rem;border:1px solid rgba(0,168,225,0.4);background:rgba(0,168,225,0.1);padding:0.25rem 0.625rem;font-size:0.6875rem;font-weight:500;color:#00a8e1;">
                      Handoff
                    </button>
                  </div>
                `;
              })
              .join('')}
          </div>
          <p id="player-handoff-msg" style="margin-top:0.5rem;font-size:0.75rem;font-weight:500;color:#00a8e1;"></p>
        </div>
      `;
    }

    drawerHost.querySelector('[data-close-drawer]')?.addEventListener('click', () => {
      activePanel = 'none';
      renderActiveDrawer();
    });

    drawerHost.querySelectorAll('[data-pick-server]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextSrv = servers.find((s) => s.id === btn.getAttribute('data-pick-server'));
        if (!nextSrv) return;
        serverId = nextSrv.id;
        activePanel = 'none';
        renderActiveDrawer();
        updateMetaUi();
        fetchManifest();
        showNotice(`Routing iStream via ${nextSrv.name} (${nextSrv.latencyMs}ms)`);
        if (user && !offlineModeActive) {
          onSyncProgress({ movieId: movie.id, currentTimeSec, serverId, resolution: resolutionId });
        }
      });
    });

    drawerHost.querySelectorAll('[data-pick-res]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const opt = resolutions.find((r) => r.id === btn.getAttribute('data-pick-res'));
        if (!opt) return;
        if (TIER_RANK[userTier] < TIER_RANK[opt.minTier]) {
          tierWarning = `${opt.label} requires BlackBull Pro 4K or Ultimate.`;
          renderTierWarning();
          return;
        }
        tierWarning = null;
        resolutionId = opt.id;
        activePanel = 'none';
        renderActiveDrawer();
        renderTierWarning();
        updateMetaUi();
        fetchManifest();
        showNotice(`Switched regulation to ${opt.shortLabel} (${opt.bitrateMbps})`);
        if (user && !offlineModeActive) {
          onSyncProgress({ movieId: movie.id, currentTimeSec, serverId, resolution: resolutionId });
        }
      });
    });

    drawerHost.querySelectorAll('[data-handoff-dev]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const devId = btn.getAttribute('data-handoff-dev');
        const devName = btn.getAttribute('data-handoff-name');
        await onSyncProgress({
          movieId: movie.id,
          currentTimeSec,
          serverId,
          resolution: resolutionId,
        });
        await onHandoffDevice(devId, movie.id);
        const msgEl = drawerHost.querySelector('#player-handoff-msg');
        if (msgEl) msgEl.textContent = `Synced to ${devName}`;
      });
    });
  }

  rootEl.innerHTML = `
    <div id="istream-player-container" class="player-modal" role="dialog" aria-modal="true" aria-label="iStream Player: ${escapeHtml(movie.title)}">
      <div class="player-topbar">
        <div style="display:flex;align-items:center;gap:1rem;">
          <button type="button" id="player-close-btn" class="icon-square-btn" style="width:2.5rem;height:2.5rem;" aria-label="Close player">
            ${ICONS.x}
          </button>
          <div>
            <div style="display:flex;align-items:center;gap:0.5rem;font-size:0.75rem;color:#94a3b8;">
              <span style="font-weight:600;color:#00a8e1;">iStream</span>
              <span aria-hidden="true">·</span>
              <span id="player-top-server"></span>
              <span aria-hidden="true">·</span>
              <span id="player-top-res" class="font-mono" style="color:#e2e8f0;"></span>
              <span aria-hidden="true">·</span>
              <span class="font-mono" style="color:#f59e0b;letter-spacing:0.04em;">SIMULATED PREVIEW</span>
            </div>
            <h2 style="font-size:1.0625rem;font-weight:700;color:#fff;">${escapeHtml(movie.title)}</h2>
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;">
          <button type="button" id="player-btn-server" class="btn-ghost btn-sm">
            ${ICONS.server}
            <span id="player-btn-server-text"></span>
          </button>
          <button type="button" id="player-btn-res" class="btn-ghost btn-sm">
            ${ICONS.sliders}
            <span id="player-btn-res-text"></span>
          </button>
          ${
            user
              ? `<button type="button" id="player-btn-sync" class="btn-ghost btn-sm">
                  ${ICONS.tv}
                  <span>Sync Devices</span>
                </button>`
              : ''
          }
          ${
            !isOfflineCached
              ? `<button type="button" id="player-btn-offline" class="btn-ghost btn-sm">
                  ${ICONS.download}
                  <span>Save Offline</span>
                </button>`
              : ''
          }
        </div>
      </div>

      <div class="player-stage">
        <canvas id="istream-canvas" class="player-canvas"></canvas>

        <div id="player-switch-notice" class="is-hidden" style="position:absolute;top:1.5rem;left:50%;transform:translateX(-50%);z-index:30;border-radius:0.5rem;border:1px solid rgba(0,168,225,0.4);background:rgba(15,20,29,0.95);padding:0.5rem 1rem;font-size:0.75rem;font-weight:500;color:#fff;"></div>

        <div id="player-tier-warning" class="is-hidden" style="position:absolute;top:4rem;left:50%;transform:translateX(-50%);z-index:30;display:flex;align-items:center;gap:0.75rem;border-radius:0.5rem;border:1px solid rgba(229,9,20,0.5);background:rgba(24,12,16,0.95);padding:0.625rem 1rem;font-size:0.75rem;color:#fff;">
          <span id="player-tier-text"></span>
          <button type="button" id="player-upgrade-btn" class="btn-primary btn-sm">Upgrade Plan</button>
        </div>

        <div id="player-drawer-host"></div>

        <div id="player-subtitles" class="player-subtitles is-hidden"></div>

        <button type="button" id="player-center-play" class="circle-play-btn is-hidden" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:20;width:4rem;height:4rem;" aria-label="Resume playback">
          ${ICONS.play}
        </button>
      </div>

      <div class="player-bottombar">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.625rem;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.375rem;">
            ${movie.chapters
              .map(
                (ch) => `
                  <button type="button" data-chapter-start="${ch.startSec}" style="border:none;border-radius:0.25rem;padding:0.25rem 0.625rem;font-size:0.6875rem;font-weight:500;background:transparent;color:#94a3b8;">
                    ${escapeHtml(ch.title)}
                  </button>
                `,
              )
              .join('')}
          </div>
          <div class="font-mono tabular-nums" style="display:flex;align-items:center;gap:0.625rem;font-size:0.75rem;color:#cbd5e1;">
            ${
              isOfflineCached
                ? `<span style="display:inline-flex;align-items:center;gap:0.25rem;color:#00a8e1;">${ICONS.hardDrive} Offline Ready</span>`
                : ''
            }
            <span id="player-time-readout"></span>
          </div>
        </div>

        <div style="margin-bottom:0.75rem;">
          <input id="player-scrubber" type="range" min="0" max="${movie.durationSec}" value="${currentTimeSec}" aria-label="Seek timeline" class="player-scrubber" />
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;">
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <button type="button" id="player-play-btn" class="btn-primary" style="width:2.5rem;height:2.5rem;padding:0;" aria-label="Pause"></button>
            <button type="button" id="player-rew-btn" class="btn-ghost btn-sm" aria-label="Rewind 15 seconds">
              ${ICONS.rewind} <span>15s</span>
            </button>
            <button type="button" id="player-fwd-btn" class="btn-ghost btn-sm" aria-label="Forward 15 seconds">
              ${ICONS.forward} <span>15s</span>
            </button>
            <button type="button" id="player-mute-btn" class="icon-square-btn" style="width:2.5rem;height:2.5rem;" aria-label="Toggle audio"></button>
          </div>

          <div style="display:flex;align-items:center;gap:0.5rem;">
            <button type="button" id="player-sub-btn" class="btn-ghost btn-sm">
              ${ICONS.subtitles}
              <span>Subtitles</span>
            </button>
            <button type="button" id="player-fs-btn" class="icon-square-btn" style="width:2.5rem;height:2.5rem;" aria-label="Toggle fullscreen"></button>
          </div>
        </div>
      </div>
    </div>
  `;

  updateMetaUi();
  updateTransportUi();
  fetchManifest();

  // Playback timer (1s tick)
  const playTimer = window.setInterval(() => {
    if (!isPlaying) return;
    if (currentTimeSec >= movie.durationSec) {
      isPlaying = false;
      currentTimeSec = movie.durationSec;
    } else {
      currentTimeSec += 1;
    }
    updateTransportUi();
  }, 1000);

  // Periodic cross-platform sync every 5s
  const syncTimer = window.setInterval(() => {
    if (user && !offlineModeActive) {
      onSyncProgress({ movieId: movie.id, currentTimeSec, serverId, resolution: resolutionId });
    }
  }, 5000);

  // 60fps Cinema Canvas Renderer
  const renderFrame = (ts) => {
    const canvas = rootEl.querySelector('#istream-canvas');
    if (canvas) {
      const res = getResolution();
      const scale = res?.canvasScale || 1;
      const targetW = Math.round(1280 * scale);
      const targetH = Math.round(720 * scale);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const w = canvas.width;
        const h = canvas.height;
        const t = (ts * 0.001 + currentTimeSec) * (isPlaying ? 0.35 : 0.05);

        ctx.fillStyle = '#080A0F';
        ctx.fillRect(0, 0, w, h);

        if (cachedImg) {
          const imgAspect = cachedImg.width / cachedImg.height;
          const canvasAspect = w / h;
          let drawW = w;
          let drawH = h;
          if (imgAspect > canvasAspect) {
            drawH = h;
            drawW = h * imgAspect;
          } else {
            drawW = w;
            drawH = w / imgAspect;
          }
          const zoom = 1.04 + Math.sin(t * 0.3) * 0.03;
          const panX = Math.sin(t * 0.22) * (w * 0.02);
          const panY = Math.cos(t * 0.18) * (h * 0.015);
          const zw = drawW * zoom;
          const zh = drawH * zoom;
          ctx.globalAlpha = 0.88;
          ctx.drawImage(cachedImg, (w - zw) / 2 + panX, (h - zh) / 2 + panY, zw, zh);
          ctx.globalAlpha = 1;
        } else {
          const grad = ctx.createLinearGradient(0, 0, w, h);
          grad.addColorStop(0, movie.posterPalette.bgFrom);
          grad.addColorStop(1, movie.posterPalette.bgTo);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);

          const beamX = ((Math.sin(t * 0.4) + 1) / 2) * w;
          const beam = ctx.createRadialGradient(beamX, h * 0.42, 10, beamX, h * 0.42, w * 0.55);
          beam.addColorStop(0, `${movie.posterPalette.accent}44`);
          beam.addColorStop(1, 'transparent');
          ctx.fillStyle = beam;
          ctx.fillRect(0, 0, w, h);
        }

        const scrim = ctx.createLinearGradient(0, 0, 0, h);
        scrim.addColorStop(0, 'rgba(8,10,15,0.65)');
        scrim.addColorStop(0.25, 'rgba(8,10,15,0.12)');
        scrim.addColorStop(0.75, 'rgba(8,10,15,0.18)');
        scrim.addColorStop(1, 'rgba(8,10,15,0.86)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, w, h);

        const scanY = h * 0.5 + Math.sin(t * 0.6) * (h * 0.08);
        ctx.strokeStyle = 'rgba(0, 168, 225, 0.14)';
        ctx.lineWidth = Math.max(1, scale * 1.5);
        ctx.beginPath();
        ctx.moveTo(0, scanY);
        ctx.lineTo(w, scanY);
        ctx.stroke();
      }
    }
    rafId = requestAnimationFrame(renderFrame);
  };
  rafId = requestAnimationFrame(renderFrame);

  async function destroy() {
    window.clearInterval(playTimer);
    window.clearInterval(syncTimer);
    cancelAnimationFrame(rafId);
    clearTimeout(noticeTimeout);
    if (audioCtx) {
      await audioCtx.close().catch(() => {});
    }
    if (user && !offlineModeActive) {
      await onSyncProgress({
        movieId: movie.id,
        currentTimeSec,
        serverId,
        resolution: resolutionId,
      });
    }
    rootEl.innerHTML = '';
    onClose();
  }

  // Event Bindings
  rootEl.querySelector('#player-close-btn')?.addEventListener('click', () => {
    void destroy();
  });

  rootEl.querySelector('#player-btn-server')?.addEventListener('click', () => {
    activePanel = activePanel === 'servers' ? 'none' : 'servers';
    renderActiveDrawer();
  });

  rootEl.querySelector('#player-btn-res')?.addEventListener('click', () => {
    activePanel = activePanel === 'resolution' ? 'none' : 'resolution';
    renderActiveDrawer();
  });

  rootEl.querySelector('#player-btn-sync')?.addEventListener('click', () => {
    activePanel = activePanel === 'sync' ? 'none' : 'sync';
    renderActiveDrawer();
  });

  rootEl.querySelector('#player-btn-offline')?.addEventListener('click', () => {
    void onDownloadOffline(movie, resolutionId);
  });

  rootEl.querySelector('#player-upgrade-btn')?.addEventListener('click', () => {
    void destroy().then(() => onRequestUpgrade());
  });

  rootEl.querySelector('#player-play-btn')?.addEventListener('click', () => {
    isPlaying = !isPlaying;
    updateTransportUi();
  });

  rootEl.querySelector('#player-center-play')?.addEventListener('click', () => {
    isPlaying = true;
    updateTransportUi();
  });

  rootEl.querySelector('#player-rew-btn')?.addEventListener('click', () => {
    currentTimeSec = Math.max(0, currentTimeSec - 15);
    updateTransportUi();
  });

  rootEl.querySelector('#player-fwd-btn')?.addEventListener('click', () => {
    currentTimeSec = Math.min(movie.durationSec, currentTimeSec + 15);
    updateTransportUi();
  });

  rootEl.querySelector('#player-mute-btn')?.addEventListener('click', () => {
    muted = !muted;
    toggleAmbientAudio();
    updateTransportUi();
  });

  rootEl.querySelector('#player-sub-btn')?.addEventListener('click', () => {
    subtitlesOn = !subtitlesOn;
    updateTransportUi();
  });

  rootEl.querySelector('#player-fs-btn')?.addEventListener('click', async () => {
    const container = rootEl.querySelector('#istream-player-container');
    try {
      if (!document.fullscreenElement && container) {
        await container.requestFullscreen();
        isFullscreen = true;
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        isFullscreen = false;
      }
    } catch {
      isFullscreen = !isFullscreen;
    }
    updateTransportUi();
  });

  rootEl.querySelector('#player-scrubber')?.addEventListener('input', (e) => {
    currentTimeSec = Number(e.target.value);
    updateTransportUi();
  });

  rootEl.querySelectorAll('[data-chapter-start]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentTimeSec = Number(btn.getAttribute('data-chapter-start')) || 0;
      updateTransportUi();
    });
  });

  return destroy;
}
