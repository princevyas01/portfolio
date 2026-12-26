import './style.css';
import { createWorld } from './scene/createWorld.js';
import { createAmbientMusic } from './audio/ambientMusic.js';
import { createPanelController } from './ui/panels.js';

const music = createAmbientMusic();
const chooser = document.getElementById('view-chooser');
const choosePro = document.getElementById('choose-pro');
const chooseCreative = document.getElementById('choose-creative');
const creativeSocials = document.getElementById('creative-socials');
const switchToProBtn = document.getElementById('switch-to-pro');
const creativeContactBtn = document.getElementById('creative-contact-btn');
const musicToggleBtn = document.getElementById('music-toggle-btn');
const rainToggleBtn = document.getElementById('rain-toggle-btn');
const arrivalWhisper = document.getElementById('arrival-whisper');
const mobileIdentity = document.getElementById('mobile-identity');
const proView = document.getElementById('pro-view');
const proIframe = document.getElementById('pro-iframe');
const proToChooser = document.getElementById('pro-to-chooser');
const proToCreative = document.getElementById('pro-to-creative');
let audioUnlocked = false;
let currentMode = 'chooser';
let proLoaded = false;

const CREATIVE_SECTIONS = new Set(['intro', 'about', 'projects', 'experience', 'skills', 'certifications', 'contact']);
let currentProSub = '';
let lastProIframeHash = null;

function parseAppRoute() {
  const raw = (window.location.hash || '').replace(/^#\/?/, '').trim();
  if (!raw) return { view: 'chooser', section: null, sub: null };
  const parts = raw.split('/').filter(Boolean);
  const head = parts[0];
  if (head === 'pro') {
    const rest = parts.slice(1).join('/');
    return { view: 'professional', section: null, sub: rest };
  }
  if (head === 'creative') {
    const section = parts[1] && CREATIVE_SECTIONS.has(parts[1]) ? parts[1] : null;
    const sub = section && parts[2] !== undefined ? parts.slice(2).join('/') : null;
    return { view: 'creative', section, sub };
  }
  return { view: 'chooser', section: null, sub: null };
}

function buildHashForRoute(route) {
  if (route.view === 'professional') {
    const clean = (route.sub || '').replace(/^#?\/?/, '');
    return clean ? `#pro/${clean}` : '#pro';
  }
  if (route.view === 'creative') {
    if (!route.section) return '#creative';
    return route.sub ? `#creative/${route.section}/${route.sub}` : `#creative/${route.section}`;
  }
  return '';
}

function toProIframeHash(sub) {
  const clean = (sub || '').replace(/^#?\/?/, '');
  if (!clean) return '';
  if (clean.startsWith('projects/')) return `#/${clean}`;
  return `#${clean}`;
}

function fromProIframeHash(iframeHash) {
  return (iframeHash || '').replace(/^#\/?/, '');
}

function setHistoryRoute(route, { replace = false } = {}) {
  const base = window.location.pathname + window.location.search;
  const hash = buildHashForRoute(route);
  const url = hash ? `${base}${hash}` : base;
  const currentHash = window.location.hash || '';
  if (replace) {
    history.replaceState({ route }, '', url);
  } else if (currentHash !== hash) {
    history.pushState({ route }, '', url);
  }
}

const world = createWorld({
  onBeforeArrive: () => {
    if (story.active) story.close({ notify: false });
  },
  onSelect: (key) => {
    if (currentMode !== 'creative') return;
    mobileIdentity?.classList.add('is-hidden');
    story.open(key, { syncUrl: true });
  },
  onBackgroundClick: () => {
    if (story.active) story.close({ notify: true });
  }
});

const story = createPanelController({
  onNavigate: (key) => world.selectHotspot(key, { openOnArrive: true }),
  onRouteChange: (section, sub, { push = true } = {}) => {
    if (currentMode !== 'creative') return;
    setHistoryRoute({ view: 'creative', section, sub }, { replace: !push });
  },
  onClose: () => {
    world.clearHover();
    if (currentMode === 'creative') {
      mobileIdentity?.classList.remove('is-hidden');
      setHistoryRoute({ view: 'creative', section: null, sub: null }, { replace: false });
    }
    world.flyTo('home');
  }
});

function unlockAudioOnce() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  music.start().catch(() => {});
}

function openChooser({ syncHistory = true } = {}) {
  currentMode = 'chooser';
  music.stop();
  world.cancelPendingArrival();
  world.clearFocusedSpot();
  story.close({ notify: false });
  world.clearHover();
  world.setPointsVisible(false);
  proView.classList.remove('is-open');
  proView.setAttribute('aria-hidden', 'true');
  creativeSocials.classList.add('is-hidden');
  arrivalWhisper.classList.add('is-hidden');
  mobileIdentity?.classList.add('is-hidden');
  world.setChooserFraming(true);
  world.setPaused(false);
  chooser.classList.remove('is-hidden');
  if (syncHistory) {
    setHistoryRoute({ view: 'chooser', section: null, sub: null });
  }
}

function enterProfessionalMode({ syncHistory = true, sub = '', replace = false } = {}) {
  currentMode = 'professional';
  currentProSub = (sub || '').replace(/^#?\/?/, '');
  music.stop();
  world.cancelPendingArrival();
  world.clearFocusedSpot();
  story.close({ notify: false });
  world.clearHover();
  world.setPointsVisible(false);
  world.setChooserFraming(false);
  world.setPaused(true);
  chooser.classList.add('is-hidden');
  creativeSocials.classList.add('is-hidden');
  arrivalWhisper.classList.add('is-hidden');
  mobileIdentity?.classList.add('is-hidden');
  const iframeHash = toProIframeHash(currentProSub);
  if (!proLoaded || (lastProIframeHash !== iframeHash && syncHistory === false)) {
    proIframe.src = `./pro/index.html${iframeHash}`;
    proLoaded = true;
    lastProIframeHash = iframeHash;
  }
  proView.classList.add('is-open');
  proView.setAttribute('aria-hidden', 'false');
  if (syncHistory) {
    setHistoryRoute({ view: 'professional', section: null, sub: currentProSub }, { replace });
  }
}

function enterCreativeMode({ syncHistory = true, section = null, sub = null, replace = false } = {}) {
  currentMode = 'creative';
  unlockAudioOnce();
  if (!music.muted) music.start().catch(() => {});
  proView.classList.remove('is-open');
  proView.setAttribute('aria-hidden', 'true');
  chooser.classList.add('is-hidden');
  creativeSocials.classList.remove('is-hidden');
  arrivalWhisper.classList.remove('is-hidden');
  arrivalWhisper.style.animation = 'none';
  void arrivalWhisper.offsetWidth;
  arrivalWhisper.style.animation = '';
  world.setPaused(false);
  if (section) {
    world.setChooserFraming(false);
    world.setPointsVisible(true);
    world.focusSpotImmediate(section);
    mobileIdentity?.classList.add('is-hidden');
    story.open(section, {
      projectSlug: section === 'projects' ? sub : null,
      certIndex: section === 'certifications' ? sub : null,
      syncUrl: false
    });
  } else {
    story.close({ notify: false });
    mobileIdentity?.classList.remove('is-hidden');
    world.enterCreative();
  }
  if (syncHistory) {
    setHistoryRoute({ view: 'creative', section, sub }, { replace });
  }
}

// Keep parent URL hash in sync with navigation inside the Pro view iframe.
window.addEventListener('message', (event) => {
  if (event.origin !== window.location.origin) return;
  if (event.source !== proIframe.contentWindow) return;
  if (!event.data || event.data.type !== 'noryx-pro-route') return;
  if (currentMode !== 'professional') return;
  const sub = fromProIframeHash(event.data.hash);
  currentProSub = sub;
  lastProIframeHash = toProIframeHash(sub);
  setHistoryRoute({ view: 'professional', section: null, sub }, { replace: true });
});

choosePro.addEventListener('click', () => enterProfessionalMode({ sub: currentProSub }));
choosePro.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enterProfessionalMode({ sub: currentProSub }); } });
chooseCreative.addEventListener('click', () => enterCreativeMode());
chooseCreative.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enterCreativeMode(); } });

switchToProBtn?.addEventListener('click', () => enterProfessionalMode({ sub: currentProSub }));
proToChooser?.addEventListener('click', () => openChooser({ syncHistory: true }));
proToCreative?.addEventListener('click', () => enterCreativeMode());

function applyRoute(route, { syncHistory = false, replace = false } = {}) {
  if (route.view === 'professional') {
    enterProfessionalMode({ syncHistory, sub: route.sub, replace });
  } else if (route.view === 'creative') {
    enterCreativeMode({ syncHistory, section: route.section, sub: route.sub, replace });
  } else {
    openChooser({ syncHistory });
  }
}

window.addEventListener('popstate', (event) => {
  const next = event.state?.route || parseAppRoute();
  applyRoute(next, { syncHistory: false });
});

// Restore the exact view, section, or open project on page reload!
const initialRoute = parseAppRoute();
if (initialRoute.view === 'chooser') {
  setHistoryRoute({ view: 'chooser', section: null, sub: null }, { replace: true });
} else {
  applyRoute(initialRoute, { syncHistory: true, replace: true });
}
creativeContactBtn?.addEventListener('click', () => world.selectHotspot('contact', { openOnArrive: true }));
musicToggleBtn?.addEventListener('click', async () => {
  audioUnlocked = true;
  const playing = await music.toggle();
  musicToggleBtn.setAttribute('aria-pressed', String(playing));
  musicToggleBtn.textContent = playing ? 'Music: On' : 'Music: Off';
});
rainToggleBtn?.addEventListener('click', () => {
  const next = !world.isRainEnabled();
  world.setRainEnabled(next);
  music.setRainEnabled(next);
  rainToggleBtn.setAttribute('aria-pressed', String(next));
  rainToggleBtn.textContent = next ? 'Rain: On' : 'Rain: Off';
});

window.addEventListener('pagehide', () => {
  world.stop();
  music.dispose();
}, { once: true });

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    world.stop();
    music.dispose();
  });
}
