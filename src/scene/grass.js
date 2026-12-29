import * as THREE from 'three';
import { WATER_Y, clamp, fbm, mainIslandRadius, terrainHeight, buildTaperedBranch } from './geometry.js';
import { seededRandom } from './textures.js';
import { SHARED_SHADER_UNIFORMS, GLSL_NOISE_LIB, attachAtmosphericShader, createWindDepthMaterial } from './shaderEffects.js';

const TAU = Math.PI * 2;

export const GRASS_CONFIG = {
  // Each instanced clump renders a 3-blade curved fan (24k desktop = 72k visible blades in 1 draw call).
  desktopBlades: 24000,
  mobileBlades: 10000,
  desktopTufts: 1150,
  mobileTufts: 460,
  desktopWildflowers: 780,
  mobileWildflowers: 300,
  desktopFerns: 420,
  mobileFerns: 170,
  desktopClover: 1750,
  mobileClover: 680,
  bladeHeightRange: [0.68, 1.48],
  bladeBaseHeight: 0.46,
  bladeBaseWidth: 0.068,
  palette: {
    rootDark: '#203613',
    grassDeep: '#33521d',
    grassMid: '#567a29',
    grassWarm: '#84a33f',
    tipSun: '#b2c652',
    tuftSeed: '#c8be78'
  },
  wind: {
    gustSpeed: 0.72,
    gustFreqX: 0.12,
    gustFreqZ: 0.09,
    gustStrength: 0.24,
    flutterSpeed: 2.9,
    flutterStrength: 0.06
  }
};

function makeAlphaTex(size, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Curved, tapered 4-segment grass blade with explicit UV.y = 0 at root, 1 at tip.
 */
export function buildCurvedGrassBlade(height = GRASS_CONFIG.bladeBaseHeight, width = GRASS_CONFIG.bladeBaseWidth, segments = 4) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < segments; i++) {
    const t = i / segments;
    const w = width * (1.0 - Math.pow(t, 1.4) * 0.85);
    const y = height * t;
    const zCurve = Math.pow(t, 2.0) * 0.16 * (height / 0.44);
    positions.push(-w, y, zCurve, w, y, zCurve);
    uvs.push(0, t, 1, t);
  }
  // Pointed tip vertex (uv.y = 1.0)
  positions.push(0, height, 0.2 * (height / 0.44));
  uvs.push(0.5, 1.0);

  for (let i = 0; i < segments - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const last = (segments - 1) * 2;
  indices.push(last, last + 1, last + 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createFloraTextures() {
  const rand = seededRandom(44007);

  // Tall feathery wild-grass tuft with warm golden seed heads.
  const tallTuftCard = makeAlphaTex(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const greens = ['#3F5A24', '#55732A', '#66802F', '#869A3F', '#97A84A'];
    for (let i = 0; i < 18; i++) {
      const bx = s * 0.5 + (rand() - 0.5) * 34;
      const tipX = bx + (rand() - 0.5) * 145;
      const h = 115 + rand() * 125;
      ctx.strokeStyle = greens[Math.floor(rand() * greens.length)];
      ctx.lineWidth = 4 + rand() * 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, s - 6);
      ctx.quadraticCurveTo((bx + tipX) * 0.5, s - h * 0.65, tipX, s - h);
      ctx.stroke();

      // Delicate warm seed plumes on tallest stalks.
      if (i % 3 === 0) {
        ctx.fillStyle = '#d8cb86';
        for (let k = 0; k < 5; k++) {
          ctx.beginPath();
          ctx.ellipse(tipX + (rand() - 0.5) * 10, s - h + k * 7, 4.5, 2.5, (rand() - 0.5), 0, TAU);
          ctx.fill();
        }
      }
    }
  });

  // Tiny wildflower sprig card (slender stems + delicate 5-petal blooms).
  const wildflowerCard = makeAlphaTex(192, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) {
      const bx = s * 0.5 + (rand() - 0.5) * 28;
      const tx = s * 0.5 + (i - 1.5) * 32 + (rand() - 0.5) * 16;
      const ty = 32 + rand() * 58;
      ctx.strokeStyle = '#5a782b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx, s - 4);
      ctx.quadraticCurveTo((bx + tx) * 0.5, s * 0.62, tx, ty);
      ctx.stroke();

      // 5 white/tintable petals (white base lets instanceColor tint each species!)
      const pr = 11 + rand() * 6;
      ctx.fillStyle = '#ffffff';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * TAU + rand() * 0.3;
        ctx.beginPath();
        ctx.ellipse(tx + Math.cos(a) * pr * 0.72, ty + Math.sin(a) * pr * 0.72, pr * 0.68, pr * 0.44, a, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#e5b84b';
      ctx.beginPath();
      ctx.arc(tx, ty, pr * 0.34, 0, TAU);
      ctx.fill();
    }
  });

  // Three-leaf clover / low groundcover patch card.
  const cloverCard = makeAlphaTex(192, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const cols = ['#3F5A24', '#4F6E2A', '#66802F', '#7C9439'];
    for (let c = 0; c < 6; c++) {
      const cx = s * 0.5 + (rand() - 0.5) * 90;
      const cy = s * 0.5 + (rand() - 0.5) * 90;
      const r = 14 + rand() * 12;
      ctx.fillStyle = cols[Math.floor(rand() * cols.length)];
      for (let l = 0; l < 3; l++) {
        const a = (l / 3) * TAU + rand() * 0.5;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * r * 0.65, cy + Math.sin(a) * r * 0.65, r * 0.68, r * 0.54, a, 0, TAU);
        ctx.fill();
      }
    }
  });

  // Small botanical leaf sprig for shrub/bush bodies (replacing flat blobs).
  const bushLeafCard = makeAlphaTex(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const cols = ['#344e1e', '#456426', '#5c7c2c', '#769238'];
    for (let i = 0; i < 48; i++) {
      const a = rand() * TAU;
      const dist = Math.pow(rand(), 0.65) * s * 0.38;
      const lx = s * 0.5 + Math.cos(a) * dist;
      const ly = s * 0.5 + Math.sin(a) * dist;
      const len = 24 + rand() * 22;
      const w = 11 + rand() * 9;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rand() * TAU);
      ctx.fillStyle = cols[Math.floor(rand() * cols.length)];
      ctx.beginPath();
      ctx.ellipse(0, 0, len, w, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  });

  return {
    tallTuftCard,
    wildflowerCard,
    cloverCard,
    bushLeafCard,
    dispose() {
      tallTuftCard.dispose();
      wildflowerCard.dispose();
      cloverCard.dispose();
      bushLeafCard.dispose();
    }
  };
}

function attachGrassWindShader(material, { swayScale = 1.0, rootTipGradient = true } = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uSwayScale: { value: swayScale },
    uRootCol: { value: new THREE.Color(GRASS_CONFIG.palette.rootDark) },
    uTipCol: { value: new THREE.Color(GRASS_CONFIG.palette.tipSun) },
    uSeSunDir: SHARED_SHADER_UNIFORMS.uSunDir,
    uSeCloudStrength: SHARED_SHADER_UNIFORMS.uCloudShadowStrength,
    uSeWetness: SHARED_SHADER_UNIFORMS.uWetness
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uSwayScale;
        varying float vBladeUvY;
        varying float vWindGust;
        varying vec3 vGrassWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBladeUvY = uv.y;
        vec3 _instPos = vec3(0.0);
        #ifdef USE_INSTANCING
          _instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float _bend = uv.y * uv.y;
        // Slow sweeping gust rolling across the meadow field + finer blade flutter.
        float _gustWave = sin(uTime * ${GRASS_CONFIG.wind.gustSpeed.toFixed(3)} - _instPos.x * ${GRASS_CONFIG.wind.gustFreqX.toFixed(3)} - _instPos.z * ${GRASS_CONFIG.wind.gustFreqZ.toFixed(3)});
        float _gust = smoothstep(-0.3, 0.95, _gustWave) * 0.85 + 0.15;
        float _flutter = sin(uTime * ${GRASS_CONFIG.wind.flutterSpeed.toFixed(3)} + _instPos.x * 1.15 + _instPos.z * 0.95) * ${GRASS_CONFIG.wind.flutterStrength.toFixed(3)};
        float _disp = (_gust * ${GRASS_CONFIG.wind.gustStrength.toFixed(3)} + _flutter) * uSwayScale;
        transformed.x += _disp * _bend;
        transformed.z += _disp * 0.55 * _bend;
        transformed.y -= abs(_disp) * 0.24 * _bend;
        vWindGust = _gust;
        vec4 _gWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          _gWp = instanceMatrix * _gWp;
        #endif
        vGrassWorldPos = (modelMatrix * _gWp).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec3 uRootCol;
        uniform vec3 uTipCol;
        uniform vec3 uSeSunDir;
        uniform float uSeCloudStrength;
        uniform float uSeWetness;
        varying float vBladeUvY;
        varying float vWindGust;
        varying vec3 vGrassWorldPos;
        ${GLSL_NOISE_LIB}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _gCloud = seCloudShadow(vGrassWorldPos, uSeSunDir, uTime, uSeCloudStrength);
        ${rootTipGradient ? `
        vec3 _rootTint = diffuseColor.rgb * 0.36;
        vec3 _tipTint = diffuseColor.rgb * vec3(1.38, 1.40, 0.78);
        diffuseColor.rgb = mix(_rootTint, _tipTint, smoothstep(0.0, 0.92, vBladeUvY));
        diffuseColor.rgb *= (0.94 + vWindGust * 0.16 * vBladeUvY);` : ''}
        diffuseColor.rgb *= _gCloud;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 _gvDir = normalize(vViewPosition);
        vec3 _gsunV = normalize(mat3(viewMatrix) * uSeSunDir);
        float _gBack = pow(clamp(dot(_gvDir, -_gsunV), 0.0, 1.0), 2.5) * vBladeUvY;
        float _gCloudEm = seCloudShadow(vGrassWorldPos, uSeSunDir, uTime, uSeCloudStrength);
        totalEmissiveRadiance += vec3(0.42, 0.38, 0.14) * _gBack * (0.28 + 0.18 * uSeWetness) * _gCloudEm;`
      );
  };
  material.customProgramCacheKey = () => `sakura-grass-wind-v2-${rootTipGradient ? 'rt' : 'plain'}-${swayScale.toFixed(2)}`;
  material.userData.windUniforms = uniforms;
  material.userData.shaderUniforms = true;
  return uniforms;
}

function pointToSegDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? clamp((wx * vx + wz * vz) / lenSq, 0, 1) : 0;
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

const PATH_SEGMENTS = [
  [[-12.6, 5.2], [-8.5, 6.2]], [[-8.5, 6.2], [-3.5, 6.8]], [[-3.5, 6.8], [0.6, 6.6]],
  [[12.4, 4.4], [14.0, 2.2]], [[14.0, 2.2], [14.2, 0.6]],
  [[-13.5, 3.0], [-14.8, 0.4]], [[-14.8, 0.4], [-15.2, -1.6]]
];

/**
 * 3-blade curved fan tuft geometry (3x denser coverage per instance, 9 tris total).
 */
export function buildGrassTuftFan(height = GRASS_CONFIG.bladeBaseHeight, width = GRASS_CONFIG.bladeBaseWidth) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const specs = [
    { yaw: 0.0, ox: -0.055, oz: -0.02, lean: 0.24, hMul: 0.96, wMul: 1.0 },
    { yaw: 2.094, ox: 0.06, oz: -0.015, lean: 0.28, hMul: 1.08, wMul: 1.05 },
    { yaw: 4.189, ox: 0.0, oz: 0.058, lean: 0.22, hMul: 0.88, wMul: 0.96 }
  ];
  let vBase = 0;
  for (const s of specs) {
    const cy = Math.cos(s.yaw);
    const sy = Math.sin(s.yaw);
    const h = height * s.hMul;
    const w0 = width * s.wMul;
    // 2 segments + tip = 5 verts, 3 tris per blade
    for (let i = 0; i < 2; i++) {
      const t = i / 2;
      const w = w0 * (1.0 - t * 0.52);
      const y = h * t;
      const zCurve = t * t * s.lean * (h / 0.46);
      for (const side of [-1, 1]) {
        const lx = side * w;
        const lz = zCurve;
        positions.push(s.ox + lx * cy - lz * sy, y, s.oz + lx * sy + lz * cy);
        uvs.push(side < 0 ? 0 : 1, t);
      }
    }
    const tipZ = s.lean * 1.18 * (h / 0.46);
    positions.push(s.ox - tipZ * sy, h, s.oz + tipZ * cy);
    uvs.push(0.5, 1.0);
    indices.push(vBase, vBase + 1, vBase + 2, vBase + 1, vBase + 3, vBase + 2, vBase + 2, vBase + 3, vBase + 4);
    vBase += 5;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function isBareSoilSpot(x, z) {
  // Keep only stone foundations, campfire ring, and narrow stepping stones clear.
  if (Math.hypot(x - 3.8, z - 6.2) < 3.45) return true;
  if (Math.hypot(x - 14.2, z + 1.8) < 2.95) return true;
  if (Math.hypot(x - 6.2, z - 2.2) < 1.15) return true;
  if (Math.hypot(x + 15.5, z + 2.8) < 1.75) return true;
  if (Math.hypot(x - 9.2, z - 5.1) < 1.1) return true;
  for (let i = 0; i < PATH_SEGMENTS.length; i++) {
    const [a, b] = PATH_SEGMENTS[i];
    if (pointToSegDist(x, z, a[0], a[1], b[0], b[1]) < 0.56) return true;
  }
  return false;
}

/**
 * Multi-layer meadow ecosystem:
 * 1) Primary 3-blade curved grass tuft fans (24k desktop = 72k blades / 10k mobile = 30k blades)
 * 2) Taller seed-head grass tufts
 * 3) Tiny delicate 5-petal wildflowers
 * 4) Shady fern rosettes + thick clover groundcover carpet
 * + Scattered fallen pink sakura petals around the hero cherry tree
 */
export function buildMeadowFlora(parent, { random, isMobile = false, floraTex, fernCard, petalTex }) {
  const group = new THREE.Group();
  const bladeCount = isMobile ? GRASS_CONFIG.mobileBlades : GRASS_CONFIG.desktopBlades;
  const tuftCount = isMobile ? GRASS_CONFIG.mobileTufts : GRASS_CONFIG.desktopTufts;
  const flowerCount = isMobile ? GRASS_CONFIG.mobileWildflowers : GRASS_CONFIG.desktopWildflowers;
  const fernCount = isMobile ? GRASS_CONFIG.mobileFerns : GRASS_CONFIG.desktopFerns;
  const cloverCount = isMobile ? GRASS_CONFIG.mobileClover : GRASS_CONFIG.desktopClover;

  const windUniformsList = [];

  // Layer 1: Primary 3-blade curved grass tuft fans (single draw call, dense coverage)
  const bladeGeo = buildGrassTuftFan(GRASS_CONFIG.bladeBaseHeight, GRASS_CONFIG.bladeBaseWidth);
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  windUniformsList.push(attachGrassWindShader(grassMat, { swayScale: 1.0, rootTipGradient: true }));
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, bladeCount);
  grassMesh.castShadow = false;
  grassMesh.receiveShadow = true;

  // Layer 2: Taller grass tufts with seed plumes
  const tuftGeo = new THREE.PlaneGeometry(0.95, 1.08, 1, 2);
  tuftGeo.translate(0, 0.54, 0);
  const tuftMat = new THREE.MeshStandardMaterial({
    map: floraTex.tallTuftCard,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.88
  });
  windUniformsList.push(attachGrassWindShader(tuftMat, { swayScale: 1.25, rootTipGradient: false }));
  const tuftMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  tuftMesh.castShadow = false;
  tuftMesh.receiveShadow = true;

  // Layer 3: Tiny wildflowers (crossed delicate stem + 5-petal card!)
  const wfGeo = new THREE.PlaneGeometry(0.55, 0.58, 1, 2);
  wfGeo.translate(0, 0.28, 0);
  const wfMat = new THREE.MeshStandardMaterial({
    map: floraTex.wildflowerCard,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.78
  });
  windUniformsList.push(attachGrassWindShader(wfMat, { swayScale: 0.9, rootTipGradient: false }));
  const flowerMesh = new THREE.InstancedMesh(wfGeo, wfMat, flowerCount);
  flowerMesh.castShadow = false;
  flowerMesh.receiveShadow = true;

  // Layer 4a: Shady woodland ferns (curved frond rosettes)
  const fernGeo = new THREE.PlaneGeometry(0.62, 0.88, 1, 3);
  const fp = fernGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const t = clamp((fp.getY(i) + 0.44) / 0.88, 0, 1);
    fp.setY(i, t * 0.72);
    fp.setZ(i, Math.pow(t, 1.65) * 0.42);
  }
  fernGeo.computeVertexNormals();
  const fernMat = new THREE.MeshStandardMaterial({
    map: fernCard,
    alphaTest: 0.46,
    side: THREE.DoubleSide,
    roughness: 0.86
  });
  windUniformsList.push(attachGrassWindShader(fernMat, { swayScale: 0.45, rootTipGradient: false }));
  const fernMesh = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
  fernMesh.castShadow = false;
  fernMesh.receiveShadow = true;

  // Layer 4b: Full clover groundcover carpet to eliminate bare ground gaps from top-down angles
  const cloverGeo = new THREE.PlaneGeometry(1.18, 1.18);
  cloverGeo.rotateX(-Math.PI / 2);
  const cloverMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: floraTex.cloverCard,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.9
    }),
    { key: 'clover', cloudStrength: 1.0, wetnessScale: 0.45 }
  );
  const cloverMesh = new THREE.InstancedMesh(cloverGeo, cloverMat, cloverCount);
  cloverMesh.castShadow = false;
  cloverMesh.receiveShadow = true;

  // Fallen pink sakura petals on the ground beneath the hero tree
  const groundPetalGeo = new THREE.PlaneGeometry(0.24, 0.24);
  const groundPetalMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: petalTex,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.82
    }),
    { key: 'ground-petal', cloudStrength: 1.0, wetnessScale: 0.4 }
  );
  const groundPetals = new THREE.InstancedMesh(groundPetalGeo, groundPetalMat, isMobile ? 200 : 420);
  groundPetals.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const bladeColors = [GRASS_CONFIG.palette.grassDeep, '#4d6a29', GRASS_CONFIG.palette.grassMid, '#7d923a', GRASS_CONFIG.palette.grassWarm];
  const flowerTints = ['#fff5da', '#ffd8e6', '#ffffff', '#f8d86b', '#e2c4f6', '#ffb9d2'];
  const petalTints = ['#FFF1F4', '#F6C3D2', '#E98BAA', '#f7b4ca'];

  let gPlaced = 0;
  let tPlaced = 0;
  let fPlaced = 0;
  let fePlaced = 0;
  let cPlaced = 0;
  let pPlaced = 0;

  // Dense full-meadow coverage: noise drives height and green tone drifts, never bare dirt holes.
  const maxAttempts = bladeCount * 4;
  for (let i = 0; i < maxAttempts && gPlaced < bladeCount; i++) {
    const angle = random() * TAU;
    const edgeR = mainIslandRadius(angle) - 0.15;
    const r = Math.sqrt(random()) * edgeR;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const y = terrainHeight(x, z);

    if (y < WATER_Y + 0.10) continue;
    if (isBareSoilSpot(x, z)) continue;

    const clump = fbm(x * 0.24 + 5.1, z * 0.24 - 2.3, 3) * 0.5 + 0.5;
    const nearRim = r > edgeR - 2.6 ? 0.18 : 0;
    const hScale = GRASS_CONFIG.bladeHeightRange[0] + clump * 0.42 + random() * 0.48 + nearRim;
    const wScale = 0.85 + random() * 0.65;

    dummy.position.set(x, y - 0.035, z);
    dummy.rotation.set((random() - 0.5) * 0.18, random() * TAU, (random() - 0.5) * 0.18);
    dummy.scale.set(wScale, hScale, wScale);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gPlaced, dummy.matrix);

    col.set(bladeColors[Math.floor(clamp(clump * 0.72 + random() * 0.42, 0, 0.999) * bladeColors.length)]);
    col.multiplyScalar(0.86 + random() * 0.28);
    grassMesh.setColorAt(gPlaced, col);
    gPlaced++;

    // Taller seed-head grass tufts across meadow & rim
    if (tPlaced < tuftCount && (clump > 0.46 || r > edgeR - 4.0) && random() > 0.86) {
      dummy.position.set(x, y - 0.04, z);
      dummy.rotation.set((random() - 0.5) * 0.14, random() * TAU, (random() - 0.5) * 0.14);
      const ts = 0.72 + random() * 0.62;
      dummy.scale.set(ts, ts * (0.88 + random() * 0.42), ts);
      dummy.updateMatrix();
      tuftMesh.setMatrixAt(tPlaced, dummy.matrix);
      col.set(random() > 0.4 ? '#b7c96b' : '#84a33f').multiplyScalar(0.86 + random() * 0.24);
      tuftMesh.setColorAt(tPlaced, col);
      tPlaced++;
    }

    // Tiny wildflowers in sunlit meadow pockets
    if (fPlaced < flowerCount && clump > 0.40 && random() > 0.92) {
      dummy.position.set(x, y - 0.02, z);
      dummy.rotation.set((random() - 0.5) * 0.2, random() * TAU, (random() - 0.5) * 0.2);
      const fs = 0.65 + random() * 0.58;
      dummy.scale.setScalar(fs);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(fPlaced, dummy.matrix);
      flowerMesh.setColorAt(fPlaced, col.set(flowerTints[Math.floor(random() * flowerTints.length)]));
      fPlaced++;
    }

    // Ferns tucked near pond bank, hero sakura roots & bamboo grove
    const nearShade = Math.hypot(x + 3.2, z - 1.2) < 5.2 || Math.hypot(x + 17.0, z + 4.0) < 5.5 || (y < WATER_Y + 0.65);
    if (fePlaced < fernCount && nearShade && random() > 0.84) {
      const fCount = 4;
      for (let f = 0; f < fCount && fePlaced < fernCount; f++) {
        dummy.position.set(x, y + 0.02, z);
        dummy.rotation.set(0.28 + random() * 0.4, (f / fCount) * TAU + random() * 0.5, (random() - 0.5) * 0.2);
        dummy.scale.setScalar(0.65 + random() * 0.6);
        dummy.updateMatrix();
        fernMesh.setMatrixAt(fePlaced, dummy.matrix);
        col.set(random() > 0.5 ? '#55732A' : '#3F5A24').multiplyScalar(0.88 + random() * 0.25);
        fernMesh.setColorAt(fePlaced, col);
        fePlaced++;
      }
    }

    // Broad clover groundcover carpet across the entire meadow
    if (cPlaced < cloverCount && random() > 0.88) {
      dummy.position.set(x, y + 0.028, z);
      dummy.rotation.set((random() - 0.5) * 0.12, random() * TAU, (random() - 0.5) * 0.12);
      dummy.scale.setScalar(0.75 + random() * 0.72);
      dummy.updateMatrix();
      cloverMesh.setMatrixAt(cPlaced, dummy.matrix);
      col.set(random() > 0.45 ? '#567a29' : '#3e6221');
      cloverMesh.setColorAt(cPlaced, col);
      cPlaced++;
    }

    // Fallen sakura petals under the hero cherry tree
    if (pPlaced < groundPetals.instanceMatrix.count && Math.hypot(x + 3.2, z - 1.2) < 10.5 && random() > 0.88) {
      dummy.position.set(x, y + 0.045, z);
      dummy.rotation.set(-Math.PI / 2 + (random() - 0.5) * 0.2, random() * TAU, 0);
      dummy.scale.setScalar(0.7 + random() * 0.7);
      dummy.updateMatrix();
      groundPetals.setMatrixAt(pPlaced, dummy.matrix);
      groundPetals.setColorAt(pPlaced, col.set(petalTints[Math.floor(random() * petalTints.length)]));
      pPlaced++;
    }
  }

  for (const [m, n] of [
    [grassMesh, gPlaced],
    [tuftMesh, tPlaced],
    [flowerMesh, fPlaced],
    [fernMesh, fePlaced],
    [cloverMesh, cPlaced],
    [groundPetals, pPlaced]
  ]) {
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    group.add(m);
  }

  parent.add(group);
  return {
    group,
    bladeMesh: grassMesh,
    counts: { blades: gPlaced, tufts: tPlaced, flowers: fPlaced, ferns: fePlaced, clover: cPlaced, petals: pPlaced },
    update(elapsed) {
      for (let i = 0; i < windUniformsList.length; i++) {
        windUniformsList[i].uTime.value = elapsed;
      }
    }
  };
}

/**
 * Replace lumpy flower bushes with woody hidden branching twigs surrounded by leaf + petal alpha cards!
 */
const _bushMatCache = { twig: null, leaf: new Map(), petal: new Map(), leafDepth: new Map(), petalDepth: new Map() };

export function makeSculptedFlowerBush(parent, x, z, scale, petalTex, leafCard, tintHex, rand, baseY = null) {
  const group = new THREE.Group();
  const y0 = baseY !== null ? baseY : terrainHeight(x, z);
  group.position.set(x, y0, z);

  // Hidden woody inner twig frame (shared cached material with cloud shadow)
  if (!_bushMatCache.twig) {
    _bushMatCache.twig = attachAtmosphericShader(
      new THREE.MeshStandardMaterial({ color: '#4A2E1F', roughness: 0.94 }),
      { key: 'bush-twig', cloudStrength: 1.0, wetnessScale: 0.3 }
    );
  }
  const twigMat = _bushMatCache.twig;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + rand() * 0.6;
    const h = (0.58 + rand() * 0.35) * scale;
    const spread = (0.35 + rand() * 0.25) * scale;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.04, 0),
      new THREE.Vector3(Math.cos(a) * spread * 0.45, h * 0.55, Math.sin(a) * spread * 0.45),
      new THREE.Vector3(Math.cos(a) * spread, h, Math.sin(a) * spread)
    ]);
    group.add(new THREE.Mesh(buildTaperedBranch(curve, 0.045 * scale, 0.012 * scale, 5, 4), twigMat));
  }

  // Dense inner leafy foliage cards (sway + cloud shadow + backlit rim)
  const leafGeo = new THREE.PlaneGeometry(0.92 * scale, 0.92 * scale);
  let leafMat = _bushMatCache.leaf.get(leafCard.uuid);
  if (!leafMat) {
    leafMat = attachAtmosphericShader(
      new THREE.MeshStandardMaterial({
        map: leafCard,
        alphaTest: 0.44,
        side: THREE.DoubleSide,
        roughness: 0.86
      }),
      {
        key: 'bush-leaf',
        cloudStrength: 0.95,
        wetnessScale: 0.28,
        windAmp: 0.075,
        windFreq: 1.45,
        windHeightBase: -0.35,
        windHeightSpan: 0.85,
        backlightColor: '#bfd46a',
        backlightStrength: 0.16
      }
    );
    _bushMatCache.leaf.set(leafCard.uuid, leafMat);
    _bushMatCache.leafDepth.set(
      leafCard.uuid,
      createWindDepthMaterial(leafCard, { alphaTest: 0.44, windAmp: 0.075, windFreq: 1.45, windHeightBase: -0.35, windHeightSpan: 0.85, key: 'bush-leaf' })
    );
  }
  const leafCount = 16;
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  leafMesh.customDepthMaterial = _bushMatCache.leafDepth.get(leafCard.uuid);
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;

  // Outer delicate petal cluster cards around twig tips
  const petalGeo = new THREE.PlaneGeometry(0.86 * scale, 0.86 * scale);
  let petalMat = _bushMatCache.petal.get(petalTex.uuid);
  if (!petalMat) {
    petalMat = attachAtmosphericShader(
      new THREE.MeshStandardMaterial({
        map: petalTex,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.8
      }),
      {
        key: 'bush-petal',
        cloudStrength: 0.95,
        wetnessScale: 0.22,
        windAmp: 0.095,
        windFreq: 1.75,
        windHeightBase: -0.35,
        windHeightSpan: 0.85,
        backlightColor: '#ffd4bc',
        backlightStrength: 0.22
      }
    );
    _bushMatCache.petal.set(petalTex.uuid, petalMat);
    _bushMatCache.petalDepth.set(
      petalTex.uuid,
      createWindDepthMaterial(petalTex, { alphaTest: 0.42, windAmp: 0.095, windFreq: 1.75, windHeightBase: -0.35, windHeightSpan: 0.85, key: 'bush-petal' })
    );
  }
  const petalCount = 14;
  const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  petalMesh.customDepthMaterial = _bushMatCache.petalDepth.get(petalTex.uuid);
  petalMesh.castShadow = true;
  petalMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const greens = ['#3F5A24', '#55732A', '#66802F'];

  for (let i = 0; i < leafCount; i++) {
    const theta = rand() * TAU;
    const phi = Math.acos(rand() * 0.85);
    const rad = (0.18 + Math.pow(rand(), 0.7) * 0.42) * scale;
    dummy.position.set(Math.sin(phi) * Math.cos(theta) * rad, 0.22 * scale + Math.cos(phi) * rad * 0.82, Math.sin(phi) * Math.sin(theta) * rad);
    dummy.rotation.set((rand() - 0.5) * 1.2, rand() * TAU, (rand() - 0.5) * 1.1);
    dummy.scale.setScalar(0.75 + rand() * 0.5);
    dummy.updateMatrix();
    leafMesh.setMatrixAt(i, dummy.matrix);
    leafMesh.setColorAt(i, col.set(greens[Math.floor(rand() * greens.length)]));
  }
  leafMesh.instanceMatrix.needsUpdate = true;
  if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;

  for (let i = 0; i < petalCount; i++) {
    const theta = rand() * TAU;
    const phi = Math.acos(rand() * 0.75);
    const rad = (0.36 + rand() * 0.34) * scale;
    dummy.position.set(Math.sin(phi) * Math.cos(theta) * rad, 0.28 * scale + Math.cos(phi) * rad * 0.85, Math.sin(phi) * Math.sin(theta) * rad);
    dummy.rotation.set((rand() - 0.5) * 1.1, rand() * TAU, (rand() - 0.5) * 1.0);
    dummy.scale.setScalar(0.68 + rand() * 0.52);
    dummy.updateMatrix();
    petalMesh.setMatrixAt(i, dummy.matrix);
    petalMesh.setColorAt(i, col.set(i % 3 === 0 ? '#ffffff' : tintHex));
  }
  petalMesh.instanceMatrix.needsUpdate = true;
  if (petalMesh.instanceColor) petalMesh.instanceColor.needsUpdate = true;

  group.add(leafMesh, petalMesh);
  parent.add(group);
  return group;
}
