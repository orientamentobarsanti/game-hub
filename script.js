const grid = document.getElementById('grid');
const statusEl = document.getElementById('status');
const searchEl = document.getElementById('search');
const offlineToast = document.getElementById('offlineToast');

const appHeader = document.querySelector('.app-header');
const hubView = document.getElementById('hubView');
const gameView = document.getElementById('gameView');
const gameBox = document.getElementById('gameBox');
let gameFrame = document.getElementById('gameFrame');
const backBtn = document.getElementById('backBtn');
const headerTitle = document.getElementById('headerTitle');
const hubControls = document.getElementById('hubControls');
const gameControls = document.getElementById('gameControls');
const reloadGameBtn = document.getElementById('reloadGameBtn');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const shareBtn = document.getElementById('shareBtn');

const updateBanner = document.getElementById('updateBanner');
const reloadAppBtn = document.getElementById('reloadAppBtn');

const shareModal = document.getElementById('shareModal');
const shareInput = document.getElementById('shareInput');
const closeShareBtn = document.getElementById('closeShareBtn');
const copyShareInputBtn = document.getElementById('copyShareInputBtn');

const FALLBACK_COVER = './icons/icon-192.png';
let allGames = [];
let onlineTimer = null;
let shareToastTimer = null;
let pendingWorker = null;
let isRefreshing = false;
let lastSyncedKey = null;

function syncHeaderOffset() {
  if (!appHeader) return;
  const h = Math.ceil(appHeader.getBoundingClientRect().height);
  document.documentElement.style.setProperty('--header-offset', `${h}px`);
}

if (appHeader && 'ResizeObserver' in window) {
  new ResizeObserver(syncHeaderOffset).observe(appHeader);
}
window.addEventListener('resize', syncHeaderOffset);
syncHeaderOffset();

function resolveCoverSrc(folder, rawImage) {
  const value = (rawImage || 'cover.png').trim();
  const cleanPath = value.replace(/^\.?\//, '');

  if (!/\.(png|jpe?g)$/i.test(cleanPath)) {
    return FALLBACK_COVER;
  }

  const encodedSegments = cleanPath
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');

  return `./games/${encodeURIComponent(folder)}/${encodedSegments}`;
}

function getGameFromHash() {
  const raw = window.location.hash || '';
  if (!raw.startsWith('#game/')) return null;
  const folder = decodeURIComponent(raw.slice('#game/'.length));
  return folder || null;
}

function createFreshGameFrame() {
  const fresh = document.createElement('iframe');
  fresh.id = 'gameFrame';
  fresh.title = 'Gioco';
  fresh.setAttribute('allow', 'autoplay; fullscreen; gamepad');
  fresh.setAttribute('loading', 'eager');
  return fresh;
}

function clearGameFrame() {
  if (!gameBox) return;
  const fresh = createFreshGameFrame();
  gameBox.replaceChildren(fresh);
  gameFrame = fresh;
}

function openGame(folder) {
  const targetHash = `#game/${encodeURIComponent(folder)}`;
  if (window.location.hash !== targetHash) {
    history.pushState({ gameHubView: 'game', folder }, '', targetHash);
  }
  lastSyncedKey = null;
  syncRoute(true);
}

function goHome() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
  if (!window.location.hash.startsWith('#game/')) {
    syncRoute(true);
    return;
  }

  if (history.state && history.state.gameHubView === 'game') {
    history.back();
  } else {
    const cleanUrl = window.location.pathname + window.location.search;
    history.replaceState({ gameHubView: 'hub' }, document.title, cleanUrl);
    lastSyncedKey = null;
    syncRoute(true);
  }
}

function syncRoute(force = false) {
  const activeFolder = getGameFromHash();
  const isPlaying = Boolean(activeFolder);
  const routeKey = `${isPlaying ? 'game' : 'hub'}:${activeFolder || ''}:${allGames.length}`;

  if (!force && routeKey === lastSyncedKey) {
    return;
  }
  lastSyncedKey = routeKey;

  hubView.hidden = isPlaying;
  gameView.hidden = !isPlaying;
  backBtn.hidden = !isPlaying;
  hubControls.hidden = isPlaying;
  gameControls.hidden = !isPlaying;

  if (!isPlaying) {
    clearGameFrame();
    if (!allGames.length && statusEl.textContent === '') {
      statusEl.textContent = 'Caricamento giochi...';
    }
    headerTitle.textContent = 'Game Hub Barsanti';
    document.title = 'Game Hub Barsanti';
    syncHeaderOffset();
    return;
  }

  const meta = allGames.find((g) => g.folder === activeFolder);
  const title = meta ? meta.name : activeFolder;
  headerTitle.textContent = title;
  document.title = `${title} - Game Hub Barsanti`;

  const targetSrc = `./games/${encodeURIComponent(activeFolder)}/index.html`;
  if (!gameFrame || gameFrame.getAttribute('data-folder') !== activeFolder) {
    clearGameFrame();
    gameFrame.setAttribute('data-folder', activeFolder);
    gameFrame.src = targetSrc;
  }

  syncHeaderOffset();
}

backBtn.addEventListener('click', goHome);

reloadGameBtn.addEventListener('click', () => {
  const folder = getGameFromHash();
  if (!folder) return;
  clearGameFrame();
  gameFrame.setAttribute('data-folder', folder);
  gameFrame.src = `./games/${encodeURIComponent(folder)}/index.html?t=${Date.now()}`;
});

fullscreenBtn.addEventListener('click', async () => {
  try {
    const target = gameBox || gameView;
    if (!document.fullscreenElement) {
      await target.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch (err) {
    console.error(err);
  }
});

function handleRouteEvent() {
  lastSyncedKey = null;
  syncRoute(true);
}

window.addEventListener('popstate', handleRouteEvent);
window.addEventListener('hashchange', handleRouteEvent);
window.addEventListener('pageshow', handleRouteEvent);

function render(games) {
  grid.innerHTML = '';
  if (!games.length) {
    statusEl.textContent = 'Nessun gioco trovato.';
    return;
  }
  statusEl.textContent = '';

  for (const g of games) {
    const a = document.createElement('a');
    a.className = 'card';
    a.href = `#game/${encodeURIComponent(g.folder)}`;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      openGame(g.folder);
    });

    const title = document.createElement('div');
    title.className = 'card-title';
    title.textContent = g.name;

    const img = document.createElement('img');
    img.className = 'card-cover';
    img.src = resolveCoverSrc(g.folder, g.image);
    img.alt = g.name;
    img.loading = 'lazy';
    img.addEventListener('error', () => {
      img.src = FALLBACK_COVER;
    }, { once: true });

    const desc = document.createElement('div');
    desc.className = 'card-desc';
    desc.textContent = g.description;

    a.append(title, img, desc);
    grid.appendChild(a);
  }
}

async function loadGames() {
  try {
    const res = await fetch(`./games.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('games.json non trovato');
    const folders = await res.json();

    const loaded = await Promise.all(
      folders.map(async (folder) => {
        try {
          const metaRes = await fetch(`./games/${encodeURIComponent(folder)}/game.json`, { cache: 'no-store' });
          const meta = metaRes.ok ? await metaRes.json() : {};
          return {
            folder,
            name: meta.name || folder,
            description: meta.description || '',
            image: meta.image || 'cover.png'
          };
        } catch {
          return { folder, name: folder, description: '', image: 'cover.png' };
        }
      })
    );

    allGames = loaded;
    render(allGames);
    lastSyncedKey = null;
    syncRoute(true);
  } catch (err) {
    statusEl.textContent = 'Impossibile caricare la lista giochi.';
    console.error(err);
  }
}

function syncNetworkToast() {
  clearTimeout(onlineTimer);
  if (!navigator.onLine) {
    offlineToast.textContent = 'Sei offline: la vetrina e i giochi potrebbero non essere aggiornati.';
    offlineToast.style.borderColor = '#f59e0b';
    offlineToast.hidden = false;
    return;
  }

  if (!offlineToast.hidden) {
    offlineToast.textContent = 'Connessione ripristinata.';
    offlineToast.style.borderColor = '#22c55e';
    onlineTimer = setTimeout(() => {
      offlineToast.hidden = true;
    }, 2500);
  }
}

function showToast(message, borderColor = '#38bdf8', durationMs = 2400) {
  clearTimeout(shareToastTimer);
  offlineToast.textContent = message;
  offlineToast.style.borderColor = borderColor;
  offlineToast.hidden = false;
  shareToastTimer = setTimeout(() => {
    if (navigator.onLine) {
      offlineToast.hidden = true;
    } else {
      syncNetworkToast();
    }
  }, durationMs);
}

async function copyTextFallback(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  if (!ok) throw new Error('execCommand copy failed');
}

function openShareModal(url) {
  if (!shareModal || !shareInput) return;
  shareInput.value = url;
  shareModal.hidden = false;
  shareInput.focus();
  shareInput.select();
}

function closeShareModal() {
  if (shareModal) shareModal.hidden = true;
}

closeShareBtn?.addEventListener('click', closeShareModal);
shareModal?.addEventListener('click', (e) => {
  if (e.target === shareModal) closeShareModal();
});

copyShareInputBtn?.addEventListener('click', async () => {
  const url = shareInput.value;
  try {
    await copyTextFallback(url);
    showToast('Link copiato negli appunti.', '#22c55e');
    closeShareModal();
  } catch {
    shareInput.focus();
    shareInput.select();
    showToast('Seleziona il link e premi Ctrl+C.', '#f59e0b');
  }
});

async function shareAppLink() {
  const activeFolder = getGameFromHash();
  const meta = activeFolder ? allGames.find((g) => g.folder === activeFolder) : null;
  const shareUrl = window.location.href;
  const title = meta ? `${meta.name} - Game Hub Barsanti` : 'Game Hub Barsanti';
  const text = meta ? `Gioca a ${meta.name} su Game Hub Barsanti` : 'Scopri i giochi su Game Hub Barsanti';

  const isDesktopLike = window.matchMedia('(pointer: fine)').matches;
  if (navigator.share && !isDesktopLike) {
    try {
      await navigator.share({ title, text, url: shareUrl });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  try {
    await copyTextFallback(shareUrl);
    const shareLabel = shareBtn.querySelector('span') || shareBtn;
    const originalText = shareLabel.textContent;
    shareLabel.textContent = 'Link copiato';
    shareBtn.classList.add('btn-copied');
    showToast('Link copiato negli appunti.', '#22c55e');
    setTimeout(() => {
      shareLabel.textContent = originalText;
      shareBtn.classList.remove('btn-copied');
    }, 1800);
  } catch (err) {
    console.error(err);
    openShareModal(shareUrl);
  }
}

shareBtn?.addEventListener('click', shareAppLink);

window.addEventListener('offline', syncNetworkToast);
window.addEventListener('online', () => {
  syncNetworkToast();
  loadGames();
});

if (!navigator.onLine) {
  syncNetworkToast();
}

searchEl.addEventListener('input', () => {
  const q = searchEl.value.trim().toLowerCase();
  render(allGames.filter((g) =>
    g.name.toLowerCase().includes(q) || g.description.toLowerCase().includes(q)
  ));
});

// Installazione PWA
let deferredPrompt = null;
const installBtn = document.getElementById('installBtn');

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.hidden = false;
  syncHeaderOffset();
});

installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
  syncHeaderOffset();
});

const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (isIos && !isStandalone) {
  document.getElementById('iosHint').hidden = false;
  syncHeaderOffset();
}

// Aggiornamento Service Worker + banner
function showUpdateBanner(worker) {
  pendingWorker = worker;
  updateBanner.hidden = false;
}

reloadAppBtn.addEventListener('click', () => {
  if (!pendingWorker) {
    window.location.reload();
    return;
  }
  reloadAppBtn.disabled = true;
  pendingWorker.postMessage({ type: 'SKIP_WAITING' });
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (isRefreshing) return;
    isRefreshing = true;
    window.location.reload();
  });

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });

      if (reg.waiting && navigator.serviceWorker.controller) {
        showUpdateBanner(reg.waiting);
      }

      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBanner(installing);
          }
        });
      });
    } catch (err) {
      console.error(err);
    }
  });
}

if (!window.location.hash && (!history.state || !history.state.gameHubView)) {
  history.replaceState({ gameHubView: 'hub' }, document.title, window.location.pathname + window.location.search);
}

loadGames();
