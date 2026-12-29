import * as THREE from 'three';
import { WATER_Y, clamp, smoothstep, fbm, buildTaperedBranch, mainIslandRadius, terrainHeight } from './geometry.js';
import { seededRandom } from './textures.js';
import { SHARED_SHADER_UNIFORMS, GLSL_NOISE_LIB, attachAtmosphericShader, createWindDepthMaterial } from './shaderEffects.js';

const TAU = Math.PI * 2;

export const ISLAND_CONFIG = {
  palette: {
    grassDeep: '#2e4d1b',
    grassMid: '#4f7328',
    grassWarm: '#7fa13c',
    soilDark: '#4A3C33',
    rockMid: '#7d6958',
    rockLight: '#9e8a76',
    woodDark: '#4A2E1F',
    mossTint: '#56762c'
  },
  triplanar: {
    rockScale: 0.145,
    soilScale: 0.28,
    mossScale: 0.22,
    normalStrength: 1.25,
    mossThreshold: 0.38,
    mossSoftness: 0.22,
    undersideDarkenStart: -1.5,
    undersideDarkenEnd: -16.5,
    soilBandHeight: 2.35
  },
  mainSubdiv: { radialSegments: 120, topRings: 24, cliffRings: 28, depth: 17.6 },
  upperSubdiv: { radialSegments: 64, topRings: 14, cliffRings: 18, depth: 8.8 },
  miniSubdiv: { radialSegments: 44, topRings: 10, cliffRings: 14, depth: 5.8 },
  lipTufts: { mainCount: 280, upperCount: 95, miniCount: 52 },
  roots: { mainCount: 10, upperCount: 5 },
  vines: { clusterCount: 9, strandsMin: 2, strandsMax: 5 },
  floatingRocks: { count: 14, periodMin: 5.0, periodMax: 9.0, ampFactor: 0.008 },
  pebblesPerHeroRock: 3
};

function makeAlphaTexture(size, drawFn) {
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

export function createIslandAlphaTextures() {
  const rand = seededRandom(30301);

  // Soft organic grass-lip overhang tuft card: arched clump tapering to alpha=0 at left/right/bottom (zero straight top bar!).
  const grassLipCard = makeAlphaTexture(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // Scattered soft mossy cushion base near top-center (rounded bell shape, never a horizontal rectangle!).
    const mossCols = ['#3F5A24', '#4F6C27', '#66802F'];
    for (let i = 0; i < 18; i++) {
      const u = (rand() - 0.5) * 0.72; // centered cluster
      const cx = s * (0.5 + u);
      const cy = s * (0.20 + Math.abs(u) * 0.16 + rand() * 0.08);
      const rx = 14 + rand() * 20;
      const ry = 10 + rand() * 14;
      ctx.fillStyle = mossCols[Math.floor(rand() * mossCols.length)];
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, (rand() - 0.5) * 0.5, 0, TAU);
      ctx.fill();
    }

    // Feathery tapering curved blades fanning gently upward AND draping organically downward.
    const colors = ['#3F5A24', '#55732A', '#66802F', '#7F963B', '#97A84A'];
    for (let i = 0; i < 36; i++) {
      const u = (rand() - 0.5) * 0.84;
      const bell = Math.max(0.28, 1.0 - Math.pow(Math.abs(u) * 2.1, 1.7));
      const bx = s * (0.5 + u);
      const by = s * (0.18 + (1 - bell) * 0.14);
      const bw = 5 + rand() * 10;
      const len = (62 + rand() * 148) * bell;
      const sway = u * 34 + (rand() - 0.5) * 32;
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.5, by);
      ctx.quadraticCurveTo(bx + sway * 0.45 - bw * 0.25, by + len * 0.5, bx + sway, by + len);
      ctx.quadraticCurveTo(bx + sway * 0.45 + bw * 0.28, by + len * 0.5, bx + bw * 0.5, by);
      ctx.closePath();
      ctx.fill();
    }
    // Small upright tuft tips emerging from top edge for seamless meadow blend.
    for (let i = 0; i < 16; i++) {
      const u = (rand() - 0.5) * 0.7;
      const bx = s * (0.5 + u);
      const by = s * 0.22;
      const h = 22 + rand() * 34;
      ctx.fillStyle = colors[2 + Math.floor(rand() * 3)];
      ctx.beginPath();
      ctx.moveTo(bx - 4, by);
      ctx.quadraticCurveTo(bx + (rand() - 0.5) * 16, by - h * 0.6, bx + (rand() - 0.5) * 22, by - h);
      ctx.quadraticCurveTo(bx + 4, by - h * 0.4, bx + 4, by);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Pinnate fern frond alpha card for replacing smooth green cliff balls!
  const fernCard = makeAlphaTexture(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    ctx.strokeStyle = '#38521e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s - 8);
    ctx.quadraticCurveTo(s * 0.52, s * 0.48, s * 0.5, 14);
    ctx.stroke();

    const pairs = 13;
    for (let i = 0; i < pairs; i++) {
      const t = i / (pairs - 1);
      const py = s - 26 - t * (s - 50);
      const len = (1 - Math.pow(t, 1.35)) * (s * 0.38) + 12;
      const w = (1 - t * 0.55) * 14 + 4;
      const col = t > 0.65 ? '#7c9638' : t > 0.3 ? '#5c782a' : '#3F5A24';
      ctx.fillStyle = col;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(s * 0.5, py);
        ctx.rotate(side * (0.28 + t * 0.14));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * len * 0.5, -w, side * len, -w * 0.25);
        ctx.quadraticCurveTo(side * len * 0.5, w * 0.6, 0, w * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  });

  // Clustered hanging botanical vine leaf sprig.
  const vineLeafCard = makeAlphaTexture(128, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const cols = ['#3F5A24', '#587429', '#66802F', '#849a3d'];
    ctx.strokeStyle = '#3f4c24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s * 0.5, 4);
    ctx.quadraticCurveTo(s * 0.46, s * 0.5, s * 0.52, s - 10);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const side = i % 2 === 0 ? -1 : 1;
      const lx = s * 0.5 + side * 6;
      const ly = 14 + t * (s - 28);
      const len = 26 + rand() * 18;
      const w = 13 + rand() * 7;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(side * (0.55 + rand() * 0.35));
      ctx.fillStyle = cols[Math.floor(rand() * cols.length)];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(side * len * 0.35, -w, side * len * 0.85, -w * 0.6, side * len, 0);
      ctx.bezierCurveTo(side * len * 0.85, w * 0.6, side * len * 0.35, w, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  });

  return {
    grassLipCard,
    fernCard,
    vineLeafCard,
    dispose() {
      grassLipCard.dispose();
      fernCard.dispose();
      vineLeafCard.dispose();
    }
  };
}

/**
 * Triplanar PBR cliff rock material:
 * - Zero stretching on vertical cliffs or overhangs (local-space triplanar sampling)
 * - Blends dark rich soil band under the rim & mossy upward normals using world normal Y + noise
 * - Darkens underside & creates wet glossy streaks beside every waterfall
 */
export function createTriplanarRockMaterial(cliffPbr, groundPbr, waterfallSources = [], { isFloating = false } = {}) {
  const MAX_FALLS = 5;
  const fallPositions = [];
  for (let i = 0; i < MAX_FALLS; i++) {
    const f = waterfallSources[i];
    fallPositions.push(f ? new THREE.Vector3(f.x, f.yTop, f.z) : new THREE.Vector3(9999, 9999, 9999));
  }

  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.92,
    metalness: 0.0,
    vertexColors: !isFloating,
    flatShading: false
  });

  const uniforms = {
    uRockDiff: { value: cliffPbr.map },
    uRockNorm: { value: cliffPbr.normalMap },
    uRockRough: { value: cliffPbr.roughnessMap },
    uMossDiff: { value: groundPbr.map },
    uMossRough: { value: groundPbr.roughnessMap },
    uRockScale: { value: ISLAND_CONFIG.triplanar.rockScale },
    uMossScale: { value: ISLAND_CONFIG.triplanar.mossScale },
    uNormalStrength: { value: ISLAND_CONFIG.triplanar.normalStrength },
    uSoilColor: { value: new THREE.Color(ISLAND_CONFIG.palette.soilDark) },
    uMossTint: { value: new THREE.Color(ISLAND_CONFIG.palette.mossTint) },
    uRockWarmTint: { value: new THREE.Color(ISLAND_CONFIG.palette.rockLight) },
    uRockDarkTint: { value: new THREE.Color(ISLAND_CONFIG.palette.rockMid) },
    uFallPos: { value: fallPositions },
    uWetness: { value: 0.25 }, // Subtle post-rain dampness (Spec §2); modulated in Phase 10
    uIsFloating: { value: isFloating ? 1.0 : 0.0 },
    uLipY: { value: 0.2 },
    uSeTime: SHARED_SHADER_UNIFORMS.uTime,
    uSeSunDir: SHARED_SHADER_UNIFORMS.uSunDir,
    uSeCloudStrength: SHARED_SHADER_UNIFORMS.uCloudShadowStrength
  };

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTriLocalPos;
        varying vec3 vTriLocalNorm;
        varying vec3 vTriWorldPos;
        varying vec3 vTriWorldNorm;
        varying vec3 vTriL2V0;
        varying vec3 vTriL2V1;
        varying vec3 vTriL2V2;
        varying float vRimDepth;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vTriLocalPos = position;
        vTriLocalNorm = normalize(objectNormal);
        #ifdef USE_COLOR
          vRimDepth = color.r;
        #else
          vRimDepth = 1.0;
        #endif
        vec4 _triWp = vec4(transformed, 1.0);
        mat3 _triL2V = mat3(modelViewMatrix);
        mat3 _triL2W = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          _triWp = instanceMatrix * _triWp;
          _triL2V = _triL2V * mat3(instanceMatrix);
          _triL2W = _triL2W * mat3(instanceMatrix);
        #endif
        _triWp = modelMatrix * _triWp;
        vTriWorldPos = _triWp.xyz;
        vTriWorldNorm = normalize(_triL2W * objectNormal);
        vTriL2V0 = _triL2V[0];
        vTriL2V1 = _triL2V[1];
        vTriL2V2 = _triL2V[2];`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uRockDiff;
        uniform sampler2D uRockNorm;
        uniform sampler2D uRockRough;
        uniform sampler2D uMossDiff;
        uniform sampler2D uMossRough;
        uniform float uRockScale;
        uniform float uMossScale;
        uniform float uNormalStrength;
        uniform vec3 uSoilColor;
        uniform vec3 uMossTint;
        uniform vec3 uRockWarmTint;
        uniform vec3 uRockDarkTint;
        uniform vec3 uFallPos[${MAX_FALLS}];
        uniform float uWetness;
        uniform float uIsFloating;
        uniform float uLipY;
        uniform float uSeTime;
        uniform vec3 uSeSunDir;
        uniform float uSeCloudStrength;
        varying vec3 vTriLocalPos;
        varying vec3 vTriLocalNorm;
        varying vec3 vTriWorldPos;
        varying vec3 vTriWorldNorm;
        varying vec3 vTriL2V0;
        varying vec3 vTriL2V1;
        varying vec3 vTriL2V2;
        varying float vRimDepth;
        ${GLSL_NOISE_LIB}

        float triHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float triNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(triHash(i), triHash(i + vec2(1.0, 0.0)), f.x),
            mix(triHash(i + vec2(0.0, 1.0)), triHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        vec3 triSampleDiff(sampler2D tex, vec3 p, vec3 w, float scale) {
          vec3 x = texture2D(tex, p.zy * scale).rgb;
          vec3 y = texture2D(tex, p.xz * scale).rgb;
          vec3 z = texture2D(tex, p.xy * scale).rgb;
          return x * w.x + y * w.y + z * w.z;
        }
        float triSampleRough(sampler2D tex, vec3 p, vec3 w, float scale) {
          float x = texture2D(tex, p.zy * scale).g;
          float y = texture2D(tex, p.xz * scale).g;
          float z = texture2D(tex, p.xy * scale).g;
          return x * w.x + y * w.y + z * w.z;
        }`
      )
      .replace(
        '#include <map_fragment>',
        `vec3 _ln = normalize(vTriLocalNorm);
        vec3 _wn = normalize(vTriWorldNorm);
        vec3 _bw = pow(abs(_ln), vec3(4.0));
        _bw /= max(_bw.x + _bw.y + _bw.z, 0.0001);

        // Triplanar cliff rock albedo with warm/cool strata variation.
        vec3 _rockCol = triSampleDiff(uRockDiff, vTriLocalPos, _bw, uRockScale);
        float _strata = 0.5 + 0.5 * sin(vTriLocalPos.y * 1.45 + triNoise(vTriLocalPos.xz * 0.18) * 3.8);
        vec3 _strataTint = mix(uRockDarkTint, uRockWarmTint, _strata * 0.72 + 0.16);
        _rockCol *= mix(vec3(1.0), _strataTint * 1.62, 0.54);

        // Fine irregular noise for soil edge & moss patches.
        float _n1 = triNoise(vTriWorldPos.xz * 0.34 + vTriWorldPos.y * 0.22);
        float _n2 = triNoise(vTriWorldPos.xz * 0.95 - vTriWorldPos.y * 0.45);
        float _noiseMix = _n1 * 0.65 + _n2 * 0.35;

        // Soil stratum band just underneath the plateau lip (non-floating islands).
        float _soilMask = 0.0;
        if (uIsFloating < 0.5) {
          float _depthBand = vRimDepth + (_noiseMix - 0.5) * 0.11;
          _soilMask = 1.0 - smoothstep(0.05, 0.20, _depthBand);
          vec3 _soilTex = texture2D(uMossDiff, vTriLocalPos.xz * 0.26 + vTriLocalPos.xy * 0.14).rgb;
          vec3 _soilCol = mix(_soilTex * uSoilColor * 2.1, uSoilColor * 0.85, 0.42);
          _rockCol = mix(_rockCol, _soilCol, _soilMask * 0.92);
        }

        // Upward-facing moss blend using world normal Y + noise so edges are irregular.
        float _mossEdge = _wn.y + (_noiseMix - 0.48) * 0.52;
        float _mossMask = smoothstep(0.32, 0.66, _mossEdge);
        if (uIsFloating < 0.5) {
          _mossMask = max(_mossMask, (1.0 - smoothstep(0.01, 0.08 + _noiseMix * 0.10, vRimDepth)) * 0.88);
        }
        vec3 _mossCol = texture2D(uMossDiff, vTriLocalPos.xz * uMossScale).rgb * (uMossTint * 2.15);
        _rockCol = mix(_rockCol, _mossCol, _mossMask * 0.92);

        // Darken tapering underside for strong floating silhouette grounding (lift slightly so strata & cracks read in cloud shadows!).
        float _underDark = uIsFloating < 0.5
          ? mix(1.0, 0.52, smoothstep(0.30, 0.95, vRimDepth) * clamp(-_wn.y * 0.5 + 0.65, 0.2, 1.0))
          : mix(1.0, 0.58, clamp(-_wn.y * 0.65 + 0.25, 0.0, 1.0));
        _rockCol *= _underDark;

        // Wet darkened streaks beside/below each waterfall + animated shimmering trickle runoff + post-rain dampness.
        float _wetMask = uWetness * smoothstep(-0.2, 0.75, _wn.y) * 0.52;
        float _trickle = 0.0;
        for (int i = 0; i < ${MAX_FALLS}; i++) {
          vec3 _fp = uFallPos[i];
          if (_fp.x < 1000.0) {
            float _dxz = length(vTriWorldPos.xz - _fp.xz);
            float _below = smoothstep(_fp.y + 1.4, _fp.y - 0.8, vTriWorldPos.y);
            float _streak = (1.0 - smoothstep(1.2, 4.4 + _n1 * 1.4, _dxz)) * _below;
            _wetMask = max(_wetMask, _streak * (0.76 + _n2 * 0.24));
            float _runoff = smoothstep(0.42, 0.82, triNoise(vec2((vTriWorldPos.x + vTriWorldPos.z) * 1.9, vTriWorldPos.y * 0.7 + uSeTime * 2.15)));
            _trickle = max(_trickle, _streak * _runoff * (1.0 - smoothstep(0.55, 0.95, abs(_wn.y))));
          }
        }
        _rockCol *= mix(1.0, 0.48, _wetMask);
        _rockCol += vec3(0.18, 0.22, 0.25) * _trickle * 0.55;

        // Soft drifting cloud shadow gobo locked with the meadow & architecture
        float _triCloud = seCloudShadow(vTriWorldPos, uSeSunDir, uSeTime, uSeCloudStrength);
        _rockCol *= _triCloud;

        // Subtle animated shoreline caustics right where cliff stone meets main pond water
        if (uIsFloating < 0.5 && vTriWorldPos.y < ${(WATER_Y + 0.35).toFixed(3)} && vTriWorldPos.y > ${(WATER_Y - 1.5).toFixed(3)}) {
          float _dPond = length((vTriWorldPos.xz - vec2(3.2, -3.4)) / vec2(7.0, 5.5));
          if (_dPond < 1.25) {
            float _wC = seCaustics(vTriWorldPos.xz, uSeTime) * smoothstep(1.25, 0.75, _dPond) * smoothstep(${(WATER_Y + 0.35).toFixed(3)}, ${(WATER_Y - 0.1).toFixed(3)}, vTriWorldPos.y);
            _rockCol += vec3(0.42, 0.72, 0.78) * _wC * 0.58 * _triCloud;
          }
        }

        diffuseColor.rgb = _rockCol;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float _rTri = triSampleRough(uRockRough, vTriLocalPos, _bw, uRockScale);
        float _rMoss = texture2D(uMossRough, vTriLocalPos.xz * uMossScale).g;
        float roughnessFactor = mix(_rTri * 0.95, _rMoss * 0.98, _mossMask * 0.85);
        roughnessFactor = mix(roughnessFactor, 0.14, clamp(_wetMask * 0.9 + _trickle * 0.65, 0.0, 1.0));
        roughnessFactor = clamp(roughnessFactor, 0.12, 0.98);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `// Triplanar UDN-style normal blend in local space -> world -> view space.
        vec3 _tnX = texture2D(uRockNorm, vTriLocalPos.zy * uRockScale).xyz * 2.0 - 1.0;
        vec3 _tnY = texture2D(uRockNorm, vTriLocalPos.xz * uRockScale).xyz * 2.0 - 1.0;
        vec3 _tnZ = texture2D(uRockNorm, vTriLocalPos.xy * uRockScale).xyz * 2.0 - 1.0;
        _tnX.xy *= uNormalStrength;
        _tnY.xy *= uNormalStrength;
        _tnZ.xy *= uNormalStrength;
        vec3 _wNX = vec3(_ln.x, _tnX.y + _ln.y, _tnX.x + _ln.z);
        vec3 _wNY = vec3(_tnY.x + _ln.x, _ln.y, _tnY.y + _ln.z);
        vec3 _wNZ = vec3(_tnZ.x + _ln.x, _tnZ.y + _ln.y, _ln.z);
        vec3 _blendedLocal = normalize(_wNX * _bw.x + _wNY * _bw.y + _wNZ * _bw.z);
        normal = normalize(vTriL2V0 * _blendedLocal.x + vTriL2V1 * _blendedLocal.y + vTriL2V2 * _blendedLocal.z);
        #ifdef DOUBLE_SIDED
          normal *= faceDirection;
        #endif`
      );
  };

  mat.customProgramCacheKey = () => `sakura-triplanar-rock-v3-${isFloating ? 'f' : 'i'}`;
  mat.userData.uniforms = uniforms;
  mat.userData.shaderUniforms = true;
  return mat;
}

export function createMeadowGroundMaterial(groundPbr) {
  const mat = new THREE.MeshStandardMaterial({
    map: groundPbr.map,
    normalMap: groundPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: groundPbr.roughnessMap,
    roughness: 0.92,
    metalness: 0.0,
    vertexColors: true
  });
  // Convert brown forest_ground_04 albedo into luminance-driven lush green turf
  // while keeping organic texture detail, then layer cloud shadows, wet puddles & shoreline caustics!
  attachAtmosphericShader(mat, {
    key: 'meadow-ground',
    cloudStrength: 1.05,
    wetnessScale: 0.72,
    puddles: true,
    causticsNearWater: true,
    waterY: WATER_Y
  });
  const _prevGroundCompile = mat.onBeforeCompile;
  const _prevGroundKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = (shader, renderer) => {
    _prevGroundCompile(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        float _turfLum = dot( sampledDiffuseColor.rgb, vec3(0.299, 0.587, 0.114) );
        vec3 _turfCol = mix(vec3(0.26, 0.44, 0.14), vec3(0.68, 0.88, 0.34), clamp(_turfLum * 2.35, 0.0, 1.0));
        diffuseColor.rgb *= _turfCol;
      #endif`
    );
  };
  mat.customProgramCacheKey = () => `${_prevGroundKey()}|sakura-lush-turf-ground-v2`;
  return mat;
}

/**
 * Build sculpted subdivided floating island:
 * - Preserves exact footprint via radiusFn / heightFn
 * - Layered rock strata, vertical fissures, overhangs, jagged keel (smooth normals, NO facets)
 * - Soil overhang collar + instanced hanging grass lip tufts (no flat green curtain!)
 */
export function buildSculptedIsland({
  radiusFn,
  heightFn,
  radialSegments = 120,
  topRings = 24,
  cliffRings = 28,
  depth = 17.6,
  groundMaterial,
  rockMaterial,
  grassLipCard,
  lipTuftCount = 260,
  seedOffset = 0,
  keelOffsetX = -1.8,
  keelOffsetZ = -0.6,
  isMain = false
}) {
  const group = new THREE.Group();
  const rand = seededRandom(5100 + Math.round(seedOffset * 100));

  // --- 1. Top lush meadow terrain cap (earthy soil under pond banks/paths/bases) ---
  const topVerts = [];
  const topUvs = [];
  const topColors = [];
  const topIndices = [];

  const cDeep = new THREE.Color(ISLAND_CONFIG.palette.grassDeep);
  const cMid = new THREE.Color(ISLAND_CONFIG.palette.grassMid);
  const cWarm = new THREE.Color(ISLAND_CONFIG.palette.grassWarm);
  const cSoil = new THREE.Color(ISLAND_CONFIG.palette.soilDark);

  for (let ir = 0; ir <= topRings; ir++) {
    const t = ir / topRings;
    for (let ia = 0; ia <= radialSegments; ia++) {
      const angle = (ia / radialSegments) * TAU;
      const edgeR = radiusFn(angle);
      const r = t * edgeR;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const y = heightFn(x, z);
      topVerts.push(x, y, z);
      topUvs.push(x * 0.065 + 0.5, z * 0.065 + 0.5);

      const n = fbm(x * 0.14 + seedOffset, z * 0.14 - seedOffset, 3) * 0.5 + 0.5;
      const c = cDeep.clone().lerp(cMid, clamp(0.32 + n * 0.68, 0, 1));
      if (y > 0.65) c.lerp(cWarm, clamp((y - 0.65) * 0.48, 0, 0.55));
      if (isMain) {
        // Keep the pond bed dark mossy green instead of painting brown dirt across the meadow.
        if (y < WATER_Y + 0.12) c.lerp(cSoil, clamp((WATER_Y + 0.12 - y) * 1.15, 0, 0.65));
      }
      // Subtle deeper moss tone at the jagged rim edge (no bare dirt ring).
      if (t > 0.92) c.lerp(cDeep, smoothstep(0.92, 1.0, t) * 0.32);
      c.multiplyScalar(1.48);
      topColors.push(c.r, c.g, c.b);
    }
  }
  const stride = radialSegments + 1;
  for (let ir = 0; ir < topRings; ir++) {
    for (let ia = 0; ia < radialSegments; ia++) {
      const a = ir * stride + ia;
      const b = a + 1;
      const c = (ir + 1) * stride + ia;
      const d = c + 1;
      topIndices.push(a, b, c, b, d, c);
    }
  }
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(topVerts, 3));
  topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(topUvs, 2));
  topGeo.setAttribute('color', new THREE.Float32BufferAttribute(topColors, 3));
  topGeo.setIndex(topIndices);
  topGeo.computeVertexNormals();
  const topMesh = new THREE.Mesh(topGeo, groundMaterial);
  topMesh.receiveShadow = true;
  topMesh.castShadow = true;
  group.add(topMesh);

  // --- 2. High-detail layered cliff with horizontal strata, vertical cracks, overhangs & jagged keel ---
  const cliffVerts = [];
  const cliffUvs = [];
  const cliffColors = [];
  const cliffIndices = [];

  for (let ir = 0; ir <= cliffRings; ir++) {
    const v = ir / cliffRings; // 0 = rim lip, 1 = bottom crag fang tip
    // Overhanging upper shoulder beneath the soil edge -> stepped tapering crag keel.
    let baseProfile;
    if (v < 0.08) {
      baseProfile = 1.0 - (v / 0.08) * 0.045; // Soil undercut under grass lip
    } else if (v < 0.24) {
      const lt = (v - 0.08) / 0.16;
      baseProfile = 0.955 + Math.sin(lt * Math.PI) * 0.085; // Rock ledge overhang bulge
    } else {
      baseProfile = Math.pow(1 - (v - 0.24) / 0.76, 0.72) * 0.96;
    }

    for (let ia = 0; ia <= radialSegments; ia++) {
      // Periodic wrap: ia === radialSegments uses exact angle 0 so seam is watertight.
      const angle = ia === radialSegments ? 0 : (ia / radialSegments) * TAU;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const edgeR = radiusFn(angle);
      const rimX = ca * edgeR;
      const rimZ = sa * edgeR;
      const rimY = heightFn(rimX, rimZ);

      // Multi-octave 2π-periodic rock noise using (cos(a), sin(a)) — zero vertical seam!
      const nMacro = fbm(ca * 2.1 + seedOffset, sa * 2.1 + v * 3.1, 4);
      const nFine = fbm(ca * 6.5 - seedOffset, sa * 6.5 + v * 8.2, 3);
      // Horizontal rock strata shelves
      const strata = Math.sin(v * Math.PI * 10.0 + nMacro * 2.6) * 0.42 + Math.sin(v * Math.PI * 22.0 + nFine * 1.4) * 0.14;
      // Sharp vertical cracks & fissures (integer frequency = exact 2π periodicity)
      const crackRaw = Math.abs(Math.sin(angle * 13.0 + nMacro * 2.4 + seedOffset));
      const crack = -Math.pow(1.0 - crackRaw, 4.5) * 0.85;
      // Dramatic irregular overhang jut-outs
      const overhang = v > 0.1 && v < 0.55 ? Math.max(0, nMacro - 0.12) * 1.55 : 0;

      const env = Math.sin(Math.min(1, v * 1.12) * Math.PI);
      const radialDisp = v === 0 ? 0 : (nMacro * 1.7 + strata + crack + overhang + nFine * 0.35) * env * (depth / 16.5);

      const scale = Math.max(0.012, baseProfile);
      const x = rimX * scale + keelOffsetX * Math.pow(v, 1.3) + ca * radialDisp;
      const z = rimZ * scale + keelOffsetZ * Math.pow(v, 1.3) + sa * radialDisp;

      // 2π-periodic jagged tapering underside fangs (zero vertical split!).
      const fang = Math.pow(v, 1.55) * (fbm(ca * 2.4 + seedOffset, sa * 2.4 + 4.2, 3) * 2.2 + Math.sin(angle * 5.0 + seedOffset) * 0.85);
      const yJitter = v === 0 ? 0 : (fbm(x * 0.16 + 3.1, z * 0.16 - 5.2, 3) * 1.35) * Math.pow(v, 0.7) + fang;
      const y = rimY - Math.pow(v, 0.92) * depth + yJitter;

      cliffVerts.push(x, y, z);
      cliffUvs.push((ia / radialSegments) * 5.0, v * 3.0);
      // Store normalized depth v in vertex color R for soil band & underside shader blending.
      cliffColors.push(v, v, v);
    }
  }
  for (let ir = 0; ir < cliffRings; ir++) {
    for (let ia = 0; ia < radialSegments; ia++) {
      const a = ir * stride + ia;
      const b = a + 1;
      const c = (ir + 1) * stride + ia;
      const d = c + 1;
      // Outward-facing CCW winding: cross(b - a, c - a) points radially OUTWARD!
      cliffIndices.push(a, b, c, b, d, c);
    }
  }
  const cliffGeo = new THREE.BufferGeometry();
  cliffGeo.setAttribute('position', new THREE.Float32BufferAttribute(cliffVerts, 3));
  cliffGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cliffUvs, 2));
  cliffGeo.setAttribute('color', new THREE.Float32BufferAttribute(cliffColors, 3));
  cliffGeo.setIndex(cliffIndices);
  cliffGeo.computeVertexNormals();
  const cliffMesh = new THREE.Mesh(cliffGeo, rockMaterial);
  cliffMesh.castShadow = true;
  cliffMesh.receiveShadow = true;
  group.add(cliffMesh);

  // --- 3. Irregular overhanging grass-lip tufts (organic arched clumps tucked into turf lip!) ---
  const tuftGeo = new THREE.PlaneGeometry(1.7, 1.35, 2, 4);
  const tPos = tuftGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const py = tPos.getY(i); // +0.675 top .. -0.675 bottom
    const vNorm = clamp((0.675 - py) / 1.35, 0, 1);
    // Curve gently outward over the lip then taper softly downward.
    tPos.setZ(i, Math.sin(vNorm * Math.PI) * 0.28 - vNorm * 0.12);
  }
  tuftGeo.translate(0, -0.34, 0);
  tuftGeo.computeVertexNormals();

  const tuftMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: grassLipCard,
      alphaTest: 0.44,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0.0
    }),
    {
      key: 'lip-tuft',
      cloudStrength: 0.95,
      wetnessScale: 0.25,
      windAmp: 0.09,
      windFreq: 1.55,
      windHeightBase: -1.0,
      windHeightSpan: 1.4,
      backlightColor: '#d0da6a',
      backlightStrength: 0.16
    }
  );
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, lipTuftCount);
  tufts.customDepthMaterial = createWindDepthMaterial(grassLipCard, {
    alphaTest: 0.44, windAmp: 0.09, windFreq: 1.55, windHeightBase: -1.0, windHeightSpan: 1.4, key: 'lip-tuft'
  });
  tufts.castShadow = true;
  tufts.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const tuftPalette = [ISLAND_CONFIG.palette.grassDeep, ISLAND_CONFIG.palette.grassMid, ISLAND_CONFIG.palette.grassWarm, '#7a9238'];

  let placed = 0;
  for (let i = 0; i < lipTuftCount; i++) {
    const baseA = (i / lipTuftCount) * TAU + (rand() - 0.5) * 0.16;
    if (rand() < 0.14 && !isMain) continue;
    const edgeR = radiusFn(baseA);
    // Tuck tuft base slightly INTO the soil lip edge so blades spill organically out of the meadow!
    const rx = Math.cos(baseA) * (edgeR - 0.1 + (rand() - 0.5) * 0.28);
    const rz = Math.sin(baseA) * (edgeR - 0.1 + (rand() - 0.5) * 0.28);
    const ry = heightFn(Math.cos(baseA) * edgeR, Math.sin(baseA) * edgeR) + 0.06 + (rand() - 0.5) * 0.1;
    // Skip right across the outflow waterfall lip on main island so water exits cleanly!
    if (isMain && rx > 8.6 && rx < 13.8 && rz > 11.5) continue;

    dummy.position.set(rx, ry, rz);
    dummy.rotation.set(0.28 + (rand() - 0.5) * 0.32, -baseA + Math.PI / 2 + (rand() - 0.5) * 0.6, (rand() - 0.5) * 0.28);
    const sw = 0.72 + rand() * 0.85;
    const sh = 0.42 + rand() * 0.88;
    dummy.scale.set(sw, sh, 1.0);
    dummy.updateMatrix();
    tufts.setMatrixAt(placed, dummy.matrix);
    tint.set(tuftPalette[Math.floor(rand() * tuftPalette.length)]);
    tint.multiplyScalar(0.92 + rand() * 0.24);
    tufts.setColorAt(placed, tint);
    placed++;
  }
  tufts.count = placed;
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  group.add(tufts);

  return { group, topMesh, cliffMesh, tufts };
}

/**
 * Exposed curling roots clustered organically out of the soil layer, hugging the rock contour (no floating claws or ledge piercing!).
 */
export function makeExposedRoots(parent, radiusFn, heightFn, barkPbr, { count = 10, seed = 404, offset = new THREE.Vector3() } = {}) {
  const rand = seededRandom(seed);
  const rootMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: barkPbr.map,
      normalMap: barkPbr.normalMap,
      roughnessMap: barkPbr.roughnessMap,
      color: '#7d5f47',
      roughness: 0.92
    }),
    { key: 'exposed-root', cloudStrength: 0.95, wetnessScale: 0.48 }
  );

  const group = new THREE.Group();
  group.position.copy(offset);

  const isMain = offset.lengthSq() < 0.01;
  // Clusters placed away from front-left mossy rock shelves (atan2(14.2,-10.4)≈2.2) and outflow waterfall (atan2(14,11)≈0.9).
  const clusterCenters = isMain ? [1.38, 2.75, 0.25, -0.35] : [0.8, 2.1, 3.3];

  for (let i = 0; i < count; i++) {
    const center = clusterCenters[i % clusterCenters.length];
    const a = center + (rand() - 0.5) * 0.26;
    const edgeR = radiusFn(a) - 0.14;
    const rx = Math.cos(a) * edgeR;
    const rz = Math.sin(a) * edgeR;
    const ry = heightFn(rx, rz) - 0.18 - rand() * 0.25;
    const len = 1.25 + rand() * 1.45;
    const outX = Math.cos(a);
    const outZ = Math.sin(a);
    const tangX = -outZ;
    const tangZ = outX;

    const curl = (rand() - 0.5) * 0.95;
    // Hug INWARD slightly toward the cliff undercut as root descends so it anchors into the rock instead of hanging in air!
    const pts = [
      new THREE.Vector3(rx - outX * 0.45, ry + 0.18, rz - outZ * 0.45),
      new THREE.Vector3(rx + outX * 0.12 + tangX * curl * 0.22, ry - len * 0.3, rz + outZ * 0.12 + tangZ * curl * 0.22),
      new THREE.Vector3(rx - outX * 0.22 + tangX * curl * 0.55, ry - len * 0.68, rz - outZ * 0.22 + tangZ * curl * 0.55),
      new THREE.Vector3(rx - outX * 0.68 + tangX * curl * 0.72, ry - len, rz - outZ * 0.68 + tangZ * curl * 0.72)
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const r0 = 0.08 + rand() * 0.065;
    const rootMesh = new THREE.Mesh(buildTaperedBranch(curve, r0, 0.014, 10, 6), rootMat);
    rootMesh.castShadow = true;
    rootMesh.receiveShadow = true;
    group.add(rootMesh);

    // Delicate forked side rootlet for natural organic silhouette.
    if (rand() > 0.35) {
      const splitPt = curve.getPointAt(0.32 + rand() * 0.2);
      const sideSign = rand() > 0.5 ? 1 : -1;
      const subPts = [
        splitPt.clone(),
        splitPt.clone().add(new THREE.Vector3(tangX * sideSign * 0.32 - outX * 0.12, -len * 0.28, tangZ * sideSign * 0.32 - outZ * 0.12)),
        splitPt.clone().add(new THREE.Vector3(tangX * sideSign * 0.52 - outX * 0.36, -len * 0.52, tangZ * sideSign * 0.52 - outZ * 0.36))
      ];
      const subMesh = new THREE.Mesh(buildTaperedBranch(new THREE.CatmullRomCurve3(subPts), r0 * 0.52, 0.01, 6, 5), rootMat);
      group.add(subMesh);
    }
  }
  parent.add(group);
  return group;
}

/**
 * Clustered curved vines of varying length/thickness with instanced leaf cards & gentle sway.
 */
export function makeSculptedCliffVines(parent, random, vineLeafCard) {
  const vineStemMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({ color: '#45542b', roughness: 0.92 }),
    { key: 'vine-stem', cloudStrength: 0.9, wetnessScale: 0.35 }
  );
  const leafMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: vineLeafCard,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.85
    }),
    {
      key: 'vine-leaf',
      cloudStrength: 0.9,
      wetnessScale: 0.25,
      windAmp: 0.08,
      windFreq: 1.35,
      windHeightBase: -0.4,
      windHeightSpan: 0.8,
      backlightColor: '#c8d96e',
      backlightStrength: 0.16
    }
  );
  const leafGeo = new THREE.PlaneGeometry(0.68, 0.78);
  const vineGroup = new THREE.Group();
  const swayingStrands = [];
  const clusterAngles = [-0.32, 0.18, 0.72, 1.32, 1.78, 2.28, 2.75, 3.22, 3.85];

  // Merge ALL hanging vine stems into ONE draw call & ALL vine leaf cards into ONE InstancedMesh!
  const stemGeosAll = [];
  const leafMatricesAll = [];
  const leafColorsAll = [];
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const greens = ['#3F5A24', '#587429', '#66802F', '#849a3d'];

  for (let c = 0; c < clusterAngles.length; c++) {
    const centerA = clusterAngles[c] + (random() - 0.5) * 0.18;
    const strandCount = ISLAND_CONFIG.vines.strandsMin + Math.floor(random() * (ISLAND_CONFIG.vines.strandsMax - ISLAND_CONFIG.vines.strandsMin + 1));

    for (let s = 0; s < strandCount; s++) {
      const a = centerA + (random() - 0.5) * 0.22;
      const r = mainIslandRadius(a) - 0.05;
      const vx = Math.cos(a) * r;
      const vz = Math.sin(a) * r;
      if (vx > 9.0 && vx < 13.5 && vz > 11.5) continue;

      const vy = terrainHeight(vx, vz) - 0.15;
      const len = 1.6 + Math.pow(random(), 0.75) * 6.4;
      const thick = 0.025 + random() * 0.042;
      const outX = Math.cos(a);
      const outZ = Math.sin(a);

      const pts = [
        new THREE.Vector3(vx, vy + 0.1, vz),
        new THREE.Vector3(vx + outX * (0.28 + random() * 0.35), vy - len * 0.3, vz + outZ * (0.28 + random() * 0.35)),
        new THREE.Vector3(vx + outX * (0.05 + (random() - 0.5) * 0.6), vy - len * 0.68, vz + outZ * (0.05 + (random() - 0.5) * 0.6)),
        new THREE.Vector3(vx + (random() - 0.5) * 0.85, vy - len, vz + (random() - 0.5) * 0.85)
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      stemGeosAll.push(buildTaperedBranch(curve, thick, thick * 0.35, 9, 4));

      const leafCount = Math.max(4, Math.floor(len * 2.2));
      for (let l = 0; l < leafCount; l++) {
        const lt = 0.1 + (l / Math.max(1, leafCount - 1)) * 0.88;
        const p = curve.getPointAt(lt);
        dummy.position.copy(p).add(new THREE.Vector3((random() - 0.5) * 0.18, 0, (random() - 0.5) * 0.18));
        dummy.rotation.set((random() - 0.5) * 0.6, random() * TAU, (random() - 0.5) * 0.45);
        const sc = 0.65 + (1 - lt * 0.35) * (0.4 + random() * 0.55);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        leafMatricesAll.push(dummy.matrix.clone());
        tint.set(greens[Math.floor(random() * greens.length)]);
        leafColorsAll.push(tint.clone());
      }
    }
  }

  // Merge vine stems into 1 static-batched mesh (subtle breeze via vertex shader or root pivot!)
  if (stemGeosAll.length) {
    let totalV = 0;
    const norms = stemGeosAll.map((g) => { const ni = g.index ? g.toNonIndexed() : g; totalV += ni.attributes.position.count; return ni; });
    const pos = new Float32Array(totalV * 3);
    const nrm = new Float32Array(totalV * 3);
    let off = 0;
    for (const ni of norms) { pos.set(ni.attributes.position.array, off); nrm.set(ni.attributes.normal.array, off); off += ni.attributes.position.array.length; ni.dispose(); }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    mg.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    const mesh = new THREE.Mesh(mg, vineStemMat);
    mesh.castShadow = false;
    vineGroup.add(mesh);
  }
  if (leafMatricesAll.length) {
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, leafMatricesAll.length);
    leaves.castShadow = false;
    leafMatricesAll.forEach((m, i) => { leaves.setMatrixAt(i, m); leaves.setColorAt(i, leafColorsAll[i]); });
    leaves.instanceMatrix.needsUpdate = true;
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    vineGroup.add(leaves);
  }
  parent.add(vineGroup);
  return {
    group: vineGroup,
    update(elapsed) {
      vineGroup.rotation.z = Math.sin(elapsed * 0.72) * 0.008;
      vineGroup.rotation.x = Math.cos(elapsed * 0.54) * 0.005;
    }
  };
}

/**
 * Create a sculpted subdivided noise-displaced rock archetype (zero flat low-poly facets).
 */
export function buildSculptedRockGeometry(variant = 0, radius = 1.0, detail = 3) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const seed = variant * 13.7 + 4.1;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = fbm(v.x * 1.15 + seed, v.z * 1.15 - v.y * 0.7, 3);
    const n2 = fbm(v.y * 2.1 - seed, v.x * 1.8 + v.z * 1.3, 2);
    // Different geological silhouette per archetype!
    let sx = 1.0, sy = 1.0, sz = 1.0;
    let disp = n1 * 0.34 + n2 * 0.14;
    if (variant % 5 === 0) {
      // Wide layered flat-top shelf stone
      sx = 1.35; sy = 0.62; sz = 1.05;
      if (v.y > 0.25) v.y = 0.25 + (v.y - 0.25) * 0.38;
      disp += Math.sin(v.y * 6.5 + n1) * 0.06;
    } else if (variant % 5 === 1) {
      // Inverted craggy floating fang
      sx = 0.95; sy = 1.28; sz = 0.88;
      if (v.y < 0) {
        const taper = 1.0 - Math.min(0.75, (-v.y / radius) * 0.78);
        v.x *= taper;
        v.z *= taper;
      } else {
        v.y *= 0.48;
      }
    } else if (variant % 5 === 2) {
      // Stepped twin-ridge monolith boulder
      sx = 1.22; sy = 0.92; sz = 0.92;
      disp += Math.abs(Math.sin(v.x * 2.8 + seed)) * 0.14;
    } else if (variant % 5 === 3) {
      // Angular basalt wedge
      sx = 1.12; sy = 0.82; sz = 1.26;
      disp -= Math.pow(Math.max(0, n2), 2.0) * 0.25;
    } else {
      // Rounded mossy river boulder
      sx = 1.24; sy = 0.54; sz = 1.02;
      disp *= 0.62;
    }
    const scale = 1.0 + disp;
    pos.setXYZ(i, v.x * sx * scale, v.y * sy * scale, v.z * sz * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Replace smooth green cliff Dodecahedron balls with real craggy rock buttresses topped by fern & moss clusters!
 */
export function makeCliffShelfClusters(parent, rockMat, fernCard, grassLipCard) {
  const group = new THREE.Group();
  const rand = seededRandom(8088);

  const shelves = [
    { pos: [-10.4, -2.1, 14.2], scale: [3.2, 1.55, 1.65], rot: [0.06, -0.45, 0.08], variant: 0 },
    { pos: [-13.4, -3.1, 12.1], scale: [2.5, 1.35, 1.4], rot: [0.1, -0.68, -0.08], variant: 2 },
    { pos: [-7.8, -3.7, 15.0], scale: [2.2, 1.25, 1.2], rot: [0.08, -0.25, 0.1], variant: 3 }
  ];

  // Shared fern frond curved geometry
  const frondGeo = new THREE.PlaneGeometry(0.95, 1.45, 2, 4);
  const fPos = frondGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const py = fPos.getY(i) + 0.725; // 0 at base, 1.45 at tip
    const t = clamp(py / 1.45, 0, 1);
    fPos.setY(i, py * 0.85);
    fPos.setZ(i, Math.pow(t, 1.6) * 0.72);
  }
  frondGeo.computeVertexNormals();
  const frondMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: fernCard,
      alphaTest: 0.44,
      side: THREE.DoubleSide,
      roughness: 0.86
    }),
    {
      key: 'cliff-fern',
      cloudStrength: 0.95,
      wetnessScale: 0.28,
      windAmp: 0.1,
      windFreq: 1.45,
      windHeightBase: 0.0,
      windHeightSpan: 1.25,
      backlightColor: '#c6de72',
      backlightStrength: 0.18
    }
  );

  const frondMatrices = [];
  const frondColors = [];
  const dummy = new THREE.Object3D();
  const greens = ['#3F5A24', '#55732A', '#66802F', '#849a3d'];

  shelves.forEach((s) => {
    const rock = new THREE.Mesh(buildSculptedRockGeometry(s.variant, 1.0, 3), rockMat);
    rock.position.set(...s.pos);
    rock.scale.set(...s.scale);
    rock.rotation.set(...s.rot);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);

    // Populate lush layered fern & moss rosettes atop each craggy ledge!
    const clusterCount = 4;
    for (let c = 0; c < clusterCount; c++) {
      const cx = s.pos[0] + (rand() - 0.5) * s.scale[0] * 1.1;
      const cz = s.pos[2] + (rand() - 0.5) * s.scale[2] * 0.9;
      const cy = s.pos[1] + s.scale[1] * 0.52 + (rand() - 0.5) * 0.16;
      const frondsInRosette = 7;
      for (let f = 0; f < frondsInRosette; f++) {
        dummy.position.set(cx, cy, cz);
        dummy.rotation.set(0.35 + rand() * 0.55, (f / frondsInRosette) * TAU + rand() * 0.3, (rand() - 0.5) * 0.25);
        dummy.scale.setScalar(0.65 + rand() * 0.65);
        dummy.updateMatrix();
        frondMatrices.push(dummy.matrix.clone());
        frondColors.push(new THREE.Color(greens[Math.floor(rand() * greens.length)]));
      }
    }
  });

  const fronds = new THREE.InstancedMesh(frondGeo, frondMat, frondMatrices.length);
  fronds.castShadow = true;
  fronds.receiveShadow = true;
  frondMatrices.forEach((m, i) => {
    fronds.setMatrixAt(i, m);
    fronds.setColorAt(i, frondColors[i]);
  });
  fronds.instanceMatrix.needsUpdate = true;
  if (fronds.instanceColor) fronds.instanceColor.needsUpdate = true;
  group.add(fronds);

  parent.add(group);
  return group;
}

/**
 * Floating rocks with >= 5 distinct sculpted shapes, random sizes/rotations, upward moss via triplanar shader,
 * small orbiting satellite pebbles, bobbing amplitude D*0.008 and period 5..9 s, slow rotation.
 */
export function makeSculptedFloatingRocks(parent, rockMat, random, islandDiameter = 47.84) {
  const archetypes = [0, 1, 2, 3, 4].map((v) => buildSculptedRockGeometry(v, 1.0, 2));
  const pebbleGeo = buildSculptedRockGeometry(2, 0.24, 1);
  const items = [];
  const count = ISLAND_CONFIG.floatingRocks.count;
  const bobAmp = islandDiameter * ISLAND_CONFIG.floatingRocks.ampFactor; // Spec §3: D * 0.008

  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + (random() - 0.5) * 0.42;
    const r = 12.5 + random() * 17.5;
    const y = -7.2 - random() * 12.5;
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * r, y, Math.sin(a) * r * 0.78);

    // Collapse each floating rock + its orbiting satellite pebbles into ONE single merged rock mesh!
    const rockGeos = [];
    const tMat = new THREE.Matrix4();
    const tQ = new THREE.Quaternion();
    const tE = new THREE.Euler();
    const tP = new THREE.Vector3();
    const tS = new THREE.Vector3();

    const baseSize = 0.72 + random() * 1.25;
    tE.set((random() - 0.5) * 0.32, random() * TAU, (random() - 0.5) * 0.28);
    tQ.setFromEuler(tE);
    tP.set(0, 0, 0);
    tS.set(baseSize * (0.85 + random() * 0.48), baseSize * (0.78 + random() * 0.52), baseSize * (0.82 + random() * 0.45));
    tMat.compose(tP, tQ, tS);
    const mg = archetypes[i % archetypes.length].clone();
    mg.applyMatrix4(tMat);
    rockGeos.push(mg);

    const pCount = 1 + Math.floor(random() * ISLAND_CONFIG.pebblesPerHeroRock);
    for (let p = 0; p < pCount; p++) {
      const pa = random() * TAU;
      const pr = baseSize * (1.25 + random() * 0.8);
      tE.set(random() * TAU, random() * TAU, random() * TAU);
      tQ.setFromEuler(tE);
      tP.set(Math.cos(pa) * pr, (random() - 0.4) * baseSize * 0.9, Math.sin(pa) * pr);
      tS.setScalar(0.55 + random() * 0.85);
      tMat.compose(tP, tQ, tS);
      const pg = pebbleGeo.clone();
      pg.applyMatrix4(tMat);
      rockGeos.push(pg);
    }

    // Merge all rock + pebble geometries safely using non-indexed buffer arrays
    let totalVerts = 0;
    const normGeos = rockGeos.map((g) => {
      const ni = g.index ? g.toNonIndexed() : g;
      if (!ni.attributes.normal) ni.computeVertexNormals();
      totalVerts += ni.attributes.position.count;
      return ni;
    });
    const posOut = new Float32Array(totalVerts * 3);
    const nrmOut = new Float32Array(totalVerts * 3);
    let offset = 0;
    for (const ni of normGeos) {
      posOut.set(ni.attributes.position.array, offset);
      nrmOut.set(ni.attributes.normal.array, offset);
      offset += ni.attributes.position.array.length;
      ni.dispose();
    }
    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
    mergedGeo.setAttribute('normal', new THREE.BufferAttribute(nrmOut, 3));
    const mergedMesh = new THREE.Mesh(mergedGeo, rockMat);
    mergedMesh.castShadow = false;
    mergedMesh.receiveShadow = true;
    holder.add(mergedMesh);
    rockGeos.forEach((g) => g.dispose());

    const period = ISLAND_CONFIG.floatingRocks.periodMin + random() * (ISLAND_CONFIG.floatingRocks.periodMax - ISLAND_CONFIG.floatingRocks.periodMin);
    parent.add(holder);
    items.push({
      mesh: holder,
      baseY: y,
      phase: random() * TAU,
      amp: bobAmp * (0.75 + random() * 0.5),
      omega: TAU / period,
      rotSpeed: (random() > 0.5 ? 1 : -1) * (0.03 + random() * 0.06)
    });
  }
  return items;
}

/**
 * Individual organic beveled stepping stones with CC0 cobblestone PBR + instanced moss tufts tucked in the gaps.
 */
export function makeSteppingStonePath(parent, waypoints, stonePbr, grassLipCard, random) {
  const shapes = [];
  for (let s = 0; s < 4; s++) {
    const sh = new THREE.Shape();
    const pts = 7 + (s % 2);
    const rx = 0.62 + (s === 2 ? 0.14 : 0);
    const rz = 0.48 + (s % 3 === 0 ? 0.1 : 0);
    for (let k = 0; k < pts; k++) {
      const ang = (k / pts) * TAU + (random() - 0.5) * 0.2;
      const rad = 0.82 + random() * 0.3;
      const px = Math.cos(ang) * rx * rad;
      const py = Math.sin(ang) * rz * rad;
      if (k === 0) sh.moveTo(px, py);
      else sh.lineTo(px, py);
    }
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.04,
      bevelSegments: 2
    });
    geo.rotateX(Math.PI / 2);
    geo.computeVertexNormals();
    shapes.push(geo);
  }

  const stoneMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: stonePbr.roughnessMap,
      color: '#b8a898',
      roughness: 0.86,
      metalness: 0.0
    }),
    { key: 'stepping-stone', cloudStrength: 1.0, wetnessScale: 0.88 }
  );

  const curve = new THREE.CatmullRomCurve3(waypoints.map(([x, z]) => new THREE.Vector3(x, terrainHeight(x, z), z)));
  const count = Math.max(4, Math.floor(curve.getLength() / 1.28));
  const mossMatrices = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const sx = p.x + (random() - 0.5) * 0.24;
    const sz = p.z + (random() - 0.5) * 0.24;
    const sy = terrainHeight(sx, sz) + 0.08;
    const slab = new THREE.Mesh(shapes[i % shapes.length], stoneMat);
    slab.position.set(sx, sy, sz);
    slab.scale.set(0.85 + random() * 0.36, 0.9 + random() * 0.25, 0.85 + random() * 0.35);
    slab.rotation.set((random() - 0.5) * 0.06, Math.atan2(tan.x, tan.z) + (random() - 0.5) * 0.65, (random() - 0.5) * 0.06);
    slab.receiveShadow = true;
    slab.castShadow = true;
    parent.add(slab);

    // Moss tufts tucked cleanly around gaps between stones!
    if (i < count) {
      const next = curve.getPointAt(Math.min(1, (i + 0.5) / count));
      for (let m = 0; m < 3; m++) {
        const mx = next.x + (random() - 0.5) * 1.15;
        const mz = next.z + (random() - 0.5) * 1.15;
        const my = terrainHeight(mx, mz) + 0.1;
        dummy.position.set(mx, my, mz);
        dummy.rotation.set(-0.35 + (random() - 0.5) * 0.3, random() * TAU, (random() - 0.5) * 0.3);
        dummy.scale.set(0.28 + random() * 0.22, 0.2 + random() * 0.16, 1);
        dummy.updateMatrix();
        mossMatrices.push(dummy.matrix.clone());
      }
    }
  }

  if (mossMatrices.length > 0 && grassLipCard) {
    const mossGeo = new THREE.PlaneGeometry(1.0, 1.0);
    const mossMat = attachAtmosphericShader(
      new THREE.MeshStandardMaterial({
        map: grassLipCard,
        alphaTest: 0.45,
        color: ISLAND_CONFIG.palette.grassMid,
        side: THREE.DoubleSide,
        roughness: 0.92
      }),
      { key: 'step-moss', cloudStrength: 1.0, wetnessScale: 0.4 }
    );
    const mossInst = new THREE.InstancedMesh(mossGeo, mossMat, mossMatrices.length);
    mossInst.receiveShadow = true;
    mossMatrices.forEach((m, i) => mossInst.setMatrixAt(i, m));
    mossInst.instanceMatrix.needsUpdate = true;
    parent.add(mossInst);
  }
}
