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

function viewFromLocation() {
  if (window.location.hash === '#pro') return 'professional';
  if (window.location.hash === '#creative') return 'creative';
  return 'chooser';
}

function setHistoryView(view, { replace = false } = {}) {
  const base = window.location.pathname + window.location.search;
  const url = view === 'professional' ? `${base}#pro` : view === 'creative' ? `${base}#creative` : base;
  if (replace) {
    history.replaceState({ view }, '', url);
  } else if (history.state?.view !== view) {
    history.pushState({ view }, '', url);
  }
}

const world = createWorld({
  onBeforeArrive: () => {
    if (story.active) story.close({ notify: false });
  },
  onSelect: (key) => {
    if (currentMode !== 'creative') return;
    mobileIdentity?.classList.add('is-hidden');
    story.open(key);
  },
  onBackgroundClick: () => {
    if (story.active) story.close({ notify: true });
  }
});

const story = createPanelController({
  onNavigate: (key) => world.selectHotspot(key, { openOnArrive: true }),
  onClose: () => {
    world.clearHover();
    if (currentMode === 'creative') mobileIdentity?.classList.remove('is-hidden');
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
  chooser.classList.remove('is-hidden');
  if (syncHistory) {
    setHistoryView('chooser');
  }
}

function enterProfessionalMode({ syncHistory = true } = {}) {
  currentMode = 'professional';
  music.stop();
  world.cancelPendingArrival();
  world.clearFocusedSpot();
  story.close({ notify: false });
  world.clearHover();
  world.setPointsVisible(false);
  world.setChooserFraming(false);
  chooser.classList.add('is-hidden');
  creativeSocials.classList.add('is-hidden');
  arrivalWhisper.classList.add('is-hidden');
  mobileIdentity?.classList.add('is-hidden');
  if (!proLoaded) {
    proIframe.src = './pro/index.html';
    proLoaded = true;
  }
  proView.classList.add('is-open');
  proView.setAttribute('aria-hidden', 'false');
  if (syncHistory) {
    setHistoryView('professional');
  }
}

function enterCreativeMode({ syncHistory = true } = {}) {
  currentMode = 'creative';
  unlockAudioOnce();
  if (!music.muted) music.start().catch(() => {});
  proView.classList.remove('is-open');
  proView.setAttribute('aria-hidden', 'true');
  chooser.classList.add('is-hidden');
  creativeSocials.classList.remove('is-hidden');
  arrivalWhisper.classList.remove('is-hidden');
  mobileIdentity?.classList.remove('is-hidden');
  arrivalWhisper.style.animation = 'none';
  void arrivalWhisper.offsetWidth;
  arrivalWhisper.style.animation = '';
  world.enterCreative();
  if (syncHistory) {
    setHistoryView('creative');
  }
}

choosePro.addEventListener('click', () => enterProfessionalMode());
choosePro.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enterProfessionalMode(); } });
chooseCreative.addEventListener('click', () => enterCreativeMode());
chooseCreative.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enterCreativeMode(); } });

switchToProBtn?.addEventListener('click', () => enterProfessionalMode());
proToChooser?.addEventListener('click', () => {
  openChooser({ syncHistory: true });
});
proToCreative?.addEventListener('click', () => enterCreativeMode());

window.addEventListener('popstate', (event) => {
  const next = event.state?.view || viewFromLocation();
  if (next === 'professional') {
    enterProfessionalMode({ syncHistory: false });
  } else if (next === 'creative') {
    enterCreativeMode({ syncHistory: false });
  } else {
    openChooser({ syncHistory: false });
  }
});

// Stamp initial history entry cleanly so pressing Back from a view returns to chooser
const initialView = viewFromLocation();
if (initialView === 'chooser') {
  setHistoryView('chooser', { replace: true });
} else {
  setHistoryView('chooser', { replace: true });
  if (initialView === 'professional') enterProfessionalMode({ syncHistory: true });
  if (initialView === 'creative') enterCreativeMode({ syncHistory: true });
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
