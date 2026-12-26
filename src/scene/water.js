import * as THREE from 'three';
import { WATER_Y, clamp, terrainHeight } from './geometry.js';
import { seededRandom } from './textures.js';
import { buildSculptedRockGeometry } from './island.js';

const TAU = Math.PI * 2;

export const WATER_CONFIG = {
  pondCenter: new THREE.Vector2(3.2, -3.4),
  pondRadii: new THREE.Vector2(6.0, 4.5),
  pondDeepColor: '#123342',
  pondShallowColor: '#487e88',
  pondRoughness: 0.08,
  pondEnvIntensity: 1.5,
  normalScale: 0.62,
  fallFoamColor: '#f2f8fc',
  fallWaterDeep: '#325a70',
  fallWaterLight: '#7db1c8',
  sprayCountPerFall: 36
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

function buildSeamlessNormalMap(size, seedShift = 0, freqA = 6, freqB = 12, strength = 2.6) {
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const h =
        periodicNoise2D(u + seedShift, v + seedShift * 0.7, freqA) * 0.55 +
        periodicNoise2D(u * 1.0 + 0.37, v * 1.0 + seedShift, freqB) * 0.3 +
        periodicNoise2D(u, v + 0.61, freqB * 2) * 0.15;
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
      // Channel R: fine vertical streaks; Channel G: chunky cellular breakup; Channel B: broad mist fbm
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
  const normalA = buildSeamlessNormalMap(size, 0.13, 6, 12, 2.8);
  const normalB = buildSeamlessNormalMap(size, 0.61, 8, 16, 2.3);

  // Soft wispy mist puff (low contrast, feathery edge, zero hard disc!)
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 128;
  mistCanvas.height = 128;
  const ctx = mistCanvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(240, 246, 252, 0.68)');
  g.addColorStop(0.45, 'rgba(220, 232, 242, 0.28)');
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
 * Curved parabolic waterfall sheet leaving the lip horizontally, widening gently downward.
 * uv.y = 1 at lip, 0 at bottom (so fall = 1 - uv.y).
 */
function buildWaterfallSheetGeo(width, height, depthOffset = 0, throwOut = 1.45, segsX = 16, segsY = 30, crestCurve = false) {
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
      spreadW = width * (1.0 + Math.pow(fall, 1.15) * 0.36);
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
 * Accelerating eroding dual-noise waterfall shader (Spec §6):
 * - pow(fall, 0.65) accelerates downward
 * - dual scrolling tileable noise breaks sheet into wispy falling ribbons
 * - soft feathered lateral edges & smooth fade into drifting mist (zero rectangle outline!)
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
      uIsOuter: { value: isOuter ? 1.0 : 0.0 },
      uBlendUpstream: { value: blendUpstream ? 1.0 : 0.0 }
    },
    vertexShader: `
      uniform float uTime;
      uniform float uSeed;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float fall = 1.0 - uv.y;
        p.z += sin(fall * 8.0 - uTime * 3.8 + uSeed) * 0.045 * fall;
        p.x += sin(fall * 5.0 - uTime * 2.4 + uSeed) * 0.06 * fall;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uNoise;
      uniform float uSpeed;
      uniform float uSeed;
      uniform float uOpacity;
      uniform vec3 uDeep;
      uniform vec3 uTint;
      uniform vec3 uFoam;
      uniform vec3 uSunTint;
      uniform float uIsOuter;
      uniform float uBlendUpstream;
      varying vec2 vUv;

      void main() {
        float fall = clamp(1.0 - vUv.y, 0.0, 1.0);
        // Accelerating vertical flow coordinate (Spec §6: pow(fall, 0.65))
        float accel = pow(max(fall, 0.001), 0.65);

        vec2 uv1 = vec2(vUv.x * (1.8 + uIsOuter * 0.9) + uSeed * 0.37, accel * 1.45 - uTime * uSpeed);
        vec2 uv2 = vec2(vUv.x * 2.9 - uSeed * 0.51 + sin(accel * 3.0 + uSeed) * 0.04, accel * 0.92 - uTime * (uSpeed * 0.68));
        vec3 n1 = texture2D(uNoise, uv1).rgb;
        vec3 n2 = texture2D(uNoise, uv2).rgb;

        // Soft feathered lateral edges (never a rectangular border!)
        float sideNoise = (n2.g - 0.5) * 0.22 * (0.35 + fall * 0.9);
        float edgeMask = smoothstep(0.0, 0.24 + fall * 0.14, vUv.x + sideNoise)
                       * (1.0 - smoothstep(0.76 - fall * 0.14, 1.0, vUv.x + sideNoise));

        // Sheet erodes and breaks into separate falling streaks & spray toward the bottom!
        float streamField = n1.r * 0.58 + n2.g * 0.42;
        float erodeThresh = mix(0.14, 0.58 + uIsOuter * 0.12, pow(fall, 0.85));
        float erodeMask = smoothstep(erodeThresh - 0.18, erodeThresh + 0.26, streamField);

        // Soft foamy lip crest + gentle bottom fade dissolving into mist (zero hard cutoff!)
        float lipFoam = uBlendUpstream > 0.5
          ? smoothstep(0.06, 0.22, fall) * (1.0 - smoothstep(0.22, 0.42, fall)) * (0.72 + n1.g * 0.38)
          : (1.0 - smoothstep(0.0, 0.18, fall)) * (0.72 + n1.g * 0.38);
        float bottomFade = 1.0 - smoothstep(0.56, 0.98, fall);
        float topFade = uBlendUpstream > 0.5 ? smoothstep(0.0, 0.12, fall) : smoothstep(0.0, 0.05, fall);

        // Color mixes deep translucent slate-teal -> aerated sky tint -> warm golden-kissed foam
        float crestFoam = uBlendUpstream > 0.5 ? smoothstep(0.08, 0.22, fall) * (1.0 - smoothstep(0.24, 0.44, fall)) : 0.0;
        float foamAmt = clamp(lipFoam * 0.95 + crestFoam * 0.45 + smoothstep(0.45, 0.86, streamField) * 0.82 + uIsOuter * 0.28, 0.0, 1.0);
        vec3 waterCol = mix(uDeep, uTint, 0.45 + 0.45 * (1.0 - fall));
        vec3 col = mix(waterCol, mix(uFoam, uSunTint, 0.14), foamAmt);

        float upstreamSolid = uBlendUpstream > 0.5 ? (1.0 - smoothstep(0.10, 0.24, fall)) : 0.0;
        float alpha = uOpacity * edgeMask * mix(erodeMask, 1.0, max(lipFoam * 0.65, upstreamSolid * 0.55)) * bottomFade * topFade;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

/**
 * Multi-layer curved breaking-up waterfall with lip foam, peeling side spray, and soft mist (NO glow discs!).
 */
export function buildWaterfall(parent, x, yTop, z, height, width, rotY = 0, waterTex, { speed = 0.85, seed = 0, tintHex = WATER_CONFIG.fallWaterLight, throwOut = 1.45, crestCurve = false } = {}) {
  const group = new THREE.Group();
  group.position.set(x, yTop - height, z);
  group.rotation.y = rotY;
  group.userData.hotspot = 'experience';

  const innerMat = createRealisticWaterfallMaterial(waterTex.noiseTex, { speed, opacity: crestCurve ? 0.90 : 0.84, tintHex, seed, isOuter: false, blendUpstream: crestCurve });
  const outerMat = createRealisticWaterfallMaterial(waterTex.noiseTex, { speed: speed * 1.18, opacity: crestCurve ? 0.58 : 0.56, tintHex: '#9ed2e6', seed: seed + 3.1, isOuter: true, blendUpstream: crestCurve });

  // Inner dense parabolic curtain + outer offset aerated veil
  const innerMesh = new THREE.Mesh(buildWaterfallSheetGeo(width, height, 0.0, throwOut, 16, 30, crestCurve), innerMat);
  const outerMesh = new THREE.Mesh(buildWaterfallSheetGeo(width * 0.94, height, 0.18, throwOut * 1.06, 16, 30, crestCurve), outerMat);
  group.add(innerMesh, outerMesh);

  // Soft wispy drifting mist puffs at lip & dissolving bottom (NO bright glow rings/discs!)
  const mistPuffs = [];
  const mistMatLip = new THREE.MeshBasicMaterial({ map: waterTex.mistTex, transparent: true, opacity: 0.15, depthWrite: false, color: '#edf4f8' });
  const mistMatBot = new THREE.MeshBasicMaterial({ map: waterTex.mistTex, transparent: true, opacity: 0.24, depthWrite: false, color: '#e6eff6' });

  for (let i = 0; i < 3; i++) {
    const lipP = new THREE.Mesh(new THREE.PlaneGeometry(width * (0.95 + i * 0.2), width * 0.52), mistMatLip);
    lipP.position.set((i - 1) * width * 0.32, height - 0.1, -0.02 + (i % 2) * 0.15);
    lipP.userData.baseX = lipP.position.x;
    lipP.userData.baseY = lipP.position.y;
    lipP.userData.phase = seed + i * 1.9;
    lipP.userData.drift = 0.08;
    lipP.userData.skipHotspotProxy = true;
    group.add(lipP);
    mistPuffs.push(lipP);
  }
  for (let i = 0; i < 5; i++) {
    const botP = new THREE.Mesh(new THREE.PlaneGeometry(width * (1.35 + i * 0.28), width * (0.95 + i * 0.16)), mistMatBot);
    botP.position.set((i - 2) * width * 0.28, 0.35 + (i % 3) * 0.55, throwOut * 0.72 + (i % 2) * 0.28);
    botP.userData.baseX = botP.position.x;
    botP.userData.baseY = botP.position.y;
    botP.userData.phase = seed + i * 1.4;
    botP.userData.drift = 0.22;
    botP.userData.skipHotspotProxy = true;
    group.add(botP);
    mistPuffs.push(botP);
  }

  // Fine aerated spray droplets peeling laterally off the sides of the falling sheet!
  const sprayCount = Math.min(48, Math.max(20, Math.round(height * 2.6)));
  const sprayGeo = new THREE.PlaneGeometry(0.18, 0.24);
  const sprayMat = new THREE.MeshBasicMaterial({ map: waterTex.mistTex, transparent: true, opacity: 0.48, depthWrite: false, color: '#f2f7fa', side: THREE.DoubleSide });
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
      speed: 0.38 + (i % 6) * 0.07,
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
      outerMat.uniforms.uTime.value = elapsed * 1.15 + 1.3;
      for (let i = 0; i < mistPuffs.length; i++) {
        const p = mistPuffs[i];
        p.lookAt(cameraPos);
        const ph = elapsed * 0.72 + p.userData.phase;
        p.position.x = p.userData.baseX + Math.sin(ph) * p.userData.drift;
        p.position.y = p.userData.baseY + Math.cos(ph * 0.8) * 0.14;
        p.scale.setScalar(0.9 + Math.sin(ph * 1.1) * 0.16);
      }
      for (let i = 0; i < sprayData.length; i++) {
        const d = sprayData[i];
        const prog = (elapsed * d.speed + d.phase) % 1;
        const accel = Math.pow(prog, 0.54);
        const wAt = width * (1.0 + Math.pow(prog, 1.15) * 0.36);
        const sx = d.side * (wAt * d.edgeJitter + prog * d.peelRate);
        const sy = (1.0 - prog) * height;
        const sz = 0.55 + accel * (throwOut + 0.95) + prog * 0.35;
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
 * Realistic HDR-reflective transparent pond & stream material:
 * - TWO scrolling OpenGL normal maps blended in tangent space -> crisp sky/HDR reflection + sun glint!
 * - Darker rich deep middle, crystal clear shallow edges so koi & pondbed pebbles/plants show through!
 * - Animated rain & fish ripple rings!
 */
export function createPondWaterMaterial(waterTex, { isStream = false } = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uNormA: { value: waterTex.normalA },
    uNormB: { value: waterTex.normalB },
    uDeepCol: { value: new THREE.Color(WATER_CONFIG.pondDeepColor) },
    uShallowCol: { value: new THREE.Color(WATER_CONFIG.pondShallowColor) },
    uRainIntensity: { value: 1.0 },
    uIsStream: { value: isStream ? 1.0 : 0.0 },
    uFishPos: { value: [new THREE.Vector2(2.8, -2.8), new THREE.Vector2(4.6, -4.1), new THREE.Vector2(1.5, -4.2)] }
  };

  const mat = new THREE.MeshStandardMaterial({
    color: WATER_CONFIG.pondShallowColor,
    roughness: isStream ? 0.16 : WATER_CONFIG.pondRoughness,
    metalness: isStream ? 0.08 : 0.14,
    envMapIntensity: isStream ? 0.85 : WATER_CONFIG.pondEnvIntensity,
    transparent: true,
    opacity: isStream ? 0.86 : 0.72,
    depthWrite: false
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vPondWorldPos;
        varying vec2 vPondUv;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPondUv = uv;
        vec4 _pw = modelMatrix * vec4(transformed, 1.0);
        transformed.z += sin(_pw.x * 1.4 + uTime * 1.8) * 0.014 + cos(_pw.z * 1.6 - uTime * 1.4) * 0.012;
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
        uniform vec2 uFishPos[3];
        varying vec3 vPondWorldPos;
        varying vec2 vPondUv;

        float pRing(vec2 p, vec2 c, float t, float speed, float offset, float maxR) {
          float life = fract(t * speed + offset);
          float d = length(p - c);
          float r = life * maxR;
          return smoothstep(0.08, 0.0, abs(d - r)) * (1.0 - life);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `// Depth absorption: dark teal center, crystal clear near shore edges so koi & pebbles show through!
        float _edgeDist = uIsStream > 0.5
          ? 0.55
          : length((vPondWorldPos.xz - vec2(${WATER_CONFIG.pondCenter.x.toFixed(2)}, ${WATER_CONFIG.pondCenter.y.toFixed(2)})) / vec2(${WATER_CONFIG.pondRadii.x.toFixed(2)}, ${WATER_CONFIG.pondRadii.y.toFixed(2)}));
        float _depth = clamp(1.0 - smoothstep(0.18, 0.96, _edgeDist), 0.0, 1.0);
        vec3 _waterBody = mix(uShallowCol, uDeepCol, _depth * 0.85);
        diffuseColor.rgb = _waterBody;

        // Raindrop + swimming koi concentric ripple highlights!
        float _rip = 0.0;
        if (uIsStream < 0.5) {
          _rip += pRing(vPondWorldPos.xz, vec2(1.8, -2.5), uTime, 0.65, 0.11, 1.3) * uRainIntensity;
          _rip += pRing(vPondWorldPos.xz, vec2(4.9, -4.0), uTime, 0.58, 0.43, 1.15) * uRainIntensity;
          _rip += pRing(vPondWorldPos.xz, vec2(3.6, -1.9), uTime, 0.72, 0.79, 1.2) * uRainIntensity;
          _rip += pRing(vPondWorldPos.xz, vec2(5.4, -2.6), uTime, 0.61, 0.28, 1.0) * uRainIntensity;
          // Fish wake ripples tracking live koi positions
          for (int k = 0; k < 3; k++) {
            _rip += pRing(vPondWorldPos.xz, uFishPos[k], uTime, 0.55, float(k) * 0.33, 0.95) * 0.72;
          }
        }
        diffuseColor.rgb += vec3(0.55, 0.65, 0.7) * clamp(_rip * 0.35, 0.0, 0.42);
        // Crystal clear edges (~0.32 alpha), slightly richer middle (~0.62) so koi always read clearly!
        float _shoreFoam = uIsStream > 0.5 ? 0.0 : smoothstep(0.90, 0.99, _edgeDist) * 0.22;
        if (uIsStream > 0.5) {
          // Softly accelerate stream color into foamy aerated crest water before the cliff drop!
          float _lipPrep = smoothstep(12.2, 14.3, vPondWorldPos.z);
          float _edgeSoft = smoothstep(0.0, 0.14, vPondUv.x) * (1.0 - smoothstep(0.86, 1.0, vPondUv.x));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.87, 0.92), _lipPrep * 0.55);
          float _lipAlphaFade = 1.0 - smoothstep(13.9, 14.48, vPondWorldPos.z);
          diffuseColor.a = clamp(mix(0.46, 0.82, _edgeSoft) * _lipAlphaFade, 0.0, 0.92);
        } else {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.82, 0.85), _shoreFoam);
          float _fresnelApprox = pow(1.0 - max(dot(normalize(vViewPosition), normalize(vNormal)), 0.0), 3.0);
          diffuseColor.a = clamp(mix(0.30, 0.62, _depth) + _fresnelApprox * 0.34 + _rip * 0.12 + _shoreFoam * 0.5, 0.24, 0.92);
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `// Two scrolling OpenGL normal maps blended in cross-directions for organic water ripples + HDR sky reflections!
        vec2 _flowDirA = uIsStream > 0.5 ? vec2(0.08, -0.42) : vec2(0.06, 0.04);
        vec2 _flowDirB = uIsStream > 0.5 ? vec2(-0.05, -0.58) : vec2(-0.045, 0.055);
        vec2 _wUvA = vPondWorldPos.xz * 0.32 + _flowDirA * uTime;
        vec2 _wUvB = vPondWorldPos.xz * 0.48 + _flowDirB * uTime;
        vec3 _wnA = texture2D(uNormA, _wUvA).xyz * 2.0 - 1.0;
        vec3 _wnB = texture2D(uNormB, _wUvB).xyz * 2.0 - 1.0;
        vec3 _wnBlend = normalize(vec3((_wnA.xy + _wnB.xy) * ${WATER_CONFIG.normalScale.toFixed(2)} + _rip * 0.15, 1.0));
        // Pond mesh is rotated -PI/2 around X, so local tangent (+X,+Y,+Z) maps cleanly to world (+X,-Z,+Y).
        normal = normalize(normal + vec3(_wnBlend.x, _wnBlend.y, 0.0) * 0.38);`
      );
  };
  mat.customProgramCacheKey = () => `sakura-pond-water-v2-${isStream ? 's' : 'p'}`;
  mat.userData.uniforms = uniforms;
  return mat;
}

/**
 * Visible rocky spring source pools feeding waterfalls that do NOT exit the main pond!
 */
export function buildWaterfallSources(parent, waterMat, floatingRockMat, upperCenter, miniCenter, random, cliffPbr = null) {
  const springDefs = [
    // Upper island spring pouring to (-1.6, upperY, -5.2)
    { pos: new THREE.Vector3(upperCenter.x + 6.4, upperCenter.y - 0.12, upperCenter.z + 2.8), rx: 2.2, rz: 1.5, rockCount: 7 },
    // West main island spring grotto feeding (-18.2, 0.35, 8.6)
    { pos: new THREE.Vector3(-16.2, terrainHeight(-16.2, 7.6) + 0.08, 7.6), rx: 1.8, rz: 1.4, rockCount: 6 },
    // Mini island mossy spring feeding (miniX - 1.2, miniY, miniZ + 3.2)
    { pos: new THREE.Vector3(miniCenter.x - 0.9, miniCenter.y + 0.06, miniCenter.z + 1.5), rx: 1.4, rz: 1.2, rockCount: 5 },
    // Cascade rocky basin above main pond at (6.2, 3.8, -7.2)
    { pos: new THREE.Vector3(6.2, 3.82, -8.2), rx: 1.6, rz: 1.3, rockCount: 7, isCascade: true }
  ];

  // Wet darkened glistening stones lining every spring & outflow rim!
  const wetBoulderMat = cliffPbr
    ? new THREE.MeshStandardMaterial({
        map: cliffPbr.map,
        normalMap: cliffPbr.normalMap,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughnessMap: cliffPbr.roughnessMap,
        color: '#524942',
        roughness: 0.24,
        metalness: 0.05
      })
    : floatingRockMat;
  const rockGeo = buildSculptedRockGeometry(4, 0.58, 2);
  const group = new THREE.Group();

  springDefs.forEach((s) => {
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 24), waterMat);
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(s.rx, s.rz, 1);
    pool.position.copy(s.pos);
    pool.userData.hotspot = 'experience';
    group.add(pool);

    if (s.isCascade) {
      // Sculpted rocky grotto pedestal under the upper pond cascade so it clearly rests on stone!
      const ped = new THREE.Mesh(buildSculptedRockGeometry(0, 2.2, 3), floatingRockMat);
      ped.position.set(s.pos.x, s.pos.y - 2.0, s.pos.z - 0.35);
      ped.scale.set(1.35, 1.35, 1.2);
      ped.castShadow = true;
      ped.receiveShadow = true;
      group.add(ped);
    }

    for (let i = 0; i < s.rockCount; i++) {
      const a = (i / s.rockCount) * TAU + (random() - 0.5) * 0.25;
      // Leave outflow gap on front side facing waterfall!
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
 * Populate submerged pondbed with river pebbles & aquatic plants visible right through the transparent pond!
 */
export function buildPondBedDetails(parent, random) {
  const group = new THREE.Group();
  const cx = WATER_CONFIG.pondCenter.x;
  const cz = WATER_CONFIG.pondCenter.y;
  const rx = WATER_CONFIG.pondRadii.x;
  const rz = WATER_CONFIG.pondRadii.y;

  // Instanced flat submerged river pebbles
  const pebGeo = buildSculptedRockGeometry(4, 0.24, 1);
  const pebMat = new THREE.MeshStandardMaterial({ color: '#5c5247', roughness: 0.26, metalness: 0.04 });
  const pebCount = 68;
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

  // Subtle submerged aquatic plant blades waving softly beneath the water!
  const plantGeo = new THREE.PlaneGeometry(0.14, 0.55, 1, 2);
  plantGeo.translate(0, 0.27, 0);
  const plantMat = new THREE.MeshStandardMaterial({ color: '#3b5e2c', roughness: 0.7, side: THREE.DoubleSide });
  const plantCount = 46;
  const plants = new THREE.InstancedMesh(plantGeo, plantMat, plantCount);
  for (let i = 0; i < plantCount; i++) {
    const a = random() * TAU;
    const rad = 0.25 + random() * 0.65;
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
