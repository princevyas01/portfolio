import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WATER_Y, clamp, terrainHeight, buildCurvedRoofGeometry, buildTaperedBranch, buildTwistedBladeGeometry } from './geometry.js';
import { seededRandom } from './textures.js';
import { buildSculptedRockGeometry } from './island.js';
import {
  attachAtmosphericShader,
  attachFlickerEmissiveShader,
  attachEmberPitShader,
  attachSwordBladeShader,
  createWindDepthMaterial
} from './shaderEffects.js';

const TAU = Math.PI * 2;

// Measured Torii height H ≈ 6.34 world units -> Spec §2 target ratios:
// Pagoda: 2.2..2.8 H => 14.0..17.7 (we use ~14.6 => 2.30 H)
// Bridge: ~1.4 H => ~8.9
export const BUILDINGS_CONFIG = {
  palette: {
    vermilion: '#B5351F',
    woodDark: '#4A2E1F',
    woodMid: '#6B4630',
    brass: '#C9A24B',
    lanternGlow: '#FFA64D',
    stoneTint: '#8e867e',
    mossTint: '#486628'
  },
  pagoda: {
    pos: [14.2, -1.8],
    scale: 1.54, // Base 9.48 * 1.54 ≈ 14.6 units (2.30 H!)
    shojiEmissiveIntensity: 2.3
  },
  bridge: {
    pos: [9.2, 5.1],
    rotY: -0.35,
    length: 8.9, // ~1.40 H!
    width: 3.1,
    archHeight: 1.25,
    plankCount: 20
  },
  torii: {
    pos: [-13.8, 5.2],
    rotY: 0.92,
    height: 6.34
  },
  lanternGlowIntensity: 3.2
};

function makeRibbedLanternTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  // Brighter warm amber glow at center, richer deep coral-orange near top/bottom rims!
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#c86a28');
  g.addColorStop(0.2, '#f89b42');
  g.addColorStop(0.5, '#ffe4a8');
  g.addColorStop(0.8, '#f89b42');
  g.addColorStop(1.0, '#b85c24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  // Horizontal bamboo ribs
  ctx.strokeStyle = 'rgba(72, 34, 18, 0.55)';
  ctx.lineWidth = 4;
  for (let y = 24; y < 240; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createBuildingAssets() {
  const lanternTex = makeRibbedLanternTexture();
  return {
    lanternTex,
    dispose() {
      lanternTex.dispose();
    }
  };
}

function attachGroundMoss(material, { height = 0.95, strength = 0.55, key = 'moss' } = {}) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPosMoss;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPosMoss = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vObjPosMoss;
        float bHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float bNoise(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(bHash(i), bHash(i+vec2(1,0)), f.x), mix(bHash(i+vec2(0,1)), bHash(i+vec2(1,1)), f.x), f.y);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float _bm = bNoise(vObjPosMoss.xz * 2.2 + vObjPosMoss.y * 1.4);
        // Subtle base wear + mossy patina where masonry/pillars meet soil
        float _baseY = clamp(vObjPosMoss.y, 0.0, 4.0);
        float _mossAmt = (1.0 - smoothstep(0.05, ${height.toFixed(2)} + _bm * 0.45, _baseY)) * ${strength.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.14, 0.03), _mossAmt * (0.5 + 0.5 * _bm));`
      );
  };
  material.customProgramCacheKey = () => `sakura-prop-moss-v1-${key}-${height.toFixed(2)}`;
  return material;
}

function makeWoodMat(pbrWood, color = BUILDINGS_CONFIG.palette.woodMid, rough = 0.86, moss = false) {
  const mat = new THREE.MeshStandardMaterial({
    map: pbrWood.map,
    normalMap: pbrWood.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: pbrWood.roughnessMap,
    color,
    roughness: rough
  });
  if (moss) attachGroundMoss(mat, { height: 0.75, strength: 0.45, key: `wood-${color}` });
  return attachAtmosphericShader(mat, { key: `wood-${color}`, cloudStrength: 1.0, wetnessScale: 0.58 });
}

function makeStoneMat(pbrStone, color = BUILDINGS_CONFIG.palette.stoneTint, rough = 0.88, moss = true) {
  const mat = new THREE.MeshStandardMaterial({
    map: pbrStone.map,
    normalMap: pbrStone.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: pbrStone.roughnessMap,
    color,
    roughness: rough
  });
  if (moss) attachGroundMoss(mat, { height: 1.05, strength: 0.62, key: `stone-${color}` });
  return attachAtmosphericShader(mat, { key: `stone-${color}`, cloudStrength: 1.0, wetnessScale: 0.78 });
}

function makeRoofMat(pbrRoof, color = '#948682') {
  const mat = new THREE.MeshStandardMaterial({
    map: pbrRoof.map,
    normalMap: pbrRoof.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: pbrRoof.roughnessMap,
    color,
    roughness: 0.68,
    metalness: 0.08,
    side: THREE.DoubleSide
  });
  return attachAtmosphericShader(mat, { key: `roof-${color}`, cloudStrength: 1.05, wetnessScale: 0.96, puddles: true });
}

function rBox(w, h, d, r = 0.03) {
  return new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w * 0.35, h * 0.35, d * 0.35));
}

function buildRibbedLanternGeo(radius = 0.22, height = 0.56) {
  const pts = [];
  const segs = 18;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 bottom .. 1 top
    const y = (t - 0.5) * height;
    const body = Math.sin(t * Math.PI);
    const rib = 1.0 + Math.abs(Math.sin(t * Math.PI * 5.0)) * 0.08;
    const r = Math.max(radius * 0.32, radius * (0.35 + Math.pow(body, 0.7) * 0.68) * rib);
    pts.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(pts, 18);
}

/**
 * Handcrafted ribbed paper lantern (chochin) with lacquered end caps and warm glowing center gradient.
 */
export function buildRibbedPaperLantern(lanternTex, { radius = 0.22, height = 0.56, intensity = BUILDINGS_CONFIG.lanternGlowIntensity } = {}) {
  const g = new THREE.Group();
  const bodyGeo = buildRibbedLanternGeo(radius, height);
  const bodyMat = attachFlickerEmissiveShader(
    new THREE.MeshStandardMaterial({
      map: lanternTex,
      emissive: BUILDINGS_CONFIG.palette.lanternGlow,
      emissiveMap: lanternTex,
      emissiveIntensity: intensity,
      roughness: 0.65
    }),
    { key: 'chochin', speed: 4.8, amp: 0.14 }
  );
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  g.add(body);

  const capMat = new THREE.MeshStandardMaterial({ color: '#2b1e1a', roughness: 0.55, metalness: 0.2 });
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.44, radius * 0.48, height * 0.12, 12), capMat);
  topCap.position.y = height * 0.48;
  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.42, radius * 0.36, height * 0.12, 12), capMat);
  botCap.position.y = -height * 0.48;
  g.add(topCap, botCap);

  // Subtle brass tassel ring underneath
  const brass = new THREE.MeshStandardMaterial({ color: BUILDINGS_CONFIG.palette.brass, roughness: 0.32, metalness: 0.8 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.16, radius * 0.035, 6, 12), brass);
  ring.position.y = height * 0.58;
  g.add(ring);

  return g;
}

/**
 * Hanging ribbed paper lanterns suspended cleanly from a sagging catenary rope (rope PBR!).
 */
export function buildCatenaryLanternString(parent, pA, pB, count, sag, pbr, lanternTex, random) {
  const group = new THREE.Group();
  const ropeMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: pbr.rope.map,
      normalMap: pbr.rope.normalMap,
      roughnessMap: pbr.rope.roughnessMap,
      color: '#b0926e',
      roughness: 0.92
    }),
    { key: 'lantern-rope', cloudStrength: 0.9, wetnessScale: 0.35 }
  );
  const woodMat = makeWoodMat(pbr.wood, BUILDINGS_CONFIG.palette.woodDark, 0.88, true);

  // Anchor wooden posts grounded neatly at each end
  [pA, pB].forEach((pt) => {
    const gy = terrainHeight(pt.x, pt.z);
    const h = Math.max(0.5, pt.y - gy + 0.35);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, h, 8), woodMat);
    post.position.set(pt.x, gy + h * 0.5 - 0.1, pt.z);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);
    const cap = new THREE.Mesh(rBox(0.2, 0.08, 0.2, 0.02), woodMat);
    cap.position.set(pt.x, gy + h - 0.1, pt.z);
    group.add(cap);
  });

  // True sagging catenary approximation
  const pts = [];
  const samples = 16;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = new THREE.Vector3().lerpVectors(pA, pB, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const ropeMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.032, 6, false), ropeMat);
  ropeMesh.castShadow = true;
  group.add(ropeMesh);

  const swingers = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 1) / (count + 1);
    const p = curve.getPointAt(t);
    const pivot = new THREE.Group();
    pivot.position.copy(p);
    // Tiny cord stub down to lantern bail
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 4), ropeMat);
    cord.position.y = -0.08;
    pivot.add(cord);

    const lan = buildRibbedPaperLantern(lanternTex, { radius: 0.2 + (i % 2) * 0.03, height: 0.48 + (i % 2) * 0.06, intensity: 3.1 });
    lan.position.y = -0.38;
    pivot.add(lan);
    group.add(pivot);
    swingers.push({ pivot, phase: random() * TAU, speed: 1.15 + random() * 0.55, amp: 0.08 + random() * 0.06 });
  }

  parent.add(group);
  return {
    group,
    update(elapsed) {
      for (let i = 0; i < swingers.length; i++) {
        const s = swingers[i];
        s.pivot.rotation.z = Math.sin(elapsed * s.speed + s.phase) * s.amp;
        s.pivot.rotation.x = Math.cos(elapsed * s.speed * 0.72 + s.phase) * s.amp * 0.55;
      }
    }
  };
}

/**
 * Handcrafted Torii Gate (reference height H ≈ 6.34):
 * inward-leaning round pillars, beveled stone footings with moss, curved upturned kasagi & shimaki,
 * nuki tie beam, braided shimenawa rope + white shide, existing `桜/島` plaque.
 */
export function buildTorii(parent, x, z, rotY, pbr, plaqueTex) {
  const group = new THREE.Group();
  group.position.set(x, terrainHeight(x, z), z);
  group.rotation.y = rotY;

  const vermilion = attachAtmosphericShader(
    attachGroundMoss(
      new THREE.MeshStandardMaterial({
        map: pbr.wood.map,
        normalMap: pbr.wood.normalMap,
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughnessMap: pbr.wood.roughnessMap,
        color: BUILDINGS_CONFIG.palette.vermilion,
        roughness: 0.52,
        metalness: 0.04
      }),
      { height: 1.15, strength: 0.58, key: 'torii-verm' }
    ),
    { key: 'torii-verm-atmo', cloudStrength: 1.0, wetnessScale: 0.72 }
  );
  const darkCap = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: pbr.wood.map,
      normalMap: pbr.wood.normalMap,
      color: '#2c2220',
      roughness: 0.56,
      metalness: 0.08
    }),
    { key: 'torii-cap', cloudStrength: 1.0, wetnessScale: 0.85 }
  );
  const stoneBase = makeStoneMat(pbr.stone, '#68625c', 0.9, true);
  const ropeMat = new THREE.MeshStandardMaterial({
    map: pbr.rope.map,
    normalMap: pbr.rope.normalMap,
    roughnessMap: pbr.rope.roughnessMap,
    color: '#c9b180',
    roughness: 0.92
  });

  [-2.35, 2.35].forEach((px) => {
    const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.88, 12), stoneBase);
    footing.position.set(px, 0.36, 0);
    footing.castShadow = true; footing.receiveShadow = true;
    group.add(footing);
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 8, 16), stoneBase);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.set(px, 0.78, 0);
    group.add(rimRing);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.285, 5.15, 16), vermilion);
    pillar.position.set(px, 2.9, 0);
    pillar.rotation.z = px < 0 ? -0.045 : 0.045;
    pillar.castShadow = true; pillar.receiveShadow = true;
    group.add(pillar);

    // Beveled kusabi wedges & daiwa collars
    const wedge = new THREE.Mesh(rBox(0.72, 0.3, 0.32, 0.03), darkCap);
    wedge.position.set(px, 4.7, 0);
    wedge.castShadow = true;
    group.add(wedge);
    const daiwa = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.24, 14), darkCap);
    daiwa.position.set(px * 0.945, 5.24, 0);
    group.add(daiwa);
  });

  // Straight nuki tie beam + central strut
  const nuki = new THREE.Mesh(rBox(6.35, 0.28, 0.24, 0.03), vermilion);
  nuki.position.set(0, 4.7, 0);
  nuki.castShadow = true; nuki.receiveShadow = true;
  group.add(nuki);

  const shimakiCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.88, 5.78, 0), new THREE.Vector3(-2.1, 5.4, 0),
    new THREE.Vector3(0, 5.32, 0), new THREE.Vector3(2.1, 5.4, 0),
    new THREE.Vector3(3.88, 5.78, 0)
  ]);
  const shimaki = new THREE.Mesh(new THREE.TubeGeometry(shimakiCurve, 32, 0.22, 10, false), vermilion);
  shimaki.castShadow = true; shimaki.receiveShadow = true;
  group.add(shimaki);

  const kasagiCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.04, 6.1, 0), new THREE.Vector3(-2.15, 5.7, 0),
    new THREE.Vector3(0, 5.62, 0), new THREE.Vector3(2.15, 5.7, 0),
    new THREE.Vector3(4.04, 6.1, 0)
  ]);
  const kasagi = new THREE.Mesh(new THREE.TubeGeometry(kasagiCurve, 32, 0.26, 10, false), darkCap);
  kasagi.castShadow = true; kasagi.receiveShadow = true;
  group.add(kasagi);

  [-1, 1].forEach((side) => {
    const cap = new THREE.Mesh(rBox(0.24, 0.44, 0.62, 0.035), darkCap);
    cap.position.set(side * 4.02, 6.1, 0); cap.rotation.z = side * 0.22;
    group.add(cap);
    const tip = new THREE.Mesh(rBox(0.2, 0.34, 0.5, 0.03), vermilion);
    tip.position.set(side * 3.86, 5.78, 0); tip.rotation.z = side * 0.22;
    group.add(tip);
  });

  // Braided shimenawa sacred rope + 4 crisp white shide strips
  const ropeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.15, 4.45, 0.16), new THREE.Vector3(-0.7, 4.18, 0.22),
    new THREE.Vector3(0, 4.12, 0.24), new THREE.Vector3(0.7, 4.18, 0.22),
    new THREE.Vector3(2.15, 4.45, 0.16)
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 20, 0.09, 8, false), ropeMat));
  const shideMat = new THREE.MeshStandardMaterial({ color: '#f6f2eb', roughness: 0.85, side: THREE.DoubleSide });
  [-1.35, -0.45, 0.45, 1.35].forEach((sx) => {
    const sy = 4.12 + Math.abs(sx) * 0.1;
    const sTop = new THREE.Mesh(rBox(0.12, 0.26, 0.025, 0.008), shideMat);
    sTop.position.set(sx, sy - 0.12, 0.26); sTop.rotation.z = 0.22;
    const sBot = new THREE.Mesh(rBox(0.11, 0.24, 0.025, 0.008), shideMat);
    sBot.position.set(sx + 0.05, sy - 0.34, 0.26); sBot.rotation.z = -0.2;
    group.add(sTop, sBot);
  });

  // Beveled framed gakuzuka centre plaque
  const plaqueFrame = new THREE.Mesh(rBox(1.04, 1.34, 0.18, 0.03), darkCap);
  plaqueFrame.position.set(0, 5.1, 0.05);
  plaqueFrame.castShadow = true;
  group.add(plaqueFrame);
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 1.22, 0.2),
    new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.65 })
  );
  plaque.position.set(0, 5.1, 0.06);
  group.add(plaque);

  group.userData.hotspot = 'about';
  group.traverse((c) => { if (c.isMesh) c.userData.hotspot = 'about'; });
  parent.add(group);
  return group;
}

/**
 * Hero 3-Tier Japanese Pagoda scaled to **~14.6 units (2.30 H — Spec §2 target 2.2..2.8 H!)**:
 * Kawara tile PBR curved upturned roofs, exposed under-eave rafters, balconies with balusters,
 * warm glowing shoji paper windows, hanging ribbed corner lanterns, brass finial with rings, mossy stone steps.
 */
export function buildPagoda(parent, x, z, pbr, shojiTex, lanternTex) {
  const group = new THREE.Group();
  const baseY = terrainHeight(x, z) - 0.18;
  group.position.set(x, baseY, z);
  const sc = BUILDINGS_CONFIG.pagoda.scale;
  group.scale.setScalar(sc);

  const roofMat = makeRoofMat(pbr.roof, '#8b7c78');
  const timber = makeWoodMat(pbr.wood, BUILDINGS_CONFIG.palette.woodDark, 0.85, false);
  const vermilion = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: pbr.wood.map,
      normalMap: pbr.wood.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: BUILDINGS_CONFIG.palette.vermilion,
      roughness: 0.56
    }),
    { key: 'pagoda-verm', cloudStrength: 1.0, wetnessScale: 0.65 }
  );
  const shojiMat = attachFlickerEmissiveShader(
    new THREE.MeshStandardMaterial({
      map: shojiTex,
      emissive: BUILDINGS_CONFIG.palette.lanternGlow,
      emissiveMap: shojiTex,
      emissiveIntensity: BUILDINGS_CONFIG.pagoda.shojiEmissiveIntensity,
      roughness: 0.8
    }),
    { key: 'pagoda-shoji', speed: 2.3, amp: 0.1 }
  );
  const stoneMat = makeStoneMat(pbr.stone, '#847c74', 0.9, true);
  const gold = new THREE.MeshStandardMaterial({ color: BUILDINGS_CONFIG.palette.brass, roughness: 0.28, metalness: 0.84 });

  // Stepped mossy beveled stone foundation + entrance stairs
  const plinth = new THREE.Mesh(rBox(5.1, 0.85, 5.1, 0.08), stoneMat);
  plinth.position.set(0, 0.42, 0); plinth.castShadow = true; plinth.receiveShadow = true;
  group.add(plinth);
  const step1 = new THREE.Mesh(rBox(2.0, 0.36, 1.0, 0.05), stoneMat);
  step1.position.set(0, 0.18, 2.85); step1.castShadow = true; step1.receiveShadow = true;
  const step2 = new THREE.Mesh(rBox(1.85, 0.18, 0.62, 0.04), stoneMat);
  step2.position.set(0, 0.09, 3.45); step2.castShadow = true; step2.receiveShadow = true;
  group.add(step1, step2);

  const tiers = [
    { y: 0.85, body: 3.1, h: 2.15, roofW: 5.7, roofH: 1.12, lift: 0.58, lanterns: true },
    { y: 3.32, body: 2.45, h: 1.7, roofW: 4.65, roofH: 0.98, lift: 0.54, lanterns: false },
    { y: 5.26, body: 1.85, h: 1.4, roofW: 3.65, roofH: 0.88, lift: 0.5, lanterns: false }
  ];

  // Collect rafter geometries into a single merged mesh for minimal draw calls!
  const rafterGeos = [];
  const balusterGeos = [];
  const tmpM = new THREE.Matrix4();

  tiers.forEach((t) => {
    const body = new THREE.Mesh(rBox(t.body, t.h, t.body, 0.04), shojiMat);
    body.position.set(0, t.y + t.h / 2, 0);
    body.castShadow = true; body.receiveShadow = true;
    group.add(body);

    const o = t.body / 2 + 0.04;
    [[-o, -o], [o, -o], [-o, o], [o, o]].forEach(([cx, cz]) => {
      const post = new THREE.Mesh(rBox(0.24, t.h + 0.1, 0.24, 0.03), vermilion);
      post.position.set(cx, t.y + t.h / 2, cz);
      post.castShadow = true;
      group.add(post);
    });

    // Balcony deck + top rail + vertical balusters on all 4 sides
    const br = t.body / 2 + 0.44;
    const deck = new THREE.Mesh(rBox(t.body + 0.94, 0.16, t.body + 0.94, 0.03), timber);
    deck.position.set(0, t.y + 0.08, 0); deck.castShadow = true; deck.receiveShadow = true;
    group.add(deck);

    const span = t.body + 0.84;
    [[-br, 0, 0.09, span], [br, 0, 0.09, span], [0, -br, span, 0.09], [0, br, span, 0.09]].forEach(([rx, rz, rw, rd]) => {
      const rail = new THREE.Mesh(rBox(rw, 0.09, rd, 0.02), vermilion);
      rail.position.set(rx, t.y + 0.48, rz);
      rail.castShadow = true;
      group.add(rail);
    });
    const bCount = 5;
    for (let b = 0; b < bCount; b++) {
      const pos = ((b / (bCount - 1)) - 0.5) * (span - 0.25);
      for (const [bx, bz] of [[pos, br], [pos, -br], [br, pos], [-br, pos]]) {
        const bg = new THREE.BoxGeometry(0.06, 0.36, 0.06);
        tmpM.makeTranslation(bx, t.y + 0.29, bz);
        bg.applyMatrix4(tmpM);
        balusterGeos.push(bg);
      }
    }

    // Exposed carved rafters under eaves
    const rCount = 9;
    const rLen = (t.roofW - t.body) * 0.58;
    const rY = t.y + t.h - 0.16;
    for (let i = 0; i < rCount; i++) {
      const u = ((i / (rCount - 1)) - 0.5) * (t.roofW - 0.65);
      for (let side = 0; side < 4; side++) {
        const rg = new THREE.BoxGeometry(0.075, 0.08, rLen);
        tmpM.identity();
        const rotY = side * (Math.PI / 2);
        tmpM.makeRotationY(rotY);
        const offset = new THREE.Vector3(u, rY, t.body * 0.5 + rLen * 0.36).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
        tmpM.setPosition(offset);
        rg.applyMatrix4(tmpM);
        rafterGeos.push(rg);
      }
    }

    // Curved upturned Kawara tile roof
    const roof = new THREE.Mesh(buildCurvedRoofGeometry(t.roofW, t.roofW, t.roofH, t.lift, 14), roofMat);
    roof.position.y = t.y + t.h - 0.14;
    roof.castShadow = true; roof.receiveShadow = true;
    group.add(roof);

    // Subtle ridge cap bars along roof apex
    const apex = new THREE.Mesh(rBox(0.28, 0.16, 0.28, 0.04), timber);
    apex.position.y = t.y + t.h - 0.14 + t.roofH;
    group.add(apex);

    // Hanging ribbed paper lanterns at tier-1 upturned corners
    if (t.lanterns) {
      const cOff = t.roofW * 0.44;
      [[-cOff, -cOff], [cOff, -cOff], [-cOff, cOff], [cOff, cOff]].forEach(([lx, lz]) => {
        const lan = buildRibbedPaperLantern(lanternTex, { radius: 0.14, height: 0.34, intensity: 3.2 });
        lan.position.set(lx, t.y + t.h - 0.06, lz);
        group.add(lan);
      });
    }
  });

  if (rafterGeos.length) {
    const rMesh = new THREE.Mesh(mergeGeometries(rafterGeos, false), timber);
    rafterGeos.forEach((g) => g.dispose());
    rMesh.castShadow = true;
    group.add(rMesh);
  }
  if (balusterGeos.length) {
    const bMesh = new THREE.Mesh(mergeGeometries(balusterGeos, false), vermilion);
    balusterGeos.forEach((g) => g.dispose());
    group.add(bMesh);
  }

  // Ornate brass sorin finial spire with 7 rings + sacred flame orb
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.15, 2.05, 12), gold);
  spire.position.y = 8.42; spire.castShadow = true;
  group.add(spire);
  for (let i = 0; i < 7; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19 - i * 0.014, 0.028, 8, 16), gold);
    ring.rotation.x = Math.PI / 2; ring.position.y = 7.72 + i * 0.19;
    group.add(ring);
  }
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), gold);
  orb.position.y = 9.48;
  group.add(orb);

  // 1 of the max 6 real point lights
  const pLight = new THREE.PointLight(BUILDINGS_CONFIG.palette.lanternGlow, 5.5, 15, 1.5);
  pLight.position.set(0, 2.8, 2.5);
  group.add(pLight);

  group.userData.hotspot = 'skills';
  group.traverse((c) => { if (c.isMesh) c.userData.hotspot = 'skills'; });
  parent.add(group);

  // Return exact world-space roof tiers for accurate petal scattering!
  const worldRoofTiers = tiers.map((t) => ({
    cx: x, cz: z, baseY,
    y: t.y + t.h - 0.14,
    w: t.roofW,
    h: t.roofH,
    lift: t.lift,
    scale: sc
  }));
  return { group, worldRoofTiers };
}

/**
 * Arched Timber Bridge scaled to **~8.9 units (1.40 H — Spec §2 target!)**:
 * true arch, 20 separate beveled planks with subtle colour & angle variation,
 * heavy underside support beams, railing posts with lathe giboshi brass caps, ribbed bridgehead lantern.
 */
export function buildBridge(parent, x, z, rotY, pbr, lanternTex, random) {
  const group = new THREE.Group();
  const baseY = Math.max(WATER_Y + 0.06, terrainHeight(x, z));
  group.position.set(x, baseY, z);
  group.rotation.y = rotY;

  const L = BUILDINGS_CONFIG.bridge.length;
  const W = BUILDINGS_CONFIG.bridge.width;
  const H = BUILDINGS_CONFIG.bridge.archHeight;
  const woodLight = makeWoodMat(pbr.wood, '#b8825a', 0.84, false);
  const woodDark = makeWoodMat(pbr.wood, BUILDINGS_CONFIG.palette.woodDark, 0.88, true);
  const brass = new THREE.MeshStandardMaterial({ color: BUILDINGS_CONFIG.palette.brass, roughness: 0.3, metalness: 0.82 });

  // Underside arched structural beams + cross ties
  [-W * 0.42, 0, W * 0.42].forEach((sz) => {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      pts.push(new THREE.Vector3((t - 0.5) * L, 0.16 + Math.sin(t * Math.PI) * H, sz));
    }
    const beam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.15, 8, false), woodDark);
    beam.castShadow = true; beam.receiveShadow = true;
    group.add(beam);
  });

  // 20 individual beveled planks with subtle per-plank angle & tint jitter!
  const plankCount = BUILDINGS_CONFIG.bridge.plankCount;
  const plankGeo = rBox((L / plankCount) * 0.86, 0.12, W + 0.38, 0.02);
  const plankMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: pbr.wood.map,
      normalMap: pbr.wood.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: pbr.wood.roughnessMap,
      color: '#ffffff',
      roughness: 0.84
    }),
    { key: 'bridge-plank', cloudStrength: 1.0, wetnessScale: 0.86 }
  );
  const planks = new THREE.InstancedMesh(plankGeo, plankMat, plankCount);
  planks.castShadow = true; planks.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const plankTints = ['#9e6b48', '#87573a', '#ad7952', '#754b32'];
  for (let i = 0; i < plankCount; i++) {
    const t = i / (plankCount - 1);
    const px = (t - 0.5) * (L - 0.45);
    const py = 0.36 + Math.sin(t * Math.PI) * H;
    const slope = Math.atan(Math.cos(t * Math.PI) * (H * Math.PI / L));
    dummy.position.set(px, py + (random() - 0.5) * 0.015, (random() - 0.5) * 0.03);
    dummy.rotation.set((random() - 0.5) * 0.02, (random() - 0.5) * 0.025, slope + (random() - 0.5) * 0.025);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    planks.setMatrixAt(i, dummy.matrix);
    col.set(plankTints[Math.floor(random() * plankTints.length)]).multiplyScalar(0.92 + random() * 0.16);
    planks.setColorAt(i, col);
  }
  planks.instanceMatrix.needsUpdate = true;
  if (planks.instanceColor) planks.instanceColor.needsUpdate = true;
  group.add(planks);

  // Sculpted giboshi onion-finial cap via LatheGeometry
  const giboshiPts = [
    new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.12, 0.0),
    new THREE.Vector2(0.12, 0.12), new THREE.Vector2(0.15, 0.2),
    new THREE.Vector2(0.09, 0.3), new THREE.Vector2(0.02, 0.38), new THREE.Vector2(0.0, 0.4)
  ];
  const giboshiGeo = new THREE.LatheGeometry(giboshiPts, 14);

  [-W * 0.52, W * 0.52].forEach((sz) => {
    const railPts = [];
    const midRailPts = [];
    const posts = 7;
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1);
      const px = (t - 0.5) * (L - 0.6);
      const py = 0.36 + Math.sin(t * Math.PI) * H;
      const post = new THREE.Mesh(rBox(0.18, 1.18, 0.18, 0.025), woodDark);
      post.position.set(px, py + 0.54, sz);
      post.castShadow = true; post.receiveShadow = true;
      group.add(post);

      const cap = new THREE.Mesh(giboshiGeo, brass);
      cap.position.set(px, py + 1.12, sz);
      group.add(cap);

      railPts.push(new THREE.Vector3(px, py + 1.04, sz));
      midRailPts.push(new THREE.Vector3(px, py + 0.58, sz));
    }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 24, 0.085, 8, false), woodLight));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(midRailPts), 24, 0.052, 6, false), woodDark));
  });

  // Curved bridgehead lantern pole + ribbed glowing chochin paper lantern
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 3.0, 10), woodDark);
  pole.position.set(L * 0.46, 1.5, W * 0.54); pole.rotation.z = -0.06; pole.castShadow = true;
  group.add(pole);
  const arm = new THREE.Mesh(rBox(0.85, 0.075, 0.075, 0.02), woodDark);
  arm.position.set(L * 0.46 + 0.4, 2.95, W * 0.54);
  group.add(arm);
  const bLantern = buildRibbedPaperLantern(lanternTex, { radius: 0.22, height: 0.52, intensity: 3.3 });
  bLantern.position.set(L * 0.46 + 0.72, 2.55, W * 0.54);
  group.add(bLantern);

  group.userData.hotspot = 'contact';
  group.traverse((c) => { if (c.isMesh) c.userData.hotspot = 'contact'; });
  parent.add(group);
  return { group, bridgeDef: { x, z, baseY, rotY, L, W, H } };
}

/**
 * Mossy stone lantern (toro): carved base, waisted pillar, open hollow fire box (4 corner posts + glowing core),
 * upturned hexagonal curved roof, lotus finial!
 */
export function buildStoneLantern(parent, x, z, pbr, withLight = false) {
  const group = new THREE.Group();
  group.position.set(x, terrainHeight(x, z), z);
  const stone = makeStoneMat(pbr.stone, '#847b72', 0.9, true);

  // Hexagonal stepped base
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.22, 6), stone);
  base1.position.y = 0.11; base1.castShadow = true; base1.receiveShadow = true;
  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.22, 6), stone);
  base2.position.y = 0.32; base2.castShadow = true;
  // Waisted pillar
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.165, 0.72, 10), stone);
  pillar.position.y = 0.78; pillar.castShadow = true;
  // Mid platform
  const chudai = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.16, 6), stone);
  chudai.position.y = 1.22; chudai.castShadow = true;
  group.add(base1, base2, pillar, chudai);

  // Hollow light box frame: 4 corner mullions + warm glowing inner core
  const fireY = 1.54;
  [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(([mx, mz]) => {
    const mullion = new THREE.Mesh(rBox(0.08, 0.46, 0.08, 0.015), stone);
    mullion.position.set(mx, fireY, mz); mullion.castShadow = true;
    group.add(mullion);
  });
  const glow = new THREE.Mesh(
    rBox(0.28, 0.32, 0.28, 0.04),
    attachFlickerEmissiveShader(
      new THREE.MeshStandardMaterial({
        color: '#fff1d2',
        emissive: BUILDINGS_CONFIG.palette.lanternGlow,
        emissiveIntensity: 3.4,
        roughness: 0.45
      }),
      { key: 'toro-glow', speed: 5.4, amp: 0.16, phaseOffset: x * 0.6 + z * 0.8 }
    )
  );
  glow.position.y = fireY;
  group.add(glow);

  // Curved upturned hexagonal kasa roof + lotus finial (hoju)
  const kasaPts = [
    new THREE.Vector2(0.04, 0.38), new THREE.Vector2(0.24, 0.22),
    new THREE.Vector2(0.56, 0.02), new THREE.Vector2(0.62, 0.06),
    new THREE.Vector2(0.56, 0.0), new THREE.Vector2(0.0, 0.0)
  ];
  const roof = new THREE.Mesh(new THREE.LatheGeometry(kasaPts, 6), stone);
  roof.position.y = 1.78; roof.castShadow = true; roof.receiveShadow = true;
  group.add(roof);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), stone);
  finial.scale.set(0.85, 1.35, 0.85); finial.position.y = 2.22;
  group.add(finial);

  if (withLight) {
    const light = new THREE.PointLight(BUILDINGS_CONFIG.palette.lanternGlow, 3.6, 11.0, 1.6);
    light.position.y = fireY;
    group.add(light);
  }
  parent.add(group);
  return group;
}

/**
 * Upgraded Bamboo Grove: segmented stems with raised node rings, varied thickness/lean,
 * instanced leaf cards at upper nodes, individual gentle sway!
 */
export function buildBambooGrove(parent, x, z, random, count = 20, bambooLeafTex) {
  const group = new THREE.Group();
  group.position.set(x, terrainHeight(x, z), z);
  const stems = [];

  const stalkMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({ color: '#5c7c32', roughness: 0.52, metalness: 0.02 }),
    { key: 'bamboo-stalk', cloudStrength: 0.95, wetnessScale: 0.72, windAmp: 0.28, windFreq: 1.05, windHeightBase: 0.0, windHeightSpan: 8.5 }
  );
  const nodeMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({ color: '#8ca052', roughness: 0.62 }),
    { key: 'bamboo-node', cloudStrength: 0.95, wetnessScale: 0.65, windAmp: 0.28, windFreq: 1.05, windHeightBase: 0.0, windHeightSpan: 8.5 }
  );
  const leafMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: bambooLeafTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.82
    }),
    {
      key: 'bamboo-leaf',
      cloudStrength: 0.95,
      wetnessScale: 0.28,
      windAmp: 0.14,
      windFreq: 1.65,
      windHeightBase: -0.7,
      windHeightSpan: 1.5,
      backlightColor: '#b9d464',
      backlightStrength: 0.22
    }
  );
  const leafGeo = new THREE.PlaneGeometry(1.55, 1.55);

  const leafMatrices = [];
  const leafColors = [];
  const dummy = new THREE.Object3D();
  const greens = ['#3F5A24', '#55732A', '#66802F', '#8BA042'];

  const stalkGeosAll = [];
  const nodeGeosAll = [];
  const stemMat4 = new THREE.Matrix4();
  const stemQuat = new THREE.Quaternion();
  const stemEuler = new THREE.Euler();
  const stemPos = new THREE.Vector3();
  const stemScale = new THREE.Vector3(1, 1, 1);

  for (let i = 0; i < count; i++) {
    const angle = random() * TAU;
    const radius = Math.sqrt(random()) * 3.3;
    const height = 5.6 + random() * 4.4;
    const thick = 0.065 + random() * 0.048;

    const sx = Math.cos(angle) * radius;
    const sz = Math.sin(angle) * radius * 0.82;
    const leanX = (random() - 0.5) * 0.14;
    const leanY = random() * TAU;
    const leanZ = (random() - 0.5) * 0.14;
    stemEuler.set(leanX, leanY, leanZ);
    stemQuat.setFromEuler(stemEuler);
    stemPos.set(sx, 0, sz);
    stemMat4.compose(stemPos, stemQuat, stemScale);

    const segs = 6;
    const segH = height / segs;
    for (let s = 0; s < segs; s++) {
      const r0 = thick * (1 - (s / segs) * 0.45);
      const r1 = thick * (1 - ((s + 1) / segs) * 0.45);
      const g = new THREE.CylinderGeometry(r1, r0, segH - 0.02, 7, 1);
      g.translate(0, s * segH + segH * 0.5, 0);
      g.applyMatrix4(stemMat4);
      stalkGeosAll.push(g);
    }

    for (let n = 1; n < segs; n++) {
      const y = n * segH;
      const rNode = thick * (1 - (n / segs) * 0.45) * 1.18;
      const rg = new THREE.TorusGeometry(rNode, thick * 0.22, 5, 8);
      rg.rotateX(Math.PI / 2);
      rg.translate(0, y, 0);
      rg.applyMatrix4(stemMat4);
      nodeGeosAll.push(rg);

      if (n >= 3) {
        const cards = n === segs - 1 ? 3 : 2;
        for (let k = 0; k < cards; k++) {
          const lx = sx + (k % 2 ? 0.52 : -0.52);
          const lz = sz + (random() - 0.5) * 0.35;
          dummy.position.set(lx, y + 0.22, lz);
          dummy.rotation.set(0.2 + (random() - 0.5) * 0.3, random() * TAU, (k % 2 ? -0.45 : 0.45));
          dummy.scale.setScalar(0.75 + random() * 0.55);
          dummy.updateMatrix();
          leafMatrices.push(dummy.matrix.clone());
          leafColors.push(new THREE.Color(greens[Math.floor(random() * greens.length)]));
        }
      }
    }
  }

  // Merge ALL bamboo stalks into ONE draw call & ALL node rings into ONE draw call (from 40 -> 2 draw calls!)
  if (stalkGeosAll.length) {
    const mStalk = new THREE.Mesh(mergeGeometries(stalkGeosAll, false), stalkMat);
    stalkGeosAll.forEach((g) => g.dispose());
    mStalk.castShadow = true; mStalk.receiveShadow = true;
    group.add(mStalk);
  }
  if (nodeGeosAll.length) {
    const mNodes = new THREE.Mesh(mergeGeometries(nodeGeosAll, false), nodeMat);
    nodeGeosAll.forEach((g) => g.dispose());
    group.add(mNodes);
  }
  stems.push({ stemGroup: group, baseZ: 0, phase: random() * TAU, sway: 0.012 });

  if (leafMatrices.length) {
    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, leafMatrices.length);
    leafInst.customDepthMaterial = createWindDepthMaterial(bambooLeafTex, {
      alphaTest: 0.42, windAmp: 0.14, windFreq: 1.65, windHeightBase: -0.7, windHeightSpan: 1.5, key: 'bamboo-leaf'
    });
    leafInst.castShadow = true;
    leafInst.receiveShadow = true;
    leafInst.userData.keepShadow = true;
    leafMatrices.forEach((m, i) => {
      leafInst.setMatrixAt(i, m);
      leafInst.setColorAt(i, leafColors[i]);
    });
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    group.add(leafInst);
  }

  parent.add(group);
  return { group, stems };
}

/**
 * Leaf-card Green Trees (3 distinct botanical silhouettes, merged gnarled bark trunks + branches, ZERO smooth balls!).
 */
export function buildGreenTree(parent, x, z, scale = 1, variant = 0, pbr, leafCardTex) {
  const group = new THREE.Group();
  group.position.set(x, terrainHeight(x, z), z);
  group.scale.setScalar(scale);

  const rand = seededRandom(9200 + Math.round((x * 17 + z * 31) * 10) + variant * 113);
  const barkMat = makeWoodMat(pbr.bark, '#8e7460', 0.92, true);
  const branchGeos = [];
  const anchors = [];

  const vType = variant % 3;
  const trunkH = vType === 1 ? 4.4 : vType === 2 ? 3.0 : 3.5;
  const lean = (rand() - 0.5) * 0.45;
  branchGeos.push(
    buildTaperedBranch(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.22, 0),
        new THREE.Vector3(lean * 0.5, trunkH * 0.5, (rand() - 0.5) * 0.25),
        new THREE.Vector3(lean, trunkH, (rand() - 0.5) * 0.25)
      ]),
      vType === 2 ? 0.38 : 0.32,
      0.11,
      8,
      7
    )
  );

  // Branch silhouettes per variant: 0=rounded maple/zelkova, 1=upright tapered cedar, 2=wide spreading canopy
  const limbs = vType === 0
    ? [[-1.5, 4.0, 0.3], [1.4, 4.1, -0.35], [0.1, 4.9, 0.7], [-0.4, 4.8, -0.9]]
    : vType === 1
      ? [[-0.85, 3.6, 0.4], [0.85, 3.9, -0.3], [0.0, 5.8, 0.0], [-0.6, 4.8, -0.5], [0.6, 4.9, 0.5]]
      : [[-2.1, 3.5, 0.4], [2.2, 3.6, -0.2], [0.0, 4.4, 1.3], [-0.6, 4.2, -1.5]];

  limbs.forEach(([lx, ly, lz]) => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(lean * 0.7, trunkH * 0.65, 0),
      new THREE.Vector3(lx, ly, lz)
    ]);
    branchGeos.push(buildTaperedBranch(c, 0.14, 0.04, 5, 5));
    anchors.push([lx, ly + 0.35, lz, vType === 1 ? 1.1 : vType === 2 ? 1.65 : 1.38]);
  });
  anchors.push([lean, trunkH + (vType === 1 ? 1.85 : 1.25), 0, vType === 1 ? 1.05 : 1.55]);

  const trunkMesh = new THREE.Mesh(mergeGeometries(branchGeos, false), barkMat);
  branchGeos.forEach((g) => g.dispose());
  trunkMesh.castShadow = true; trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  // Lush airy leaf-card canopy (alphaTest 0.46, DoubleSide, varied olive/sage/sun greens)
  const cardCount = vType === 1 ? 120 : 145;
  const cardSize = vType === 1 ? 1.45 : 1.68;
  const leafGeo = new THREE.PlaneGeometry(cardSize, cardSize);
  const leafMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: leafCardTex,
      alphaTest: 0.46,
      side: THREE.DoubleSide,
      roughness: 0.84
    }),
    {
      key: `green-leaf-${vType}`,
      cloudStrength: 0.95,
      wetnessScale: 0.22,
      windAmp: 0.13,
      windFreq: 1.5,
      windHeightBase: -0.8,
      windHeightSpan: 1.6,
      backlightColor: '#bfd468',
      backlightStrength: 0.2
    }
  );
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, cardCount);
  leaves.customDepthMaterial = createWindDepthMaterial(leafCardTex, {
    alphaTest: 0.46, windAmp: 0.13, windFreq: 1.5, windHeightBase: -0.8, windHeightSpan: 1.6, key: `green-leaf-${vType}`
  });
  leaves.castShadow = true; leaves.receiveShadow = true;
  leaves.userData.keepShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const greens = vType === 1
    ? ['#2e4620', '#3F5A24', '#4f6b29', '#66802F']
    : vType === 2
      ? ['#3F5A24', '#5c782d', '#758e39', '#97A84A']
      : ['#3F5A24', '#55732A', '#66802F', '#869d40'];

  for (let i = 0; i < cardCount; i++) {
    const [ax, ay, az, spread] = anchors[i % anchors.length];
    const theta = rand() * TAU;
    const phi = Math.acos(2 * rand() - 1);
    const r = Math.pow(rand(), 0.58) * spread;
    dummy.position.set(ax + Math.sin(phi) * Math.cos(theta) * r, ay + Math.cos(phi) * r * (vType === 1 ? 0.92 : 0.65), az + Math.sin(phi) * Math.sin(theta) * r);
    dummy.rotation.set((rand() - 0.5) * 1.25, rand() * TAU, (rand() - 0.5) * 1.1);
    dummy.scale.setScalar(0.72 + rand() * 0.58);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    col.set(greens[Math.floor(rand() * greens.length)]).multiplyScalar(0.84 + clamp((dummy.position.y - 3.0) / 3.5, 0, 1) * 0.34);
    leaves.setColorAt(i, col);
  }
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  group.add(leaves);

  parent.add(group);
  return group;
}

/**
 * Beveled hanging washi wooden signpost using wood PBR & brass cap + existing strings!
 */
export function buildSignBanner(parent, x, z, rotY, label, kanji, hotspotKey, pbr, signTex, baseY = null) {
  const group = new THREE.Group();
  group.position.set(x, baseY !== null ? baseY : terrainHeight(x, z), z);
  group.rotation.y = rotY;
  const wood = makeWoodMat(pbr.wood, BUILDINGS_CONFIG.palette.woodDark, 0.86, true);
  const brass = new THREE.MeshStandardMaterial({ color: BUILDINGS_CONFIG.palette.brass, roughness: 0.32, metalness: 0.8 });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 2.38, 10), wood);
  post.position.set(0, 1.16, 0); post.castShadow = true; post.receiveShadow = true;
  const arm = new THREE.Mesh(rBox(1.38, 0.1, 0.1, 0.02), wood);
  arm.position.set(0.58, 2.14, 0); arm.castShadow = true;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), brass);
  cap.position.set(0, 2.38, 0);
  group.add(post, arm, cap);

  const bannerPivot = new THREE.Group();
  bannerPivot.position.set(0.66, 2.08, 0);
  const cloth = new THREE.Mesh(
    rBox(1.2, 0.62, 0.036, 0.01),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.82 })
  );
  cloth.position.y = -0.38; cloth.castShadow = true;
  const dowel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.28, 8), wood);
  dowel.rotation.z = Math.PI / 2; dowel.position.y = -0.7;
  bannerPivot.add(cloth, dowel);
  group.add(bannerPivot);

  group.userData.hotspot = hotspotKey;
  group.traverse((c) => { if (c.isMesh) c.userData.hotspot = hotspotKey; });
  parent.add(group);
  return { group, bannerPivot, cloth, phase: x * 0.4 + z * 0.3 };
}

/**
 * Upgraded beveled Ema Certification Kiosk (Kawara tile PBR roof + rafters + beveled plaques + mossy stone base).
 */
export function buildCertificationKiosk(parent, x, z, rotY, pbr) {
  const group = new THREE.Group();
  group.position.set(x, terrainHeight(x, z), z);
  group.rotation.y = rotY;
  const wood = makeWoodMat(pbr.wood, BUILDINGS_CONFIG.palette.woodMid, 0.86, true);
  const woodDark = makeWoodMat(pbr.wood, BUILDINGS_CONFIG.palette.woodDark, 0.88, false);
  const roofMat = makeRoofMat(pbr.roof, '#7c6a64');
  const stone = makeStoneMat(pbr.stone, '#7c746c', 0.9, true);

  const base = new THREE.Mesh(rBox(3.3, 0.28, 1.6, 0.05), stone);
  base.position.set(0, 0.14, 0); base.castShadow = true; base.receiveShadow = true;
  group.add(base);
  [-1.3, 1.3].forEach((px) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 2.65, 10), wood);
    p.position.set(px, 1.4, 0); p.castShadow = true;
    group.add(p);
  });
  const board = new THREE.Mesh(rBox(2.75, 1.35, 0.14, 0.03), woodDark);
  board.position.set(0, 1.55, 0); board.castShadow = true;
  group.add(board);

  const emaColors = ['#e8cda0', '#dbb684', '#edd6b2', '#cfa672'];
  const cordColors = ['#b5351F', '#c9a24b', '#567864', '#b85c78'];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const ex = -0.88 + c * 0.58;
      const ey = 1.78 - r * 0.52;
      const ema = new THREE.Mesh(rBox(0.46, 0.34, 0.05, 0.012), new THREE.MeshStandardMaterial({ color: emaColors[(r * 4 + c) % 4], roughness: 0.82 }));
      ema.position.set(ex, ey, 0.11); ema.rotation.z = c % 2 ? 0.05 : -0.04;
      const cord = new THREE.Mesh(rBox(0.03, 0.16, 0.03, 0.008), new THREE.MeshStandardMaterial({ color: cordColors[(r * 4 + c) % 4], roughness: 0.85 }));
      cord.position.set(ex, ey + 0.22, 0.11);
      group.add(ema, cord);
    }
  }
  const roof = new THREE.Mesh(buildCurvedRoofGeometry(3.9, 2.2, 0.78, 0.3, 10), roofMat);
  roof.position.y = 2.6; roof.castShadow = true; roof.receiveShadow = true;
  group.add(roof);

  group.userData.hotspot = 'certifications';
  group.traverse((c) => { if (c.isMesh) c.userData.hotspot = 'certifications'; });
  parent.add(group);
  return group;
}

/**
 * Upgraded beveled Twisted Blade Courtyard (keeps exact sword silhouette, skull, medallion & 1 real PointLight!).
 */
export function buildSwordCourtyard(parent, x, z, pbr, assets) {
  const group = new THREE.Group();
  group.position.set(x, terrainHeight(x, z), z);
  const rand = seededRandom(2026);

  const courtyardMat = makeStoneMat(pbr.stone, '#cfa284', 0.8, true);
  const courtyard = new THREE.Mesh(rBox(7.2, 0.28, 6.2, 0.06), courtyardMat);
  courtyard.position.set(0, 0.06, 0); courtyard.receiveShadow = true; courtyard.castShadow = true;
  group.add(courtyard);

  const kerbMat = makeStoneMat(pbr.stone, '#766b64', 0.88, true);
  [[7.5, 0.36, 0.3, 0, 0.06, 3.16], [7.5, 0.36, 0.3, 0, 0.06, -3.16], [0.3, 0.36, 6.45, -3.66, 0.06, 0]].forEach(([w, h, d, px, py, pz]) => {
    const k = new THREE.Mesh(rBox(w, h, d, 0.05), kerbMat);
    k.position.set(px, py, pz); k.castShadow = true; k.receiveShadow = true;
    group.add(k);
  });

  const medallion = new THREE.Mesh(
    new THREE.CircleGeometry(1.05, 40),
    new THREE.MeshStandardMaterial({ map: assets.medallion, roughness: 0.78 })
  );
  medallion.rotation.x = -Math.PI / 2; medallion.position.set(-1.65, 0.21, -1.65); medallion.receiveShadow = true;
  group.add(medallion);

  const pitDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.95, 28),
    attachEmberPitShader(
      new THREE.MeshStandardMaterial({
        map: assets.emberPit, emissive: '#ff7028', emissiveMap: assets.emberPit,
        emissiveIntensity: 1.45, transparent: true, roughness: 0.9
      })
    )
  );
  pitDisc.rotation.x = -Math.PI / 2; pitDisc.position.set(0.25, 0.215, -0.15);
  group.add(pitDisc);

  const rockGeo = buildSculptedRockGeometry(3, 0.35, 2);
  const rockMat = makeStoneMat(pbr.cliff, '#6a5d62', 0.86, false);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + (rand() - 0.5) * 0.22;
    const rad = 1.48 + rand() * 0.45;
    const slab = new THREE.Mesh(rockGeo, rockMat);
    slab.position.set(0.25 + Math.cos(a) * rad, 0.28 + rand() * 0.1, -0.15 + Math.sin(a) * rad);
    slab.scale.set(1.1 + rand() * 0.45, 0.62 + rand() * 0.3, 0.9 + rand() * 0.36);
    slab.rotation.set((rand() - 0.5) * 0.6, rand() * TAU, (rand() - 0.5) * 0.5);
    slab.castShadow = true; slab.receiveShadow = true;
    group.add(slab);
  }

  // Smooth sculpted bone skull & ribs
  const boneMat = new THREE.MeshStandardMaterial({ color: '#ddd0c8', roughness: 0.78 });
  const socketMat = new THREE.MeshStandardMaterial({ color: '#261e2a', roughness: 0.95 });
  const skullGrp = new THREE.Group();
  skullGrp.position.set(0.44, 0.54, 0.42); skullGrp.rotation.set(-0.22, 0.55, 0.18);
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 14), boneMat);
  cranium.scale.set(0.95, 0.98, 1.08); cranium.castShadow = true;
  const jaw = new THREE.Mesh(rBox(0.34, 0.22, 0.32, 0.05), boneMat);
  jaw.position.set(0, -0.24, 0.16);
  skullGrp.add(cranium, jaw);
  [-0.12, 0.12].forEach((ex) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), socketMat);
    s.position.set(ex, -0.05, 0.31); s.scale.set(0.95, 1.05, 0.45);
    skullGrp.add(s);
  });
  group.add(skullGrp);
  for (let i = 0; i < 5; i++) {
    const a = 0.8 + i * 0.62;
    const rib = new THREE.Mesh(rBox(0.08, 0.06, 0.72 + (i % 2) * 0.18, 0.02), boneMat);
    rib.position.set(0.2 + Math.cos(a) * 0.62, 0.34, -0.15 + Math.sin(a) * 0.55);
    rib.rotation.set(0.28, a + 0.5, 0.35); rib.castShadow = true;
    group.add(rib);
  }

  const swordHolder = new THREE.Group();
  swordHolder.position.set(0.32, 0.25, -0.18);
  swordHolder.rotation.set(-0.08, 0.25, -0.22);

  const bladeMat = attachSwordBladeShader(
    new THREE.MeshStandardMaterial({
      color: '#cf715f', metalness: 0.84, roughness: 0.22,
      emissive: '#752014', emissiveIntensity: 0.24
    })
  );
  const blade = new THREE.Mesh(buildTwistedBladeGeometry(2.65, 0.21, 0.11, 1.55, 48), bladeMat);
  blade.castShadow = true; swordHolder.add(blade);

  const guardMat = new THREE.MeshStandardMaterial({ color: '#b55b4e', metalness: 0.78, roughness: 0.28 });
  const guardShape = new THREE.Shape();
  guardShape.moveTo(0, 0.22); guardShape.lineTo(0.92, 0.04); guardShape.lineTo(0.32, -0.18);
  guardShape.lineTo(0, -0.1); guardShape.lineTo(-0.32, -0.18); guardShape.lineTo(-0.92, 0.04);
  guardShape.closePath();
  const guardGeo = new THREE.ExtrudeGeometry(guardShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 2 });
  guardGeo.center();
  const guard = new THREE.Mesh(guardGeo, guardMat);
  guard.position.y = 2.64; guard.rotation.x = Math.PI / 2; guard.castShadow = true;
  swordHolder.add(guard);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.15, 0.88, 12), guardMat);
  hilt.position.y = 3.06; hilt.castShadow = true; swordHolder.add(hilt);
  const gold = new THREE.MeshStandardMaterial({ color: BUILDINGS_CONFIG.palette.brass, roughness: 0.28, metalness: 0.86 });
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.125 + i * 0.008, 0.018, 8, 16), gold);
    band.rotation.x = Math.PI / 2; band.position.y = 2.86 + i * 0.2;
    swordHolder.add(band);
  }
  const pommel = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.05, 8, 14), guardMat);
  pommel.position.y = 3.64; pommel.rotation.z = Math.PI / 4; pommel.scale.set(0.85, 1.25, 0.85); pommel.castShadow = true;
  swordHolder.add(pommel);
  group.add(swordHolder);

  const emberLight = new THREE.PointLight('#ff8238', 8.5, 14, 1.45);
  emberLight.position.set(0.45, 1.75, 0.25);
  group.add(emberLight);

  group.userData.hotspot = 'projects';
  group.userData.emberLight = emberLight;
  group.userData.swordHolder = swordHolder;
  group.traverse((child) => { if (child.isMesh) child.userData.hotspot = 'projects'; });
  parent.add(group);
  return group;
}
