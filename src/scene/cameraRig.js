import * as THREE from 'three';
import { clamp, terrainHeight } from './geometry.js';

export const CAMERA_CONFIG = {
  fovHome: 33, // Spec §12: FOV 30..35 deg!
  fovArrival: 34,
  fovFocus: 32,
  dampingFactor: 0.06,
  minDistance: 12,
  maxDistance: 215,
  minPolarAngle: 0.24,  // Never look straight down into apex cap
  maxPolarAngle: 1.88,  // Never dive far underneath island keel
  autoRotateDelaySec: 8.0, // Spec §12: gentle auto-rotate after 8s idle
  autoRotateSpeed: 0.32,
  introDurationSec: 2.4,   // Spec §12: short 2–3s skippable intro move
  presets: {
    // Distance scaled up for FOV 33° (tan(22.5°)/tan(16.5°) ≈ 1.40x) so hero + island + margins fit cleanly at 16:9 & 390×844!
    arrival: { pos: new THREE.Vector3(18.0, 38.0, 168.0), target: new THREE.Vector3(0.0, 22.0, -4.0), fov: 34 },
    home: { pos: new THREE.Vector3(2.0, 26.0, 134.0), target: new THREE.Vector3(0.0, 21.8, -4.0), fov: 33 },
    intro: { pos: new THREE.Vector3(0.5, 40.0, 46.0), target: new THREE.Vector3(0.0, 39.2, -4.5), fov: 33 },
    projects: { pos: new THREE.Vector3(10.0, 10.6, 22.4), target: new THREE.Vector3(6.0, 2.0, 5.2), fov: 32 },
    about: { pos: new THREE.Vector3(-8.2, 8.8, 28.0), target: new THREE.Vector3(-11.2, 3.2, 4.4), fov: 32 },
    experience: { pos: new THREE.Vector3(-1.5, 11.2, 34.0), target: new THREE.Vector3(2.8, 2.6, -4.6), fov: 33 },
    skills: { pos: new THREE.Vector3(17.5, 11.8, 29.5), target: new THREE.Vector3(14.5, 5.4, -1.8), fov: 32 },
    certifications: { pos: new THREE.Vector3(-22.2, 7.6, 17.5), target: new THREE.Vector3(-13.8, 2.0, -2.8), fov: 32 },
    contact: { pos: new THREE.Vector3(15.6, 8.8, 22.4), target: new THREE.Vector3(10.4, 1.4, 5.0), fov: 32 }
  }
};

export function getResponsiveCameraPose(key) {
  const base = CAMERA_CONFIG.presets[key];
  if (!base) return null;
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  let pos = base.pos.clone();
  let target = base.target.clone();
  let fov = base.fov;

  if ((key === 'home' || key === 'arrival') && aspect < 1.0) {
    // Pull back proportionally on narrow portrait viewports so balloon & island fit with generous margin!
    const scale = clamp(1.36 / Math.max(aspect, 0.44), 1.0, 1.62);
    pos = target.clone().add(pos.clone().sub(target).multiplyScalar(scale));
    fov = 35;
  } else if (key !== 'home' && key !== 'arrival' && key !== 'intro' && aspect < 0.95) {
    fov = clamp(34 + (0.95 - aspect) * 16, 34, 44);
    pos = target.clone().add(pos.clone().sub(target).multiplyScalar(1.2));
    pos.y = Math.max(pos.y, terrainHeight(pos.x, pos.z) + 6.0);
  }
  if (key !== 'home' && key !== 'arrival' && key !== 'intro') {
    pos.y = Math.max(pos.y, terrainHeight(pos.x, pos.z) + 5.4);
  }
  return { pos, target, fov };
}

export function configureOrbitControls(controls) {
  controls.enableDamping = true;
  controls.dampingFactor = CAMERA_CONFIG.dampingFactor;
  controls.minDistance = CAMERA_CONFIG.minDistance;
  controls.maxDistance = CAMERA_CONFIG.maxDistance;
  controls.minPolarAngle = CAMERA_CONFIG.minPolarAngle;
  controls.maxPolarAngle = CAMERA_CONFIG.maxPolarAngle;
  controls.rotateSpeed = 0.62;
  controls.zoomSpeed = 0.85;
  controls.enablePan = false;
  controls.autoRotate = false;
  controls.autoRotateSpeed = CAMERA_CONFIG.autoRotateSpeed;
  controls.update();
}

export function createIdleAutoRotateTracker(controls, { reducedMotion = false } = {}) {
  let idleSec = 0;
  let storyOpen = false;
  const markActive = () => {
    idleSec = 0;
    controls.autoRotate = false;
  };
  return {
    markActive,
    setStoryOpen(open) {
      storyOpen = Boolean(open);
      if (storyOpen) markActive();
    },
    update(delta, isFlying) {
      if (reducedMotion || isFlying || storyOpen) {
        controls.autoRotate = false;
        idleSec = 0;
        return;
      }
      idleSec += delta;
      controls.autoRotate = idleSec >= CAMERA_CONFIG.autoRotateDelaySec;
    },
    get idleSeconds() { return idleSec; }
  };
}
