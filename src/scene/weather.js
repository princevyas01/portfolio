import * as THREE from 'three';
import { WATER_Y, terrainHeight, fbm } from './geometry.js';
import { seededRandom } from './textures.js';
import { syncSharedUniforms } from './shaderEffects.js';

const TAU = Math.PI * 2;

export const WEATHER_CONFIG = {
  rain: {
    desktopDrops: 1800, // Spec §10: 1,500–3,000 desktop
    mobileDrops: 500,   // Spec §10: 500 phone
    splashCountDesktop: 48,
    splashCountMobile: 18,
    slantX: 0.14,
    areaWidth: 96,
    areaDepth: 78,
    topY: 74,
    bottomY: -22
  },
  clouds: {
    baseY: -26,
    layers: 4,
    radius: 360,
    horizonColor: '#b9aaa2',
    sunCloudColor: '#ffd4a8',
    shadowCloudColor: '#6f7894'
  },
  pollen: {
    desktopCount: 110,
    mobileCount: 45
  }
};

function makeRainStreakTexture() {
  const c = document.createElement('canvas');
  c.width = 16; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, 'rgba(255, 250, 244, 0.0)');
  g.addColorStop(0.35, 'rgba(255, 246, 236, 0.45)');
  g.addColorStop(0.82, 'rgba(255, 250, 246, 0.92)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(5, 0, 6, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeSplashRingTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  ctx.strokeStyle = 'rgba(240, 248, 255, 0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(32, 32, 22, 0, TAU); ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makePollenTexture() {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 14);
  g.addColorStop(0, 'rgba(255, 232, 168, 0.95)');
  g.addColorStop(0.5, 'rgba(255, 212, 138, 0.42)');
  g.addColorStop(1, 'rgba(255, 212, 138, 0.0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// Skip rain drops under solid pagoda & cert kiosk roofs!
function isUnderSolidRoof(x, y, z) {
  // Pagoda at (14.2, -1.8), scaled 1.54 -> lower roof spans ±4.4u below y≈12
  if (Math.abs(x - 14.2) < 4.2 && Math.abs(z + 1.8) < 4.2 && y < 11.5) return true;
  // Cert kiosk at (-15.5, -2.8), roof spans ±2.0u below y≈3.5
  if (Math.abs(x + 15.5) < 2.0 && Math.abs(z + 2.8) < 1.3 && y < 3.4) return true;
  return false;
}

/**
 * Multi-layer drifting sea of clouds far below the floating island (zero hard edges!).
 */
function buildSeaOfClouds(scene, sunDir) {
  const group = new THREE.Group();
  const materials = [];

  for (let i = 0; i < WEATHER_CONFIG.clouds.layers; i++) {
    const t = i / (WEATHER_CONFIG.clouds.layers - 1);
    const y = WEATHER_CONFIG.clouds.baseY - i * 8.5;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uLayer: { value: t },
        uSunDir: { value: sunDir.clone().normalize() },
        uSunCol: { value: new THREE.Color(WEATHER_CONFIG.clouds.sunCloudColor) },
        uShadeCol: { value: new THREE.Color(WEATHER_CONFIG.clouds.shadowCloudColor) },
        uHorizonCol: { value: new THREE.Color(WEATHER_CONFIG.clouds.horizonColor) }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uLayer;
        uniform vec3 uSunDir;
        uniform vec3 uSunCol;
        uniform vec3 uShadeCol;
        uniform vec3 uHorizonCol;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        float ch(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float cn(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(ch(i), ch(i+vec2(1.0,0.0)), f.x), mix(ch(i+vec2(0.0,1.0)), ch(i+vec2(1.0,1.0)), f.x), f.y);
        }
        float cfbm(vec2 p){
          float v = 0.0, a = 0.52;
          for (int i = 0; i < 4; i++) {
            v += a * cn(p);
            p = p * 2.04 + vec2(3.7, 1.9);
            a *= 0.48;
          }
          return v;
        }

        void main() {
          vec2 centered = (vUv - 0.5) * 2.0;
          float r = length(centered);
          float drift = uTime * (0.012 + uLayer * 0.008);
          vec2 p = vWorldPos.xz * (0.016 + uLayer * 0.004) + vec2(drift, -drift * 0.45) + uLayer * 4.3;
          float f1 = cfbm(p);
          float f2 = cfbm(p * 1.8 - vec2(drift * 0.8, 1.2));
          float cloud = smoothstep(0.32 + uLayer * 0.06, 0.78, f1 * 0.68 + f2 * 0.36);

          // Soft endless distance blend (completely eliminates horizon edge!)
          float outerFade = 1.0 - smoothstep(0.35, 0.98, r);
          float sunSide = clamp(dot(normalize(vWorldPos.xz + vec2(0.001)), normalize(uSunDir.xz)) * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(uShadeCol, uSunCol, pow(sunSide, 1.6) * (0.45 + 0.55 * f1));
          col = mix(col, uHorizonCol, smoothstep(0.45, 0.92, r) * 0.65);

          float alpha = mix(0.68, 0.96, uLayer) * mix(cloud, 1.0, uLayer * 0.48) * outerFade;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const plane = new THREE.Mesh(new THREE.CircleGeometry(WEATHER_CONFIG.clouds.radius, 64), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = y;
    group.add(plane);
    materials.push(mat);
  }
  scene.add(group);
  return { group, materials };
}

/**
 * 3 soft hazy displaced distant ridges rising organically through the sea of clouds (NO flat triangle cones!).
 */
function buildDistantRidges(scene, sunDir) {
  const group = new THREE.Group();
  const defs = [
    { x: -135, y: -32, z: -205, w: 220, d: 90, h: 44, rotY: 0.25, seed: 1.7, col: '#7d8094' },
    { x: 25, y: -34, z: -235, w: 260, d: 105, h: 52, rotY: -0.08, seed: 5.3, col: '#868292' },
    { x: 168, y: -32, z: -185, w: 195, d: 85, h: 38, rotY: -0.34, seed: 9.1, col: '#9e8b82' }
  ];

  defs.forEach((rd) => {
    const geo = new THREE.PlaneGeometry(rd.w, rd.d, 48, 20);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const pz = pos.getZ(i);
      const ex = 1 - Math.pow(Math.min(1, Math.abs(px) / (rd.w * 0.48)), 2.0);
      const ez = 1 - Math.pow(Math.min(1, Math.abs(pz) / (rd.d * 0.48)), 2.0);
      const mask = Math.max(0, ex * ez);
      const n = Math.max(0, fbm(px * 0.02 + rd.seed, pz * 0.025 - rd.seed, 4) * 0.5 + 0.55);
      const ridge = Math.pow(mask, 0.72) * Math.pow(n, 1.3) * rd.h;
      pos.setY(i, ridge);
    }
    geo.computeVertexNormals();
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      uniforms: {
        uColor: { value: new THREE.Color(rd.col) },
        uHaze: { value: new THREE.Color(WEATHER_CONFIG.clouds.horizonColor) },
        uSunCol: { value: new THREE.Color('#ffd0a2') },
        uSunDir: { value: sunDir.clone().normalize() }
      },
      vertexShader: `
        varying float vH;
        varying vec3 vNorm;
        void main() {
          vH = clamp(position.y / 46.0, 0.0, 1.0);
          vNorm = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uHaze;
        uniform vec3 uSunCol;
        uniform vec3 uSunDir;
        varying float vH;
        varying vec3 vNorm;
        void main() {
          float rim = pow(clamp(dot(normalize(vNorm), uSunDir), 0.0, 1.0), 1.8) * 0.35;
          vec3 col = mix(uHaze, uColor + uSunCol * rim, smoothstep(0.05, 0.85, vH) * 0.72);
          float alpha = smoothstep(0.02, 0.25, vH) * 0.78;
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(rd.x, rd.y, rd.z);
    mesh.rotation.y = rd.rotY;
    group.add(mesh);
  });

  scene.add(group);
  return group;
}

/**
 * Faint sun-shower rainbow arc opposite the sun direction.
 */
function buildFaintRainbow(scene, sunDir) {
  const geo = new THREE.RingGeometry(118, 128, 64, 1, 0, Math.PI);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uOpacity: { value: 0.14 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float r = (length((vUv - 0.5) * 2.0) - 0.88) / 0.12;
        if (r < 0.0 || r > 1.0) discard;
        vec3 col = 0.5 + 0.5 * cos(6.2831 * (r * 0.78 + vec3(0.0, 0.33, 0.67)));
        float a = sin(r * 3.14159) * uOpacity;
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  // Place strictly opposite the sun behind the left horizon
  const opp = sunDir.clone().negate().setY(0).normalize();
  mesh.position.copy(opp).multiplyScalar(160);
  mesh.position.y = -18;
  mesh.lookAt(0, 12, 0);
  scene.add(mesh);
  return { mesh, mat };
}

/**
 * Complete Weather, Sky & Distance System (Spec Phase 10):
 * - 3 depth-layered instanced rain quads (1800 desktop / 500 phone), fading near camera & banner,
 *   brighter toward sun, zero rain under solid roofs, splash rings on ground/pond/roofs!
 * - Multi-layer drifting sea of clouds far below + 3 hazy distant ridges (deletes triangle cones!)
 * - Faint sun-shower rainbow opposite sun
 * - Sparse golden pollen motes drifting in sunlight
 */
export function buildWeatherSystem(scene, world, sunDir, random, { isMobile = false, rockMat = null, waterMat = null } = {}) {
  const streakTex = makeRainStreakTexture();
  const splashTex = makeSplashRingTexture();
  const pollenTex = makePollenTexture();

  const clouds = buildSeaOfClouds(scene, sunDir);
  const ridges = buildDistantRidges(scene, sunDir);
  const rainbow = buildFaintRainbow(scene, sunDir);

  // --- Depth-layered instanced rain quads (replaces old LineSegments rain!) ---
  const dropCount = isMobile ? WEATHER_CONFIG.rain.mobileDrops : WEATHER_CONFIG.rain.desktopDrops;
  const rainGeo = new THREE.PlaneGeometry(0.055, 1.0);
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTex: { value: streakTex },
      uOpacity: { value: 1.0 },
      uSunColor: { value: new THREE.Color('#ffdcb8') },
      uCoolColor: { value: new THREE.Color('#d2e2f0') },
      uSunDir: { value: sunDir.clone().normalize() }
    },
    vertexShader: `
      attribute float aAlpha;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSunBack;
      varying float vCamFade;
      uniform vec3 uSunDir;
      void main() {
        vUv = uv;
        vAlpha = aAlpha;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 toDrop = normalize(wp.xyz - cameraPosition);
        float dist = distance(wp.xyz, cameraPosition);
        // Fade gently near camera lens AND right across front balloon nameplate so text stays crystal clear!
        float nearFade = smoothstep(8.0, 22.0, dist);
        float nameMask = 1.0 - (1.0 - smoothstep(10.0, 15.5, length(wp.xy - vec2(0.0, 39.8)))) * smoothstep(-4.0, 18.0, wp.z);
        vCamFade = nearFade * mix(0.18, 1.0, nameMask);
        vSunBack = pow(max(dot(toDrop, uSunDir), 0.0), 2.5);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uTex;
      uniform float uOpacity;
      uniform vec3 uSunColor;
      uniform vec3 uCoolColor;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSunBack;
      varying float vCamFade;
      void main() {
        float m = texture2D(uTex, vUv).a;
        vec3 col = mix(uCoolColor, uSunColor, 0.35 + vSunBack * 0.65);
        float a = m * vAlpha * vCamFade * uOpacity * (0.85 + vSunBack * 0.55);
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, a);
      }
    `
  });

  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, dropCount);
  rainMesh.frustumCulled = false;
  const rainAlphas = new Float32Array(dropCount);
  const rainData = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < dropCount; i++) {
    // 3 distinct depth/length/opacity layers (near, mid, far)
    const layer = i % 3;
    const x = (random() - 0.5) * (layer === 0 ? 74 : layer === 1 ? 92 : 118);
    const y = WEATHER_CONFIG.rain.bottomY + random() * (WEATHER_CONFIG.rain.topY - WEATHER_CONFIG.rain.bottomY);
    const z = (random() - 0.5) * (layer === 0 ? 64 : layer === 1 ? 84 : 108);
    const len = layer === 0 ? (1.4 + random() * 0.9) : layer === 1 ? (2.1 + random() * 1.1) : (2.8 + random() * 1.3);
    const speed = layer === 0 ? (22 + random() * 8) : layer === 1 ? (28 + random() * 9) : (34 + random() * 10);
    const alpha = layer === 0 ? (0.10 + random() * 0.08) : layer === 1 ? (0.14 + random() * 0.10) : (0.18 + random() * 0.10);
    rainAlphas[i] = alpha;
    rainData.push({ x, y, z, len, speed, alpha, wScale: layer === 0 ? 0.72 : layer === 1 ? 0.95 : 1.15 });
    dummy.position.set(x, y, z);
    dummy.scale.set(1, len, 1);
    dummy.rotation.z = WEATHER_CONFIG.rain.slantX;
    dummy.updateMatrix();
    rainMesh.setMatrixAt(i, dummy.matrix);
  }
  rainGeo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(rainAlphas, 1));
  rainMesh.instanceMatrix.needsUpdate = true;
  scene.add(rainMesh);

  // --- Small splash rings on ground / pond / stepping stones ---
  const splashCount = isMobile ? WEATHER_CONFIG.rain.splashCountMobile : WEATHER_CONFIG.rain.splashCountDesktop;
  const splashGeo = new THREE.PlaneGeometry(0.45, 0.45);
  splashGeo.rotateX(-Math.PI / 2);
  const splashMat = new THREE.MeshBasicMaterial({ map: splashTex, transparent: true, opacity: 0.42, depthWrite: false });
  const splashMesh = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
  const splashData = [];
  for (let i = 0; i < splashCount; i++) {
    const a = random() * TAU;
    const rad = Math.sqrt(random()) * 16.5;
    const sx = Math.cos(a) * rad;
    const sz = Math.sin(a) * rad * 0.82;
    const inPond = Math.hypot((sx - 3.2) / 5.7, (sz + 3.4) / 4.2) < 1.0;
    const sy = inPond ? WATER_Y + 0.03 : terrainHeight(sx, sz) + 0.05;
    splashData.push({ x: sx, y: sy, z: sz, phase: random(), speed: 0.9 + random() * 0.7 });
  }
  world.add(splashMesh);

  // --- Sparse drifting golden pollen motes in sunlit air ---
  const pollenCount = isMobile ? WEATHER_CONFIG.pollen.mobileCount : WEATHER_CONFIG.pollen.desktopCount;
  const pollenGeo = new THREE.PlaneGeometry(0.16, 0.16);
  const pollenMat = new THREE.MeshBasicMaterial({ map: pollenTex, transparent: true, opacity: 0.56, depthWrite: false, color: '#ffe5a8', blending: THREE.AdditiveBlending });
  const pollenMesh = new THREE.InstancedMesh(pollenGeo, pollenMat, pollenCount);
  const pollenData = [];
  for (let i = 0; i < pollenCount; i++) {
    pollenData.push({
      x: (random() - 0.5) * 44,
      y: 1.5 + random() * 20,
      z: (random() - 0.5) * 32,
      phase: random() * TAU,
      speed: 0.25 + random() * 0.35,
      size: 0.55 + random() * 0.95
    });
  }
  world.add(pollenMesh);

  let rainEnabled = true;
  const applyWetness = (wet) => {
    rainEnabled = Boolean(wet);
    rainMesh.visible = rainEnabled;
    splashMesh.visible = rainEnabled;
    rainbow.mesh.visible = rainEnabled;
    const glass = document.querySelector('.rain-glass');
    if (glass) glass.style.opacity = rainEnabled ? '0.42' : '0';
    if (rockMat?.userData?.uniforms?.uWetness) {
      rockMat.userData.uniforms.uWetness.value = rainEnabled ? 0.45 : 0.1;
    }
    if (waterMat?.userData?.uniforms?.uRainIntensity) {
      waterMat.userData.uniforms.uRainIntensity.value = rainEnabled ? 1.0 : 0.0;
    }
    syncSharedUniforms({
      wetness: rainEnabled ? 0.56 : 0.1,
      cloudStrength: rainEnabled ? 0.38 : 0.24,
      rainIntensity: rainEnabled ? 1.0 : 0.0
    });
  };
  applyWetness(true);

  return {
    rainMesh,
    splashMesh,
    clouds,
    ridges,
    rainbow,
    pollenMesh,
    get rainEnabled() { return rainEnabled; },
    setRainEnabled: applyWetness,
    setRainOpacity(v) { rainMat.uniforms.uOpacity.value = v; },
    setSunDir(dir) {
      if (!dir) return;
      for (let i = 0; i < clouds.materials.length; i++) {
        clouds.materials[i].uniforms.uSunDir.value.copy(dir);
      }
      rainMat.uniforms.uSunDir.value.copy(dir);
      ridges.children.forEach((m) => {
        if (m.material?.uniforms?.uSunDir) m.material.uniforms.uSunDir.value.copy(dir);
      });
    },
    update(delta, elapsed, cameraPos, motionScale = 1.0) {
      for (let i = 0; i < clouds.materials.length; i++) {
        clouds.materials[i].uniforms.uTime.value = elapsed * motionScale;
      }

      if (rainEnabled) {
        for (let i = 0; i < dropCount; i++) {
          const d = rainData[i];
          d.y -= d.speed * delta * motionScale;
          d.x += d.speed * WEATHER_CONFIG.rain.slantX * delta * motionScale;
          if (d.y < WEATHER_CONFIG.rain.bottomY) {
            d.y = WEATHER_CONFIG.rain.topY;
            d.x -= (WEATHER_CONFIG.rain.topY - WEATHER_CONFIG.rain.bottomY) * WEATHER_CONFIG.rain.slantX;
          }
          if (isUnderSolidRoof(d.x, d.y, d.z)) {
            dummy.scale.set(0, 0, 0);
          } else {
            dummy.position.set(d.x, d.y, d.z);
            // Billboard Y-axis toward camera while preserving rain slant!
            const yaw = Math.atan2(cameraPos.x - d.x, cameraPos.z - d.z);
            dummy.rotation.set(0, yaw, WEATHER_CONFIG.rain.slantX);
            dummy.scale.set(d.wScale, d.len, 1);
          }
          dummy.updateMatrix();
          rainMesh.setMatrixAt(i, dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < splashCount; i++) {
          const s = splashData[i];
          if (isUnderSolidRoof(s.x, s.y, s.z)) {
            dummy.scale.set(0, 0, 0);
          } else {
            const p = (elapsed * s.speed * motionScale + s.phase) % 1;
            dummy.position.set(s.x, s.y, s.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(0.3 + p * 1.15);
          }
          dummy.updateMatrix();
          splashMesh.setMatrixAt(i, dummy.matrix);
        }
        splashMesh.instanceMatrix.needsUpdate = true;
      }

      for (let i = 0; i < pollenCount; i++) {
        const p = pollenData[i];
        dummy.position.set(
          p.x + Math.sin(elapsed * p.speed + p.phase) * 1.6,
          p.y + Math.cos(elapsed * p.speed * 0.7 + p.phase) * 0.9,
          p.z + Math.cos(elapsed * p.speed * 0.55 + p.phase) * 1.3
        );
        dummy.lookAt(cameraPos);
        dummy.scale.setScalar(p.size * (0.75 + Math.sin(elapsed * 1.6 + p.phase) * 0.3));
        dummy.updateMatrix();
        pollenMesh.setMatrixAt(i, dummy.matrix);
      }
      pollenMesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      streakTex.dispose();
      splashTex.dispose();
      pollenTex.dispose();
    }
  };
}
