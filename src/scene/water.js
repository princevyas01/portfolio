import * as THREE from 'three';
import { WATER_Y, clamp, terrainHeight } from './geometry.js';
import { buildSculptedRockGeometry } from './island.js';
import {
  SHARED_SHADER_UNIFORMS,
  GLSL_NOISE_LIB,
  GLSL_WATER_WAVE_LIB,
  attachAtmosphericShader
} from './shaderEffects.js';

const TAU = Math.PI * 2;

export const WATER_CONFIG = {
  pondCenter: new THREE.Vector2(3.2, -3.4),
  pondRadii: new THREE.Vector2(6.0, 4.5),
  pondDeepColor: '#092434',
  pondShallowColor: '#286674',
  pondRoughness: 0.055,
  pondEnvIntensity: 1.22,
  normalScale: 0.82,
  fallFoamColor: '#f5fbff',
  fallWaterDeep: '#2e5870',
  fallWaterLight: '#82bad1',
  sprayCountPerFall: 36,
  plungeUpper: new THREE.Vector2(-1.6, -5.2),
  plungeCascade: new THREE.Vector2(6.2, -7.2)
};

// Periodic 2D value noise (exact tileability for seamless scrolling maps!)
function periodicNoise2D(u, v, freq) {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const h = (px, py) => {
    const wx = ((px % freq) + freq) % freq;
    const wy = ((py % freq) + freq) % freq;
    const s = Math.sin(wx * 127.1 + wy * 311.7 + freq * 17.3) * 43758.5453;
    return s - Math.floor(s);
  };
  const a = h(ix, iy);
  const b = h(ix + 1, iy);
  const c = h(ix, iy + 1);
  const d = h(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function makeDataTex(data, size, { isColor = false, repeat = true } = {}) {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function buildSeamlessNormalMap(size, seedShift = 0, freqA = 6, freqB = 12, strength = 3.0) {
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const h =
        periodicNoise2D(u + seedShift, v + seedShift * 0.7, freqA) * 0.52 +
        periodicNoise2D(u + 0.37, v + seedShift, freqB) * 0.30 +
        periodicNoise2D(u, v + 0.61, freqB * 2) * 0.18;
      heights[y * size + x] = h;
    }
  }
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      const i = (y * size + x) * 4;
      rgba[i] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      rgba[i + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      rgba[i + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      rgba[i + 3] = 255;
    }
  }
  return makeDataTex(rgba, size, { isColor: false, repeat: true });
}

export function createWaterTextures() {
  const size = 256;
  const noiseRgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // R: fine vertical streaks; G: chunky cellular breakup; B: broad mist fbm
      const streak = periodicNoise2D(u, v * 0.5, 16) * 0.55 + periodicNoise2D(u, v * 0.5, 32) * 0.45;
      const clump = periodicNoise2D(u + 0.2, v + 0.4, 8) * 0.65 + periodicNoise2D(u, v, 16) * 0.35;
      const mist = periodicNoise2D(u + 0.5, v + 0.1, 4) * 0.6 + periodicNoise2D(u, v, 8) * 0.4;
      const i = (y * size + x) * 4;
      noiseRgba[i] = Math.round(clamp(streak, 0, 1) * 255);
      noiseRgba[i + 1] = Math.round(clamp(clump, 0, 1) * 255);
      noiseRgba[i + 2] = Math.round(clamp(mist, 0, 1) * 255);
      noiseRgba[i + 3] = 255;
    }
  }
  const noiseTex = makeDataTex(noiseRgba, size, { isColor: false, repeat: true });
  const normalA = buildSeamlessNormalMap(size, 0.13, 6, 12, 3.2);
  const normalB = buildSeamlessNormalMap(size, 0.61, 8, 16, 2.7);

  // Soft wispy mist puff (low contrast, feathery edge, zero hard disc!)
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 128;
  mistCanvas.height = 128;
  const ctx = mistCanvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(244, 248, 252, 0.72)');
  g.addColorStop(0.45, 'rgba(224, 236, 246, 0.30)');
  g.addColorStop(1, 'rgba(210, 224, 238, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const mistTex = new THREE.CanvasTexture(mistCanvas);
  mistTex.colorSpace = THREE.SRGBColorSpace;
  mistTex.needsUpdate = true;

  return {
    noiseTex,
    normalA,
    normalB,
    mistTex,
    dispose() {
      noiseTex.dispose();
      normalA.dispose();
      normalB.dispose();
      mistTex.dispose();
    }
  };
}

/**
 * Subdivided radial disc so Gerstner vertex waves & plunge ripples physically displace the entire pond!
 */
export function buildPondDiscGeometry(radialSegs = 64, ringSegs = 22) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let ir = 0; ir <= ringSegs; ir++) {
    const r = ir / ringSegs;
    for (let ia = 0; ia <= radialSegs; ia++) {
      const a = (ia / radialSegs) * TAU;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      positions.push(x, y, 0);
      normals.push(0, 0, 1);
      uvs.push(x * 0.5 + 0.5, y * 0.5 + 0.5);
    }
  }
  const stride = radialSegs + 1;
  for (let ir = 0; ir < ringSegs; ir++) {
    for (let ia = 0; ia < radialSegs; ia++) {
      const a = ir * stride + ia;
      const b = a + 1;
      const c = (ir + 1) * stride + ia;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Flow-aligned curved river ribbon connecting the main pond mouth to the main outflow waterfall lip!
 * Local plane lies in XZ at y = 0; uv.x spans left bank (0) -> right bank (1), uv.y flows 0 -> 1 downstream.
 */
export function buildStreamRibbonGeometry(segsAlong = 44, segsAcross = 14) {
  const leftBank = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(4.0, 0, -1.0),
    new THREE.Vector3(6.2, 0, 4.5),
    new THREE.Vector3(9.2, 0, 15.2)
  );
  const rightBank = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(7.6, 0, -1.0),
    new THREE.Vector3(9.4, 0, 4.5),
    new THREE.Vector3(13.2, 0, 15.2)
  );
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const pL = new THREE.Vector3();
  const pR = new THREE.Vector3();

  for (let iy = 0; iy <= segsAlong; iy++) {
    const v = iy / segsAlong;
    leftBank.getPoint(v, pL);
    rightBank.getPoint(v, pR);
    for (let ix = 0; ix <= segsAcross; ix++) {
      const u = ix / segsAcross;
      const x = THREE.MathUtils.lerp(pL.x, pR.x, u);
      const z = THREE.MathUtils.lerp(pL.z, pR.z, u);
      // Tiny natural bank drop right at the waterfall lip for seamless waterfall transition
      const lipDrop = v > 0.94 ? -Math.pow((v - 0.94) / 0.06, 2.0) * 0.14 : 0.0;
      positions.push(x, lipDrop, z);
      normals.push(0, 1, 0);
      uvs.push(u, v);
    }
  }
  const stride = segsAcross + 1;
  for (let iy = 0; iy < segsAlong; iy++) {
    for (let ix = 0; ix < segsAcross; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved parabolic waterfall sheet leaving the lip horizontally, widening gently downward.
 * uv.y = 1 at lip, 0 at bottom (so fall = 1 - uv.y).
 */
function buildWaterfallSheetGeo(width, height, depthOffset = 0, throwOut = 1.45, segsX = 18, segsY = 30, crestCurve = false) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY; // 0 = bottom, 1 = upstream lip
    const fall = 1.0 - v; // 0 at lip -> 1 at bottom
    let spreadW;
    let zCurve;
    let y;
    if (crestCurve) {
      // Smooth continuous roll-over lip starting horizontally 1.15m upstream inside the river
      // so there is ZERO gap, step, or cardboard overhang between river and falling curtain.
      const lipSpan = 0.16;
      if (fall < lipSpan) {
        const lt = fall / lipSpan; // 0 = upstream horizontal, 1 = cliff crest edge
        const easeDown = lt * lt;
        spreadW = width * (0.94 + lt * 0.06);
        zCurve = -1.15 * (1.0 - lt) + lt * 0.12 + depthOffset * lt;
        y = height - easeDown * 0.22;
      } else {
        const dt = (fall - lipSpan) / (1.0 - lipSpan);
        spreadW = width * (1.0 + Math.pow(dt, 1.15) * 0.34);
        zCurve = 0.12 + Math.pow(dt, 0.56) * (throwOut + 0.85) + depthOffset;
        y = (height - 0.22) * (1.0 - dt);
      }
    } else {
      spreadW = width * (1.0 + Math.pow(fall, 1.15) * 0.38);
      // Ballistic parabolic arc leaping cleanly OVER the rocky overhang lip!
      zCurve = 0.45 + Math.pow(fall, 0.54) * (throwOut + 0.95) + depthOffset;
      y = v * height;
    }

    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const x = (u - 0.5) * spreadW;
      // Gentle convex ribbon bulge in center for rich parallax silhouette
      const bow = Math.sin(u * Math.PI) * (crestCurve ? (0.04 + fall * 0.18) : (0.14 + fall * 0.16));
      positions.push(x, y, zCurve + bow);
      uvs.push(u, v);
    }
  }
  const stride = segsX + 1;
  for (let iy = 0; iy < segsY; iy++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Accelerating eroding dual-noise waterfall shader with live sunlit golden backlight scattering!
 */
function createRealisticWaterfallMaterial(noiseTex, { speed = 0.85, opacity = 0.86, tintHex = WATER_CONFIG.fallWaterLight, seed = 0, isOuter = false, blendUpstream = false } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uNoise: { value: noiseTex },
      uSpeed: { value: speed },
      uSeed: { value: seed },
      uOpacity: { value: opacity },
      uDeep: { value: new THREE.Color(WATER_CONFIG.fallWaterDeep) },
      uTint: { value: new THREE.Color(tintHex) },
      uFoam: { value: new THREE.Color(WATER_CONFIG.fallFoamColor) },
      uSunTint: { value: new THREE.Color('#ffd3a8') },
      uSunDir: SHARED_SHADER_UNIFORMS.uSunDir,
      uIsOuter: { value: isOuter ? 1.0 : 0.0 },
      uBlendUpstream: { value: blendUpstream ? 1.0 : 0.0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      void main() {
        vUv = uv;
        vec3 p = position;
        float fall = 1.0 - uv.y;
        float w1 = sin(fall * 8.5 - uTime * 4.4 + uSeed) * 0.065;
        float w2 = cos(uv.x * 11.0 - uTime * 3.1 + uSeed * 1.3) * 0.035;
        p.z += (w1 + w2) * fall;
        p.x += sin(fall * 5.2 - uTime * 2.8 + uSeed) * 0.075 * fall;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uNoise;
      uniform float uSpeed;
      uniform float uSeed;
      uniform float uOpacity;
      uniform vec3 uDeep;
      uniform vec3 uTint;
      uniform vec3 uFoam;
      uniform vec3 uSunTint;
      uniform vec3 uSunDir;
      uniform float uIsOuter;
      uniform float uBlendUpstream;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;

      void main() {
        float fall = clamp(1.0 - vUv.y, 0.0, 1.0);
        float accel = pow(max(fall, 0.001), 0.65);

        vec2 uv1 = vec2(vUv.x * (1.8 + uIsOuter * 0.9) + uSeed * 0.37, accel * 1.55 - uTime * uSpeed);
        vec2 uv2 = vec2(vUv.x * 3.1 - uSeed * 0.51 + sin(accel * 3.4 + uSeed) * 0.045, accel * 0.98 - uTime * (uSpeed * 0.72));
        vec2 uv3 = vec2(vUv.x * 4.8 + uSeed * 0.21, accel * 2.15 - uTime * (uSpeed * 1.35));
        vec3 n1 = texture2D(uNoise, uv1).rgb;
        vec3 n2 = texture2D(uNoise, uv2).rgb;
        vec3 n3 = texture2D(uNoise, uv3).rgb;

        float sideNoise = (n2.g - 0.5) * 0.24 * (0.35 + fall * 0.92);
        float edgeMask = smoothstep(0.0, 0.22 + fall * 0.14, vUv.x + sideNoise)
                       * (1.0 - smoothstep(0.78 - fall * 0.14, 1.0, vUv.x + sideNoise));

        float streamField = n1.r * 0.46 + n2.g * 0.34 + n3.r * 0.20;
        float erodeThresh = mix(0.14, 0.56 + uIsOuter * 0.12, pow(fall, 0.85));
        float erodeMask = smoothstep(erodeThresh - 0.18, erodeThresh + 0.25, streamField);

        // Soft foamy lip crest + gentle bottom fade dissolving into mist (zero hard cutoff!)
        float lipFoam = uBlendUpstream > 0.5
          ? smoothstep(0.06, 0.22, fall) * (1.0 - smoothstep(0.22, 0.42, fall)) * (0.74 + n1.g * 0.38)
          : (1.0 - smoothstep(0.0, 0.19, fall)) * (0.74 + n1.g * 0.38);
        float sparkle = pow(clamp(n3.r * n1.r * 1.6, 0.0, 1.0), 4.0);
        float bottomFade = 1.0 - smoothstep(0.56, 0.98, fall);
        float topFade = uBlendUpstream > 0.5 ? smoothstep(0.0, 0.12, fall) : smoothstep(0.0, 0.05, fall);

        // Golden-hour forward/backlit scattering synced to live solar sweep + smooth upstream spillover blend
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float sunBack = pow(clamp(dot(-viewDir, normalize(uSunDir)), 0.0, 1.0), 2.2);
        float sunLit = 0.55 + 0.45 * max(dot(normalize(vWorldNorm), normalize(uSunDir)), 0.0);

        float crestFoam = uBlendUpstream > 0.5 ? smoothstep(0.08, 0.22, fall) * (1.0 - smoothstep(0.24, 0.44, fall)) : 0.0;
        float foamAmt = clamp(lipFoam * 0.95 + crestFoam * 0.45 + smoothstep(0.42, 0.84, streamField) * 0.86 + uIsOuter * 0.26, 0.0, 1.0);
        vec3 waterCol = mix(uDeep, uTint, 0.42 + 0.46 * (1.0 - fall)) * (0.85 + sunLit * 0.28);
        vec3 foamCol = mix(uFoam, uSunTint, 0.18 + sunBack * 0.38);
        vec3 col = mix(waterCol, foamCol, foamAmt) + uSunTint * sparkle * (0.35 + sunBack * 0.55);

        float upstreamSolid = uBlendUpstream > 0.5 ? (1.0 - smoothstep(0.10, 0.24, fall)) : 0.0;
        float alpha = uOpacity * edgeMask * mix(erodeMask, 1.0, max(lipFoam * 0.68, upstreamSolid * 0.55)) * bottomFade * topFade;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

/**
 * Multi-layer curved breaking-up waterfall with lip foam, peeling side spray, and soft mist.
 */
export function buildWaterfall(parent, x, yTop, z, height, width, rotY = 0, waterTex, { speed = 0.85, seed = 0, tintHex = WATER_CONFIG.fallWaterLight, throwOut = 1.45, crestCurve = false } = {}) {
  const group = new THREE.Group();
  group.position.set(x, yTop - height, z);
  group.rotation.y = rotY;
  group.userData.hotspot = 'experience';

  const innerMat = createRealisticWaterfallMaterial(waterTex.noiseTex, { speed, opacity: crestCurve ? 0.90 : 0.85, tintHex, seed, isOuter: false, blendUpstream: crestCurve });
  const outerMat = createRealisticWaterfallMaterial(waterTex.noiseTex, { speed: speed * 1.22, opacity: crestCurve ? 0.58 : 0.58, tintHex: '#9ed2e6', seed: seed + 3.1, isOuter: true, blendUpstream: crestCurve });

  const innerMesh = new THREE.Mesh(buildWaterfallSheetGeo(width, height, 0.0, throwOut, 18, 30, crestCurve), innerMat);
  const outerMesh = new THREE.Mesh(buildWaterfallSheetGeo(width * 0.94, height, 0.18, throwOut * 1.06, 18, 30, crestCurve), outerMat);
  group.add(innerMesh, outerMesh);

  // Soft wispy drifting mist puffs at lip & turbulent plunge pool
  const mistPuffs = [];
  const mistMatLip = new THREE.MeshBasicMaterial({ map: waterTex.mistTex, transparent: true, opacity: 0.17, depthWrite: false, color: '#f2f7fa' });
  const mistMatBot = new THREE.MeshBasicMaterial({ map: waterTex.mistTex, transparent: true, opacity: 0.27, depthWrite: false, color: '#e9f2f8' });

  for (let i = 0; i < 3; i++) {
    const lipP = new THREE.Mesh(new THREE.PlaneGeometry(width * (0.95 + i * 0.2), width * 0.52), mistMatLip);
    lipP.position.set((i - 1) * width * 0.32, height - 0.08, -0.02 + (i % 2) * 0.15);
    lipP.userData.baseX = lipP.position.x;
    lipP.userData.baseY = lipP.position.y;
    lipP.userData.phase = seed + i * 1.9;
    lipP.userData.drift = 0.09;
    lipP.userData.skipHotspotProxy = true;
    group.add(lipP);
    mistPuffs.push(lipP);
  }
  for (let i = 0; i < 6; i++) {
    const botP = new THREE.Mesh(new THREE.PlaneGeometry(width * (1.35 + (i % 3) * 0.32), width * (0.92 + (i % 2) * 0.24)), mistMatBot);
    botP.position.set((i - 2.5) * width * 0.25, 0.28 + (i % 3) * 0.55, throwOut * 0.78 + (i % 2) * 0.35);
    botP.userData.baseX = botP.position.x;
    botP.userData.baseY = botP.position.y;
    botP.userData.phase = seed + i * 1.25;
    botP.userData.drift = 0.24;
    botP.userData.skipHotspotProxy = true;
    group.add(botP);
    mistPuffs.push(botP);
  }

  // Fine aerated spray droplets peeling laterally off the sides of the falling sheet
  const sprayCount = Math.min(52, Math.max(22, Math.round(height * 2.9)));
  const sprayGeo = new THREE.PlaneGeometry(0.18, 0.24);
  const sprayMat = new THREE.MeshBasicMaterial({ map: waterTex.mistTex, transparent: true, opacity: 0.5, depthWrite: false, color: '#f5fafc', side: THREE.DoubleSide });
  const sprayMesh = new THREE.InstancedMesh(sprayGeo, sprayMat, sprayCount);
  sprayMesh.userData.noMerge = true;
  sprayMesh.userData.skipHotspotProxy = true;
  const sprayData = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sprayCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const phase = (i * 0.61803398875 + seed * 0.13) % 1;
    sprayData.push({
      side,
      edgeJitter: 0.38 + ((i * 19) % 10) * 0.035,
      peelRate: 0.35 + ((i * 7) % 10) * 0.075,
      speed: 0.4 + (i % 6) * 0.075,
      phase,
      size: 0.65 + (i % 5) * 0.38
    });
    dummy.position.set(side * width * 0.45, phase * height, 0.2);
    dummy.updateMatrix();
    sprayMesh.setMatrixAt(i, dummy.matrix);
  }
  sprayMesh.instanceMatrix.needsUpdate = true;
  group.add(sprayMesh);

  group.traverse((c) => { if (c.isMesh && !c.userData.skipHotspotProxy) c.userData.hotspot = 'experience'; });
  parent.add(group);

  return {
    group,
    innerMat,
    outerMat,
    mistPuffs,
    sprayMesh,
    sprayData,
    height,
    width,
    throwOut,
    update(elapsed, cameraPos) {
      innerMat.uniforms.uTime.value = elapsed;
      outerMat.uniforms.uTime.value = elapsed * 1.18 + 1.3;
      for (let i = 0; i < mistPuffs.length; i++) {
        const p = mistPuffs[i];
        p.lookAt(cameraPos);
        const ph = elapsed * 0.78 + p.userData.phase;
        p.position.x = p.userData.baseX + Math.sin(ph) * p.userData.drift;
        p.position.y = p.userData.baseY + Math.cos(ph * 0.85) * 0.16;
        p.scale.setScalar(0.88 + Math.sin(ph * 1.15) * 0.18);
      }
      for (let i = 0; i < sprayData.length; i++) {
        const d = sprayData[i];
        const prog = (elapsed * d.speed + d.phase) % 1;
        const accel = Math.pow(prog, 0.54);
        const wAt = width * (1.0 + Math.pow(prog, 1.15) * 0.38);
        const sx = d.side * (wAt * d.edgeJitter + prog * d.peelRate);
        const sy = (1.0 - prog) * height;
        const sz = 0.55 + accel * (throwOut + 0.95) + prog * 0.36;
        dummy.position.set(sx, sy, sz);
        dummy.lookAt(cameraPos);
        const fade = Math.sin(prog * Math.PI);
        dummy.scale.setScalar(d.size * (0.45 + fade * 0.95));
        dummy.updateMatrix();
        sprayMesh.setMatrixAt(i, dummy.matrix);
      }
      sprayMesh.instanceMatrix.needsUpdate = true;
    }
  };
}

/**
 * Physically grounded HDR-reflective animated pond & flow-aligned stream material:
 * - Multi-directional Gerstner-style vertex wave displacement + radial waterfall plunge surges
 * - Three-scale counter-scrolling normal ripples (faster flow along curved stream ribbon UVs!)
 * - Analytical Schlick Fresnel + crisp GGX-style golden sun specular glints synced to live uSunDir
 * - Beer-Lambert depth tint + drifting cloud shadow modulation
 * - Animated shoreline lapping foam + plunge-pool churning foam + stream-lip whitewater rapids
 * - Procedural tiling raindrop ripple bursts + live swimming koi wake rings
 * - Subtle shallow caustic shimmer right along the water's edge
 */
export function createPondWaterMaterial(waterTex, { isStream = false, isXYPlane = false } = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uNormA: { value: waterTex.normalA },
    uNormB: { value: waterTex.normalB },
    uDeepCol: { value: new THREE.Color(WATER_CONFIG.pondDeepColor) },
    uShallowCol: { value: new THREE.Color(WATER_CONFIG.pondShallowColor) },
    uRainIntensity: SHARED_SHADER_UNIFORMS.uRainIntensity,
    uIsStream: { value: isStream ? 1.0 : 0.0 },
    uIsXYPlane: { value: isXYPlane ? 1.0 : 0.0 },
    uSunDir: SHARED_SHADER_UNIFORMS.uSunDir,
    uCloudStrength: SHARED_SHADER_UNIFORMS.uCloudShadowStrength,
    uFishPos: { value: [new THREE.Vector2(2.8, -2.8), new THREE.Vector2(4.6, -4.1), new THREE.Vector2(1.5, -4.2)] }
  };

  const mat = new THREE.MeshStandardMaterial({
    color: WATER_CONFIG.pondShallowColor,
    roughness: isStream ? 0.14 : WATER_CONFIG.pondRoughness,
    metalness: isStream ? 0.1 : 0.16,
    envMapIntensity: isStream ? 0.92 : WATER_CONFIG.pondEnvIntensity,
    transparent: true,
    opacity: isStream ? 0.86 : 0.74,
    depthWrite: false
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uIsStream;
        uniform float uIsXYPlane;
        varying vec3 vPondWorldPos;
        varying vec2 vPondUv;
        varying vec2 vWaveSlope;
        ${GLSL_WATER_WAVE_LIB}`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPondUv = uv;
        vec4 _pwBase = modelMatrix * vec4(transformed, 1.0);
        float _h = 0.0;
        float _dhx = 0.0;
        float _dhz = 0.0;
        if (uIsStream > 0.5) {
          // Faster rolling downstream chop along the curved ribbon UVs
          float _flow = uv.y * 16.0 - uTime * 5.2;
          float _across = sin(uv.x * 11.0 + uTime * 2.1);
          _h = (sin(_flow) * 0.026 + cos(_flow * 1.9 + uv.x * 6.0) * 0.015 + _across * 0.010);
          _dhx = cos(uv.x * 11.0 + uTime * 2.1) * 0.08;
          _dhz = cos(_flow) * 0.16;
        } else {
          float _eps = 0.16;
          _h = seWaterWave(_pwBase.xz, uTime);
          _dhx = (seWaterWave(_pwBase.xz + vec2(_eps, 0.0), uTime) - _h) / _eps;
          _dhz = (seWaterWave(_pwBase.xz + vec2(0.0, _eps), uTime) - _h) / _eps;
        }
        vWaveSlope = vec2(_dhx, _dhz);
        if (uIsXYPlane > 0.5) {
          // Pond CircleGeometry / disc rotated -PI/2 around X: local +Z is world +Y
          transformed.z += _h;
        } else {
          // Stream ribbon already in XZ plane: local +Y is world +Y
          transformed.y += _h;
        }
        vPondWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform sampler2D uNormA;
        uniform sampler2D uNormB;
        uniform vec3 uDeepCol;
        uniform vec3 uShallowCol;
        uniform float uRainIntensity;
        uniform float uIsStream;
        uniform vec3 uSunDir;
        uniform float uCloudStrength;
        uniform vec2 uFishPos[3];
        varying vec3 vPondWorldPos;
        varying vec2 vPondUv;
        varying vec2 vWaveSlope;
        ${GLSL_NOISE_LIB}

        float pRing(vec2 p, vec2 c, float t, float speed, float offset, float maxR) {
          float life = fract(t * speed + offset);
          float d = length(p - c);
          float r = life * maxR;
          return smoothstep(0.09, 0.0, abs(d - r)) * (1.0 - life);
        }

        // Procedural tiling raindrop burst field across the entire water surface
        float pRainField(vec2 xz, float t) {
          float sum = 0.0;
          for (int layer = 0; layer < 2; layer++) {
            float sc = layer == 0 ? 0.95 : 1.55;
            vec2 g = xz * sc + vec2(float(layer) * 4.3, -float(layer) * 2.9);
            vec2 cell = floor(g);
            vec2 f = fract(g) - 0.5;
            float h = seHash(cell);
            float h2 = seHash(cell + vec2(17.1, 31.7));
            vec2 cOff = (vec2(h, h2) - 0.5) * 0.42;
            float life = fract(t * (0.68 + h * 0.48) + h2);
            float d = length(f - cOff);
            float r = life * 0.42;
            float ring = smoothstep(0.048, 0.0, abs(d - r)) * (1.0 - life) * (1.0 - life);
            float ring2 = smoothstep(0.036, 0.0, abs(d - max(0.0, r - 0.11))) * (1.0 - life) * 0.55;
            sum += ring + ring2;
          }
          return clamp(sum, 0.0, 1.5);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `// Depth & bank distance
        float _edgeDist = uIsStream > 0.5
          ? abs(vPondUv.x - 0.5) * 2.0
          : length((vPondWorldPos.xz - vec2(${WATER_CONFIG.pondCenter.x.toFixed(2)}, ${WATER_CONFIG.pondCenter.y.toFixed(2)})) / vec2(${WATER_CONFIG.pondRadii.x.toFixed(2)}, ${WATER_CONFIG.pondRadii.y.toFixed(2)}));
        float _depth = clamp(1.0 - smoothstep(0.14, 0.97, _edgeDist), 0.0, 1.0);
        // Beer-Lambert exponential absorption: luminous shallow aqua -> rich dark teal-indigo
        vec3 _trans = exp(-vec3(2.4, 0.92, 0.56) * (_depth * 1.22));
        vec3 _waterBody = mix(uDeepCol, uShallowCol, _trans * 0.94);

        // Soft drifting cloud shadow matching the rest of the island
        float _wCloud = seCloudShadow(vPondWorldPos, uSunDir, uTime, uCloudStrength * 0.78);
        _waterBody *= _wCloud;

        // Dancing shallow submerged caustic glint peeking vividly near rocks & banks
        float _shallowCaust = seCaustics(vPondWorldPos.xz, uTime) * (1.0 - smoothstep(0.06, 0.74, _depth)) * (uIsStream > 0.5 ? 0.62 : 1.05);
        _waterBody += vec3(0.32, 0.64, 0.72) * _shallowCaust * _wCloud;

        // Animated shoreline foam lapping + noisy organic breakup
        float _foamN = seFbm(vPondWorldPos.xz * 1.7 + vec2(uTime * 0.22, -uTime * 0.18));
        float _shoreWave = sin(_edgeDist * 18.0 - uTime * 2.6 + _foamN * 4.5) * 0.5 + 0.5;
        float _shoreFoam = uIsStream > 0.5
          ? smoothstep(0.72, 0.99, _edgeDist + (_foamN - 0.5) * 0.20) * (0.28 + 0.28 * _shoreWave)
          : smoothstep(0.86, 0.995, _edgeDist + (_foamN - 0.5) * 0.11) * (0.26 + 0.36 * _shoreWave);

        // Stream downstream whitewater streaks + roaring foam crest approaching waterfall lip!
        float _rapidFoam = 0.0;
        if (uIsStream > 0.5) {
          float _stN = seFbm(vec2(vPondUv.x * 7.5, vPondUv.y * 10.5 - uTime * 1.9));
          float _lipBoost = smoothstep(0.74, 0.995, vPondUv.y);
          _rapidFoam = smoothstep(0.58, 0.88, _stN) * 0.34 + _lipBoost * (0.38 + 0.38 * _stN);
        }

        // Waterfall plunge-pool churning foam & concentric splash ripples where falls hit main pond!
        float _plungeFoam = 0.0;
        float _rip = 0.0;
        if (uIsStream < 0.5) {
          float _dU = length(vPondWorldPos.xz - vec2(${WATER_CONFIG.plungeUpper.x.toFixed(2)}, ${WATER_CONFIG.plungeUpper.y.toFixed(2)}));
          float _dC = length(vPondWorldPos.xz - vec2(${WATER_CONFIG.plungeCascade.x.toFixed(2)}, ${WATER_CONFIG.plungeCascade.y.toFixed(2)}));
          float _fU = (1.0 - smoothstep(0.6, 2.35, _dU)) * (0.55 + 0.45 * _foamN);
          float _fC = (1.0 - smoothstep(0.45, 1.85, _dC)) * (0.55 + 0.45 * _foamN);
          float _pRingU = smoothstep(0.22, 0.0, abs(fract(_dU * 0.65 - uTime * 0.85) - 0.5)) * (1.0 - smoothstep(0.4, 3.6, _dU));
          float _pRingC = smoothstep(0.22, 0.0, abs(fract(_dC * 0.72 - uTime * 0.95) - 0.5)) * (1.0 - smoothstep(0.4, 2.8, _dC));
          _plungeFoam = clamp(_fU * 0.92 + _fC * 0.85 + (_pRingU + _pRingC) * 0.38, 0.0, 1.0);

          _rip += pRainField(vPondWorldPos.xz, uTime) * uRainIntensity * 0.78;
          // Swimming koi concentric V-wake ripples
          for (int k = 0; k < 3; k++) {
            _rip += pRing(vPondWorldPos.xz, uFishPos[k], uTime, 0.62, float(k) * 0.33, 1.05) * 0.82;
          }
        } else {
          _rip += pRainField(vPondWorldPos.xz * 1.15, uTime) * uRainIntensity * 0.35;
        }
        float _totalFoam = clamp(_shoreFoam + _plungeFoam * 0.88 + _rapidFoam * 0.75, 0.0, 0.96);
        vec3 _foamColor = mix(vec3(0.84, 0.91, 0.95), vec3(1.0, 0.92, 0.82), 0.25) * (0.8 + 0.25 * _wCloud);
        _waterBody += vec3(0.48, 0.58, 0.66) * clamp(_rip * 0.36, 0.0, 0.45);
        diffuseColor.rgb = mix(_waterBody, _foamColor, _totalFoam);

        // Analytical Schlick Fresnel transparency + smooth cliff-lip river-to-waterfall spillover fade!
        float _ndotv = max(dot(normalize(vViewPosition), normalize(vNormal)), 0.0);
        float _fresnel = 0.02 + 0.98 * pow(1.0 - _ndotv, 4.2);
        if (uIsStream > 0.5) {
          float _lipPrep = smoothstep(12.2, 14.3, vPondWorldPos.z);
          float _edgeSoft = smoothstep(0.0, 0.14, vPondUv.x) * (1.0 - smoothstep(0.86, 1.0, vPondUv.x));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.76, 0.87, 0.92), _foamColor, 0.35), _lipPrep * 0.55);
          float _lipAlphaFade = 1.0 - smoothstep(13.9, 14.48, vPondWorldPos.z);
          diffuseColor.a = clamp(mix(0.46, 0.86, _edgeSoft) * _lipAlphaFade + _totalFoam * 0.18, 0.0, 0.94);
        } else {
          diffuseColor.a = clamp(mix(0.36, 0.72, _depth) + _fresnel * 0.28 + _rip * 0.12 + _totalFoam * 0.48, 0.30, 0.94);
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `// Three-scale counter-scrolling normal ripples + analytical vertex wave slope!
        vec2 _flowBase = uIsStream > 0.5 ? vec2(vPondUv.x * 2.4, vPondUv.y * 5.2 - uTime * 0.78) : (vPondWorldPos.xz * 0.30 + vec2(0.055, 0.038) * uTime);
        vec2 _flowFine = uIsStream > 0.5 ? vec2(vPondUv.x * 4.2 + 0.3, vPondUv.y * 8.4 - uTime * 1.12) : (vPondWorldPos.xz * 0.54 + vec2(-0.048, 0.062) * uTime);
        vec2 _flowMicro = uIsStream > 0.5 ? vec2(vPondUv.x * 7.8, vPondUv.y * 12.6 - uTime * 1.55) : (vPondWorldPos.xz * 1.18 + vec2(0.09, -0.07) * uTime);
        vec3 _wnA = texture2D(uNormA, _flowBase).xyz * 2.0 - 1.0;
        vec3 _wnB = texture2D(uNormB, _flowFine).xyz * 2.0 - 1.0;
        vec3 _wnC = texture2D(uNormA, _flowMicro).xyz * 2.0 - 1.0;
        vec2 _nXY = (_wnA.xy * 0.52 + _wnB.xy * 0.34 + _wnC.xy * 0.24) * ${WATER_CONFIG.normalScale.toFixed(2)} + vWaveSlope * 0.85 + _rip * 0.22;
        vec3 _worldWaterN = normalize(vec3(-_nXY.x * 0.58, 1.0, -_nXY.y * 0.58));
        normal = normalize(mat3(viewMatrix) * _worldWaterN);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Crisp analytical golden-hour sun specular glint path across wave crests (kept safely below bloom overload!)
        vec3 _vDir = normalize(vViewPosition);
        vec3 _sunView = normalize(mat3(viewMatrix) * uSunDir);
        vec3 _hVec = normalize(_vDir + _sunView);
        float _ndh = max(dot(normalize(normal), _hVec), 0.0);
        float _glintSharp = pow(_ndh, 220.0) * 0.92;
        float _glintSoft = pow(_ndh, 28.0) * 0.24;
        float _glintCloud = seCloudShadow(vPondWorldPos, uSunDir, uTime, uCloudStrength * 0.85);
        totalEmissiveRadiance += vec3(1.0, 0.78, 0.54) * (_glintSharp + _glintSoft) * _glintCloud * (1.0 - _totalFoam * 0.7);`
      );
  };
  mat.customProgramCacheKey = () => `sakura-pond-water-v3-${isStream ? 's' : 'p'}-${isXYPlane ? 'xy' : 'xz'}`;
  mat.userData.uniforms = uniforms;
  mat.userData.shaderUniforms = true;
  return mat;
}

/**
 * Visible rocky spring source pools feeding waterfalls that do NOT exit the main pond!
 */
export function buildWaterfallSources(parent, waterMat, floatingRockMat, upperCenter, miniCenter, random, cliffPbr = null) {
  const springDefs = [
    { pos: new THREE.Vector3(upperCenter.x + 6.4, upperCenter.y - 0.12, upperCenter.z + 2.8), rx: 2.2, rz: 1.5, rockCount: 7 },
    { pos: new THREE.Vector3(-16.2, terrainHeight(-16.2, 7.6) + 0.08, 7.6), rx: 1.8, rz: 1.4, rockCount: 6 },
    { pos: new THREE.Vector3(miniCenter.x - 0.9, miniCenter.y + 0.06, miniCenter.z + 1.5), rx: 1.4, rz: 1.2, rockCount: 5 },
    { pos: new THREE.Vector3(6.2, 3.82, -8.2), rx: 1.6, rz: 1.3, rockCount: 7, isCascade: true }
  ];

  const wetBoulderMat = cliffPbr
    ? attachAtmosphericShader(
        new THREE.MeshStandardMaterial({
          map: cliffPbr.map,
          normalMap: cliffPbr.normalMap,
          normalScale: new THREE.Vector2(1.2, 1.2),
          roughnessMap: cliffPbr.roughnessMap,
          color: '#524942',
          roughness: 0.22,
          metalness: 0.06
        }),
        { key: 'spring-boulder', wetnessScale: 0.9, causticsNearWater: true, waterY: WATER_Y }
      )
    : floatingRockMat;
  const rockGeo = buildSculptedRockGeometry(4, 0.58, 2);
  const poolGeo = buildPondDiscGeometry(32, 8);
  const group = new THREE.Group();

  springDefs.forEach((s) => {
    const pool = new THREE.Mesh(poolGeo, waterMat);
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(s.rx, s.rz, 1);
    pool.position.copy(s.pos);
    pool.userData.hotspot = 'experience';
    group.add(pool);

    if (s.isCascade) {
      const ped = new THREE.Mesh(buildSculptedRockGeometry(0, 2.2, 3), floatingRockMat);
      ped.position.set(s.pos.x, s.pos.y - 2.0, s.pos.z - 0.35);
      ped.scale.set(1.35, 1.35, 1.2);
      ped.castShadow = true;
      ped.receiveShadow = true;
      group.add(ped);
    }

    for (let i = 0; i < s.rockCount; i++) {
      const a = (i / s.rockCount) * TAU + (random() - 0.5) * 0.25;
      if (Math.sin(a) > 0.65 && !s.isCascade) continue;
      const b = new THREE.Mesh(rockGeo, wetBoulderMat);
      b.position.set(s.pos.x + Math.cos(a) * s.rx * 0.9, s.pos.y + 0.08, s.pos.z + Math.sin(a) * s.rz * 0.9);
      const sc = 0.65 + random() * 0.55;
      b.scale.set(sc * 1.2, sc * 0.62, sc);
      b.rotation.set(random() * 0.2, random() * TAU, random() * 0.2);
      b.castShadow = true;
      b.receiveShadow = true;
      group.add(b);
    }
  });

  parent.add(group);
  return group;
}

/**
 * Populate submerged pondbed with river pebbles (dancing animated underwater caustics!)
 * and aquatic plants swaying continuously in underwater currents!
 */
export function buildPondBedDetails(parent, random) {
  const group = new THREE.Group();
  const cx = WATER_CONFIG.pondCenter.x;
  const cz = WATER_CONFIG.pondCenter.y;
  const rx = WATER_CONFIG.pondRadii.x;
  const rz = WATER_CONFIG.pondRadii.y;

  // Instanced submerged river pebbles with animated dancing caustics
  const pebGeo = buildSculptedRockGeometry(4, 0.24, 1);
  const pebMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({ color: '#61564a', roughness: 0.22, metalness: 0.05 }),
    { key: 'pond-pebbles', cloudStrength: 0.75, wetnessScale: 0.6, submergedCaustics: true }
  );
  const pebCount = 78;
  const pebs = new THREE.InstancedMesh(pebGeo, pebMat, pebCount);
  pebs.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const pebTints = ['#5a5046', '#726558', '#4a433c', '#827664', '#434a39'];
  for (let i = 0; i < pebCount; i++) {
    const a = random() * TAU;
    const rad = Math.sqrt(random()) * 0.92;
    const px = cx + Math.cos(a) * rx * rad;
    const pz = cz + Math.sin(a) * rz * rad;
    const py = Math.min(WATER_Y - 0.16, terrainHeight(px, pz) + 0.05);
    dummy.position.set(px, py, pz);
    dummy.rotation.set((random() - 0.5) * 0.3, random() * TAU, (random() - 0.5) * 0.3);
    dummy.scale.set(0.75 + random() * 1.15, 0.45 + random() * 0.4, 0.7 + random() * 1.0);
    dummy.updateMatrix();
    pebs.setMatrixAt(i, dummy.matrix);
    pebs.setColorAt(i, col.set(pebTints[Math.floor(random() * pebTints.length)]));
  }
  pebs.instanceMatrix.needsUpdate = true;
  if (pebs.instanceColor) pebs.instanceColor.needsUpdate = true;
  group.add(pebs);

  // Subtle submerged aquatic plant blades waving softly beneath the water + receiving caustics
  const plantGeo = new THREE.PlaneGeometry(0.15, 0.6, 1, 3);
  plantGeo.translate(0, 0.3, 0);
  const plantMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({ color: '#3b6630', roughness: 0.68, side: THREE.DoubleSide }),
    {
      key: 'pond-plants',
      cloudStrength: 0.65,
      submergedCaustics: true,
      windAmp: 0.14,
      windFreq: 1.85,
      windHeightBase: 0.0,
      windHeightSpan: 0.6
    }
  );
  const plantCount = 54;
  const plants = new THREE.InstancedMesh(plantGeo, plantMat, plantCount);
  for (let i = 0; i < plantCount; i++) {
    const a = random() * TAU;
    const rad = 0.22 + random() * 0.68;
    const px = cx + Math.cos(a) * rx * rad;
    const pz = cz + Math.sin(a) * rz * rad;
    const py = Math.min(WATER_Y - 0.52, terrainHeight(px, pz));
    dummy.position.set(px, py, pz);
    dummy.rotation.set((random() - 0.5) * 0.35, random() * TAU, (random() - 0.5) * 0.35);
    dummy.scale.set(0.8 + random() * 0.6, 0.65 + random() * 0.85, 1);
    dummy.updateMatrix();
    plants.setMatrixAt(i, dummy.matrix);
  }
  plants.instanceMatrix.needsUpdate = true;
  group.add(plants);

  parent.add(group);
  return group;
}
