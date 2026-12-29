import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  ToneMappingEffect,
  ToneMappingMode,
  HueSaturationEffect,
  VignetteEffect,
  SMAAEffect,
  SMAAPreset
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

// Peak sun in public/hdri/sunset_sky_2k.hdr (kloppenheim_06_puresky):
// u = 0.6130 => phiSun = (0.6130 - 0.5) * 2π ≈ +0.710 rad
const HDR_SUN_U = 0.6130;
const HDR_SUN_PHI = (HDR_SUN_U - 0.5) * Math.PI * 2;
// Desired world-space sun azimuth: low on the right side of the default camera (looking along -Z).
// atan2(z, x) = -1.08 rad places the sun glow ~28° right of center, clear of the balloon and pagoda.
const TARGET_SUN_PHI = -1.08;

export const PIPELINE_CONFIG = {
  hdriUrl: './hdri/sunset_sky_2k.hdr',
  // Three.js WebGLBackground negates scene.backgroundRotation.y internally, so skyYaw = HDR_SUN_PHI - TARGET_SUN_PHI
  // rotates vWorldDirection so world azimuth TARGET_SUN_PHI samples the HDR sun peak.
  skyYaw: HDR_SUN_PHI - TARGET_SUN_PHI,
  envIntensity: 0.8,
  bgIntensity: 0.76,
  maxDprDesktop: 1.5,
  maxDprMobile: 1.25,
  sun: {
    color: '#FFB27A',
    intensity: 3.0,
    elevationDeg: 16,
    azimuthRad: TARGET_SUN_PHI,
    distance: 78,
    shadowMapDesktop: 2048,
    shadowMapMobile: 1024,
    shadowBias: -0.00025,
    shadowNormalBias: 0.028,
    shadowRadius: 2.6,
    shadowBounds: { left: -34, right: 34, top: 56, bottom: -30, near: 10, far: 155 }
  },
  fill: {
    color: '#8FA6D6',
    intensity: 0.4,
    distance: 64,
    elevationDeg: 28
  },
  ao: {
    radiusFactor: 0.02, // aoRadius = D * 0.02
    defaultDiameter: 47.84,
    intensity: 2.0,
    distanceFalloff: 1.0,
    color: '#1b1d30' // Cool blue-violet ambient shadow tint (Spec §2)
  },
  bloom: {
    mipmapBlur: true,
    luminanceThreshold: 1.25,
    luminanceSmoothing: 0.22,
    intensity: 0.22,
    radius: 0.48
  },
  hueSat: {
    hue: 0.0,
    saturation: 0.12
  },
  vignette: {
    offset: 0.3,
    darkness: 0.4
  },
  fog: {
    color: '#8f7d72',
    density: 0.0016
  },
  maxAnisotropy: 8,
  maxPracticalPointLights: 6
};

export function applyTextureSettings(tex, { isColor = false, anisotropy = PIPELINE_CONFIG.maxAnisotropy } = {}) {
  if (!tex) return tex;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(anisotropy, 8);
  if (tex.image) tex.needsUpdate = true;
  return tex;
}

export function getSunDirection(config = PIPELINE_CONFIG.sun) {
  const elev = THREE.MathUtils.degToRad(config.elevationDeg);
  const cosE = Math.cos(elev);
  return new THREE.Vector3(
    Math.cos(config.azimuthRad) * cosE,
    Math.sin(elev),
    Math.sin(config.azimuthRad) * cosE
  ).normalize();
}

export function resolveInitialToneMapping() {
  try {
    const params = new URLSearchParams(window.location.search);
    const tm = (params.get('tm') || '').toLowerCase();
    if (tm === 'aces' || tm === 'aces_filmic') return 'aces';
  } catch {
    // ignore URL parsing errors
  }
  return 'agx';
}

export function createRenderer(canvas, { isMobile = false } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    stencil: false,
    powerPreference: 'high-performance'
  });
  const dprCap = isMobile ? PIPELINE_CONFIG.maxDprMobile : PIPELINE_CONFIG.maxDprDesktop;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Tone mapping happens once at the end inside EffectComposer.
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = true;
  // Required so post-processing multi-pass totals remain accurate per frame.
  renderer.info.autoReset = false;
  return renderer;
}

export function setupLighting(scene, { isMobile = false } = {}) {
  const sunDir = getSunDirection(PIPELINE_CONFIG.sun);
  const sun = new THREE.DirectionalLight(PIPELINE_CONFIG.sun.color, PIPELINE_CONFIG.sun.intensity);
  sun.position.copy(sunDir).multiplyScalar(PIPELINE_CONFIG.sun.distance);
  sun.position.y += 10; // Centered vertically between island base and balloon belly.
  sun.target.position.set(0, 6, -3);
  sun.castShadow = true;

  const mapSize = isMobile ? PIPELINE_CONFIG.sun.shadowMapMobile : PIPELINE_CONFIG.sun.shadowMapDesktop;
  sun.shadow.mapSize.set(mapSize, mapSize);
  const b = PIPELINE_CONFIG.sun.shadowBounds;
  sun.shadow.camera.left = b.left;
  sun.shadow.camera.right = b.right;
  sun.shadow.camera.top = b.top;
  sun.shadow.camera.bottom = b.bottom;
  sun.shadow.camera.near = b.near;
  sun.shadow.camera.far = b.far;
  sun.shadow.bias = PIPELINE_CONFIG.sun.shadowBias;
  sun.shadow.normalBias = PIPELINE_CONFIG.sun.shadowNormalBias;
  sun.shadow.radius = PIPELINE_CONFIG.sun.shadowRadius ?? 2.5;
  scene.add(sun, sun.target);

  // Cool sky fill from opposite side of the sun (no shadows).
  const fillElev = THREE.MathUtils.degToRad(PIPELINE_CONFIG.fill.elevationDeg);
  const fillAz = PIPELINE_CONFIG.sun.azimuthRad + Math.PI;
  const fill = new THREE.DirectionalLight(PIPELINE_CONFIG.fill.color, PIPELINE_CONFIG.fill.intensity);
  fill.position.set(
    Math.cos(fillAz) * Math.cos(fillElev) * PIPELINE_CONFIG.fill.distance,
    Math.sin(fillElev) * PIPELINE_CONFIG.fill.distance + 8,
    Math.sin(fillAz) * Math.cos(fillElev) * PIPELINE_CONFIG.fill.distance
  );
  fill.castShadow = false;
  scene.add(fill);

  return { sun, fill, sunDir };
}

export function loadHdriEnvironment(scene, renderer, { onLoaded, onError, manager } = {}) {
  const state = { texture: null, loaded: false, skyYaw: PIPELINE_CONFIG.skyYaw };
  const loader = new RGBELoader(manager);

  loader.load(
    PIPELINE_CONFIG.hdriUrl,
    (hdr) => {
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      hdr.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), PIPELINE_CONFIG.maxAnisotropy);
      scene.environment = hdr;
      scene.background = hdr;
      scene.environmentIntensity = PIPELINE_CONFIG.envIntensity;
      scene.backgroundIntensity = PIPELINE_CONFIG.bgIntensity;
      scene.environmentRotation.set(0, state.skyYaw, 0);
      scene.backgroundRotation.set(0, state.skyYaw, 0);
      state.texture = hdr;
      state.loaded = true;
      onLoaded?.(hdr);
    },
    undefined,
    (err) => {
      console.error('Failed to load HDR environment:', PIPELINE_CONFIG.hdriUrl, err);
      onError?.(err);
    }
  );

  return {
    state,
    setSkyYaw(yaw) {
      state.skyYaw = yaw;
      scene.environmentRotation.set(0, yaw, 0);
      scene.backgroundRotation.set(0, yaw, 0);
    },
    dispose() {
      if (state.texture) {
        state.texture.dispose();
        state.texture = null;
      }
      if (scene.environment) scene.environment = null;
      if (scene.background?.isTexture) scene.background = new THREE.Color('#6a5b52');
    }
  };
}

export function createPipeline(renderer, scene, camera, { isMobile = false, islandDiameter = PIPELINE_CONFIG.ao.defaultDiameter, initialToneMapping = resolveInitialToneMapping() } = {}) {
  const w = window.innerWidth;
  const h = window.innerHeight;

  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType
  });

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const n8aoPass = new N8AOPostPass(scene, camera, w, h);
  n8aoPass.configuration.aoRadius = islandDiameter * PIPELINE_CONFIG.ao.radiusFactor;
  n8aoPass.configuration.intensity = PIPELINE_CONFIG.ao.intensity;
  n8aoPass.configuration.distanceFalloff = PIPELINE_CONFIG.ao.distanceFalloff;
  n8aoPass.configuration.color = new THREE.Color(PIPELINE_CONFIG.ao.color);
  n8aoPass.configuration.gammaCorrection = false;
  n8aoPass.configuration.halfRes = true;
  n8aoPass.setQualityMode(isMobile ? 'Low' : 'Medium');
  composer.addPass(n8aoPass);

  const bloomEffect = new BloomEffect({
    mipmapBlur: PIPELINE_CONFIG.bloom.mipmapBlur,
    luminanceThreshold: PIPELINE_CONFIG.bloom.luminanceThreshold,
    luminanceSmoothing: PIPELINE_CONFIG.bloom.luminanceSmoothing,
    intensity: PIPELINE_CONFIG.bloom.intensity,
    radius: PIPELINE_CONFIG.bloom.radius
  });

  let toneMappingKey = initialToneMapping === 'aces' ? 'aces' : 'agx';
  const toneMappingEffect = new ToneMappingEffect({
    mode: toneMappingKey === 'aces' ? ToneMappingMode.ACES_FILMIC : ToneMappingMode.AGX
  });

  const hueSatEffect = new HueSaturationEffect({
    hue: PIPELINE_CONFIG.hueSat.hue,
    saturation: PIPELINE_CONFIG.hueSat.saturation
  });

  const vignetteEffect = new VignetteEffect({
    offset: PIPELINE_CONFIG.vignette.offset,
    darkness: PIPELINE_CONFIG.vignette.darkness
  });

  const gradePass = new EffectPass(camera, bloomEffect, toneMappingEffect, hueSatEffect, vignetteEffect);
  composer.addPass(gradePass);

  const smaaEffect = new SMAAEffect({
    preset: isMobile ? SMAAPreset.LOW : SMAAPreset.MEDIUM
  });
  const smaaPass = new EffectPass(camera, smaaEffect);
  composer.addPass(smaaPass);

  return {
    composer,
    n8aoPass,
    bloomEffect,
    toneMappingEffect,
    hueSatEffect,
    vignetteEffect,
    smaaEffect,
    getToneMappingMode() {
      return toneMappingKey;
    },
    setToneMappingMode(modeKey) {
      const normalized = modeKey === 'aces' ? 'aces' : 'agx';
      if (normalized === toneMappingKey) return;
      toneMappingKey = normalized;
      toneMappingEffect.mode = normalized === 'aces' ? ToneMappingMode.ACES_FILMIC : ToneMappingMode.AGX;
    },
    setAOEnabled(enabled) {
      n8aoPass.enabled = Boolean(enabled);
    },
    setAoRadiusFromDiameter(d) {
      n8aoPass.configuration.aoRadius = d * PIPELINE_CONFIG.ao.radiusFactor;
    },
    setSize(width, height, dprCap) {
      if (dprCap) renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
      renderer.setSize(width, height);
      composer.setSize(width, height);
    },
    render(delta) {
      composer.render(delta);
    },
    dispose() {
      composer.dispose();
    }
  };
}
