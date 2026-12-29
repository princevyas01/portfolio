import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WATER_Y, clamp, terrainHeight } from './geometry.js';
import { seededRandom } from './textures.js';
import { SHARED_SHADER_UNIFORMS, attachAtmosphericShader } from './shaderEffects.js';

const TAU = Math.PI * 2;

export const SAKURA_CONFIG = {
  palette: {
    highlight: '#FFF1F4',
    softPink: '#F6C3D2',
    deepPink: '#E98BAA',
    center: '#B8466B',
    moss: '#486327'
  },
  cards: {
    heroDesktop: 4600,
    heroMobile: 1500,
    smallDesktop: 600,
    smallMobile: 210,
    heroSize: 1.68,
    smallSize: 1.24,
    alphaTest: 0.5
  },
  wind: {
    branchSpeed: 0.62,
    branchAmp: 0.14,
    flutterSpeed: 2.35,
    flutterAmp: 0.085
  },
  fallingPetals: {
    desktopCount: 460,
    mobileCount: 180,
    restMin: 3.0,
    restMax: 5.5,
    fadeDuration: 1.2
  }
};

function makeCanvasTex(size, drawFn) {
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

function drawNotchedBlossom(ctx, cx, cy, r, rot, outerCol, innerCol, centerCol) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  for (let p = 0; p < 5; p++) {
    ctx.save();
    ctx.rotate((p / 5) * TAU);
    const g = ctx.createRadialGradient(r * 0.25, 0, r * 0.05, r * 0.55, 0, r * 0.72);
    g.addColorStop(0, centerCol);
    g.addColorStop(0.28, innerCol);
    g.addColorStop(1, outerCol);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(r * 0.34, -r * 0.44, r * 0.88, -r * 0.38, r * 1.0, -r * 0.11);
    ctx.lineTo(r * 0.83, 0); // Classic sakura petal notch!
    ctx.lineTo(r * 1.0, r * 0.11);
    ctx.bezierCurveTo(r * 0.88, r * 0.38, r * 0.34, r * 0.44, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  // Dark rose stamen ring + pale golden anthers.
  ctx.fillStyle = centerCol;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.16, 0, TAU);
  ctx.fill();
  for (let s = 0; s < 8; s++) {
    const sa = (s / 8) * TAU;
    ctx.strokeStyle = 'rgba(184, 70, 107, 0.72)';
    ctx.lineWidth = Math.max(1.2, r * 0.032);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(sa) * r * 0.28, Math.sin(sa) * r * 0.28);
    ctx.stroke();
    ctx.fillStyle = '#f8d284';
    ctx.beginPath();
    ctx.arc(Math.cos(sa) * r * 0.29, Math.sin(sa) * r * 0.29, Math.max(1.5, r * 0.045), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawBlossomBud(ctx, cx, cy, r, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = '#5c3c2e';
  ctx.beginPath();
  ctx.ellipse(-r * 0.35, 0, r * 0.35, r * 0.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c85078';
  ctx.beginPath();
  ctx.ellipse(r * 0.22, 0, r * 0.56, r * 0.34, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f6c3d2';
  ctx.beginPath();
  ctx.ellipse(r * 0.38, -r * 0.06, r * 0.3, r * 0.18, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/**
 * 3 distinct high-resolution (512×512) 5-petal sakura blossom cluster alpha cards.
 * Crisp notched petals, deep rose centers (#B8466B), airy gaps so sky & branches show through!
 */
export function createSakuraCardVariants() {
  const variants = [];

  // Variant 0: Airy outer sprig (distinct open 5-petal blossoms with generous alpha gaps).
  variants.push(
    makeCanvasTex(512, (ctx, s) => {
      const rand = seededRandom(5101);
      ctx.clearRect(0, 0, s, s);
      // Delicate dark twig skeleton
      ctx.strokeStyle = '#54382c';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 0.5, s * 0.88);
      ctx.quadraticCurveTo(s * 0.45, s * 0.52, s * 0.52, s * 0.22);
      ctx.moveTo(s * 0.48, s * 0.62);
      ctx.lineTo(s * 0.22, s * 0.42);
      ctx.moveTo(s * 0.5, s * 0.46);
      ctx.lineTo(s * 0.78, s * 0.34);
      ctx.stroke();

      const spots = [
        [0.5, 0.22, 68], [0.22, 0.41, 64], [0.78, 0.35, 62],
        [0.42, 0.48, 72], [0.64, 0.60, 62], [0.30, 0.66, 56], [0.54, 0.74, 52]
      ];
      spots.forEach(([ux, uy, r], i) => {
        drawNotchedBlossom(
          ctx,
          ux * s + (rand() - 0.5) * 18,
          uy * s + (rand() - 0.5) * 18,
          r,
          rand() * TAU,
          i % 2 === 0 ? '#FFF1F4' : '#F6C3D2',
          '#F6C3D2',
          '#B8466B'
        );
      });
    })
  );

  // Variant 1: Fuller mid-crown blossom cluster (overlapping rose-pink & blush five-petal flowers).
  variants.push(
    makeCanvasTex(512, (ctx, s) => {
      const rand = seededRandom(5202);
      ctx.clearRect(0, 0, s, s);
      const spots = [
        [0.5, 0.5, 76], [0.3, 0.35, 68], [0.7, 0.34, 66], [0.24, 0.6, 62],
        [0.74, 0.6, 62], [0.5, 0.22, 62], [0.5, 0.76, 60], [0.36, 0.72, 54],
        [0.64, 0.70, 52], [0.38, 0.24, 50], [0.62, 0.22, 50]
      ];
      spots.forEach(([ux, uy, r], i) => {
        drawNotchedBlossom(
          ctx,
          ux * s + (rand() - 0.5) * 20,
          uy * s + (rand() - 0.5) * 20,
          r,
          rand() * TAU,
          i % 3 === 0 ? '#FFF1F4' : i % 3 === 1 ? '#F6C3D2' : '#E98BAA',
          '#E98BAA',
          '#B8466B'
        );
      });
    })
  );

  // Variant 2: Drooping blossom & crimson bud spray.
  variants.push(
    makeCanvasTex(512, (ctx, s) => {
      const rand = seededRandom(5303);
      ctx.clearRect(0, 0, s, s);
      ctx.strokeStyle = '#4e3328';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 0.5, s * 0.14);
      ctx.quadraticCurveTo(s * 0.36, s * 0.48, s * 0.46, s * 0.84);
      ctx.moveTo(s * 0.42, s * 0.36);
      ctx.quadraticCurveTo(s * 0.68, s * 0.48, s * 0.76, s * 0.74);
      ctx.stroke();

      const flowers = [
        [0.50, 0.24, 62], [0.32, 0.42, 66], [0.62, 0.44, 64],
        [0.44, 0.62, 62], [0.70, 0.62, 56], [0.24, 0.64, 50]
      ];
      flowers.forEach(([ux, uy, r], i) => {
        drawNotchedBlossom(
          ctx,
          ux * s + (rand() - 0.5) * 14,
          uy * s + (rand() - 0.5) * 14,
          r,
          rand() * TAU,
          i % 2 === 0 ? '#FFF1F4' : '#E98BAA',
          '#F6C3D2',
          '#B8466B'
        );
      });
      [[0.46, 0.82], [0.76, 0.78], [0.20, 0.52], [0.74, 0.36]].forEach(([ux, uy]) => {
        drawBlossomBud(ctx, ux * s, uy * s, 32, rand() * TAU);
      });
    })
  );

  return {
    variants,
    dispose() {
      variants.forEach((v) => v.dispose());
    }
  };
}

/**
 * Curved tapered branch geometry with length-proportional bark UV repeat (zero stretched bark!).
 */
function buildProportionalBranch(curve, rStart, rEnd, tubularSegs = 12, radialSegs = 8) {
  const len = curve.getLength();
  const vRepeat = Math.max(1.0, len / 1.8);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = [];
  const uvs = [];
  const indices = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, p);
    n.copy(frames.normals[i]);
    b.copy(frames.binormals[i]);
    // Flared base root collar when thick, smooth taper along limbs.
    const flare = rStart > 0.65 ? Math.exp(-t * 6.5) * 0.38 : 0;
    const r = (rStart + (rEnd - rStart) * Math.pow(t, 0.82)) * (1 + flare);
    const gnarl = 1 + Math.sin(t * 14 + rStart * 9) * 0.055;

    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * TAU;
      const rootFlute = rStart > 0.65 ? Math.sin(a * 5 + t * 2.0) * 0.16 * Math.exp(-t * 5.0) : 0;
      const rf = r * gnarl * (1 + rootFlute);
      v.copy(p)
        .addScaledVector(n, rf * -Math.cos(a))
        .addScaledVector(b, rf * Math.sin(a));
      positions.push(v.x, v.y, v.z);
      uvs.push((j / radialSegs) * 2.0, t * vRepeat);
    }
  }
  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const bb = (i + 1) * stride + j;
      const c = bb + 1;
      const d = a + 1;
      indices.push(a, bb, d, bb, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createSakuraBarkMaterial(barkPbr) {
  const mat = new THREE.MeshStandardMaterial({
    map: barkPbr.map,
    normalMap: barkPbr.normalMap,
    normalScale: new THREE.Vector2(2.45, 2.45),
    roughnessMap: barkPbr.roughnessMap,
    color: '#9e8270',
    roughness: 0.92,
    metalness: 0.0
  });

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vBarkLocalY;
        varying vec3 vBarkPos;
        varying float vBarkUp;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBarkLocalY = position.y;
        vBarkPos = position;
        vBarkUp = normalize(objectNormal).y;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vBarkLocalY;
        varying vec3 vBarkPos;
        varying float vBarkUp;
        float bkHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float bkNoise(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(bkHash(i), bkHash(i+vec2(1,0)), f.x), mix(bkHash(i+vec2(0,1)), bkHash(i+vec2(1,1)), f.x), f.y);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float _bn = bkNoise(vBarkPos.xz * 1.4 + vBarkLocalY * 0.9);
        float _baseMoss = (1.0 - smoothstep(0.15, 2.25 + _bn * 1.4, vBarkLocalY)) * (0.45 + _bn * 0.55);
        float _topMoss = smoothstep(0.45, 0.92, vBarkUp + (_bn - 0.5) * 0.35) * smoothstep(1.2, 4.0, vBarkLocalY) * 0.52;
        float _m = clamp(_baseMoss + _topMoss, 0.0, 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.14, 0.03), _m * 0.72);`
      );
  };
  mat.customProgramCacheKey = () => 'sakura-bark-moss-v1';
  return attachAtmosphericShader(mat, {
    key: 'sakura-bark',
    cloudStrength: 0.95,
    wetnessScale: 0.52
  });
}

/**
 * Shared vertex wind displacement snippet used identically in BOTH the blossom MeshStandardMaterial
 * AND its customDepthMaterial so dappled blossom shadows dance in sync on the ground!
 */
const SAKURA_WIND_GLSL = `
  vec3 _sInstPos = vec3(0.0);
  #ifdef USE_INSTANCING
    _sInstPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
  #endif
  float _hW = clamp((_sInstPos.y - 2.0) / 10.0, 0.15, 1.0);
  float _branchSway = sin(uTime * ${SAKURA_CONFIG.wind.branchSpeed.toFixed(2)} + uTreePhase + _sInstPos.x * 0.18 + _sInstPos.z * 0.14) * ${SAKURA_CONFIG.wind.branchAmp.toFixed(3)} * _hW;
  float _flutter = sin(uTime * ${SAKURA_CONFIG.wind.flutterSpeed.toFixed(2)} + _sInstPos.x * 1.9 + _sInstPos.y * 1.3 + _sInstPos.z * 1.6) * ${SAKURA_CONFIG.wind.flutterAmp.toFixed(3)};
  transformed.x += (_branchSway + _flutter) * (0.45 + 0.55 * uv.y);
  transformed.y += cos(uTime * 1.7 + _sInstPos.z * 0.8 + _sInstPos.x * 0.6) * 0.035;
  transformed.z += _branchSway * 0.45;
`;

function createBlossomMaterial(tex, sunDir, treePhase) {
  const uniforms = {
    uTime: { value: 0 },
    uTreePhase: { value: treePhase },
    uSunWorldDir: SHARED_SHADER_UNIFORMS.uSunDir
  };

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: SAKURA_CONFIG.cards.alphaTest,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.0
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uTreePhase;
        uniform vec3 uSunWorldDir;
        attribute vec3 aClumpNormal;
        attribute float aSunRim;
        varying vec3 vClumpViewNormal;
        varying float vSunRim;
        varying vec3 vBlossomWorldPos;
        varying vec3 vSunViewDir;`
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SAKURA_WIND_GLSL}`)
      .replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
        // Point lighting normals smoothly outward from each blossom clump center!
        vClumpViewNormal = normalize( normalMatrix * normalize(aClumpNormal) );
        transformedNormal = vClumpViewNormal;
        vSunRim = aSunRim;
        vSunViewDir = normalize( mat3(viewMatrix) * uSunWorldDir );`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 _bwPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          _bwPos = instanceMatrix * _bwPos;
        #endif
        _bwPos = modelMatrix * _bwPos;
        vBlossomWorldPos = _bwPos.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vClumpViewNormal;
        varying float vSunRim;
        varying vec3 vBlossomWorldPos;
        varying vec3 vSunViewDir;`
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        // Keep clump-outward normal unflipped on DoubleSide cards so canopy shades softly & uniformly.
        normal = normalize(vClumpViewNormal);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Warm pink subsurface backlight when sun is behind card — strictly below bloom threshold (1.25)!
        vec3 _vd = normalize(vViewPosition);
        float _back = pow(clamp(dot(_vd, -vSunViewDir), 0.0, 1.0), 2.4);
        float _edgeGlow = (0.35 + 0.65 * vSunRim) * _back;
        totalEmissiveRadiance += vec3(0.32, 0.10, 0.16) * _edgeGlow;`
      );
  };
  mat.customProgramCacheKey = () => `sakura-blossom-card-v2-${treePhase.toFixed(1)}`;
  attachAtmosphericShader(mat, {
    key: `blossom-${treePhase.toFixed(1)}`,
    cloudStrength: 0.9,
    wetnessScale: 0.16
  });

  // Matching animated customDepthMaterial so dappled blossom shadows sway too!
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex,
    alphaTest: SAKURA_CONFIG.cards.alphaTest,
    side: THREE.DoubleSide
  });
  depthMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTime: uniforms.uTime,
      uTreePhase: uniforms.uTreePhase
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uTreePhase;`
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SAKURA_WIND_GLSL}`);
  };
  depthMat.customProgramCacheKey = () => `sakura-blossom-depth-v1-${treePhase.toFixed(1)}`;

  return { mat, depthMat, uniforms };
}

/**
 * Build a multi-level gnarled sakura tree (3+ branching levels, merged bark PBR with base moss,
 * 3 distinct blossom card variants, clump-outward normals, depth coloring, backlight, animated shadows!).
 */
export function buildHeroSakuraTree(parent, x, z, scale = 1, variant = 0, { barkMat, cardVariants, sunDir, isMobile = false, baseY = null } = {}) {
  const group = new THREE.Group();
  const y0 = baseY !== null ? baseY : terrainHeight(x, z);
  group.position.set(x, y0, z);
  group.scale.setScalar(scale);

  const rand = seededRandom(6100 + variant * 733);
  const isHero = variant === 0;
  const branchGeos = [];
  const clumpAnchors = []; // { center: Vector3, radius: number } strictly at Level 3 branch ends!

  const addBranch = (pts, r0, r1, tSegs = 10, rSegs = 7) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    branchGeos.push(buildProportionalBranch(curve, r0, r1, tSegs, rSegs));
    return curve;
  };

  // Level 0: Twisted tapering trunk
  const trunkPts = isHero
    ? [
        new THREE.Vector3(0, -0.35, 0),
        new THREE.Vector3(-0.48, 1.5, 0.25),
        new THREE.Vector3(-0.18, 3.2, -0.15),
        new THREE.Vector3(0.28, 4.9, 0.08)
      ]
    : [
        new THREE.Vector3(0, -0.22, 0),
        new THREE.Vector3((variant % 2 ? -0.32 : 0.26), 1.35, 0.14),
        new THREE.Vector3((variant % 2 ? -0.1 : 0.34), 3.0, -0.08)
      ];
  addBranch(trunkPts, isHero ? 0.96 : 0.48, isHero ? 0.42 : 0.22, 16, 10);

  // Flared gripping roots curving down into terrain
  const rootCount = isHero ? 7 : 5;
  for (let i = 0; i < rootCount; i++) {
    const a = (i / rootCount) * TAU + (rand() - 0.5) * 0.4;
    const len = isHero ? 2.5 + rand() * 1.25 : 1.1 + rand() * 0.45;
    addBranch(
      [
        new THREE.Vector3(Math.cos(a) * 0.38, isHero ? 1.15 : 0.62, Math.sin(a) * 0.38),
        new THREE.Vector3(Math.cos(a + 0.15) * len * 0.52, 0.32, Math.sin(a + 0.15) * len * 0.52),
        new THREE.Vector3(Math.cos(a - 0.08) * len, -0.38, Math.sin(a - 0.08) * len)
      ],
      isHero ? 0.32 : 0.16,
      0.06,
      9,
      6
    );
  }

  // Level 1 -> Level 2 -> Level 3 organic branching
  const primaryDefs = isHero
    ? [
        { p: [[-0.28, 3.2, 0.04], [-2.5, 4.9, 0.4], [-5.2, 6.9, 0.2]], r0: 0.42, r1: 0.18, forks: 3 },
        { p: [[0.14, 4.0, 0.04], [2.4, 5.2, 0.25], [5.4, 6.3, -0.35]], r0: 0.38, r1: 0.16, forks: 3 },
        { p: [[0.2, 4.6, -0.08], [2.0, 6.8, -0.55], [3.9, 9.2, -0.8]], r0: 0.34, r1: 0.14, forks: 3 },
        { p: [[0.0, 4.6, -0.08], [-0.4, 7.2, -0.45], [-0.9, 10.2, -0.25]], r0: 0.35, r1: 0.14, forks: 3 },
        { p: [[-0.12, 4.2, -0.14], [-1.3, 6.4, -2.0], [-2.6, 8.6, -3.5]], r0: 0.28, r1: 0.12, forks: 2 },
        { p: [[0.18, 3.8, 0.18], [-0.5, 5.2, 2.2], [-1.4, 6.8, 3.6]], r0: 0.25, r1: 0.11, forks: 2 },
        { p: [[0.22, 4.3, -0.1], [2.3, 6.1, -1.9], [4.1, 7.6, -2.9]], r0: 0.24, r1: 0.11, forks: 2 }
      ]
    : [
        { p: [[0.1, 2.5, 0], [-1.6, 4.0, 0.4], [-2.8, 5.2, 0.2]], r0: 0.22, r1: 0.09, forks: 2 },
        { p: [[0.2, 2.8, 0], [1.6, 4.2, -0.3], [2.9, 5.4, 0.2]], r0: 0.21, r1: 0.09, forks: 2 },
        { p: [[0.1, 2.9, 0], [0.1, 4.9, -0.7], [0.3, 6.3, -0.3]], r0: 0.19, r1: 0.08, forks: 2 },
        { p: [[0.1, 2.7, 0.1], [-0.4, 4.2, 1.5], [-0.8, 5.1, 2.1]], r0: 0.16, r1: 0.07, forks: 2 }
      ];

  primaryDefs.forEach(({ p, r0, r1, forks }) => {
    const c1 = addBranch(p.map((pt) => new THREE.Vector3(...pt)), r0, r1, 10, 7);
    const tip1 = c1.getPointAt(1.0);
    const dir1 = c1.getTangentAt(1.0);

    // Level 2 secondary forks
    for (let f = 0; f < forks; f++) {
      const startT = 0.56 + (f / Math.max(1, forks - 1)) * 0.42;
      const startPt = c1.getPointAt(Math.min(0.98, startT));
      const az = rand() * TAU;
      const spread = (isHero ? 2.1 : 1.15) + rand() * (isHero ? 1.2 : 0.6);
      const lift = (isHero ? 1.0 : 0.65) + rand() * (isHero ? 1.3 : 0.55);
      const midPt = startPt.clone().add(
        new THREE.Vector3(Math.cos(az) * spread * 0.5 + dir1.x * 0.6, lift * 0.6, Math.sin(az) * spread * 0.5 + dir1.z * 0.6)
      );
      const endPt = startPt.clone().add(
        new THREE.Vector3(Math.cos(az) * spread + dir1.x * 1.1, lift, Math.sin(az) * spread + dir1.z * 1.1)
      );
      const c2 = addBranch([startPt, midPt, endPt], r1 * 0.92, r1 * 0.42, 7, 5);

      // Level 3 fine terminal twigs -> blossom clump anchors at their tips!
      const twigCount = isHero ? 3 : 2;
      for (let tw = 0; tw < twigCount; tw++) {
        const twStart = c2.getPointAt(0.6 + rand() * 0.38);
        const tAz = rand() * TAU;
        const tLen = (isHero ? 1.15 : 0.68) + rand() * (isHero ? 0.95 : 0.45);
        const twEnd = twStart.clone().add(
          new THREE.Vector3(Math.cos(tAz) * tLen, 0.25 + rand() * 0.85, Math.sin(tAz) * tLen)
        );
        addBranch([twStart, twEnd], r1 * 0.42, 0.032, 4, 4);
        clumpAnchors.push({
          center: twEnd,
          radius: (isHero ? 1.45 : 0.96) + rand() * (isHero ? 0.85 : 0.42)
        });
      }
    }
    // Terminal clump at primary tip too (preserves airy gaps between major limbs!)
    clumpAnchors.push({
      center: tip1.clone().add(new THREE.Vector3(0, 0.35, 0)),
      radius: isHero ? 1.65 : 1.05
    });
  });

  // Merge all branch geometries into ONE draw call per tree!
  const mergedWoodGeo = mergeGeometries(branchGeos, false);
  branchGeos.forEach((g) => g.dispose());
  const woodMesh = new THREE.Mesh(mergedWoodGeo, barkMat);
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;
  group.add(woodMesh);

  // --- Blossom Cards (3 variants, outward clump normals, depth pinks, backlight, moving shadows!) ---
  const totalCards = isHero
    ? (isMobile ? SAKURA_CONFIG.cards.heroMobile : SAKURA_CONFIG.cards.heroDesktop)
    : (isMobile ? SAKURA_CONFIG.cards.smallMobile : SAKURA_CONFIG.cards.smallDesktop);
  const cardSize = isHero ? SAKURA_CONFIG.cards.heroSize : SAKURA_CONFIG.cards.smallSize;
  const perVariant = Math.ceil(totalCards / cardVariants.length);

  // Subtle curved cross-plane card for 3D fullness from every orbit angle
  const cardGeoBase = new THREE.PlaneGeometry(cardSize, cardSize, 2, 1);
  const cp = cardGeoBase.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const px = cp.getX(i);
    cp.setZ(i, -Math.pow(px / (cardSize * 0.5), 2.0) * 0.14);
  }
  cardGeoBase.computeVertexNormals();

  const treePhase = variant * 1.9 + x * 0.15;
  const windUniformsList = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const cCenter = new THREE.Color(SAKURA_CONFIG.palette.center);
  const cDeep = new THREE.Color(SAKURA_CONFIG.palette.deepPink);
  const cMid = new THREE.Color(SAKURA_CONFIG.palette.softPink);
  const cHi = new THREE.Color(SAKURA_CONFIG.palette.highlight);
  const nVec = new THREE.Vector3();

  for (let vIdx = 0; vIdx < cardVariants.length; vIdx++) {
    const tex = cardVariants[vIdx];
    const geo = cardGeoBase.clone();
    const { mat, depthMat, uniforms } = createBlossomMaterial(tex, sunDir, treePhase + vIdx * 0.35);
    windUniformsList.push(uniforms);

    const mesh = new THREE.InstancedMesh(geo, mat, perVariant);
    mesh.customDepthMaterial = depthMat;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const clumpNormals = new Float32Array(perVariant * 3);
    const sunRims = new Float32Array(perVariant);

    for (let i = 0; i < perVariant; i++) {
      // Choose irregular clump anchor around Level 3 twigs (leaves natural sky gaps between limbs!)
      const anchor = clumpAnchors[Math.floor(rand() * clumpAnchors.length)];
      const theta = rand() * TAU;
      const phi = Math.acos(2 * rand() - 1);
      // Shell bias so cards wrap outward with open interior branch glimpses.
      const distNorm = 0.25 + Math.pow(rand(), 0.52) * 0.85;
      const r = distNorm * anchor.radius;

      const ox = Math.sin(phi) * Math.cos(theta) * r * 1.18;
      const oy = Math.cos(phi) * r * 0.68;
      const oz = Math.sin(phi) * Math.sin(theta) * r * 1.1;

      dummy.position.set(anchor.center.x + ox, anchor.center.y + oy, anchor.center.z + oz);
      dummy.rotation.set((rand() - 0.5) * 1.4, rand() * TAU, (rand() - 0.5) * 1.2);
      const s = 0.62 + rand() * 0.68;
      dummy.scale.set(s * (0.9 + rand() * 0.26), s * (0.88 + rand() * 0.24), s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      // Clump outward normal (for soft volumetric shading).
      nVec.set(ox, oy + 0.38, oz).normalize();
      clumpNormals[i * 3] = nVec.x;
      clumpNormals[i * 3 + 1] = nVec.y;
      clumpNormals[i * 3 + 2] = nVec.z;

      // Colour by depth + sun direction: deeper rose (#B8466B/#E98BAA) inside, near-white (#FFF1F4) on sunlit exterior!
      const sunDot = clamp(nVec.dot(sunDir) * 0.5 + 0.5, 0, 1);
      const rim = clamp(distNorm * 0.68 + sunDot * 0.52 - 0.12, 0, 1);
      sunRims[i] = rim;

      if (rim < 0.28) {
        color.copy(cCenter).lerp(cDeep, rim / 0.28);
      } else if (rim < 0.68) {
        color.copy(cDeep).lerp(cMid, (rim - 0.28) / 0.4);
      } else {
        color.copy(cMid).lerp(cHi, (rim - 0.68) / 0.32);
      }
      color.multiplyScalar(0.92 + rand() * 0.16);
      mesh.setColorAt(i, color);
    }

    geo.setAttribute('aClumpNormal', new THREE.InstancedBufferAttribute(clumpNormals, 3));
    geo.setAttribute('aSunRim', new THREE.InstancedBufferAttribute(sunRims, 1));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  }
  cardGeoBase.dispose();

  parent.add(group);
  return {
    group,
    cardCount: perVariant * cardVariants.length,
    update(elapsed) {
      for (let i = 0; i < windUniformsList.length; i++) {
        windUniformsList[i].uTime.value = elapsed;
      }
    }
  };
}

/**
 * Curved cupped 3D falling petal geometry (not a flat square!).
 */
function buildCurvedPetalGeo() {
  const geo = new THREE.PlaneGeometry(0.22, 0.24, 2, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, (x * x + y * y) * 2.8);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Falling sakura petals (460 desktop / 180 phone):
 * tumble, drift with wind, land on grass or float on pond, rest 3-5.5s, fade via scale, and respawn!
 */
export function createFallingPetalSystem(parent, petalTex, random, { isMobile = false, heroPos = new THREE.Vector3(-3.2, 11.5, 1.2) } = {}) {
  const count = isMobile ? SAKURA_CONFIG.fallingPetals.mobileCount : SAKURA_CONFIG.fallingPetals.desktopCount;
  const geo = buildCurvedPetalGeo();
  const mat = new THREE.MeshStandardMaterial({
    map: petalTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.72
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const palette = ['#FFF1F4', '#F6C3D2', '#E98BAA', '#ffdbe8'];
  const col = new THREE.Color();
  const states = [];
  const dummy = new THREE.Object3D();

  const spawn = (p, scatterY = false) => {
    const a = random() * TAU;
    const rad = Math.sqrt(random()) * 11.5;
    p.x = heroPos.x + Math.cos(a) * rad;
    p.z = heroPos.z + Math.sin(a) * rad * 0.92;
    p.y = scatterY ? (1.0 + random() * 14.5) : (heroPos.y - 1.5 + random() * 5.0);
    p.vx = 0.25 + random() * 0.55;
    p.vz = 0.1 + random() * 0.35;
    p.vy = 0.65 + random() * 0.75;
    p.phase = random() * TAU;
    p.spinX = (random() - 0.5) * 3.8;
    p.spinY = (random() - 0.5) * 2.8;
    p.spinZ = (random() - 0.5) * 4.2;
    p.rx = random() * TAU;
    p.ry = random() * TAU;
    p.rz = random() * TAU;
    p.scale = 0.72 + random() * 0.65;
    p.mode = 'falling';
    p.restTimer = 0;
    p.restDuration = SAKURA_CONFIG.fallingPetals.restMin + random() * (SAKURA_CONFIG.fallingPetals.restMax - SAKURA_CONFIG.fallingPetals.restMin);
    p.onWater = false;
  };

  for (let i = 0; i < count; i++) {
    const p = {};
    spawn(p, true);
    states.push(p);
    mesh.setColorAt(i, col.set(palette[Math.floor(random() * palette.length)]));
    dummy.position.set(p.x, p.y, p.z);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  parent.add(mesh);

  return {
    mesh,
    count,
    update(delta, elapsed) {
      for (let i = 0; i < count; i++) {
        const p = states[i];
        if (p.mode === 'falling') {
          p.x += (p.vx + Math.sin(elapsed * 0.8 + p.phase) * 0.65) * delta;
          p.z += (p.vz + Math.cos(elapsed * 0.65 + p.phase) * 0.45) * delta;
          p.y -= p.vy * delta;
          p.rx += p.spinX * delta;
          p.ry += p.spinY * delta;
          p.rz += p.spinZ * delta;

          const ty = terrainHeight(p.x, p.z);
          const inPond = Math.hypot((p.x - 3.2) / 5.7, (p.z + 3.4) / 4.2) < 1.0;
          const landY = inPond ? WATER_Y + 0.025 : ty + 0.05;

          if (p.y <= landY) {
            // Off the edge of the island -> keep drifting down briefly then respawn
            const offEdge = Math.hypot(p.x, p.z) > 20.5;
            if (offEdge) {
              if (p.y < -12) spawn(p, false);
            } else {
              p.y = landY;
              p.mode = 'resting';
              p.onWater = inPond;
              p.rx = -Math.PI / 2 + (inPond ? 0 : (Math.sin(p.phase) * 0.14));
              p.rz = Math.cos(p.phase) * 0.12;
              p.restTimer = 0;
            }
          }
          dummy.scale.setScalar(p.scale);
        } else {
          p.restTimer += delta;
          if (p.onWater) {
            // Float gently across the pond surface!
            p.x += 0.12 * delta;
            p.z += 0.08 * delta;
            p.ry += 0.25 * delta;
            p.y = WATER_Y + 0.025 + Math.sin(elapsed * 1.4 + p.phase) * 0.012;
          }
          const rem = p.restDuration - p.restTimer;
          if (rem <= 0) {
            spawn(p, false);
            dummy.scale.setScalar(p.scale);
          } else if (rem < SAKURA_CONFIG.fallingPetals.fadeDuration) {
            dummy.scale.setScalar(p.scale * (rem / SAKURA_CONFIG.fallingPetals.fadeDuration));
          } else {
            dummy.scale.setScalar(p.scale);
          }
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

/**
 * Scatter fallen sakura petals cleanly across the pagoda roofs and arched timber bridge!
 */
export function scatterPetalsOnLandmarks(parent, petalTex, random, { roofTiers = null, bridgeDef = null } = {}) {
  const geo = buildCurvedPetalGeo();
  const mat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: petalTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.8
    }),
    { key: 'landmark-petals', cloudStrength: 1.0, wetnessScale: 0.38 }
  );

  const matrices = [];
  const colors = [];
  const palette = ['#FFF1F4', '#F6C3D2', '#E98BAA'];
  const dummy = new THREE.Object3D();

  const tiers = roofTiers || [
    { cx: 14.2, cz: -1.8, baseY: terrainHeight(14.2, -1.8) - 0.15, y: 2.85, w: 5.6, h: 1.05, lift: 0.5, scale: 1 },
    { cx: 14.2, cz: -1.8, baseY: terrainHeight(14.2, -1.8) - 0.15, y: 4.75, w: 4.55, h: 0.92, lift: 0.5, scale: 1 },
    { cx: 14.2, cz: -1.8, baseY: terrainHeight(14.2, -1.8) - 0.15, y: 6.35, w: 3.6, h: 0.85, lift: 0.5, scale: 1 }
  ];
  tiers.forEach((t, ti) => {
    const count = ti === 0 ? 64 : ti === 1 ? 42 : 28;
    const sc = t.scale || 1;
    for (let i = 0; i < count; i++) {
      const xn = (random() * 2 - 1) * 0.92;
      const zn = (random() * 2 - 1) * 0.92;
      const cheb = Math.max(Math.abs(xn), Math.abs(zn));
      if (cheb < 0.38) continue;
      const corner = Math.abs(xn) * Math.abs(zn);
      const ry = Math.pow(1 - cheb, 1.38) * t.h + Math.pow(corner, 1.8) * t.lift;
      dummy.position.set(
        t.cx + xn * (t.w * 0.5) * sc,
        t.baseY + (t.y + ry) * sc + 0.05,
        t.cz + zn * (t.w * 0.5) * sc
      );
      dummy.rotation.set(-Math.PI / 2 + (random() - 0.5) * 0.32, random() * TAU, (random() - 0.5) * 0.25);
      dummy.scale.setScalar(0.75 + random() * 0.72);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
      colors.push(new THREE.Color(palette[Math.floor(random() * palette.length)]));
    }
  });

  const bd = bridgeDef || { x: 9.2, z: 5.1, baseY: Math.max(WATER_Y + 0.06, terrainHeight(9.2, 5.1)), rotY: -0.35, L: 5.8, W: 3.1, H: 0.82 };
  const cosR = Math.cos(bd.rotY);
  const sinR = Math.sin(bd.rotY);
  for (let i = 0; i < 48; i++) {
    const t = random();
    const lx = (t - 0.5) * (bd.L - 0.6);
    const lz = (random() - 0.5) * (bd.W - 0.25);
    const ly = 0.36 + Math.sin(t * Math.PI) * bd.H + 0.095;
    const wx = bd.x + lx * cosR + lz * sinR;
    const wz = bd.z - lx * sinR + lz * cosR;
    dummy.position.set(wx, bd.baseY + ly, wz);
    dummy.rotation.set(-Math.PI / 2 + (random() - 0.5) * 0.15, random() * TAU, Math.cos(t * Math.PI) * 0.35);
    dummy.scale.setScalar(0.7 + random() * 0.62);
    dummy.updateMatrix();
    matrices.push(dummy.matrix.clone());
    colors.push(new THREE.Color(palette[Math.floor(random() * palette.length)]));
  }

  const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
  mesh.receiveShadow = true;
  matrices.forEach((m, i) => {
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, colors[i]);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  parent.add(mesh);
  return mesh;
}
