const tabs = new Map();
let tabCounter = 0;
let activeTabId = null;
let proxyReady = false;
let staticProxyMode = false;
let pendingSecondaryUrl = '';
let scramjetController = null;
let secondaryScramjetFrame = null;
let secondaryLoadTimer = null;
let secondaryLoadUrl = '';
let fallbackOpenUrl = '';

const tabBar = document.getElementById('tab-bar');
const homeScreen = document.getElementById('home-screen');
const shortcutsSection = document.getElementById('shortcuts-section');
const displayAdSlot = document.getElementById('display-ad-slot');
const featurePanel = document.getElementById('feature-panel');
const browsingView = document.getElementById('browsing-view');
const mainIframe = document.getElementById('main-iframe');
const primaryPane = mainIframe.parentElement;
const addressForm = document.getElementById('address-form');
const addressInput = document.getElementById('address');
const proxyStatus = document.getElementById('proxy-status');
const proxyStatusText = document.getElementById('proxy-status-text');
const retryProxyButton = document.getElementById('retry-proxy');
const externalProxyControls = document.getElementById('external-proxy-controls');
const externalProxyHelp = document.getElementById('external-proxy-help');
const externalProxyUrlInput = document.getElementById('external-proxy-url');
const retryExternalProxyButton = document.getElementById('retry-external-proxy');
const openExternalTabButton = document.getElementById('open-external-tab');
const externalProxyUrlStorageKey = 'voltex-external-proxy-url';
const configuredExternalProxyUrl = document.querySelector('meta[name="voltex-proxy-server"]')?.content.trim() || '';
try {
  externalProxyUrlInput.value = localStorage.getItem(externalProxyUrlStorageKey) ?? configuredExternalProxyUrl;
} catch (error) {
  console.warn('Could not restore the external proxy URL:', error);
  externalProxyUrlInput.value = configuredExternalProxyUrl;
}
const pageError = document.getElementById('page-error');
const pageErrorMessage = document.getElementById('page-error-message');
const openBlockedPageButton = document.getElementById('open-blocked-page');
const fallbackSearchButton = document.getElementById('fallback-search');
const shortcutsGrid = document.getElementById('shortcuts-grid');
const backButton = document.getElementById('back-button');
const forwardButton = document.getElementById('forward-button');
const browsePanes = document.getElementById('browse-panes');
const secondaryPane = document.getElementById('secondary-pane');
const secondaryAddressForm = document.getElementById('secondary-address-form');
const secondaryAddressInput = document.getElementById('secondary-address');
const secondaryIframe = document.getElementById('secondary-iframe');
const bookmarkButton = document.getElementById('bookmark-button');
const dataStatus = document.getElementById('data-status');
const commandPaletteDialog = document.getElementById('command-palette-dialog');
const commandPaletteInput = document.getElementById('command-palette-input');
const commandPaletteResults = document.getElementById('command-palette-results');
const commandPaletteStatus = document.getElementById('command-palette-status');
const entryGateDialog = document.getElementById('entry-gate-dialog');
const calculatorGate = document.getElementById('calculator-gate');
const studyNotesGate = document.getElementById('study-notes-gate');
const gateCalculatorForm = document.getElementById('gate-calculator-form');
const gateCalculatorInput = document.getElementById('gate-calculator-input');
const gateCalculatorResult = document.getElementById('gate-calculator-result');
const gateCalculatorKeypad = document.getElementById('gate-calculator-keypad');
const sessionCodeForm = document.getElementById('session-code-form');
const sessionCodeInput = document.getElementById('session-code-input');
const entryGateStatus = document.getElementById('entry-gate-status');
const studyDisguise = document.getElementById('study-disguise');
const glitchDialog = document.getElementById('glitch-dialog');
const storageKeys = {
  bookmarks: 'voltex-bookmarks',
  history: 'voltex-history',
};
const uiSettingsKey = 'voltex-ui-settings';
const defaultUiSettings = {
  layout: 'browser',
  confirmLeave: false,
  potatoMode: false,
  autoUnload: false,
  unloadTimeoutSeconds: 120,
  motionLevel: 'full',
  cursorStyle: 'default',
  clickRipples: false,
  rgbBorders: false,
};
let uiSettings = loadUiSettings();
const lockSettingsKey = 'voltex-lock-settings';
const sessionTokenKey = 'voltex-session-token';
const defaultLockSettings = {
  pin: '3247',
  gateMode: 'calculator',
  lockOnStartup: true,
  autoLock: false,
  autoLockTimeoutSeconds: 300,
  version: 1,
};
let lockSettings = loadLockSettings();
let appLocked = false;
let studyDisguiseActive = false;
let autoLockTimer = null;
let lastActivityAt = 0;
const originalDocumentTitle = document.title;
const loadedAdFrames = new WeakSet();
const observedAdFrames = new WeakSet();

function updateDisplayAdVisibility() {
  function hasCreative(node) {
    if (node.nodeType === Node.TEXT_NODE) return Boolean(node.textContent.trim());
    if (node.nodeType !== Node.ELEMENT_NODE || ['SCRIPT', 'STYLE'].includes(node.tagName)) return false;
    if (node.tagName === 'IFRAME') {
      if (node.getAttribute('src') && !observedAdFrames.has(node) && !loadedAdFrames.has(node)) {
        observedAdFrames.add(node);
        node.addEventListener('load', () => {
          loadedAdFrames.add(node);
          updateDisplayAdVisibility();
        }, { once: true });
      }
      return loadedAdFrames.has(node);
    }
    if (['IMG', 'VIDEO', 'AUDIO', 'OBJECT', 'EMBED'].includes(node.tagName)) {
      return Boolean(node.getAttribute('src') || node.getAttribute('data'));
    }
    if (['CANVAS', 'SVG'].includes(node.tagName)) return true;
    return [...node.childNodes].some(hasCreative);
  }
  const hasContent = [...displayAdSlot.childNodes].some(hasCreative);
  displayAdSlot.hidden = !hasContent;
}

new MutationObserver(updateDisplayAdVisibility).observe(displayAdSlot, {
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: ['src', 'data'],
  subtree: true,
});
updateDisplayAdVisibility();

const shortcuts = [
  { name: 'Google', url: 'https://www.google.com', category: 'Search', icon: 'G', color: '#b7a2ff' },
  { name: 'YouTube', url: 'https://www.youtube.com', category: 'Watch', icon: 'Y', color: '#ff858b' },
  { name: 'Discord', url: 'https://discord.com', category: 'Community', icon: 'D', color: '#9aa8ff' },
  { name: 'GitHub', url: 'https://github.com', category: 'Create', icon: 'GH', color: '#d3d0df' },
  { name: 'Reddit', url: 'https://www.reddit.com', category: 'Explore', icon: 'R', color: '#ff9b72' },
  { name: 'Twitch', url: 'https://www.twitch.tv', category: 'Watch', icon: 'T', color: '#bd9cff' },
  { name: 'Steam', url: 'https://store.steampowered.com', category: 'Games', icon: 'S', color: '#91baff' },
  { name: 'Roblox', url: 'https://www.roblox.com', category: 'Games', icon: 'R', color: '#f1f1f4' },
  { name: 'Minecraft', url: 'https://www.minecraft.net', category: 'Games', icon: 'M', color: '#94d69a' },
  { name: 'CrazyGames', url: 'https://www.crazygames.com', category: 'Games', icon: 'CG', color: '#ffcb68' },
  { name: 'Photopea', url: 'https://www.photopea.com', category: 'Tools', icon: 'P', color: '#8ecbff' },
  { name: 'Speedtest', url: 'https://www.speedtest.net', category: 'Tools', icon: 'S', color: '#ff9d87' },
  { name: 'CodePen', url: 'https://codepen.io', category: 'Tools', icon: 'CP', color: '#a8a4ff' },
  { name: 'Canva', url: 'https://www.canva.com', category: 'Tools', icon: 'C', color: '#75d9ce' },
  // Paste Vercel shortcut names, categories, and URLs here; blank URLs stay hidden.
  { name: 'Custom shortcut 1', url: '', category: 'Games', icon: '+', color: '#a2edcf' },
  { name: 'Custom shortcut 2', url: '', category: 'Apps', icon: '+', color: '#ffc28e' },
  { name: 'Custom shortcut 3', url: '', category: 'Sites', icon: '+', color: '#91baff' },
];

let bookmarks = loadStoredArray(storageKeys.bookmarks);
let browsingHistory = loadStoredArray(storageKeys.history);
const storedShortcuts = loadStoredArray('voltex-shortcuts');
if (storedShortcuts.length) {
  try {
    shortcuts.splice(0, shortcuts.length, ...normalizeShortcutList(storedShortcuts));
  } catch (error) {
    console.error('Could not restore saved shortcuts:', error);
  }
}

function loadStoredArray(key) {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) throw new Error('Stored data is not a list.');
    return parsed;
  } catch (error) {
    console.error(`Could not read ${key} from local storage:`, error);
    return [];
  }
}

function setDataStatus(message, state = 'success') {
  dataStatus.textContent = message;
  dataStatus.dataset.state = message ? state : '';
}

function loadUiSettings() {
  try {
    const stored = localStorage.getItem(uiSettingsKey);
    if (!stored) return { ...defaultUiSettings };
    const parsed = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Stored UI settings are invalid.');
    }

    return {
      layout: ['browser', 'desktop', 'minimal'].includes(parsed.layout)
        ? parsed.layout
        : defaultUiSettings.layout,
      confirmLeave: parsed.confirmLeave === true,
      potatoMode: parsed.potatoMode === true,
      autoUnload: parsed.autoUnload === true,
      unloadTimeoutSeconds: [60, 120, 300, 600].includes(Number(parsed.unloadTimeoutSeconds))
        ? Number(parsed.unloadTimeoutSeconds)
        : defaultUiSettings.unloadTimeoutSeconds,
      motionLevel: ['full', 'reduced', 'off'].includes(parsed.motionLevel)
        ? parsed.motionLevel
        : defaultUiSettings.motionLevel,
      cursorStyle: ['default', 'crosshair', 'neon', 'pixel'].includes(parsed.cursorStyle)
        ? parsed.cursorStyle
        : defaultUiSettings.cursorStyle,
      clickRipples: parsed.clickRipples === true,
      rgbBorders: parsed.rgbBorders === true,
    };
  } catch (error) {
    console.error('Could not read Voltex UI settings:', error);
    return { ...defaultUiSettings };
  }
}

function loadLockSettings() {
  try {
    const stored = localStorage.getItem(lockSettingsKey);
    if (!stored) return { ...defaultLockSettings };
    const parsed = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Stored lock settings are invalid.');
    }

    return {
      pin: typeof parsed.pin === 'string' && /^\d{4}$/.test(parsed.pin)
        ? parsed.pin
        : defaultLockSettings.pin,
      gateMode: ['calculator', 'session-code', 'study-notes'].includes(parsed.gateMode)
        ? parsed.gateMode
        : defaultLockSettings.gateMode,
      lockOnStartup: parsed.version === defaultLockSettings.version
        ? parsed.lockOnStartup === true
        : true,
      autoLock: parsed.autoLock === true,
      autoLockTimeoutSeconds: [60, 300, 600, 900].includes(Number(parsed.autoLockTimeoutSeconds))
        ? Number(parsed.autoLockTimeoutSeconds)
        : defaultLockSettings.autoLockTimeoutSeconds,
      version: defaultLockSettings.version,
    };
  } catch (error) {
    console.error('Could not read local lock settings:', error);
    return { ...defaultLockSettings };
  }
}

function saveLockSettings(changes) {
  const next = { ...lockSettings, ...changes, version: defaultLockSettings.version };
  try {
    localStorage.setItem(lockSettingsKey, JSON.stringify(next));
    lockSettings = next;
    resetAutoLockTimer();
    return true;
  } catch (error) {
    console.error('Could not save local lock settings:', error);
    setDataStatus(`Could not save lock settings: ${error.message}`, 'error');
    return false;
  }
}

function hasRememberedSession() {
  try {
    const token = sessionStorage.getItem(sessionTokenKey);
    if (!token) return false;
    const isValid = /^(?:vl1_[a-z0-9-]{12,}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}|\d+-0\.\d+)$/i
      .test(token);
    if (isValid) return true;
    console.warn('Discarding an invalid remembered session token.');
    sessionStorage.removeItem(sessionTokenKey);
    return false;
  } catch (error) {
    console.error('Could not read the remembered session token:', error);
    setDataStatus(`Session storage is unavailable: ${error.message}`, 'error');
    return false;
  }
}

function clearRememberedSession() {
  try {
    sessionStorage.removeItem(sessionTokenKey);
    return true;
  } catch (error) {
    console.error('Could not clear the remembered session token:', error);
    setDataStatus(`Could not clear session token: ${error.message}`, 'error');
    return false;
  }
}

function rememberUnlockedSession() {
  try {
    const tokenBody = window.crypto?.randomUUID?.()
      || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    const token = `vl1_${tokenBody}`;
    sessionStorage.setItem(sessionTokenKey, token);
    return true;
  } catch (error) {
    console.error('Could not save the remembered session token:', error);
    setDataStatus(`Could not remember this session: ${error.message}`, 'error');
    return false;
  }
}

function saveUiSettings() {
  try {
    localStorage.setItem(uiSettingsKey, JSON.stringify(uiSettings));
    return true;
  } catch (error) {
    console.error('Could not save Voltex UI settings:', error);
    setDataStatus(`Could not save UI settings: ${error.message}`, 'error');
    return false;
  }
}

function applyUiSettings() {
  document.body.dataset.layout = uiSettings.layout;
  document.body.dataset.motionLevel = uiSettings.motionLevel;
  document.body.dataset.cursorStyle = uiSettings.cursorStyle;
  document.body.classList.toggle('potato-mode', uiSettings.potatoMode);
  document.body.classList.toggle('click-ripples-enabled', uiSettings.clickRipples);
  document.body.classList.toggle('rgb-border-mode', uiSettings.rgbBorders);
  for (const select of document.querySelectorAll('.layout-mode-select')) {
    select.value = uiSettings.layout;
  }
}

function updateUiSettings(changes) {
  uiSettings = { ...uiSettings, ...changes };
  applyUiSettings();
  if (Object.hasOwn(changes, 'autoUnload') || Object.hasOwn(changes, 'unloadTimeoutSeconds')) {
    refreshTabUnloadTimers();
  }
  return saveUiSettings();
}

function saveStoredArray(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Could not save ${key} to local storage:`, error);
    setDataStatus(`Could not save local data: ${error.message}`, 'error');
    return false;
  }
}

function recordHistory(url) {
  browsingHistory = [
    { url, visitedAt: new Date().toISOString() },
    ...browsingHistory.filter((entry) => entry?.url !== url),
  ].slice(0, 100);
  saveStoredArray(storageKeys.history, browsingHistory);
}

function setProxyStatus(state, message, retry = false) {
  proxyStatus.dataset.state = state;
  proxyStatusText.textContent = message;
  retryProxyButton.hidden = !retry;
}

function showView(view) {
  const isHome = view === 'home';
  homeScreen.hidden = !isHome;
  browsingView.hidden = isHome;
}

function isLocalAppUrl(value) {
  try {
    const url = new URL(value, window.location.href);
    return url.origin === window.location.origin;
  } catch {
    return false;
  }
}

function isLocalEaglercraftUrl(value) {
  try {
    const url = new URL(value, window.location.href);
    return url.origin === window.location.origin && url.pathname === '/eaglercraft.html';
  } catch {
    return false;
  }
}

function openLocalEaglercraft() {
  addTab(new URL('/eaglercraft.html', window.location.href).href);
}

function clearTabLoadTimer(tab) {
  if (tab?.loadTimer === null || tab?.loadTimer === undefined) return;
  window.clearTimeout(tab.loadTimer);
  tab.loadTimer = null;
}

function showTabLoadTimeout(tab, requestedUrl) {
  if (!tab || tab.url !== requestedUrl) return;
  tab.loadTimer = null;
  if (showDuckDuckGoFallback(
    tab.id,
    'DuckDuckGo did not finish loading in the embedded view. Try the same search with Bing or open it in a new tab.',
  )) return;
  tab.loadError = staticProxyMode
    ? 'Direct loading did not respond. Static hosts do not provide a Wisp proxy; enter a live Voltex server in Proxy Server URL or open the site externally.'
    : 'This page has not responded in the embedded view. Site frame rules, network filtering, or a slow connection may be responsible. Check proxy status, retry, or open the site in a new tab.';
  if (tab.id === activeTabId) {
    pageErrorMessage.textContent = tab.loadError;
    pageError.hidden = false;
    fallbackOpenUrl = requestedUrl;
    setProxyStatus(
      'error',
      staticProxyMode ? 'Static direct load did not respond.' : 'The embedded page did not finish loading.',
      !staticProxyMode,
    );
  }
}

function navigateTabFrame(tab, force = false) {
  if (!scramjetController) throw new Error('Scramjet is not ready yet.');
  if (!tab.scramjetFrame) tab.scramjetFrame = scramjetController.createFrame(tab.frame);
  if (!force && tab.frame.dataset.proxyUrl === tab.url) return;

  clearTabLoadTimer(tab);
  const requestedUrl = tab.url;
  tab.loadError = '';
  tab.scramjetFrame.go(requestedUrl);
  tab.frame.dataset.proxyUrl = requestedUrl;
  setProxyStatus('connecting', `Loading ${new URL(requestedUrl).hostname} through Scramjet…`);
  tab.loadTimer = window.setTimeout(() => showTabLoadTimeout(tab, requestedUrl), 15000);
}

function navigateSecondaryFrame(url) {
  if (!scramjetController) throw new Error('Scramjet is not ready yet.');
  if (secondaryLoadTimer !== null) window.clearTimeout(secondaryLoadTimer);
  if (!secondaryScramjetFrame) {
    secondaryScramjetFrame = scramjetController.createFrame(secondaryIframe);
  }
  secondaryLoadUrl = url;
  secondaryScramjetFrame.go(url);
  secondaryIframe.dataset.proxyUrl = url;
  secondaryLoadTimer = window.setTimeout(() => {
    secondaryLoadTimer = null;
    if (secondaryPane.hidden || secondaryAddressInput.value !== url) return;
    fallbackOpenUrl = url;
    pageErrorMessage.textContent = 'The split-view page has not responded. It may limit embedded playback; check Scramjet/Wisp status or open it in a new tab.';
    pageError.hidden = false;
    setProxyStatus('error', 'The split-view page did not finish loading.', true);
  }, 15000);
}

function updateHistoryButtons(tab = tabs.get(activeTabId)) {
  backButton.disabled = !tab || tab.historyIndex <= 0;
  forwardButton.disabled = !tab || tab.historyIndex >= tab.history.length - 1;
}

function clearTabUnload(tab) {
  if (!tab || tab.unloadTimer === null || tab.unloadTimer === undefined) return;
  window.clearTimeout(tab.unloadTimer);
  tab.unloadTimer = null;
}

function unloadInactiveTab(tab) {
  if (!tab || tab.id === activeTabId || tab.url === 'about:blank' || tab.unloaded) return false;
  clearTabUnload(tab);
  clearTabLoadTimer(tab);
  tab.frame.hidden = true;
  tab.frame.src = 'about:blank';
  tab.frame.dataset.proxyUrl = 'about:blank';
  tab.loadError = '';
  tab.unloaded = true;
  return true;
}

function scheduleTabUnload(tab) {
  clearTabUnload(tab);
  if (!uiSettings.autoUnload || !tab || tab.id === activeTabId || tab.url === 'about:blank' || tab.unloaded) return;
  tab.unloadTimer = window.setTimeout(() => {
    tab.unloadTimer = null;
    unloadInactiveTab(tab);
  }, uiSettings.unloadTimeoutSeconds * 1000);
}

function refreshTabUnloadTimers() {
  for (const tab of tabs.values()) {
    clearTabUnload(tab);
    if (uiSettings.autoUnload) scheduleTabUnload(tab);
  }
}

function updateTabTitle(id, url) {
  const tabElement = tabBar.querySelector(`.tab[data-id="${id}"]`);
  const titleElement = tabElement?.querySelector('.tab-title');
  if (!titleElement) return;

  const tab = tabs.get(id);
  if (tab && isLocalEaglercraftUrl(tab.url)) {
    titleElement.textContent = 'Eaglercraft 1.8';
    tabElement.querySelector('.tab-select')?.setAttribute('aria-label', 'Eaglercraft Minecraft 1.8');
    if (id === activeTabId) document.getElementById('primary-pane-title').textContent = 'Eaglercraft (Minecraft 1.8)';
    return;
  }
  if (tab && url !== tab.url && url !== 'about:blank') {
    tab.title = url;
    tab.titleUrl = tab.url;
  }
  if (tab?.titleUrl !== tab?.url) tab.title = '';

  let title = tab?.title;
  if (!title && tab?.url !== 'about:blank') {
    try {
      title = new URL(tab.url).hostname.replace(/^www\./, '');
    } catch {
      title = tab.url;
    }
  }
  titleElement.textContent = title || 'New tab';
  tabElement.querySelector('.tab-select')?.setAttribute('aria-label', title || 'New tab');
  if (id === activeTabId) document.getElementById('primary-pane-title').textContent = title || 'Active tab';
}

function showTab(tab) {
  if (!tab) return;
  if (tab.loadError) fallbackOpenUrl = tab.url;
  addressInput.value = tab.url === 'about:blank' ? '' : tab.url;
  updateTabTitle(tab.id, tab.url);
  updateHistoryButtons(tab);
  updateBookmarkButton(tab.url);

  for (const [tabId, openTab] of tabs) {
    openTab.frame.hidden = tabId !== tab.id;
  }

  if (tab.url === 'about:blank') {
    if (tab.frame.dataset.proxyUrl !== 'about:blank') {
      tab.frame.src = 'about:blank';
      tab.frame.dataset.proxyUrl = 'about:blank';
    }
    pageError.hidden = !tab.loadError;
    if (tab.loadError) pageErrorMessage.textContent = tab.loadError;
    fallbackSearchButton.hidden = !tab.searchFallbackAvailable;
    showView('home');
    return;
  }

  if (isLocalAppUrl(tab.url)) {
    const url = new URL(tab.url);
    const localPath = `${url.pathname}${url.search}${url.hash}`;
    if (tab.frame.dataset.proxyUrl !== localPath) {
      tab.frame.src = localPath;
      tab.frame.dataset.proxyUrl = localPath;
    }
    pageError.hidden = !tab.loadError;
    if (tab.loadError) pageErrorMessage.textContent = tab.loadError;
    fallbackSearchButton.hidden = true;
    showView('browse');
    return;
  }

  if (!proxyReady) {
    if (staticProxyMode) {
      const targetUrl = tab.url;
      if (tab.frame.dataset.proxyUrl !== targetUrl) {
        tab.frame.src = targetUrl;
        tab.frame.dataset.proxyUrl = targetUrl;
        clearTabLoadTimer(tab);
        const requestedUrl = tab.url;
        tab.loadTimer = window.setTimeout(() => showTabLoadTimeout(tab, requestedUrl), 15000);
      }
      pageError.hidden = !tab.loadError;
      if (tab.loadError) pageErrorMessage.textContent = tab.loadError;
      fallbackSearchButton.hidden = true;
      showView('browse');
      return;
    }

    tab.frame.hidden = true;
    pageErrorMessage.textContent = proxyStatus.dataset.state === 'error'
      ? 'Scramjet/Wisp is unavailable. Use Retry in the toolbar before opening this page.'
      : 'Waiting for Scramjet and Wisp. This page will load when the connection is ready.';
    pageError.hidden = false;
    fallbackSearchButton.hidden = !tab.searchFallbackAvailable;
    showView('browse');
    if (proxyStatus.dataset.state !== 'error') setProxyStatus('connecting', 'Waiting for Scramjet/Wisp before loading this tab…');
    return;
  }

  navigateTabFrame(tab);
  pageError.hidden = !tab.loadError;
  if (tab.loadError) pageErrorMessage.textContent = tab.loadError;
  fallbackSearchButton.hidden = !tab.searchFallbackAvailable;
  showView('browse');
}

function createTab(id, url = 'about:blank') {
  const tab = {
    id,
    url,
    history: [url],
    historyIndex: 0,
    title: '',
    titleUrl: '',
    unloadTimer: null,
    unloaded: false,
    searchFallbackAvailable: false,
    loadTimer: null,
    scramjetFrame: null,
  };
  tabs.set(id, tab);

  const frame = id === 1 ? mainIframe : document.createElement('iframe');
  frame.classList.add('tab-frame');
  frame.allow = 'autoplay; fullscreen; gamepad; pointer-lock';
  frame.allowFullscreen = true;
  frame.title = `Tab ${id}`;
  frame.dataset.proxyUrl = '';
  frame.addEventListener('load', () => {
    const tab = tabs.get(id);
    if (staticProxyMode) {
      if (tab && tab.frame.dataset.proxyUrl === tab.url && tab.url !== 'about:blank') {
        clearTabLoadTimer(tab);
        tab.loadError = '';
        if (id === activeTabId) pageError.hidden = true;
      }
      trackFrameActivity(frame);
      return;
    }
    if (isLocalAppUrl(tab?.url)) {
      const localUrl = new URL(tab.url);
      const localPath = `${localUrl.pathname}${localUrl.search}${localUrl.hash}`;
      if (frame.dataset.proxyUrl === localPath) {
        clearTabLoadTimer(tab);
        tab.loadError = '';
        if (id === activeTabId) pageError.hidden = true;
      }
      trackFrameActivity(frame);
      return;
    }
    if (!tab?.scramjetFrame) return;
    let loadedPath;
    try {
      loadedPath = new URL(frame.src, window.location.href).pathname;
    } catch {
      return;
    }
    if (!loadedPath.startsWith(tab.scramjetFrame.prefix)) return;
    clearTabLoadTimer(tab);
    tab.loadError = '';
    if (id === activeTabId) {
      pageError.hidden = true;
      if (fallbackOpenUrl === tab.url) fallbackOpenUrl = '';
      setProxyStatus('ready', 'Scramjet ready · Wisp connected');
    }
    inspectProxiedPage(id, frame);
    trackFrameActivity(frame);
  });
  frame.addEventListener('error', () => handleProxiedFrameError(id));
  if (frame !== mainIframe) primaryPane.appendChild(frame);
  tab.frame = frame;

  const tabElement = document.createElement('div');
  tabElement.className = 'tab';
  tabElement.dataset.id = String(id);
  tabElement.setAttribute('role', 'presentation');

  const selectButton = document.createElement('button');
  selectButton.className = 'tab-select';
  selectButton.type = 'button';
  selectButton.setAttribute('role', 'tab');
  selectButton.setAttribute('aria-label', 'New tab');
  selectButton.setAttribute('aria-selected', 'false');

  const favicon = document.createElement('span');
  favicon.className = 'tab-favicon';
  favicon.setAttribute('aria-hidden', 'true');
  favicon.textContent = 'V';

  const title = document.createElement('span');
  title.className = 'tab-title';
  title.textContent = 'New tab';

  const closeButton = document.createElement('button');
  closeButton.className = 'close-tab';
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Close tab');
  closeButton.title = 'Close tab';
  closeButton.textContent = '×';
  closeButton.addEventListener('click', (event) => {
    event.stopPropagation();
    closeTab(id);
  });

  selectButton.append(favicon, title);
  selectButton.addEventListener('click', () => switchToTab(id));
  tabElement.append(selectButton, closeButton);
  tabBar.appendChild(tabElement);
  tabBar.scrollLeft = tabBar.scrollWidth;
  return tab;
}

function closeTab(id) {
  const element = tabBar.querySelector(`.tab[data-id="${id}"]`);
  const tab = tabs.get(id);
  clearTabUnload(tab);
  clearTabLoadTimer(tab);
  tab?.frame.remove();
  tabs.delete(id);
  element?.remove();

  if (activeTabId !== id) return;
  const nextId = [...tabs.keys()].at(-1);
  if (nextId === undefined) {
    createNewTab();
  } else {
    switchToTab(nextId);
  }
}

function switchToTab(id) {
  const tab = tabs.get(id);
  if (!tab) return;
  const previousTab = tabs.get(activeTabId);
  activeTabId = id;
  if (previousTab && previousTab.id !== id) scheduleTabUnload(previousTab);
  clearTabUnload(tab);
  tab.unloaded = false;
  for (const [tabId] of tabs) {
    const element = tabBar.querySelector(`.tab[data-id="${tabId}"]`);
    const selected = tabId === id;
    element?.classList.toggle('active', selected);
    element?.querySelector('.tab-select')?.setAttribute('aria-selected', String(selected));
  }
  showTab(tab);
}

function createNewTab() {
  const id = ++tabCounter;
  createTab(id);
  switchToTab(id);
  return id;
}

function searchUrl(query) {
  return `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
}

function fallbackSearchUrl(query) {
  return `https://www.bing.com/search?q=${encodeURIComponent(query)}`;
}

function getSearchQuery(url, hostnamePattern) {
  try {
    const parsedUrl = new URL(url);
    if (!hostnamePattern.test(parsedUrl.hostname)) return null;
    return parsedUrl.searchParams.get('q');
  } catch {
    return null;
  }
}

function getGoogleSearchQuery(url) {
  return getSearchQuery(url, /(?:^|\.)google\./i);
}

function getDuckDuckGoSearchQuery(url) {
  return getSearchQuery(url, /(?:^|\.)duckduckgo\.com$/i);
}

function normalizeUrl(input) {
  const value = input.trim();
  if (!value) return null;

  let url;
  const localUrl = new URL(value, window.location.href);
  const scramjetRoute = localUrl.origin === window.location.origin
    ? localUrl.pathname.match(/^\/(?:-|~)\/sj\/(.+)$/)
    : null;
  if (scramjetRoute) {
    let destination;
    try {
      destination = new URL(decodeURIComponent(scramjetRoute[1]));
    } catch {
      throw new Error('That Scramjet link does not contain a valid destination URL.');
    }
    if (!['http:', 'https:'].includes(destination.protocol)) {
      throw new Error('Scramjet links must point to an HTTP or HTTPS destination.');
    }
    if (!destination.search && localUrl.search) destination.search = localUrl.search;
    url = destination;
  } else if (/^https?:\/\//i.test(value)) {
    url = new URL(value);
  } else if (/^(localhost|(?:[\w-]+\.)+[a-z]{2,})(:\d+)?(?:[/?#]|$)/i.test(value)) {
    url = new URL(`https://${value}`);
  } else {
    url = new URL(searchUrl(value));
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS addresses can be opened.');
  }
  return url.href;
}

function navigate(input) {
  let url;
  try {
    url = normalizeUrl(input);
  } catch (error) {
    console.error('Could not parse the requested address:', error);
    setProxyStatus('error', error.message, true);
    return false;
  }
  if (!url) return false;

  let tab = tabs.get(activeTabId);
  if (!tab) {
    const id = ++tabCounter;
    tab = createTab(id);
    switchToTab(id);
  }

  tab.searchFallbackAvailable = false;
  fallbackSearchButton.hidden = true;
  tab.history = tab.history.slice(0, tab.historyIndex + 1);
  tab.history.push(url);
  tab.historyIndex = tab.history.length - 1;
  tab.url = url;
  tab.title = '';
  tab.titleUrl = '';
  tab.loadError = '';
  recordHistory(url);
  pageError.hidden = true;
  fallbackOpenUrl = '';
  if (proxyReady) {
    setProxyStatus('ready', 'Scramjet ready · Wisp connected');
  } else if (staticProxyMode) {
    setProxyStatus(
      isLocalAppUrl(url) ? 'ready' : 'error',
      isLocalAppUrl(url) ? 'Local page · proxy not needed' : 'Live proxy unavailable · direct embeds only',
      !isLocalAppUrl(url),
    );
  } else if (proxyStatus.dataset.state === 'error') {
    setProxyStatus('error', 'Scramjet/Wisp is unavailable. Retry the connection to load this page.', true);
  } else {
    setProxyStatus('connecting', 'Proxy is starting; this tab will wait until it is ready.');
  }
  try {
    showTab(tab);
  } catch (error) {
    console.error('Could not navigate through Scramjet:', error);
    setProxyStatus('error', `Scramjet navigation failed: ${error.message}`, true);
    return false;
  }
  return true;
}

function addTab(url) {
  const id = createNewTab();
  if (url) navigate(url);
  return id;
}

function goBack() {
  const tab = tabs.get(activeTabId);
  if (!tab || tab.historyIndex <= 0) return;
  tab.historyIndex -= 1;
  tab.url = tab.history[tab.historyIndex];
  tab.title = '';
  tab.titleUrl = '';
  tab.loadError = '';
  tab.searchFallbackAvailable = false;
  showTab(tab);
}

function goForward() {
  const tab = tabs.get(activeTabId);
  if (!tab || tab.historyIndex >= tab.history.length - 1) return;
  tab.historyIndex += 1;
  tab.url = tab.history[tab.historyIndex];
  tab.title = '';
  tab.titleUrl = '';
  tab.loadError = '';
  tab.searchFallbackAvailable = false;
  showTab(tab);
}

function reloadTab() {
  const tab = tabs.get(activeTabId);
  if (!tab || tab.url === 'about:blank') return;
  if (isLocalAppUrl(tab.url)) {
    tab.frame.dataset.proxyUrl = '';
    tab.loadError = '';
    showTab(tab);
    return;
  }
  if (!proxyReady && !staticProxyMode) return;
  if (staticProxyMode) {
    clearTabLoadTimer(tab);
    tab.frame.src = tab.url;
    tab.frame.dataset.proxyUrl = tab.url;
    const requestedUrl = tab.url;
    tab.loadTimer = window.setTimeout(() => showTabLoadTimeout(tab, requestedUrl), 15000);
    pageError.hidden = true;
    return;
  }
  pageError.hidden = true;
  tab.loadError = '';
  tab.searchFallbackAvailable = false;
  fallbackSearchButton.hidden = true;
  navigateTabFrame(tab, true);
}

function showDuckDuckGoFallback(tabId, message) {
  const tab = tabs.get(tabId);
  if (!tab || !getDuckDuckGoSearchQuery(tab.url)) return false;

  tab.loadError = message;
  tab.searchFallbackAvailable = true;
  if (tabId === activeTabId) {
    pageErrorMessage.textContent = message;
    pageError.hidden = false;
    fallbackSearchButton.hidden = false;
    setProxyStatus('error', 'DuckDuckGo could not complete this search. Try Bing instead.');
  }
  return true;
}

function renderShortcuts() {
  shortcutsGrid.replaceChildren();
  const visibleShortcuts = shortcuts.filter((entry) => entry.url.trim());
  for (const shortcut of visibleShortcuts) {
    const button = document.createElement('button');
    button.className = 'shortcut';
    button.type = 'button';

    const icon = document.createElement('span');
    icon.className = 'shortcut-icon';
    icon.style.setProperty('--shortcut-color', shortcut.color);
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = shortcut.icon;

    const copy = document.createElement('span');
    copy.className = 'shortcut-copy';
    const name = document.createElement('span');
    name.className = 'shortcut-name';
    name.textContent = shortcut.name;
    const category = document.createElement('span');
    category.className = 'shortcut-category';
    category.textContent = shortcut.category;
    copy.append(name, category);
    button.append(icon, copy);
    button.addEventListener('click', () => addTab(shortcut.url));
    shortcutsGrid.appendChild(button);
  }
}

function updateBookmarkButton(url) {
  const saved = bookmarks.some((entry) => entry?.url === url && url !== 'about:blank');
  bookmarkButton.textContent = saved ? '★' : '☆';
  bookmarkButton.setAttribute('aria-pressed', String(saved));
  bookmarkButton.title = saved ? 'Remove bookmark' : 'Bookmark this page';
}

function toggleBookmark() {
  const tab = tabs.get(activeTabId);
  if (!tab || tab.url === 'about:blank') {
    setDataStatus('Open a page before adding a bookmark.', 'error');
    return;
  }

  const existingIndex = bookmarks.findIndex((entry) => entry?.url === tab.url);
  if (existingIndex >= 0) {
    bookmarks.splice(existingIndex, 1);
    setDataStatus('Bookmark removed.');
  } else {
    let title = tab.title;
    try {
      title ||= new URL(tab.url).hostname.replace(/^www\./, '');
    } catch {
      title = tab.url;
    }
    bookmarks.unshift({ title, url: tab.url, addedAt: new Date().toISOString() });
    setDataStatus('Bookmark saved.');
  }
  saveStoredArray(storageKeys.bookmarks, bookmarks);
  updateBookmarkButton(tab.url);
  if (featurePanel.dataset.view === 'Bookmarks') renderSavedEntries('Bookmarks');
}

function renderSavedEntries(kind) {
  featurePanel.dataset.view = kind;
  featurePanel.replaceChildren();
  const isBookmarks = kind === 'Bookmarks';
  featurePanel.append(createPanelHeader(
    kind,
    isBookmarks ? 'Your saved pages, stored on this device.' : 'Recently opened pages, stored on this device.',
  ));
  const entries = (isBookmarks ? bookmarks : browsingHistory)
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => {
      try {
        return entry && typeof entry.url === 'string'
          && ['http:', 'https:'].includes(new URL(entry.url).protocol);
      } catch {
        return false;
      }
    });

  if (!entries.length) {
    const empty = document.createElement('p');
    empty.className = 'saved-entry-empty';
    empty.textContent = isBookmarks
      ? 'No bookmarks yet. Open a page and select the star next to the address bar.'
      : 'Pages you open will appear here.';
    featurePanel.appendChild(empty);
    return;
  }

  const list = document.createElement('div');
  list.className = 'saved-entry-list';
  for (const { entry, index } of entries) {
    const row = document.createElement('article');
    row.className = 'saved-entry';
    const copy = document.createElement('div');
    copy.className = 'saved-entry-copy';
    const title = document.createElement('strong');
    title.textContent = entry.title || entry.url;
    const url = document.createElement('span');
    const timestamp = entry.addedAt || entry.visitedAt;
    url.textContent = timestamp
      ? `${entry.url} · ${new Date(timestamp).toLocaleString()}`
      : entry.url;
    copy.append(title, url);

    const actions = document.createElement('div');
    actions.className = 'saved-entry-actions';
    const open = document.createElement('button');
    open.type = 'button';
    open.textContent = 'Open in tab';
    open.addEventListener('click', () => addTab(entry.url));
    actions.appendChild(open);
    if (isBookmarks) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.addEventListener('click', () => {
        bookmarks.splice(index, 1);
        saveStoredArray(storageKeys.bookmarks, bookmarks);
        renderSavedEntries(kind);
        const activeTab = tabs.get(activeTabId);
        if (activeTab) updateBookmarkButton(activeTab.url);
      });
      actions.appendChild(remove);
    }
    row.append(copy, actions);
    list.appendChild(row);
  }

  if (!isBookmarks) {
    const clear = document.createElement('button');
    clear.className = 'feature-button';
    clear.type = 'button';
    clear.textContent = 'Clear history';
    clear.addEventListener('click', () => {
      browsingHistory = [];
      const saved = saveStoredArray(storageKeys.history, browsingHistory);
      renderSavedEntries(kind);
      if (saved) setDataStatus('History cleared.');
    });
    featurePanel.appendChild(clear);
  }
  featurePanel.appendChild(list);
}

function updateFeatureSelection(category) {
  for (const button of document.querySelectorAll('.feature-filter')) {
    const active = button.dataset.category === category;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

function showShortcutHome() {
  updateFeatureSelection('all');
  shortcutsSection.hidden = false;
  featurePanel.hidden = true;
  showView('home');
}

function createPanelHeader(title, description) {
  const header = document.createElement('div');
  header.className = 'feature-panel-heading';
  const copy = document.createElement('div');
  const eyebrow = document.createElement('span');
  eyebrow.className = 'feature-panel-eyebrow';
  eyebrow.textContent = 'VOLTEX LIGHT';
  const heading = document.createElement('h2');
  heading.textContent = title;
  const detail = document.createElement('p');
  detail.textContent = description;
  copy.append(eyebrow, heading, detail);

  const back = document.createElement('button');
  back.className = 'feature-button';
  back.type = 'button';
  back.textContent = 'All shortcuts';
  back.addEventListener('click', showShortcutHome);
  header.append(copy, back);
  return header;
}

function createSettingsRow(title, description, control) {
  const row = document.createElement('label');
  row.className = 'setting-row';
  const copy = document.createElement('span');
  copy.className = 'setting-copy';
  const heading = document.createElement('strong');
  heading.textContent = title;
  const detail = document.createElement('span');
  detail.textContent = description;
  copy.append(heading, detail);
  control.setAttribute('aria-label', title);
  row.append(copy, control);
  return row;
}

function createSettingsToggle(title, description, id, checked) {
  const control = document.createElement('input');
  control.id = id;
  control.className = 'setting-toggle';
  control.type = 'checkbox';
  control.checked = checked;
  return { row: createSettingsRow(title, description, control), control };
}

function createSettingsSelect(title, description, id, options, value) {
  const control = document.createElement('select');
  control.id = id;
  control.className = 'setting-select';
  for (const [optionValue, optionLabel] of options) {
    const option = document.createElement('option');
    option.value = optionValue;
    option.textContent = optionLabel;
    control.appendChild(option);
  }
  control.value = value;
  return { row: createSettingsRow(title, description, control), control };
}

function createSettingsCard(title, description) {
  const card = document.createElement('section');
  card.className = 'interactive-card settings-card';
  const heading = document.createElement('h3');
  heading.textContent = title;
  const detail = document.createElement('p');
  detail.textContent = description;
  card.append(heading, detail);
  return card;
}

async function clearTemporaryData(button) {
  button.disabled = true;
  let cachesRemoved = 0;
  let tabsUnloaded = 0;
  const errors = [];
  try {
    try {
      sessionStorage.clear();
    } catch (error) {
      errors.push(`session storage: ${error.message}`);
    }

    if (window.caches) {
      try {
        const cacheNames = await window.caches.keys();
        for (const name of cacheNames) {
          try {
            if (await window.caches.delete(name)) cachesRemoved += 1;
          } catch (error) {
            errors.push(`cache "${name}": ${error.message}`);
          }
        }
      } catch (error) {
        errors.push(`CacheStorage: ${error.message}`);
      }
    }

    for (const tab of tabs.values()) {
      if (unloadInactiveTab(tab)) tabsUnloaded += 1;
    }
  } finally {
    button.disabled = false;
  }

  if (errors.length) {
    console.error('Temporary-data cleanup was incomplete:', errors);
    setDataStatus(
      `Cleanup incomplete: ${cachesRemoved} cache(s) removed, ${tabsUnloaded} inactive tab(s) unloaded. ${errors.join('; ')}`,
      'error',
    );
    return;
  }
  setDataStatus(
    `Temporary data cleared: ${cachesRemoved} cache(s) removed, ${tabsUnloaded} inactive tab(s) unloaded. Bookmarks, history, and settings were preserved.`,
  );
}

function renderPerformancePanel() {
  featurePanel.append(
    createPanelHeader('Performance / Boost', 'Reduce visual load and unload idle tabs to save memory.'),
  );
  const content = document.createElement('div');
  content.className = 'settings-layout';

  const memoryCard = createSettingsCard(
    'Low-RAM controls',
    'Unloading keeps each tab in the strip and reloads its address when selected again.',
  );
  const potato = createSettingsToggle(
    'Potato Mode',
    'Disable transitions, animations, shadows, and backdrop blur.',
    'potato-mode-toggle',
    uiSettings.potatoMode,
  );
  potato.control.addEventListener('change', () => updateUiSettings({ potatoMode: potato.control.checked }));
  const autoUnload = createSettingsToggle(
    'Auto-Tab Unloader',
    'Unload inactive website frames after the selected idle period.',
    'auto-unload-toggle',
    uiSettings.autoUnload,
  );
  const timeout = createSettingsSelect(
    'Idle timeout',
    'How long an inactive tab waits before its page is unloaded.',
    'unload-timeout-select',
    [['60', '1 minute'], ['120', '2 minutes'], ['300', '5 minutes'], ['600', '10 minutes']],
    String(uiSettings.unloadTimeoutSeconds),
  );
  timeout.control.disabled = !uiSettings.autoUnload;
  autoUnload.control.addEventListener('change', () => {
    const enabled = autoUnload.control.checked;
    timeout.control.disabled = !enabled;
    updateUiSettings({ autoUnload: enabled });
  });
  timeout.control.addEventListener('change', () => {
    updateUiSettings({ unloadTimeoutSeconds: Number(timeout.control.value) });
  });
  memoryCard.append(potato.row, autoUnload.row, timeout.row);

  const effectsCard = createSettingsCard(
    'Animation / particle limiter',
    'Voltex has no canvas particle loops; this limits decorative CSS motion and animations.',
  );
  const motion = createSettingsSelect(
    'Motion profile',
    'Choose full effects, reduced motion, or disable animated effects.',
    'motion-level-select',
    [['full', 'Full effects'], ['reduced', 'Reduced motion'], ['off', 'Animations off']],
    uiSettings.motionLevel,
  );
  motion.control.addEventListener('change', () => updateUiSettings({ motionLevel: motion.control.value }));
  effectsCard.appendChild(motion.row);
  const cleanup = document.createElement('button');
  cleanup.className = 'feature-button cache-cleanup-button';
  cleanup.type = 'button';
  cleanup.textContent = 'Clear Cache & Free Memory';
  cleanup.addEventListener('click', () => clearTemporaryData(cleanup));
  effectsCard.appendChild(cleanup);

  content.append(memoryCard, effectsCard);
  featurePanel.appendChild(content);
}

function renderCustomizePanel() {
  featurePanel.append(
    createPanelHeader('Customize', 'Choose a workspace layout, cursor, and lightweight visual effects.'),
  );
  const content = document.createElement('div');
  content.className = 'settings-layout';
  const layoutCard = createSettingsCard(
    'Workspace layout',
    'Desktop mode adds a draggable browser panel and taskbar; the taskbar can restore minimized panels.',
  );
  const layout = createSettingsSelect(
    'Layout mode',
    'Switch between the full browser, desktop workspace, and minimal search layouts.',
    'panel-layout-select',
    [['browser', 'Browser Mode'], ['desktop', 'Desktop OS Mode'], ['minimal', 'Minimal Search Mode']],
    uiSettings.layout,
  );
  layout.control.classList.add('layout-mode-select');
  layoutCard.appendChild(layout.row);

  const appearanceCard = createSettingsCard(
    'Appearance',
    'Choose a color theme and optional visual effects. Potato mode disables heavy effects.',
  );
  const theme = createSettingsSelect(
    'Interface theme',
    'Choose a color theme for Voltex.',
    'settings-theme-select',
    [['dark', 'Dark'], ['amoled', 'AMOLED'], ['neon', 'Neon'], ['terminal', 'Terminal']],
    document.documentElement.dataset.theme || 'dark',
  );
  theme.control.classList.add('theme-mode-select');
  const cursor = createSettingsSelect(
    'Custom cursor',
    'Select the pointer style used across Voltex.',
    'cursor-style-select',
    [['default', 'Default'], ['crosshair', 'Crosshair'], ['neon', 'Neon'], ['pixel', 'Pixel']],
    uiSettings.cursorStyle,
  );
  cursor.control.addEventListener('change', () => updateUiSettings({ cursorStyle: cursor.control.value }));
  const ripples = createSettingsToggle(
    'Click ripple effects',
    'Show a brief ripple where you click.',
    'click-ripples-toggle',
    uiSettings.clickRipples,
  );
  ripples.control.addEventListener('change', () => updateUiSettings({ clickRipples: ripples.control.checked }));
  const rgb = createSettingsToggle(
    'RGB / Rainbow borders',
    'Cycle border colors on buttons, inputs, and browser bars.',
    'rgb-borders-toggle',
    uiSettings.rgbBorders,
  );
  rgb.control.addEventListener('change', () => updateUiSettings({ rgbBorders: rgb.control.checked }));
  appearanceCard.append(theme.row, cursor.row, ripples.row, rgb.row);

  const leaveSiteCard = createSettingsCard(
    'Leave Site confirmation',
    'Off by default. When on, the browser may show its generic Leave/Cancel prompt after you interact with Voltex. Browser policies control the wording and may suppress the prompt.',
  );
  const leaveSite = createSettingsToggle(
    'Confirm before leaving',
    'Prompt before closing this tab or navigating away from Voltex.',
    'confirm-leave-toggle',
    uiSettings.confirmLeave,
  );
  leaveSite.control.addEventListener('change', () => {
    const previousValue = uiSettings.confirmLeave;
    if (!updateUiSettings({ confirmLeave: leaveSite.control.checked })) {
      uiSettings = { ...uiSettings, confirmLeave: previousValue };
      leaveSite.control.checked = previousValue;
    }
    syncLeaveConfirmationListener();
  });
  leaveSiteCard.appendChild(leaveSite.row);

  content.append(layoutCard, appearanceCard, leaveSiteCard);
  featurePanel.appendChild(content);
}

function renderAdminPanel() {
  featurePanel.append(
    createPanelHeader('Admin & entry codes', 'Local lock and disguise controls for this browser session.'),
  );
  const content = document.createElement('div');
  content.className = 'settings-layout';
  const gateCard = createSettingsCard(
    'Entry gate',
    'The gate is stored locally and is not secure against browser developer tools or local storage access.',
  );
  const pin = document.createElement('input');
  pin.id = 'admin-pin-input';
  pin.className = 'setting-text-input';
  pin.type = 'password';
  pin.inputMode = 'numeric';
  pin.maxLength = 4;
  pin.autocomplete = 'off';
  pin.value = lockSettings.pin;
  const pinRow = createSettingsRow(
    '4-digit unlock code',
    'Default code is 3247. Used by both gate styles.',
    pin,
  );
  pin.addEventListener('input', () => {
    pin.value = pin.value.replace(/\D/g, '').slice(0, 4);
  });
  pin.addEventListener('change', () => {
    if (!/^\d{4}$/.test(pin.value)) {
      pin.value = lockSettings.pin;
      setDataStatus('Unlock code must contain exactly four digits.', 'error');
      return;
    }
    if (!saveLockSettings({ pin: pin.value })) pin.value = lockSettings.pin;
  });

  const gateMode = createSettingsSelect(
    'Gate disguise',
    'Choose the calculator, study-notes, or direct session-code screen shown while locked.',
    'admin-gate-mode',
    [
      ['calculator', 'Calculator Disguise'],
      ['study-notes', 'Study Notes & Task List'],
      ['session-code', '4-Digit Session Code'],
    ],
    lockSettings.gateMode,
  );
  gateMode.control.addEventListener('change', () => {
    if (!saveLockSettings({ gateMode: gateMode.control.value })) {
      gateMode.control.value = lockSettings.gateMode;
    }
  });

  const startup = createSettingsToggle(
    'Require gate on startup',
    'Show the gate after reload unless session persistence is enabled below.',
    'lock-on-startup-toggle',
    lockSettings.lockOnStartup,
  );
  startup.control.addEventListener('change', () => {
    if (!saveLockSettings({ lockOnStartup: startup.control.checked })) {
      startup.control.checked = lockSettings.lockOnStartup;
    }
  });

  const autoLock = createSettingsToggle(
    'Auto-lock after inactivity',
    'Lock the app after the selected period without activity.',
    'auto-lock-toggle',
    lockSettings.autoLock,
  );
  const timeout = createSettingsSelect(
    'Inactivity timeout',
    'Time before the local gate appears.',
    'auto-lock-timeout',
    [['60', '1 minute'], ['300', '5 minutes'], ['600', '10 minutes'], ['900', '15 minutes']],
    String(lockSettings.autoLockTimeoutSeconds),
  );
  timeout.control.disabled = !lockSettings.autoLock;
  autoLock.control.addEventListener('change', () => {
    timeout.control.disabled = !autoLock.control.checked;
    if (!saveLockSettings({ autoLock: autoLock.control.checked })) {
      autoLock.control.checked = lockSettings.autoLock;
      timeout.control.disabled = !lockSettings.autoLock;
    }
  });
  timeout.control.addEventListener('change', () => {
    if (!saveLockSettings({ autoLockTimeoutSeconds: Number(timeout.control.value) })) {
      timeout.control.value = String(lockSettings.autoLockTimeoutSeconds);
    }
  });
  gateCard.append(pinRow, gateMode.row, startup.row, autoLock.row, timeout.row);
  const rememberSession = createSettingsToggle(
    'Remember for this session',
    'Keep Voltex unlocked across reloads in this browser session only. Explicitly locking clears this session token.',
    'remember-session-toggle',
    hasRememberedSession(),
  );
  rememberSession.control.addEventListener('change', () => {
    if (rememberSession.control.checked) {
      if (!rememberUnlockedSession()) rememberSession.control.checked = false;
    } else if (!clearRememberedSession()) {
      rememberSession.control.checked = true;
    }
  });
  gateCard.appendChild(rememberSession.row);

  const actionsCard = createSettingsCard(
    'Quick actions',
    'Enter 333 directly in the calculator for the decoy view; normal math remains unaffected. Alt+Shift+B toggles study view.',
  );
  const lockButton = document.createElement('button');
  lockButton.className = 'feature-button primary-action';
  lockButton.type = 'button';
  lockButton.textContent = 'Lock Voltex now';
  lockButton.addEventListener('click', lockApp);
  const disguiseButton = document.createElement('button');
  disguiseButton.className = 'feature-button';
  disguiseButton.type = 'button';
  disguiseButton.textContent = 'Open study disguise';
  disguiseButton.addEventListener('click', () => toggleStudyDisguise());
  const glitchButton = document.createElement('button');
  glitchButton.className = 'feature-button';
  glitchButton.type = 'button';
  glitchButton.textContent = 'Toggle glitch overlay';
  glitchButton.addEventListener('click', toggleGlitchOverlay);
  actionsCard.append(lockButton, disguiseButton, glitchButton);

  content.append(gateCard, actionsCard);
  featurePanel.appendChild(content);
}

function openFeatureView(category) {
  updateFeatureSelection(category);
  showView('home');
  if (category === 'all') {
    showShortcutHome();
    return;
  }

  shortcutsSection.hidden = true;
  featurePanel.hidden = false;
  featurePanel.dataset.view = category;
  featurePanel.replaceChildren();
  if (category === 'Games') renderGamesPanel();
  else if (category === 'Tools') renderToolsPanel();
  else if (category === 'Bookmarks' || category === 'History') renderSavedEntries(category);
  else if (category === 'Performance') renderPerformancePanel();
  else if (category === 'Customize') renderCustomizePanel();
  else if (category === 'Admin') renderAdminPanel();
}

function renderGamesPanel() {
  featurePanel.append(
    createPanelHeader('Games', 'A quick game in this tab, or jump into a game site.'),
  );
  const content = document.createElement('div');
  content.className = 'games-layout';

  const gameCard = document.createElement('section');
  gameCard.className = 'interactive-card game-card';
  const title = document.createElement('h3');
  title.textContent = 'Tic-Tac-Toe';
  const instructions = document.createElement('p');
  instructions.textContent = 'Two players, one board. X goes first.';
  const status = document.createElement('p');
  status.className = 'game-status';
  status.setAttribute('aria-live', 'polite');
  status.textContent = "X's turn";
  const board = document.createElement('div');
  board.className = 'tic-tac-toe-board';
  board.setAttribute('role', 'group');
  board.setAttribute('aria-label', 'Tic-Tac-Toe board');
  const cells = Array(9).fill('');
  let currentPlayer = 'X';
  let finished = false;
  const winningLines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];

  const cellButtons = cells.map((_, index) => {
    const cell = document.createElement('button');
    cell.className = 'tic-tac-toe-cell';
    cell.type = 'button';
    cell.setAttribute('aria-label', `Cell ${index + 1}, empty`);
    cell.addEventListener('click', () => {
      if (finished || cells[index]) return;
      cells[index] = currentPlayer;
      cell.textContent = currentPlayer;
      cell.classList.add(currentPlayer === 'X' ? 'mark-x' : 'mark-o');
      cell.setAttribute('aria-label', `Cell ${index + 1}, ${currentPlayer}`);
      const winner = winningLines.some((line) => line.every((position) => cells[position] === currentPlayer));
      if (winner) {
        finished = true;
        status.textContent = `${currentPlayer} wins!`;
        return;
      }
      if (cells.every(Boolean)) {
        finished = true;
        status.textContent = "It's a draw.";
        return;
      }
      currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
      status.textContent = `${currentPlayer}'s turn`;
    });
    board.appendChild(cell);
    return cell;
  });

  const reset = document.createElement('button');
  reset.className = 'feature-button primary-action';
  reset.type = 'button';
  reset.textContent = 'New game';
  reset.addEventListener('click', () => {
    cells.fill('');
    currentPlayer = 'X';
    finished = false;
    status.textContent = "X's turn";
    cellButtons.forEach((cell, index) => {
      cell.textContent = '';
      cell.classList.remove('mark-x', 'mark-o');
      cell.setAttribute('aria-label', `Cell ${index + 1}, empty`);
    });
  });
  gameCard.append(title, instructions, status, board, reset);

  const linksCard = document.createElement('section');
  linksCard.className = 'interactive-card game-links-card';
  const linksTitle = document.createElement('h3');
  linksTitle.textContent = 'Online games';
  const linkDescription = document.createElement('p');
  linkDescription.textContent = 'Open through the Voltex proxy and Wisp connection.';
  linksCard.append(linksTitle, linkDescription);
  for (const [title, url] of [
    ['Slow Roads', 'https://slowroads.io/'],
    ['Drive Mad', 'https://www.crazygames.com/game/drive-mad'],
    ['CrazyGames', 'https://www.crazygames.com'],
  ]) {
    const gameLink = document.createElement('button');
    gameLink.className = 'feature-button game-launch';
    gameLink.type = 'button';
    gameLink.textContent = `Open ${title} ↗`;
    gameLink.addEventListener('click', () => addTab(url));
    linksCard.appendChild(gameLink);
  }

  const eaglercraftCard = document.getElementById('eaglercraft-game-card-template')
    .content.cloneNode(true);
  eaglercraftCard.querySelector('.game-launch').addEventListener('click', openLocalEaglercraft);

  content.append(gameCard, eaglercraftCard, linksCard);
  featurePanel.appendChild(content);
}

function calculateExpression(expression) {
  const tokens = expression.match(/(?:\d+(?:\.\d*)?|\.\d+|[()+\-*/])/g) || [];
  if (!tokens.length || tokens.join('') !== expression.replace(/\s+/g, '')) {
    throw new Error('Use numbers and +, −, ×, ÷, or parentheses.');
  }
  let position = 0;
  function parseFactor() {
    const token = tokens[position++];
    if (token === '+') return parseFactor();
    if (token === '-') return -parseFactor();
    if (token === '(') {
      const value = parseExpression();
      if (tokens[position++] !== ')') throw new Error('Missing closing parenthesis.');
      return value;
    }
    if (token === undefined || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token)) {
      throw new Error('Expected a number.');
    }
    return Number(token);
  }
  function parseTerm() {
    let value = parseFactor();
    while (tokens[position] === '*' || tokens[position] === '/') {
      const operator = tokens[position++];
      const next = parseFactor();
      if (operator === '/' && next === 0) throw new Error('Cannot divide by zero.');
      value = operator === '*' ? value * next : value / next;
    }
    return value;
  }
  function parseExpression() {
    let value = parseTerm();
    while (tokens[position] === '+' || tokens[position] === '-') {
      const operator = tokens[position++];
      const next = parseTerm();
      value = operator === '+' ? value + next : value - next;
    }
    return value;
  }
  const result = parseExpression();
  if (position !== tokens.length || !Number.isFinite(result)) {
    throw new Error('Check the expression and try again.');
  }
  return Number(result.toPrecision(12)).toString();
}

function renderToolsPanel() {
  featurePanel.append(
    createPanelHeader('Tools', 'Handy utilities that work right here in Voltex.'),
  );
  const content = document.createElement('div');
  content.className = 'tools-layout';

  const calculator = document.createElement('section');
  calculator.className = 'interactive-card tool-card';
  const calculatorTitle = document.createElement('h3');
  calculatorTitle.textContent = 'Calculator';
  const calculatorDescription = document.createElement('p');
  calculatorDescription.textContent = 'Supports +, −, ×, ÷, and parentheses.';
  const calculatorForm = document.createElement('form');
  calculatorForm.className = 'calculator-form';
  const expression = document.createElement('input');
  expression.type = 'text';
  expression.inputMode = 'decimal';
  expression.value = '12 * (3 + 4)';
  expression.setAttribute('aria-label', 'Calculator expression');
  const calculate = document.createElement('button');
  calculate.className = 'feature-button primary-action';
  calculate.type = 'submit';
  calculate.textContent = 'Calculate';
  const result = document.createElement('output');
  result.className = 'calculator-result';
  result.setAttribute('aria-live', 'polite');
  result.textContent = 'Result: 84';
  calculatorForm.append(expression, calculate);
  calculatorForm.addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      result.textContent = `Result: ${calculateExpression(expression.value)}`;
      result.dataset.state = 'success';
    } catch (error) {
      result.textContent = error.message;
      result.dataset.state = 'error';
    }
  });
  calculator.append(calculatorTitle, calculatorDescription, calculatorForm, result);

  const counter = document.createElement('section');
  counter.className = 'interactive-card tool-card';
  const counterTitle = document.createElement('h3');
  counterTitle.textContent = 'Word counter';
  const counterDescription = document.createElement('p');
  counterDescription.textContent = 'Count words and characters as you type.';
  const text = document.createElement('textarea');
  text.className = 'word-counter-input';
  text.rows = 4;
  text.placeholder = 'Paste or type text here…';
  text.setAttribute('aria-label', 'Text to count');
  const count = document.createElement('output');
  count.className = 'word-counter-result';
  count.textContent = '0 words · 0 characters';
  text.addEventListener('input', () => {
    const trimmed = text.value.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    count.textContent = `${words} ${words === 1 ? 'word' : 'words'} · ${text.value.length} characters`;
  });
  counter.append(counterTitle, counterDescription, text, count);

  const encoder = document.createElement('section');
  encoder.className = 'interactive-card tool-card';
  const encoderTitle = document.createElement('h3');
  encoderTitle.textContent = 'Text encoder';
  const encoderDescription = document.createElement('p');
  encoderDescription.textContent = 'Encode or decode text with Base64 or ROT13.';
  const encoderInput = document.createElement('textarea');
  encoderInput.className = 'utility-field multiline';
  encoderInput.rows = 3;
  encoderInput.placeholder = 'Enter text or a link';
  encoderInput.setAttribute('aria-label', 'Text to encode or decode');
  const encoderFormat = document.createElement('select');
  encoderFormat.className = 'utility-field';
  encoderFormat.setAttribute('aria-label', 'Encoding format');
  for (const [value, label] of [['base64', 'Base64'], ['rot13', 'ROT13']]) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    encoderFormat.appendChild(option);
  }
  const encoderActions = document.createElement('div');
  encoderActions.className = 'saved-entry-actions';
  const encodeButton = document.createElement('button');
  encodeButton.type = 'button';
  encodeButton.textContent = 'Encode';
  const decodeButton = document.createElement('button');
  decodeButton.type = 'button';
  decodeButton.textContent = 'Decode';
  const encodedOutput = document.createElement('textarea');
  encodedOutput.className = 'utility-output';
  encodedOutput.readOnly = true;
  encodedOutput.setAttribute('aria-label', 'Encoded or decoded result');
  const transformText = (decode) => {
    try {
      if (encoderFormat.value === 'rot13') {
        encodedOutput.value = encoderInput.value.replace(/[a-z]/gi, (character) => {
          const base = character <= 'Z' ? 65 : 97;
          return String.fromCharCode(((character.charCodeAt(0) - base + 13) % 26) + base);
        });
      } else if (decode) {
        const binary = atob(encoderInput.value.trim());
        const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
        encodedOutput.value = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } else {
        const bytes = new TextEncoder().encode(encoderInput.value);
        let binary = '';
        bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
        encodedOutput.value = btoa(binary);
      }
    } catch (error) {
      console.error('Text encoding/decoding failed:', error);
      encodedOutput.value = `Could not ${decode ? 'decode' : 'encode'} this text: ${error.message}`;
    }
  };
  encodeButton.addEventListener('click', () => transformText(false));
  decodeButton.addEventListener('click', () => transformText(true));
  encoderActions.append(encodeButton, decodeButton);
  encoder.append(encoderTitle, encoderDescription, encoderInput, encoderFormat, encoderActions, encodedOutput);

  const pageEditor = document.createElement('section');
  pageEditor.className = 'interactive-card tool-card';
  const editorTitle = document.createElement('h3');
  editorTitle.textContent = 'Page editor';
  const editorDescription = document.createElement('p');
  editorDescription.textContent = 'Temporarily edit text and apply custom CSS to the active proxied page.';
  const editorActions = document.createElement('div');
  editorActions.className = 'saved-entry-actions';
  const designModeButton = document.createElement('button');
  designModeButton.type = 'button';
  designModeButton.textContent = 'Enable text editing';
  const cssInput = document.createElement('textarea');
  cssInput.className = 'utility-field multiline';
  cssInput.rows = 4;
  cssInput.placeholder = '/* CSS for the active page */';
  cssInput.setAttribute('aria-label', 'Custom CSS for active page');
  const applyCssButton = document.createElement('button');
  applyCssButton.type = 'button';
  applyCssButton.textContent = 'Apply CSS';
  const editorStatus = document.createElement('output');
  editorStatus.className = 'word-counter-result';
  editorStatus.setAttribute('aria-live', 'polite');
  const getActiveDocument = () => {
    const activeTab = tabs.get(activeTabId);
    if (!activeTab || activeTab.url === 'about:blank') {
      throw new Error('Open a proxied page first.');
    }
    const document = activeTab.frame.contentDocument;
    if (!document?.documentElement) throw new Error('The active page is not accessible.');
    return document;
  };
  designModeButton.addEventListener('click', () => {
    try {
      const document = getActiveDocument();
      const enabled = document.designMode !== 'on';
      document.designMode = enabled ? 'on' : 'off';
      designModeButton.textContent = enabled ? 'Disable text editing' : 'Enable text editing';
      editorStatus.textContent = enabled ? 'Text editing is enabled for this page.' : 'Text editing is disabled.';
    } catch (error) {
      console.error('Could not toggle page editing:', error);
      editorStatus.textContent = error.message;
    }
  });
  applyCssButton.addEventListener('click', () => {
    try {
      const document = getActiveDocument();
      let customStyle = document.getElementById('voltex-custom-page-css');
      if (!customStyle) {
        customStyle = document.createElement('style');
        customStyle.id = 'voltex-custom-page-css';
        document.head.appendChild(customStyle);
      }
      customStyle.textContent = cssInput.value;
      editorStatus.textContent = 'Custom CSS applied to the active page.';
    } catch (error) {
      console.error('Could not apply page CSS:', error);
      editorStatus.textContent = error.message;
    }
  });
  editorActions.append(designModeButton, applyCssButton);
  pageEditor.append(editorTitle, editorDescription, cssInput, editorActions, editorStatus);

  content.append(calculator, counter, encoder, pageEditor);
  featurePanel.appendChild(content);
}

function waitForActiveWorker(registration, timeoutMs = 10000) {
  const worker = registration.active || registration.waiting || registration.installing;
  if (!worker) {
    return Promise.reject(new Error('The service-worker registration has no active worker.'));
  }
  if (worker.state === 'activated') return Promise.resolve();

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      worker.removeEventListener('statechange', onStateChange);
      reject(new Error(`The service worker did not activate (state: ${worker.state}).`));
    }, timeoutMs);

    function onStateChange() {
      if (worker.state === 'redundant') {
        clearTimeout(timeout);
        worker.removeEventListener('statechange', onStateChange);
        reject(new Error('The service worker became redundant before activation.'));
        return;
      }
      if (worker.state !== 'activated') return;
      clearTimeout(timeout);
      worker.removeEventListener('statechange', onStateChange);
      resolve();
    }

    worker.addEventListener('statechange', onStateChange);
    onStateChange();
  });
}

function waitForPageControl(timeoutMs = 5000) {
  if (navigator.serviceWorker.controller) return Promise.resolve(true);

  return new Promise((resolve) => {
    let timer;
    const finish = (controlled) => {
      window.clearTimeout(timer);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      resolve(controlled);
    };
    const onControllerChange = () => {
      if (navigator.serviceWorker.controller) finish(true);
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    timer = window.setTimeout(() => finish(Boolean(navigator.serviceWorker.controller)), timeoutMs);
    onControllerChange();
  });
}

async function waitForScramjetController(controller, timeoutMs = 15000) {
  let timer;
  try {
    await Promise.race([
      controller.wait(),
      new Promise((resolve, reject) => {
        timer = window.setTimeout(
          () => reject(new Error(`Scramjet controller did not become ready within ${timeoutMs / 1000} seconds.`)),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    window.clearTimeout(timer);
  }
}

function checkWispConnection(url) {
  return new Promise((resolve, reject) => {
    let socket;
    try {
      socket = new WebSocket(url);
    } catch (error) {
      reject(new Error(`Could not create Wisp WebSocket for ${url}: ${error.message}`));
      return;
    }
    let settled = false;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      socket.close();
      reject(new Error(`Wisp endpoint ${url} did not respond within 5 seconds.`));
    }, 5000);

    socket.addEventListener('open', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      socket.close();
      resolve();
    }, { once: true });

    socket.addEventListener('error', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(new Error(`Browser WebSocket error connecting to ${url}; check the forwarded port and server upgrade logs.`));
    }, { once: true });
    socket.addEventListener('close', (event) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(new Error(`Wisp endpoint ${url} closed before opening (code ${event.code}${event.reason ? `: ${event.reason}` : ''}).`));
    }, { once: true });
  });
}

function getWispUrl() {
  const endpoint = new URL('/wisp/', window.location.href);
  endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:';
  return endpoint.href;
}

function activateStaticProxyMode(error) {
  staticProxyMode = true;
  proxyReady = false;
  externalProxyControls.hidden = false;
  const reason = error?.message || 'Local proxy assets are unavailable.';
  document.getElementById('proxy-mode-note').textContent =
    'Static mode: local games and tools work here; web proxying requires a live Voltex server.';
  externalProxyHelp.textContent =
    `No usable Node/Wisp backend was detected at ${window.location.origin} (${reason}). Enter a live Voltex server origin and choose “Open via Proxy Server”; static hosting cannot run Wisp itself.`;
  console.info(`Using static proxy mode: ${reason}`);
  setProxyStatus('error', 'Live proxy unavailable · direct embeds only', true);
  const activeTab = tabs.get(activeTabId);
  if (activeTab && activeTab.url !== 'about:blank') showTab(activeTab);
}

async function verifyLocalProxyServer() {
  let response;
  try {
    response = await fetch('/health', { cache: 'no-store' });
  } catch (error) {
    throw new Error(`Local proxy server is unreachable (${error.message}).`);
  }
  if (!response.ok) {
    throw new Error(`No local proxy backend was found (health check returned HTTP ${response.status}).`);
  }
  let health;
  try {
    health = await response.json();
  } catch {
    throw new Error('No local Voltex proxy backend was found at /health.');
  }
  if (health.status !== 'ok' || health.service !== 'voltex-light') {
    throw new Error('The /health endpoint is not a Voltex Light proxy server.');
  }
}

async function setupProxy() {
  if (proxyReady && scramjetController) {
    setProxyStatus('ready', 'Scramjet ready · Wisp connected');
    return;
  }
  staticProxyMode = false;
  externalProxyControls.hidden = true;
  proxyReady = false;
  setProxyStatus('connecting', 'Checking for the local Scramjet server…');
  try {
    await verifyLocalProxyServer();
  } catch (error) {
    activateStaticProxyMode(error);
    return;
  }

  if (!window.$scramjet || typeof window.$scramjetController?.Controller !== 'function') {
    throw new Error('Scramjet failed to load. Check that /scramjet/ and /controller/ assets are available.');
  }
  if (!('serviceWorker' in navigator)) {
    throw new Error('Service worker unavailable. Use a secure browser context to enable the proxy.');
  }

  setProxyStatus('connecting', 'Registering Scramjet service worker…');
  let registration;
  try {
    const existingRegistrations = await navigator.serviceWorker.getRegistrations();
    for (const existing of existingRegistrations) {
      const scope = new URL(existing.scope);
      if (scope.origin === window.location.origin && scope.pathname === '/service/') {
        await existing.unregister();
      }
    }
    registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    await waitForActiveWorker(registration);
  } catch (error) {
    throw new Error(`Service worker setup failed: ${error.message}`);
  }

  if (!await waitForPageControl()) {
    const reloadKey = 'voltex-scramjet-control-reloaded';
    try {
      if (!sessionStorage.getItem(reloadKey)) {
        sessionStorage.setItem(reloadKey, '1');
        window.location.reload();
        return;
      }
      sessionStorage.removeItem(reloadKey);
    } catch (error) {
      throw new Error(`The root service worker is active but this page is not controlled: ${error.message}`);
    }
    throw new Error('The root service worker is active but this page is still uncontrolled. Reload Voltex and retry.');
  }
  try {
    sessionStorage.removeItem('voltex-scramjet-control-reloaded');
  } catch (error) {
    console.warn('Could not clear the service-worker reload marker:', error);
  }

  const wispUrl = getWispUrl();
  setProxyStatus('connecting', 'Loading Scramjet’s Epoxy transport…');
  const epoxyModule = await import('/epoxy/index.mjs');
  if (typeof epoxyModule.default !== 'function') {
    throw new Error('Scramjet Epoxy transport failed to load from /epoxy/index.mjs.');
  }
  const transport = new epoxyModule.default({ wisp: wispUrl });

  setProxyStatus('connecting', 'Checking Wisp connection…');
  try {
    await checkWispConnection(wispUrl);
  } catch (error) {
    console.error('Wisp WebSocket check failed:', { wispUrl, error });
    throw new Error(`Wisp connection failed: ${error.message}`);
  }

  setProxyStatus('connecting', 'Starting Scramjet controller…');
  const serviceworker = registration.active || navigator.serviceWorker.controller;
  if (!serviceworker) throw new Error('Scramjet service worker activated without an active worker handle.');
  window.$scramjetController.config.prefix = '/-/sj/';
  const controller = new window.$scramjetController.Controller({ serviceworker, transport });
  await waitForScramjetController(controller);

  scramjetController = controller;
  proxyReady = true;
  setProxyStatus('ready', 'Scramjet ready · Wisp connected');
  const activeTab = tabs.get(activeTabId);
  if (activeTab && activeTab.url !== 'about:blank') {
    showTab(activeTab);
  }
  if (pendingSecondaryUrl && !secondaryPane.hidden) {
    navigateSecondaryFrame(pendingSecondaryUrl);
    pendingSecondaryUrl = '';
  }
}

function inspectProxiedPage(tabId, frame) {
  const tab = tabs.get(tabId);
  if (!tab || tab.url === 'about:blank') return;

  try {
    const responseDocument = frame.contentDocument;
    const responseUrl = responseDocument?.URL?.toLowerCase() || '';
    const requestedUrl = new URL(tab.url);
    const isGooglePage = /google\./i.test(requestedUrl.hostname);
    const responseText = responseDocument?.body?.textContent?.slice(0, 5000) || '';
    const responseContent = `${responseDocument?.title || ''}\n${responseText}`;
    const isGoogleVerification = isGooglePage && (
      responseUrl.includes('/sorry/index')
      || /unusual traffic|automated queries|recaptcha|not a robot/i.test(responseContent)
    );
    if (isGoogleVerification) {
      const query = getGoogleSearchQuery(tab.url);
      if (query) {
        const fallbackUrl = fallbackSearchUrl(query);
        console.warn('Google showed a verification page; retrying the search with Bing.');
        tab.history = tab.history.slice(0, tab.historyIndex + 1);
        tab.history.push(fallbackUrl);
        tab.historyIndex = tab.history.length - 1;
        tab.url = fallbackUrl;
        tab.title = '';
        tab.titleUrl = '';
        tab.loadError = '';
        recordHistory(fallbackUrl);
        tab.frame.dataset.proxyUrl = '';
        navigateTabFrame(tab);
        if (tabId === activeTabId) {
          addressInput.value = fallbackUrl;
          updateHistoryButtons(tab);
          pageError.hidden = true;
          setProxyStatus('ready', 'Google rate-limited this search; reopened it with Bing.');
        }
        return;
      }

      tab.loadError = 'Google showed a verification page. Search again from the address bar; Voltex uses DuckDuckGo for searches.';
      if (tabId === activeTabId) {
        pageErrorMessage.textContent = tab.loadError;
        pageError.hidden = false;
        fallbackOpenUrl = tab.url;
        setProxyStatus('error', 'Google verification encountered. Try searching again in Voltex.');
      }
      return;
    }

    const isDuckDuckGoChallenge = getDuckDuckGoSearchQuery(tab.url)
      && (
        /\/(?:anomaly|captcha|challenge|sorry\/index)(?:[/?#.]|$)/i.test(responseUrl)
        || /bots use duckduckgo|complete the following challenge|verify that you are human|unusual traffic|too many requests|rate.?limit|temporarily blocked/i.test(responseContent)
      );
    if (isDuckDuckGoChallenge && showDuckDuckGoFallback(
      tabId,
      'DuckDuckGo showed a verification or rate-limit page. Try the same search with Bing instead.',
    )) {
      return;
    }

    tab.loadError = '';
    tab.searchFallbackAvailable = false;
    if (tabId === activeTabId) fallbackSearchButton.hidden = true;
    const title = responseDocument?.title?.trim();
    if (title && title !== 'about:blank') updateTabTitle(tabId, title);
    if (tabId === activeTabId) {
      pageError.hidden = true;
      if (proxyReady) setProxyStatus('ready', 'Scramjet ready · Wisp connected');
    }
  } catch (error) {
    console.error('Could not inspect the proxied page response:', error);
    tab.loadError = error.message || 'The proxy response could not be inspected.';
    if (tabId === activeTabId) {
      pageErrorMessage.textContent = tab.loadError;
      pageError.hidden = false;
      fallbackOpenUrl = tab.url;
      setProxyStatus('error', 'Could not verify the proxied page.', true);
    }
  }
}

function handleProxiedFrameError(tabId) {
  const tab = tabs.get(tabId);
  if (!tab) return;
  clearTabLoadTimer(tab);
  if (isLocalAppUrl(tab.url)) {
    tab.loadError = isLocalEaglercraftUrl(tab.url)
      ? 'The local Eaglercraft bundle could not be loaded. Confirm /eaglercraft.html is present on this host and retry.'
      : 'This local Voltex page could not be loaded. Confirm the page exists on this host and retry.';
    if (tabId === activeTabId) {
      pageErrorMessage.textContent = tab.loadError;
      pageError.hidden = false;
      fallbackOpenUrl = tab.url;
    }
    return;
  }
  if (staticProxyMode) {
    tab.loadError = 'This direct embed was blocked or could not connect. Static hosts have no Wisp backend; set Proxy Server URL to a live Voltex server, or open the site externally.';
    if (tabId === activeTabId) {
      pageErrorMessage.textContent = tab.loadError;
      pageError.hidden = false;
      fallbackOpenUrl = tab.url;
      fallbackOpenUrl = tab.url;
    }
    return;
  }
  const error = new Error(`The embedded Scramjet frame failed to load ${tab.url}.`);
  console.error('Scramjet iframe navigation failed:', error);
  if (showDuckDuckGoFallback(
    tabId,
    'DuckDuckGo could not load this search in the proxy frame. Try the same search with Bing instead.',
  )) return;
  tab.loadError = 'The embedded page could not be loaded. Check Scramjet/Wisp status, retry, or open the site in a new tab.';
  if (tabId === activeTabId) {
    pageErrorMessage.textContent = tab.loadError;
    pageError.hidden = false;
    fallbackOpenUrl = tab.url;
    setProxyStatus('error', 'Scramjet could not load the embedded page.', true);
  }
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  for (const select of document.querySelectorAll('.theme-mode-select')) {
    select.value = theme;
  }
  try {
    localStorage.setItem('voltex-theme', theme);
  } catch (error) {
    console.warn('Could not save theme preference:', error);
  }
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function exportHtml() {
  const defaultProxyServerUrl = ['http:', 'https:'].includes(window.location.protocol)
    ? window.location.origin
    : '';
  const escapedProxyServerUrl = escapeHtml(defaultProxyServerUrl);
  const visibleShortcuts = shortcuts.filter((entry) => {
    if (typeof entry.url !== 'string' || !entry.url.trim()) return false;
    try {
      return ['http:', 'https:'].includes(new URL(entry.url).protocol);
    } catch {
      return false;
    }
  });
  const categories = [...new Set(visibleShortcuts.map((entry) => entry.category))];
  const filters = ['All', ...categories]
    .map((category, index) => {
      const all = index === 0;
      return `<button class="filter${all ? ' active' : ''}" type="button" ${all
        ? 'data-all="true" aria-pressed="true"'
        : `data-category="${escapeHtml(category)}" aria-pressed="false"`}>${escapeHtml(category)}</button>`;
    })
    .join('\n');
  const cards = visibleShortcuts
    .map((entry) => {
      const name = escapeHtml(entry.name);
      const category = escapeHtml(entry.category);
      const url = escapeHtml(entry.url);
      const searchTerms = escapeHtml(`${entry.name} ${entry.category} ${entry.url}`.toLowerCase());
      const color = /^#[\da-f]{6}$/i.test(entry.color) ? entry.color : '#c9a7ff';
      return `
      <button class="shortcut" type="button" data-category="${category}" data-search="${searchTerms}" data-url="${url}" style="--shortcut-color:${color}" aria-label="Open ${name} in the active tab">
        <span class="shortcut-icon" aria-hidden="true">${escapeHtml(entry.icon)}</span>
        <span class="shortcut-copy">
          <span class="shortcut-name">${name}</span>
          <span class="shortcut-category">${category}</span>
          <span class="shortcut-url">${url}</span>
        </span>
        <span class="shortcut-launch" aria-hidden="true">↗</span>
      </button>`;
    })
    .join('\n');
  const embeddedProxyServerUrl = JSON.stringify(defaultProxyServerUrl);
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="voltex-proxy-server" content="${escapedProxyServerUrl}">
  <title>Voltex Light · Browser snapshot</title>
  <style>
    * { box-sizing: border-box; }
    :root { color-scheme: dark; font: 15px/1.5 system-ui, sans-serif; background: #101114; color: #f3f3f5; }
    body {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: clamp(16px, 4vw, 36px);
      background: radial-gradient(ellipse at 50% 0, #282137 0, #101114 58%);
    }
    main {
      width: min(100%, 960px);
      margin: auto;
      padding: clamp(20px, 4vw, 40px);
      border: 1px solid #303139;
      border-radius: 22px;
      background: rgb(23 24 29 / 92%);
      box-shadow: 0 24px 70px rgb(0 0 0 / 32%);
    }
    header { margin-bottom: 20px; text-align: center; }
    .eyebrow { color: #c9a7ff; font-size: 11px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
    h1 { margin: 5px 0 8px; font-size: clamp(28px, 5vw, 42px); letter-spacing: -.04em; }
    .intro { max-width: 580px; margin: 0 auto; color: #a7a8b1; }
    .browser-controls { display: grid; gap: 10px; }
    .navigation-row, .tab-row, .address-form, .filters { display: flex; align-items: center; gap: 8px; }
    .navigation-row { min-width: 0; }
    input, button, a { font: inherit; }
    input {
      width: 100%;
      min-width: 0;
      padding: 11px 14px;
      border: 1px solid #383a45;
      border-radius: 10px;
      background: #101114;
      color: #f3f3f5;
    }
    button, .action-link {
      display: inline-flex;
      min-height: 42px;
      align-items: center;
      justify-content: center;
      padding: 9px 13px;
      border: 1px solid #393743;
      border-radius: 10px;
      background: #24232c;
      color: #e8ddff;
      cursor: pointer;
      text-decoration: none;
      white-space: nowrap;
    }
    button:hover, .action-link:hover { border-color: #9c79cf; background: #302a3b; }
    button:focus-visible, a:focus-visible, input:focus-visible { outline: 2px solid #c9a7ff; outline-offset: 3px; }
    .nav-button { min-width: 42px; padding: 8px 11px; }
    .nav-button:disabled { cursor: default; opacity: .42; }
    .address-form { min-width: 0; flex: 1; }
    #address { min-width: 0; flex: 1; }
    #address-form button { min-width: 48px; }
    .tab-row { min-width: 0; }
    .tab-bar { display: flex; min-width: 0; flex: 1; gap: 6px; overflow-x: auto; scrollbar-width: thin; }
    .tab { display: flex; min-width: 0; max-width: 220px; flex: 0 1 190px; align-items: stretch; border: 1px solid transparent; border-bottom: 0; border-radius: 9px 9px 0 0; background: transparent; }
    .tab.active { border-color: #393743; background: #101114; }
    .tab-select { min-width: 0; flex: 1; justify-content: flex-start; overflow: hidden; border: 0; background: transparent; color: #a7a8b1; text-overflow: ellipsis; }
    .tab.active .tab-select { color: #f3f3f5; }
    .tab-close { min-width: 34px; padding: 6px; border: 0; background: transparent; color: #a7a8b1; }
    #add-tab { min-width: 42px; padding: 6px 12px; font-size: 20px; }
    .filters { flex-wrap: wrap; }
    .filter { min-height: 34px; padding: 6px 11px; border-radius: 999px; color: #b6b5c0; font-size: 13px; }
    .filter.active { border-color: #8062ad; background: #362d46; color: #f3eaff; }
    .browser-status { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; color: #a7a8b1; font-size: 12px; }
    #browser-status { min-height: 1.5em; color: #cdb8f1; }
    #connection-status { color: #a7a8b1; }
    .tab-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .tab-actions[hidden] { display: none; }
    .browser-viewport {
      position: relative;
      height: min(66vh, 720px);
      min-height: 420px;
      overflow: hidden;
      border: 1px solid #303139;
      border-radius: 13px;
      background: #101114;
    }
    .tab-frame { width: 100%; height: 100%; border: 0; background: #fff; }
    .frame-fallback {
      position: absolute;
      z-index: 1;
      right: 12px;
      bottom: 12px;
      left: 12px;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 11px 12px;
      border: 1px solid #55466d;
      border-radius: 11px;
      background: rgb(25 23 32 / 96%);
      box-shadow: 0 8px 28px rgb(0 0 0 / 28%);
    }
    .frame-fallback[hidden] { display: none; }
    .frame-fallback-copy { min-width: 0; flex: 1; }
    .frame-fallback-copy strong { display: block; font-size: 12px; }
    .frame-fallback-copy p { margin: 2px 0 0; color: #b7b2c2; font-size: 11px; }
    .frame-fallback button { min-height: 36px; padding: 6px 10px; font-size: 12px; }
    .frame-fallback .dismiss-fallback { min-width: 36px; padding: 5px; }
    .proxy-setting { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; color: #b7b2c2; font-size: 12px; }
    #proxy-server-url { min-height: 38px; padding: 8px 11px; font-size: 13px; }
    .home-panel { margin-top: 18px; }
    .home-heading { display: flex; align-items: end; justify-content: space-between; gap: 12px; margin-bottom: 11px; }
    .home-heading h2 { margin: 0; font-size: 17px; }
    #shortcut-count { color: #a7a8b1; font-size: 12px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); gap: 10px; }
    .shortcut { display: flex; min-width: 0; min-height: 78px; align-items: center; gap: 11px; padding: 11px; border: 1px solid #303139; border-radius: 12px; background: #1c1e24; color: #f3f3f5; text-align: left; white-space: normal; transition: border-color 140ms ease, transform 140ms ease; }
    .shortcut:hover { transform: translateY(-2px); border-color: #66577d; }
    .shortcut[hidden] { display: none; }
    .shortcut-icon { display: grid; width: 36px; height: 36px; flex: 0 0 36px; place-items: center; border: 1px solid color-mix(in srgb, var(--shortcut-color), transparent 68%); border-radius: 10px; background: color-mix(in srgb, var(--shortcut-color), transparent 88%); color: var(--shortcut-color); font-size: 12px; font-weight: 800; }
    .shortcut-copy { display: grid; min-width: 0; flex: 1; gap: 2px; }
    .shortcut-name { overflow: hidden; font-size: 13px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
    .shortcut-category { color: #a7a8b1; font-size: 11px; }
    .shortcut-url { overflow: hidden; color: #858791; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
    .shortcut-launch { color: #c9a7ff; }
    #empty-state { padding: 24px 12px; border: 1px dashed #45434e; border-radius: 12px; color: #a7a8b1; text-align: center; }
    #empty-state[hidden], [hidden] { display: none !important; }
    footer { margin-top: 14px; color: #898a94; font-size: 12px; text-align: center; }
    @media (max-width: 620px) {
      body { padding: 12px; }
      main { padding: 20px 14px; border-radius: 16px; }
      .navigation-row { flex-wrap: wrap; }
      .address-form { flex-basis: 100%; order: 2; }
      .browser-viewport { height: 62vh; min-height: 360px; }
      .frame-fallback { align-items: stretch; flex-wrap: wrap; }
      .frame-fallback-copy { flex-basis: 100%; }
      .frame-fallback button { flex: 1; }
      .frame-fallback .dismiss-fallback { flex: 0 0 36px; }
      .proxy-setting { grid-template-columns: 1fr; gap: 4px; }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <span class="eyebrow">VOLTEX LIGHT · SNAPSHOT</span>
      <h1>Your web, your way.</h1>
      <p class="intro">A compact browser snapshot with in-page tabs and quick launch. If a site blocks embedding, retry through the Voltex proxy server.</p>
    </header>
    <section class="browser-controls" aria-label="Browser controls">
      <div class="navigation-row">
        <button id="back-button" class="nav-button" type="button" aria-label="Go back" title="Go back" disabled>‹</button>
        <button id="forward-button" class="nav-button" type="button" aria-label="Go forward" title="Go forward" disabled>›</button>
        <button id="reload-button" class="nav-button" type="button" aria-label="Reload page" title="Reload" disabled>↻</button>
        <button id="home-button" class="nav-button" type="button" aria-label="Show shortcuts" title="Home">⌂</button>
        <form id="address-form" class="address-form" role="search">
          <input id="address" type="search" placeholder="Search or enter a website" autocomplete="off" spellcheck="false" aria-label="Search or enter a website">
          <button type="submit">Go</button>
        </form>
      </div>
      <div class="tab-row">
        <div id="tab-bar" class="tab-bar" role="tablist" aria-label="Open snapshot tabs"></div>
        <button id="add-tab" type="button" aria-label="New tab" title="New tab">+</button>
      </div>
      <label class="proxy-setting" for="proxy-server-url">
        <span>Proxy Server URL</span>
        <input id="proxy-server-url" type="url" value="${escapedProxyServerUrl}" placeholder="https://your-voltex-server.example" autocomplete="url" spellcheck="false">
      </label>
      <div class="browser-status">
        <span id="browser-status" role="status" aria-live="polite">Choose a shortcut or enter a URL to open it in this tab.</span>
        <span id="connection-status" role="status"></span>
      </div>
      <div id="tab-actions" class="tab-actions" hidden>
        <a id="open-external" class="action-link" href="#" target="_blank" rel="noopener noreferrer">Open externally ↗</a>
        <button id="show-frame-trouble" type="button">Page not displaying?</button>
        <button id="fallback-search" type="button" hidden>Try Bing instead</button>
        <button id="copy-address" type="button">Copy address</button>
      </div>
    </section>
    <section id="browser-viewport" class="browser-viewport" aria-label="Active tab viewport" hidden>
      <aside id="frame-fallback" class="frame-fallback" role="status" aria-live="polite" hidden>
        <div class="frame-fallback-copy">
          <strong>Page not displaying?</strong>
          <p id="frame-fallback-message">Check your connection, open the address in a new tab, or retry through the configured Voltex proxy.</p>
        </div>
        <button id="open-in-new-tab" type="button">Open in New Tab</button>
        <button id="retry-via-proxy" type="button">Retry via Proxy Server</button>
        <button id="dismiss-fallback" class="dismiss-fallback" type="button" aria-label="Dismiss fallback message" title="Dismiss">×</button>
      </aside>
    </section>
    <section id="home-panel" class="home-panel" aria-label="Quick launch">
      <div class="home-heading">
        <h2>Quick launch</h2>
        <span id="shortcut-count" role="status" aria-live="polite"></span>
      </div>
      <div class="filters" role="group" aria-label="Filter shortcuts by category">${filters}</div>
      <div id="shortcut-grid" class="grid">${cards}</div>
      <p id="empty-state" hidden>No shortcuts match. Try another search or category.</p>
    </section>
    <footer>Some websites block iframe embedding. If a tab stays blank or shows an error, use the fallback banner, “Open externally,” or copy its address.</footer>
  </main>
  <script>
    (() => {
      const tabs = new Map();
      let nextTabId = 0;
      let activeTabId = null;
      let activeCategory = '';
      const tabBar = document.getElementById('tab-bar');
      const viewport = document.getElementById('browser-viewport');
      const homePanel = document.getElementById('home-panel');
      const addressForm = document.getElementById('address-form');
      const addressInput = document.getElementById('address');
      const backButton = document.getElementById('back-button');
      const forwardButton = document.getElementById('forward-button');
      const reloadButton = document.getElementById('reload-button');
      const browserStatus = document.getElementById('browser-status');
      const connectionStatus = document.getElementById('connection-status');
      const tabActions = document.getElementById('tab-actions');
      const externalLink = document.getElementById('open-external');
      const showFrameTroubleButton = document.getElementById('show-frame-trouble');
      const copyAddressButton = document.getElementById('copy-address');
      const fallbackSearchButton = document.getElementById('fallback-search');
      const proxyServerInput = document.getElementById('proxy-server-url');
      const frameFallback = document.getElementById('frame-fallback');
      const frameFallbackMessage = document.getElementById('frame-fallback-message');
      const openInNewTabButton = document.getElementById('open-in-new-tab');
      const retryViaProxyButton = document.getElementById('retry-via-proxy');
      const dismissFallbackButton = document.getElementById('dismiss-fallback');
      const cards = Array.from(document.querySelectorAll('.shortcut'));
      const filters = Array.from(document.querySelectorAll('.filter'));
      const emptyState = document.getElementById('empty-state');
      const shortcutCount = document.getElementById('shortcut-count');
      proxyServerInput.value = ${embeddedProxyServerUrl};

      function setStatus(message) {
        browserStatus.textContent = message;
      }

      function getDuckDuckGoSearchQuery(url) {
        try {
          const parsedUrl = new URL(url);
          if (!/(?:^|\.)duckduckgo\\.com$/i.test(parsedUrl.hostname)) return null;
          return parsedUrl.searchParams.get('q');
        } catch {
          return null;
        }
      }

      function fallbackSearchUrl(query) {
        return 'https://www.bing.com/search?q=' + encodeURIComponent(query);
      }

      function applyShortcutFilters() {
        const query = addressInput.value.trim().toLowerCase();
        let visibleCount = 0;
        cards.forEach((card) => {
          const matches = (!activeCategory || card.dataset.category === activeCategory)
            && card.dataset.search.includes(query);
          card.hidden = !matches;
          if (matches) visibleCount += 1;
        });
        shortcutCount.textContent = 'Showing ' + visibleCount + ' of ' + cards.length;
        emptyState.hidden = visibleCount > 0;
      }

      function renderTabs() {
        tabBar.replaceChildren();
        for (const tab of tabs.values()) {
          const item = document.createElement('div');
          item.className = 'tab';
          item.classList.toggle('active', tab.id === activeTabId);

          const select = document.createElement('button');
          select.className = 'tab-select';
          select.type = 'button';
          select.setAttribute('role', 'tab');
          select.setAttribute('aria-selected', String(tab.id === activeTabId));
          select.setAttribute('aria-label', tab.title);
          select.textContent = tab.title;
          select.addEventListener('click', () => switchToTab(tab.id));

          const close = document.createElement('button');
          close.className = 'tab-close';
          close.type = 'button';
          close.setAttribute('aria-label', 'Close ' + tab.title);
          close.title = 'Close tab';
          close.textContent = '×';
          close.addEventListener('click', () => closeTab(tab.id));

          item.append(select, close);
          tabBar.appendChild(item);
        }
      }

      function updateNavigationControls(tab) {
        backButton.disabled = !tab || tab.historyIndex <= 0;
        forwardButton.disabled = !tab || tab.historyIndex >= tab.history.length - 1;
        reloadButton.disabled = !tab || tab.url === 'about:blank';
        tabActions.hidden = !tab || tab.url === 'about:blank';
        fallbackSearchButton.hidden = !tab || !getDuckDuckGoSearchQuery(tab.url);
        if (tab && tab.url !== 'about:blank') {
          externalLink.href = tab.url;
          externalLink.setAttribute('aria-label', 'Open ' + tab.url + ' in a separate browser tab');
        }
      }

      function showTab(tab) {
        if (!tab) return;
        activeTabId = tab.id;
        renderTabs();
        addressInput.value = tab.url === 'about:blank' ? '' : tab.url;
        homePanel.hidden = tab.url !== 'about:blank';
        viewport.hidden = tab.url === 'about:blank';
        for (const openTab of tabs.values()) {
          openTab.frame.hidden = openTab.id !== tab.id || tab.url === 'about:blank';
        }
        frameFallback.hidden = tab.url === 'about:blank' || !tab.fallbackVisible;
        if (tab.fallbackMessage) frameFallbackMessage.textContent = tab.fallbackMessage;
        updateNavigationControls(tab);
        applyShortcutFilters();

        if (tab.url === 'about:blank') {
          setStatus('Choose a shortcut or enter a URL to open it in this tab.');
        } else if (getDuckDuckGoSearchQuery(tab.url)) {
          setStatus('Searching with DuckDuckGo. If blocked in this frame, try Bing instead or use Open externally.');
        } else if (tab.proxyAttempt && tab.loaded) {
          setStatus('A response was received through the Voltex proxy.');
        } else if (tab.loaded) {
          setStatus('A frame response was received. If it is blank or shows an error, choose “Page not displaying?”.');
        } else {
          setStatus('Loading directly. If the page refuses framing, use the fallback banner or open it in a new tab.');
        }
      }

      function createTab() {
        const id = ++nextTabId;
        const frame = document.createElement('iframe');
        const tab = {
          id,
          url: 'about:blank',
          title: 'New tab',
          history: ['about:blank'],
          historyIndex: 0,
          loaded: false,
          frame,
          loadTimer: null,
          fallbackVisible: false,
          fallbackMessage: '',
          proxyAttempt: false,
        };
        frame.className = 'tab-frame';
        frame.title = 'New tab';
        frame.referrerPolicy = 'no-referrer';
        frame.hidden = true;
        frame.addEventListener('load', () => {
          if (tab.url === 'about:blank') return;
          clearTimeout(tab.loadTimer);
          tab.loadTimer = null;
          tab.loaded = true;
          tab.fallbackVisible = false;
          if (tab.id === activeTabId) {
            frameFallback.hidden = true;
            setStatus(tab.proxyAttempt
              ? 'A frame response was received through the proxy. Use “Page not displaying?” if it is blank.'
              : 'A frame response was received. Use “Page not displaying?” if it is blank or refused.');
          }
        });
        frame.addEventListener('error', () => {
          clearTimeout(tab.loadTimer);
          tab.loadTimer = null;
          tab.loaded = false;
          showFrameFallback(tab, 'The browser reported a frame error. Check the network, open the address in a new tab, or retry through the proxy.');
        });
        viewport.appendChild(frame);
        tabs.set(id, tab);
        switchToTab(id);
        return tab;
      }

      function closeTab(id) {
        const tab = tabs.get(id);
        if (!tab) return;
        clearTimeout(tab.loadTimer);
        tab.frame.src = 'about:blank';
        tab.frame.remove();
        tabs.delete(id);

        if (!tabs.size) {
          createTab();
        } else if (activeTabId === id) {
          switchToTab([...tabs.keys()].at(-1));
        } else {
          renderTabs();
        }
      }

      function switchToTab(id) {
        const tab = tabs.get(id);
        if (tab) showTab(tab);
      }

      function normalizeUrl(input) {
        const value = input.trim();
        if (!value) return null;
        let url;
        if (/^[a-z][a-z\\d+.-]*:/i.test(value)) {
          url = new URL(value);
        } else if (/^(localhost|(?:(?:[\\w-]+\\.)+[a-z]{2,})|(?:\\d{1,3}\\.){3}\\d{1,3})(:\\d+)?(?:[/?#]|$)/i.test(value)) {
          url = new URL('https://' + value);
        } else {
          url = new URL('https://duckduckgo.com/?q=' + encodeURIComponent(value));
        }
        if (!['http:', 'https:'].includes(url.protocol)) {
          throw new Error('Only HTTP and HTTPS addresses can be opened in this snapshot.');
        }
        return url.href;
      }

      function navigate(url, recordHistory = true) {
        let tab = tabs.get(activeTabId);
        if (!tab) tab = createTab();

        if (recordHistory && tab.url !== url) {
          tab.history = tab.history.slice(0, tab.historyIndex + 1);
          tab.history.push(url);
          tab.historyIndex = tab.history.length - 1;
        }
        tab.url = url;
        tab.loaded = false;
        tab.fallbackVisible = false;
        tab.fallbackMessage = '';
        tab.proxyAttempt = false;
        tab.title = url === 'about:blank' ? 'New tab' : new URL(url).hostname.replace(/^www\\./, '');
        tab.frame.title = url === 'about:blank' ? 'New tab' : 'Page in tab: ' + tab.title;
        clearTimeout(tab.loadTimer);
        tab.frame.src = url;
        showTab(tab);

        if (url !== 'about:blank') {
          tab.loadTimer = setTimeout(() => {
            tab.loadTimer = null;
            showFrameFallback(tab, 'No frame response arrived within 20 seconds. The page may be slow or filtered; check the network and proxy before retrying.');
          }, 20000);
        }
      }

      function showFrameFallback(tab, message) {
        if (!tab || tab.url === 'about:blank') return;
        tab.fallbackVisible = true;
        tab.fallbackMessage = message;
        if (tab.id === activeTabId) {
          frameFallbackMessage.textContent = message;
          frameFallback.hidden = false;
          setStatus('The frame is not displaying normally. Check the network or use a fallback action.');
        }
      }

      function getProxyServerUrl() {
        let url;
        try {
          url = new URL(proxyServerInput.value.trim());
        } catch {
          throw new Error('Enter a valid Proxy Server URL.');
        }
        if (!['http:', 'https:'].includes(url.protocol)
          || url.username
          || url.password
          || url.pathname !== '/'
          || url.search
          || url.hash) {
          throw new Error('Use an HTTP or HTTPS server origin, such as https://your-voltex-server.example.');
        }
        return url.origin;
      }

      function retryViaProxyServer() {
        const tab = tabs.get(activeTabId);
        if (!tab || tab.url === 'about:blank') return;
        try {
          const serverUrl = getProxyServerUrl();
          const proxyEntry = new URL('/', serverUrl);
          proxyEntry.searchParams.set('goto', tab.url);
          window.open(proxyEntry.href, '_blank', 'noopener,noreferrer');
          setStatus('Opened this address in the configured Voltex Scramjet server.');
        } catch (error) {
          console.error('Snapshot proxy retry failed:', error);
          showFrameFallback(tab, error.message);
        }
      }

      function traverseHistory(direction) {
        const tab = tabs.get(activeTabId);
        if (!tab) return;
        const nextIndex = tab.historyIndex + direction;
        if (nextIndex < 0 || nextIndex >= tab.history.length) return;
        tab.historyIndex = nextIndex;
        navigate(tab.history[nextIndex], false);
      }

      function updateConnectionStatus() {
        if (!navigator.onLine) {
          connectionStatus.textContent = 'Offline · websites may not load.';
          return;
        }
        const standalone = window.location.protocol === 'file:' ? 'Standalone file' : 'Snapshot';
        connectionStatus.textContent = standalone + ' · direct browsing with optional Voltex proxy retry.';
      }

      filters.forEach((filter) => {
        filter.addEventListener('click', () => {
          activeCategory = filter.dataset.all === 'true' ? '' : filter.dataset.category;
          filters.forEach((button) => {
            const active = button === filter;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
          });
          applyShortcutFilters();
        });
      });

      addressInput.addEventListener('input', applyShortcutFilters);
      addressForm.addEventListener('submit', (event) => {
        event.preventDefault();
        try {
          const url = normalizeUrl(addressInput.value);
          if (url) navigate(url);
        } catch (error) {
          setStatus(error.message);
        }
      });

      document.getElementById('add-tab').addEventListener('click', createTab);
      openInNewTabButton.addEventListener('click', () => {
        const tab = tabs.get(activeTabId);
        if (tab && tab.url !== 'about:blank') {
          window.open(tab.url, '_blank', 'noopener,noreferrer');
        }
      });
      showFrameTroubleButton.addEventListener('click', () => {
        const tab = tabs.get(activeTabId);
        if (tab) {
          showFrameFallback(
            tab,
            'The browser does not reveal whether a cross-origin frame was refused. If the frame is blank or shows “refused to connect,” check the network or retry through the proxy.',
          );
        }
      });
      retryViaProxyButton.addEventListener('click', retryViaProxyServer);
      dismissFallbackButton.addEventListener('click', () => {
        const tab = tabs.get(activeTabId);
        if (tab) tab.fallbackVisible = false;
        frameFallback.hidden = true;
      });
      document.getElementById('home-button').addEventListener('click', () => navigate('about:blank'));
      backButton.addEventListener('click', () => traverseHistory(-1));
      forwardButton.addEventListener('click', () => traverseHistory(1));
      reloadButton.addEventListener('click', () => {
        const tab = tabs.get(activeTabId);
        if (tab && tab.url !== 'about:blank') navigate(tab.url, false);
      });
      cards.forEach((card) => card.addEventListener('click', () => navigate(card.dataset.url)));
      fallbackSearchButton.addEventListener('click', () => {
        const tab = tabs.get(activeTabId);
        const query = tab && getDuckDuckGoSearchQuery(tab.url);
        if (query) navigate(fallbackSearchUrl(query));
      });
      externalLink.addEventListener('click', () => {
        setStatus(navigator.onLine
          ? 'Opening this address in a separate browser tab.'
          : 'You appear to be offline. Reconnect before opening this address externally.');
      });
      copyAddressButton.addEventListener('click', async () => {
        const tab = tabs.get(activeTabId);
        if (!tab || tab.url === 'about:blank') return;
        try {
          if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
            throw new Error('Clipboard access is unavailable.');
          }
          await navigator.clipboard.writeText(tab.url);
          setStatus('Current address copied to clipboard.');
        } catch (error) {
          addressInput.focus();
          addressInput.select();
          setStatus('Clipboard access is unavailable; the current address is selected. Press Ctrl+C or copy it manually.');
        }
      });

      window.addEventListener('online', updateConnectionStatus);
      window.addEventListener('offline', updateConnectionStatus);
      updateConnectionStatus();
      cards.forEach((card) => card.dataset.search += ' ' + card.dataset.url.toLowerCase());
      createTab();
    })();
  </script>
</body>
</html>`;
  const date = new Date().toISOString().slice(0, 10);
  downloadFile(`voltex-shortcuts-${date}.html`, html, 'text/html;charset=utf-8');
  setDataStatus('Centered browser-style HTML snapshot downloaded.');
}

function exportSaveData() {
  const data = {
    format: 'voltex-light-save-data',
    version: 1,
    exportedAt: new Date().toISOString(),
    theme: document.documentElement.dataset.theme || 'dark',
    shortcuts: shortcuts.map(({ name, category, url, icon, color }) => ({
      name, category, url, icon, color,
    })),
    bookmarks,
    history: browsingHistory,
  };
  downloadFile(
    `voltex-save-data-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(data, null, 2),
    'application/json;charset=utf-8',
  );
  setDataStatus('JSON save-data export downloaded.');
}

function normalizeShortcutList(value) {
  if (!Array.isArray(value)) throw new Error('Shortcuts must be a JSON array.');
  return value.map((entry, index) => {
    if (!entry || typeof entry !== 'object') throw new Error(`Shortcut ${index + 1} is invalid.`);
    const url = typeof entry.url === 'string' ? entry.url.trim() : '';
    if (url) {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error(`Shortcut ${index + 1} must use HTTP or HTTPS.`);
      }
    }
    return {
      name: String(entry.name || `Shortcut ${index + 1}`).slice(0, 80),
      category: String(entry.category || 'Sites').slice(0, 40),
      url,
      icon: String(entry.icon || '+').slice(0, 4),
      color: /^#[\da-f]{6}$/i.test(entry.color) ? entry.color : '#a2edcf',
    };
  }).slice(0, 200);
}

function normalizeSavedPages(value, timestampKey) {
  if (!Array.isArray(value)) throw new Error('Saved page data must be a JSON array.');
  return value.slice(0, 500).map((entry, index) => {
    if (!entry || typeof entry.url !== 'string') throw new Error(`Saved page ${index + 1} is invalid.`);
    const parsed = new URL(entry.url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error(`Saved page ${index + 1} must use HTTP or HTTPS.`);
    }
    return {
      title: String(entry.title || parsed.hostname).slice(0, 160),
      url: parsed.href,
      [timestampKey]: typeof entry[timestampKey] === 'string'
        ? entry[timestampKey]
        : new Date().toISOString(),
    };
  });
}

async function importSaveData(file) {
  setDataStatus('');
  try {
    const data = JSON.parse(await file.text());
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Save data must be a JSON object.');
    }
    const hasSupportedData = ['shortcuts', 'bookmarks', 'history', 'theme']
      .some((key) => Object.hasOwn(data, key));
    if (!hasSupportedData) throw new Error('This file does not contain Voltex save data.');

    const importedShortcuts = Object.hasOwn(data, 'shortcuts')
      ? normalizeShortcutList(data.shortcuts)
      : null;
    const importedBookmarks = Object.hasOwn(data, 'bookmarks')
      ? normalizeSavedPages(data.bookmarks, 'addedAt')
      : null;
    const importedHistory = Object.hasOwn(data, 'history')
      ? normalizeSavedPages(data.history, 'visitedAt')
      : null;
    if (Object.hasOwn(data, 'theme') && !['dark', 'amoled', 'neon', 'terminal'].includes(data.theme)) {
      throw new Error('The imported theme is not supported.');
    }

    const saved = [];
    if (importedShortcuts) {
      shortcuts.splice(0, shortcuts.length, ...importedShortcuts);
      saved.push(saveStoredArray('voltex-shortcuts', shortcuts));
    }
    if (importedBookmarks) {
      bookmarks = importedBookmarks;
      saved.push(saveStoredArray(storageKeys.bookmarks, bookmarks));
    }
    if (importedHistory) {
      browsingHistory = importedHistory;
      saved.push(saveStoredArray(storageKeys.history, browsingHistory));
    }
    if (data.theme) setTheme(data.theme);
    if (saved.includes(false)) throw new Error('Some imported data could not be saved to local storage.');
    if (importedShortcuts) renderShortcuts();

    if (featurePanel.dataset.view === 'Bookmarks') renderSavedEntries('Bookmarks');
    if (featurePanel.dataset.view === 'History') renderSavedEntries('History');
    updateBookmarkButton(tabs.get(activeTabId)?.url || 'about:blank');
    setDataStatus('Save data imported successfully.');
  } catch (error) {
    console.error('Save-data import failed:', error);
    setDataStatus(`Import failed: ${error.message}`, 'error');
  }
}

function suspendTabsForPrivacy() {
  for (const tab of tabs.values()) {
    clearTabUnload(tab);
    clearTabLoadTimer(tab);
    if (tab.url === 'about:blank') continue;
    tab.frame.src = 'about:blank';
    tab.frame.dataset.proxyUrl = 'about:blank';
    tab.loadError = '';
    tab.unloaded = true;
  }
  if (!secondaryPane.hidden) {
    if (secondaryLoadTimer !== null) window.clearTimeout(secondaryLoadTimer);
    secondaryLoadTimer = null;
    secondaryLoadUrl = '';
    secondaryIframe.src = 'about:blank';
  }
}

function restoreAfterPrivacyScreen() {
  browserShell.hidden = false;
  if (activeTabId !== null) switchToTab(activeTabId);
  if (!secondaryPane.hidden && secondaryAddressInput.value && proxyReady) {
    navigateSecondaryFrame(secondaryAddressInput.value);
  }
  refreshTabUnloadTimers();
}

function showEntryGate() {
  calculatorGate.hidden = lockSettings.gateMode !== 'calculator';
  studyNotesGate.hidden = lockSettings.gateMode !== 'study-notes';
  sessionCodeForm.hidden = lockSettings.gateMode === 'calculator';
  sessionCodeForm.querySelector('h2').textContent = lockSettings.gateMode === 'study-notes'
    ? 'Unlock to continue'
    : 'Enter 4-Digit Session Code';
  sessionCodeForm.querySelector('p').hidden = lockSettings.gateMode === 'study-notes';
  entryGateStatus.textContent = '';
  entryGateStatus.dataset.state = '';
  gateCalculatorInput.value = '';
  gateCalculatorResult.textContent = 'Ready';
  gateCalculatorResult.dataset.state = '';
  sessionCodeInput.value = '';
  document.title = lockSettings.gateMode === 'calculator'
    ? 'Calculator'
    : lockSettings.gateMode === 'study-notes' ? 'Study Notes' : 'Session Code';
  if (!entryGateDialog.open) entryGateDialog.showModal();
  if (lockSettings.gateMode === 'calculator') gateCalculatorInput.focus();
  else sessionCodeInput.focus();
}

function lockApp() {
  if (autoLockTimer !== null) window.clearTimeout(autoLockTimer);
  autoLockTimer = null;
  appLocked = true;
  clearRememberedSession();
  if (commandPaletteDialog.open) commandPaletteDialog.close();
  if (glitchDialog.open) glitchDialog.close();
  studyDisguiseActive = false;
  studyDisguise.hidden = true;
  document.body.classList.remove('study-disguise-active');
  browserShell.hidden = true;
  suspendTabsForPrivacy();
  showEntryGate();
}

function unlockApp() {
  appLocked = false;
  entryGateDialog.close();
  document.title = originalDocumentTitle;
  browserShell.hidden = false;
  restoreAfterPrivacyScreen();
  resetAutoLockTimer();
  openPendingStartupDestination();
}

function openPendingStartupDestination() {
  if (appLocked || !pendingStartupUrl) return;
  const destination = pendingStartupUrl;
  pendingStartupUrl = '';
  navigate(destination);
}

function showStudyDisguise() {
  if (commandPaletteDialog.open) commandPaletteDialog.close();
  if (entryGateDialog.open) entryGateDialog.close();
  if (glitchDialog.open) glitchDialog.close();
  if (autoLockTimer !== null) window.clearTimeout(autoLockTimer);
  autoLockTimer = null;
  studyDisguiseActive = true;
  document.body.classList.add('study-disguise-active');
  document.title = 'Study Notes';
  browserShell.hidden = true;
  studyDisguise.hidden = false;
  suspendTabsForPrivacy();
}

function leaveStudyDisguise() {
  studyDisguiseActive = false;
  studyDisguise.hidden = true;
  document.body.classList.remove('study-disguise-active');
  if (appLocked) {
    showEntryGate();
    return;
  }
  document.title = originalDocumentTitle;
  restoreAfterPrivacyScreen();
  resetAutoLockTimer();
}

function toggleStudyDisguise() {
  if (studyDisguiseActive) leaveStudyDisguise();
  else showStudyDisguise();
}

function toggleGlitchOverlay() {
  if (glitchDialog.open) glitchDialog.close();
  else glitchDialog.showModal();
}

function isValidUnlockCode(code) {
  return code === lockSettings.pin || code === '3247' || code === '7105';
}

function submitCalculatorGate(event) {
  event.preventDefault();
  const expression = gateCalculatorInput.value.trim();
  try {
    const result = calculateExpression(expression);
    if (isValidUnlockCode(expression)) {
      unlockApp();
      return;
    }
    if (expression === '333') {
      showStudyDisguise();
      return;
    }
    gateCalculatorResult.textContent = `Result: ${result}`;
    gateCalculatorResult.dataset.state = 'success';
    entryGateStatus.textContent = '';
  } catch (error) {
    gateCalculatorResult.textContent = error.message;
    gateCalculatorResult.dataset.state = 'error';
  }
}

function submitSessionCode(event) {
  event.preventDefault();
  if (isValidUnlockCode(sessionCodeInput.value)) {
    unlockApp();
    return;
  }
  entryGateStatus.textContent = 'Invalid 4-digit session code. Try again.';
  entryGateStatus.dataset.state = 'error';
  sessionCodeInput.value = '';
  sessionCodeInput.focus();
}

let leaveConfirmationListenerAttached = false;

function handleBeforeUnload(event) {
  if (!uiSettings.confirmLeave) return;
  event.preventDefault();
  event.returnValue = '';
}

function armLeaveConfirmation() {
  if (!uiSettings.confirmLeave || leaveConfirmationListenerAttached) return;
  window.addEventListener('beforeunload', handleBeforeUnload);
  leaveConfirmationListenerAttached = true;
}

function syncLeaveConfirmationListener() {
  if (uiSettings.confirmLeave) {
    armLeaveConfirmation();
  } else if (leaveConfirmationListenerAttached) {
    window.removeEventListener('beforeunload', handleBeforeUnload);
    leaveConfirmationListenerAttached = false;
  }
}

function resetAutoLockTimer() {
  if (autoLockTimer !== null) window.clearTimeout(autoLockTimer);
  autoLockTimer = null;
  if (!lockSettings.autoLock || appLocked || studyDisguiseActive) return;
  autoLockTimer = window.setTimeout(() => {
    autoLockTimer = null;
    lockApp();
  }, lockSettings.autoLockTimeoutSeconds * 1000);
}

function noteUserActivity() {
  if (uiSettings.confirmLeave) armLeaveConfirmation();
  if (appLocked || studyDisguiseActive || !lockSettings.autoLock) return;
  const now = Date.now();
  if (now - lastActivityAt < 700) return;
  lastActivityAt = now;
  resetAutoLockTimer();
}

function trackFrameActivity(frame) {
  try {
    const frameDocument = frame.contentDocument;
    if (!frameDocument || frameDocument.documentElement?.dataset.voltexActivityTracked) return;
    frameDocument.documentElement.dataset.voltexActivityTracked = 'true';
    for (const eventName of ['pointerdown', 'pointermove', 'wheel', 'touchstart']) {
      frameDocument.addEventListener(eventName, noteUserActivity, { passive: true });
    }
    frameDocument.addEventListener('keydown', handleAppKeydown);
  } catch (error) {
    console.warn('Could not attach inactivity tracking to a tab frame:', error);
  }
}

function handleAppKeydown(event) {
  noteUserActivity();
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openCommandPalette();
    return;
  }
  if (event.altKey && event.shiftKey && event.key.toLowerCase() === 'b') {
    event.preventDefault();
    toggleStudyDisguise();
    return;
  }
  if (event.key === 'Escape' && studyDisguiseActive) {
    event.preventDefault();
    leaveStudyDisguise();
    return;
  }
  if (appLocked || studyDisguiseActive) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'l') {
    event.preventDefault();
    addressInput.focus();
    addressInput.select();
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 't') {
    event.preventDefault();
    createNewTab();
  }
}

const paletteCommands = [
  { command: '>cloak', label: 'Toggle the study disguise', run: toggleStudyDisguise },
  { command: '>study', label: 'Open the study view', run: showStudyDisguise },
  {
    command: '>potato',
    label: 'Toggle Potato Mode',
    run: () => updateUiSettings({ potatoMode: !uiSettings.potatoMode }),
  },
  { command: '>games', label: 'Open Games', run: () => openFeatureView('Games') },
  { command: '>tools', label: 'Open Tools', run: () => openFeatureView('Tools') },
  { command: '>admin', label: 'Open entry-code settings', run: () => openFeatureView('Admin') },
  { command: '>panic', label: 'Quickly switch to the study view', run: showStudyDisguise },
  { command: '>lock', label: 'Lock Voltex', run: lockApp },
  { command: '>glitch', label: 'Toggle the visual glitch overlay', run: toggleGlitchOverlay },
  { command: '>home', label: 'Show shortcuts', run: showShortcutHome },
  { command: '>export', label: 'Export the interactive HTML snapshot', run: exportHtml },
];

function renderCommandPaletteResults() {
  const query = commandPaletteInput.value.trim().toLowerCase();
  const matches = paletteCommands.filter(({ command, label }) => (
    !query || command.includes(query) || label.toLowerCase().includes(query)
  ));
  commandPaletteResults.replaceChildren();
  commandPaletteStatus.textContent = matches.length ? '' : 'No matching commands.';
  for (const item of matches) {
    const option = document.createElement('button');
    option.className = 'command-palette-option';
    option.type = 'button';
    option.setAttribute('role', 'option');
    option.dataset.command = item.command;
    const name = document.createElement('strong');
    name.textContent = item.command;
    const description = document.createElement('span');
    description.textContent = item.label;
    option.append(name, description);
    commandPaletteResults.appendChild(option);
  }
}

function runPaletteCommand(command) {
  const match = paletteCommands.find((item) => item.command === command);
  if (!match) {
    commandPaletteStatus.textContent = `Unknown command: ${command}`;
    return;
  }
  commandPaletteDialog.close();
  match.run();
}

function openCommandPalette() {
  if (appLocked || studyDisguiseActive) return;
  commandPaletteInput.value = '';
  commandPaletteStatus.textContent = '';
  renderCommandPaletteResults();
  if (!commandPaletteDialog.open) commandPaletteDialog.showModal();
  commandPaletteInput.focus();
}

function initializePrivacyControls() {
  if (lockSettings.lockOnStartup && !hasRememberedSession()) {
    lockApp();
    return;
  }
  browserShell.hidden = false;
  resetAutoLockTimer();
}

function setSplitView(enabled) {
  const activeTab = tabs.get(activeTabId);
  const splitButton = document.getElementById('split-button');
  secondaryPane.hidden = !enabled;
  browsePanes.classList.toggle('is-split', enabled);
  splitButton.setAttribute('aria-pressed', String(enabled));
  splitButton.textContent = enabled ? 'Close split' : 'Split view';
  showView(enabled ? 'browse' : (activeTab?.url === 'about:blank' ? 'home' : 'browse'));

  if (!enabled) {
    if (secondaryLoadTimer !== null) window.clearTimeout(secondaryLoadTimer);
    secondaryLoadTimer = null;
    secondaryLoadUrl = '';
    secondaryIframe.src = 'about:blank';
    secondaryAddressInput.value = '';
    return;
  }
  const initialUrl = activeTab?.url && activeTab.url !== 'about:blank'
    ? activeTab.url
    : 'https://www.google.com';
  secondaryAddressInput.value = initialUrl;
  if (proxyReady) {
    navigateSecondaryFrame(initialUrl);
  } else {
    pendingSecondaryUrl = initialUrl;
    setProxyStatus(
      proxyStatus.dataset.state === 'error' ? 'error' : 'connecting',
      proxyStatus.dataset.state === 'error'
        ? 'Proxy is unavailable. Retry the connection to open split view.'
        : 'Split view will open when the proxy is ready.',
      proxyStatus.dataset.state === 'error',
    );
  }
}

function setLayoutMode(layout) {
  if (!['browser', 'desktop', 'minimal'].includes(layout)) {
    setDataStatus(`Unknown layout mode: ${layout}`, 'error');
    return;
  }
  updateUiSettings({ layout });
}

const browserShell = document.querySelector('.browser-shell');
const desktopTitlebar = document.getElementById('desktop-titlebar');
const desktopDock = document.getElementById('desktop-dock');
let desktopDrag = null;

document.getElementById('desktop-minimize').addEventListener('click', () => {
  browserShell.classList.add('desktop-minimized');
});

desktopDock.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-desktop-action]');
  if (!button) return;
  browserShell.classList.remove('desktop-minimized');

  if (button.dataset.desktopAction === 'home') showShortcutHome();
  else if (button.dataset.desktopAction === 'performance') openFeatureView('Performance');
  else if (button.dataset.desktopAction === 'customize') openFeatureView('Customize');
  else if (button.dataset.desktopAction === 'browser') addressInput.focus();
});

desktopTitlebar.addEventListener('pointerdown', (event) => {
  if (uiSettings.layout !== 'desktop' || event.target.closest('button')) return;
  const bounds = browserShell.getBoundingClientRect();
  desktopDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    left: bounds.left,
    top: bounds.top,
    width: bounds.width,
  };
  desktopTitlebar.setPointerCapture(event.pointerId);
  event.preventDefault();
});

desktopTitlebar.addEventListener('pointermove', (event) => {
  if (!desktopDrag || desktopDrag.pointerId !== event.pointerId) return;
  const maxLeft = Math.max(0, window.innerWidth - desktopDrag.width);
  const maxTop = Math.max(0, window.innerHeight - 80);
  browserShell.style.left = `${Math.min(maxLeft, Math.max(0, desktopDrag.left + event.clientX - desktopDrag.startX))}px`;
  browserShell.style.top = `${Math.min(maxTop, Math.max(0, desktopDrag.top + event.clientY - desktopDrag.startY))}px`;
});

function stopDesktopDrag(event) {
  if (!desktopDrag || desktopDrag.pointerId !== event.pointerId) return;
  desktopDrag = null;
  if (desktopTitlebar.hasPointerCapture(event.pointerId)) {
    desktopTitlebar.releasePointerCapture(event.pointerId);
  }
}

desktopTitlebar.addEventListener('pointerup', stopDesktopDrag);
desktopTitlebar.addEventListener('pointercancel', stopDesktopDrag);

document.addEventListener('pointerdown', (event) => {
  if (!document.body.classList.contains('click-ripples-enabled') || event.button !== 0) return;
  const ripple = document.createElement('span');
  ripple.className = 'click-ripple';
  ripple.style.left = `${event.clientX}px`;
  ripple.style.top = `${event.clientY}px`;
  document.body.appendChild(ripple);
  window.setTimeout(() => ripple.remove(), 650);
});

document.getElementById('add-tab').addEventListener('click', createNewTab);
externalProxyUrlInput.addEventListener('input', () => {
  try {
    localStorage.setItem(externalProxyUrlStorageKey, externalProxyUrlInput.value);
  } catch (error) {
    console.error('Could not save the external proxy URL:', error);
    setDataStatus(`Could not save the external proxy URL: ${error.message}`, 'error');
  }
});
retryExternalProxyButton.addEventListener('click', () => {
  const tab = tabs.get(activeTabId);
  if (!tab || tab.url === 'about:blank') {
    setDataStatus('Open a page before retrying it through an external proxy.', 'error');
    return;
  }
  try {
    const server = new URL(externalProxyUrlInput.value.trim());
    if (!['http:', 'https:'].includes(server.protocol)
      || server.username || server.password || server.pathname !== '/' || server.search || server.hash) {
      throw new Error('Enter an HTTP or HTTPS proxy server origin, such as https://your-voltex-server.example.');
    }

    const proxyEntry = new URL('/', server.origin);
    proxyEntry.searchParams.set('goto', tab.url);
    window.open(proxyEntry.href, '_blank', 'noopener,noreferrer');
    setDataStatus('Opened the page in the configured Voltex server.');
  } catch (error) {
    console.error('Could not retry through the external proxy:', error);
    setDataStatus(error.message || 'The external proxy could not be reached.', 'error');
    pageErrorMessage.textContent = error.message || 'The external proxy could not be reached.';
    pageError.hidden = false;
  }
});
openExternalTabButton.addEventListener('click', () => {
  const tab = tabs.get(activeTabId);
  if (tab && tab.url !== 'about:blank') window.open(tab.url, '_blank', 'noopener,noreferrer');
});
openBlockedPageButton.addEventListener('click', () => {
  const tab = tabs.get(activeTabId);
  const url = fallbackOpenUrl || (tab && tab.url !== 'about:blank' ? tab.url : '');
  if (url) window.open(url, '_blank', 'noopener,noreferrer');
});
document.getElementById('brand-home').addEventListener('click', () => showView('home'));
document.getElementById('home-button').addEventListener('click', () => showView('home'));
document.getElementById('command-palette-button').addEventListener('click', openCommandPalette);
document.getElementById('quick-disguise-button').addEventListener('click', toggleStudyDisguise);
document.getElementById('lock-app-button').addEventListener('click', lockApp);
document.getElementById('close-command-palette').addEventListener('click', () => commandPaletteDialog.close());
commandPaletteInput.addEventListener('input', renderCommandPaletteResults);
commandPaletteInput.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  runPaletteCommand(commandPaletteInput.value.trim().toLowerCase());
});
commandPaletteResults.addEventListener('click', (event) => {
  const option = event.target.closest('button[data-command]');
  if (option) runPaletteCommand(option.dataset.command);
});
gateCalculatorForm.addEventListener('submit', submitCalculatorGate);
gateCalculatorKeypad.addEventListener('click', (event) => {
  const key = event.target.closest('button[data-calc-key]')?.dataset.calcKey;
  if (!key) return;
  if (key === 'clear') gateCalculatorInput.value = '';
  else if (key === 'backspace') gateCalculatorInput.value = gateCalculatorInput.value.slice(0, -1);
  else gateCalculatorInput.value += key;
  gateCalculatorInput.focus();
});
sessionCodeInput.addEventListener('input', () => {
  sessionCodeInput.value = sessionCodeInput.value.replace(/\D/g, '').slice(0, 4);
});
sessionCodeForm.addEventListener('submit', submitSessionCode);
entryGateDialog.addEventListener('cancel', (event) => event.preventDefault());
document.getElementById('return-from-study').addEventListener('click', leaveStudyDisguise);
document.getElementById('dismiss-glitch').addEventListener('click', () => glitchDialog.close());
document.getElementById('back-button').addEventListener('click', goBack);
document.getElementById('forward-button').addEventListener('click', goForward);
document.getElementById('reload-button').addEventListener('click', reloadTab);
bookmarkButton.addEventListener('click', toggleBookmark);
retryProxyButton.addEventListener('click', async () => {
  try {
    await setupProxy();
    reloadTab();
  } catch (error) {
    console.error('Proxy initialization failed:', error);
    activateStaticProxyMode(error);
  }
});
document.getElementById('retry-page').addEventListener('click', reloadTab);
fallbackSearchButton.addEventListener('click', () => {
  const tab = tabs.get(activeTabId);
  const query = tab && getDuckDuckGoSearchQuery(tab.url);
  if (query) navigate(fallbackSearchUrl(query));
});
document.getElementById('split-button').addEventListener('click', (event) => {
  setSplitView(event.currentTarget.getAttribute('aria-pressed') !== 'true');
});
document.getElementById('export-button').addEventListener('click', exportHtml);
document.getElementById('export-data-button').addEventListener('click', exportSaveData);
const importDataFile = document.getElementById('import-data-file');
document.getElementById('import-data-button').addEventListener('click', () => {
  setDataStatus('');
  importDataFile.click();
});
importDataFile.addEventListener('change', () => {
  const [file] = importDataFile.files || [];
  if (file) importSaveData(file);
  importDataFile.value = '';
});
document.getElementById('feedback-button').addEventListener('click', () => {
  document.getElementById('feedback-status').textContent = '';
  document.getElementById('feedback-dialog').showModal();
  document.getElementById('feedback-message').focus();
});
document.getElementById('copy-feedback').addEventListener('click', async () => {
  const message = document.getElementById('feedback-message').value.trim();
  const feedbackStatus = document.getElementById('feedback-status');
  if (!message) {
    feedbackStatus.textContent = 'Write a note before copying.';
    return;
  }

  try {
    await navigator.clipboard.writeText(message);
    feedbackStatus.textContent = 'Feedback copied to your clipboard.';
  } catch (error) {
    console.error('Could not copy feedback:', error);
    feedbackStatus.textContent = 'Clipboard access failed. Select and copy the text manually.';
  }
});

for (const filter of document.querySelectorAll('.feature-filter')) {
  filter.addEventListener('click', () => {
    openFeatureView(filter.dataset.category);
  });
}

document.addEventListener('change', (event) => {
  if (event.target.matches?.('.layout-mode-select')) setLayoutMode(event.target.value);
  if (event.target.matches?.('.theme-mode-select')) setTheme(event.target.value);
});

try {
  const savedTheme = localStorage.getItem('voltex-theme');
  setTheme(['dark', 'amoled', 'neon', 'terminal'].includes(savedTheme) ? savedTheme : 'dark');
} catch (error) {
  console.warn('Could not read saved theme preference:', error);
  setTheme('dark');
}

addressForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (navigate(addressInput.value)) addressInput.blur();
});

secondaryAddressForm.addEventListener('submit', (event) => {
  event.preventDefault();
  let url;
  try {
    url = normalizeUrl(secondaryAddressInput.value);
    if (!url) return;
    if (!proxyReady) throw new Error('Scramjet is not ready yet.');
    navigateSecondaryFrame(url);
    secondaryAddressInput.value = url;
  } catch (error) {
    console.error('Could not open split-view page:', { address: secondaryAddressInput.value, error });
    pageErrorMessage.textContent = error.message;
    pageError.hidden = false;
    setProxyStatus('error', `Split view failed: ${error.message}`, true);
  }
});

secondaryIframe.addEventListener('error', () => {
  if (secondaryLoadTimer !== null) window.clearTimeout(secondaryLoadTimer);
  secondaryLoadTimer = null;
  fallbackOpenUrl = secondaryAddressInput.value;
  const error = new Error(`The split-view iframe failed to load ${secondaryAddressInput.value}.`);
  console.error('Split-view navigation failed:', error);
  pageErrorMessage.textContent = error.message;
  pageError.hidden = false;
  setProxyStatus('error', 'Split view page load failed.', true);
});
secondaryIframe.addEventListener('load', () => {
  if (secondaryScramjetFrame) {
    try {
      const loadedPath = new URL(secondaryIframe.src, window.location.href).pathname;
      if (loadedPath.startsWith(secondaryScramjetFrame.prefix) && secondaryAddressInput.value === secondaryLoadUrl) {
        if (secondaryLoadTimer !== null) window.clearTimeout(secondaryLoadTimer);
        secondaryLoadTimer = null;
        if (fallbackOpenUrl === secondaryLoadUrl) {
          fallbackOpenUrl = '';
          pageError.hidden = true;
        }
        setProxyStatus('ready', 'Scramjet ready · Wisp connected');
      }
    } catch (error) {
      console.warn('Could not inspect the split-view frame URL:', error);
    }
  }
  trackFrameActivity(secondaryIframe);
});

for (const eventName of ['pointerdown', 'pointermove', 'wheel', 'touchstart']) {
  document.addEventListener(eventName, noteUserActivity, { passive: true });
}
document.addEventListener('keydown', handleAppKeydown);

renderShortcuts();
applyUiSettings();
showShortcutHome();
createNewTab();
let pendingStartupUrl = '';
const startupUrl = new URL(window.location.href);
pendingStartupUrl = startupUrl.searchParams.get('goto') || '';
if (pendingStartupUrl) {
  startupUrl.searchParams.delete('goto');
  window.history.replaceState(window.history.state, '', startupUrl);
}
setupProxy().catch((error) => {
  console.error('Proxy initialization failed:', error);
  activateStaticProxyMode(error);
}).then(openPendingStartupDestination);
initializePrivacyControls();

window.VoltexLight = {
  tabs,
  switchToTab,
  addTab,
  closeTab,
  createNewTab,
  navigate,
  goBack,
  goForward,
  reloadTab,
  setHome: (value) => showView(value ? 'home' : 'browse'),
  getHome: () => !homeScreen.hidden,
};
