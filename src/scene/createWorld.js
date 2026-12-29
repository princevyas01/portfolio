import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Timer } from 'three/addons/misc/Timer.js';
import {
  PIPELINE_CONFIG,
  createRenderer,
  setupLighting,
  loadHdriEnvironment,
  createPipeline,
  resolveInitialToneMapping
} from './pipeline.js';
import { createPbrAssets } from './pbrTextures.js';
import {
  ISLAND_CONFIG,
  createIslandAlphaTextures,
  createTriplanarRockMaterial,
  createMeadowGroundMaterial,
  buildSculptedIsland,
  makeExposedRoots,
  makeSculptedCliffVines,
  buildSculptedRockGeometry,
  makeCliffShelfClusters,
  makeSculptedFloatingRocks,
  makeSteppingStonePath
} from './island.js';
import {
  createFloraTextures,
  buildMeadowFlora,
  makeSculptedFlowerBush
} from './grass.js';
import {
  createSakuraCardVariants,
  createSakuraBarkMaterial,
  buildHeroSakuraTree,
  createFallingPetalSystem,
  scatterPetalsOnLandmarks
} from './sakura.js';
import {
  createWaterTextures,
  buildWaterfall,
  createPondWaterMaterial,
  buildPondDiscGeometry,
  buildStreamRibbonGeometry,
  buildWaterfallSources,
  buildPondBedDetails
} from './water.js';
import {
  syncSharedUniforms,
  sampleWaterWaveHeight,
  attachAtmosphericShader,
  attachCrystalShader,
  createAnimatedFlameMaterial
} from './shaderEffects.js';
import {
  createBuildingAssets,
  buildTorii,
  buildPagoda,
  buildBridge,
  buildCatenaryLanternString,
  buildStoneLantern,
  buildBambooGrove,
  buildGreenTree,
  buildSignBanner,
  buildCertificationKiosk,
  buildSwordCourtyard
} from './buildings.js';
import { buildHeroBalloon, BALLOON_CONFIG } from './balloon.js';
import { buildWildlifeSystem } from './wildlifeSystem.js';
import { buildWeatherSystem, WEATHER_CONFIG } from './weather.js';
import {
  CAMERA_CONFIG,
  getResponsiveCameraPose,
  configureOrbitControls,
  createIdleAutoRotateTracker
} from './cameraRig.js';
import {
  deduplicateStandardMaterials,
  batchDynamicSubtreeMeshes,
  mergeIdenticalInstancedMeshes,
  buildHotspotProxyBoxes,
  pruneShadowCasters,
  mergeStaticMeshesByMaterial,
  createQualityManager
} from './quality.js';
import {
  createBalloonTextures,
  createBalloonMedallionTexture,
  createSignBannerTexture,
  createRockTextures,
  createGroundTextures,
  createCourtyardTextures,
  createBarkTextures,
  createWoodTextures,
  createRoofTileTextures,
  createFoliageClusterTexture,
  createBambooLeafTexture,
  createPetalTexture,
  createMistTexture,
  createSparkTexture,
  createShojiTexture,
  createMedallionTexture,
  createToriiPlaqueTexture,
  createEmberPitTexture,
  seededRandom
} from './textures.js';
import {
  WATER_Y,
  clamp,
  smoothstep,
  fbm,
  mainIslandRadius,
  terrainHeight,
  buildFloatingIsland,
  buildTaperedBranch,
  buildTwistedBladeGeometry,
  buildCurvedRoofGeometry,
  buildGrassBladeGeometry,
  buildBalloonEnvelopeGeometry,
  buildBalloonMedallionGeometry
} from './geometry.js';
import {
  createMountainSilhouetteMaterial,
  createWaterfallMaterial,
  createWaterSurfaceMaterial
} from './shaders.js';
import {
  makeDeer,
  makeFox,
  makeCrane,
  makeDuck,
  makeKoi,
  makeFrog,
  makeRabbit,
  makeSquirrel,
  makeBird,
  makeButterfly
} from './wildlife.js';

const TAU = Math.PI * 2;
const UPPER_CENTER = new THREE.Vector3(-10.2, 9.8, -8.8);
const MINI_CENTER = new THREE.Vector3(24.8, 0.2, -5.2);
// Grand balloon (diameter 44 -> wide above the island) balanced tightly so both balloon & island sit in the hero sweet spot!
const BALLOON_RADIUS = 22.0;
const BALLOON_HEIGHT = 33.0;
const BALLOON_POS = new THREE.Vector3(0.0, 40.5, -4.5);

function upperRadius(angle) {
  return 8.8 + Math.sin(angle * 3 - 0.5) * 1.45 + Math.cos(angle * 5 + 0.6) * 0.7;
}
function upperHeight(lx, lz) {
  const r = Math.hypot(lx, lz);
  const edge = upperRadius(Math.atan2(lz, lx));
  const bump = fbm(lx * 0.2 + 9, lz * 0.2 - 3, 3) * 0.45;
  const spring = 1 - smoothstep(1.2, 3.6, Math.hypot(lx - 5.2, lz - 2.6));
  const lip = smoothstep(0.84, 1.04, r / edge) * 0.5;
  return 0.45 + bump - spring * 0.78 - lip;
}

function miniRadius(angle) {
  return 4.1 + Math.sin(angle * 3 + 1.1) * 0.6 + Math.cos(angle * 4 - 0.4) * 0.35;
}
function miniHeight(lx, lz) {
  return 0.25 + fbm(lx * 0.3 + 4, lz * 0.3 + 7, 2) * 0.3;
}

function mat(color, roughness = 0.85, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
}

function addBox(parent, size, pos, materialOrColor, rot = [0, 0, 0], cast = true) {
  const m = typeof materialOrColor === 'string' || typeof materialOrColor === 'number'
    ? mat(materialOrColor)
    : materialOrColor;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), m);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCyl(parent, rt, rb, h, pos, materialOrColor, radial = 9, cast = true) {
  const m = typeof materialOrColor === 'string' || typeof materialOrColor === 'number'
    ? mat(materialOrColor)
    : materialOrColor;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, radial), m);
  mesh.position.set(...pos);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addLimb(parent, from, to, radius, color, radial = 7) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const dir = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.72, radius, dir.length(), radial), mat(color, 0.9));
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// Helper: populate lush layered alpha-tested foliage cards around cluster anchors.
function buildFoliageCanopy(parent, anchors, texture, cardCount, cardSize, random, tintHexes, options = {}) {
  const geo = new THREE.PlaneGeometry(cardSize, cardSize);
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.82,
    metalness: 0.0,
    emissive: options.emissive || '#000000',
    emissiveIntensity: options.emissiveIntensity || 0
  });
  const mesh = new THREE.InstancedMesh(geo, material, cardCount);
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = false;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < cardCount; i++) {
    const [ax, ay, az, spread] = anchors[i % anchors.length];
    const theta = random() * TAU;
    const phi = Math.acos(2 * random() - 1);
    const r = Math.pow(random(), 0.55) * spread;
    dummy.position.set(
      ax + Math.sin(phi) * Math.cos(theta) * r,
      ay + Math.cos(phi) * r * 0.62,
      az + Math.sin(phi) * Math.sin(theta) * r
    );
    dummy.rotation.set(
      (random() - 0.5) * 1.15,
      random() * TAU,
      (random() - 0.5) * 0.95
    );
    const s = 0.74 + random() * 0.68;
    dummy.scale.set(s * (0.95 + random() * 0.28), s * (0.88 + random() * 0.24), s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    const pick = tintHexes[Math.floor(random() * tintHexes.length)];
    color.set(pick);
    const heightBoost = clamp((dummy.position.y - ay + spread * 0.5) / (spread * 1.3), 0, 1);
    color.multiplyScalar(0.88 + heightBoost * 0.3);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  parent.add(mesh);
  return mesh;
}

// Tactile wooden hanging washi signpost placed right in the 3D world beside each landmark (no game HUD!).
function makeSignBanner(parent, x, z, rotY, label, kanji, hotspotKey, baseY = null) {
  const group = new THREE.Group();
  const y0 = baseY !== null ? baseY : terrainHeight(x, z);
  group.position.set(x, y0, z);
  group.rotation.y = rotY;
  const wood = mat('#5c3d2e', 0.88);
  const brass = mat('#deb260', 0.32, { metalness: 0.78 });

  // Vertical post + short crossarm + brass cap.
  addCyl(group, 0.06, 0.08, 2.35, [0, 1.15, 0], wood, 7);
  addBox(group, [1.35, 0.09, 0.09], [0.58, 2.12, 0], wood);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), brass);
  cap.position.set(0, 2.36, 0);
  group.add(cap);

  // Gently swaying cloth banner pivot!
  const bannerPivot = new THREE.Group();
  bannerPivot.position.set(0.66, 2.08, 0);
  const tex = createSignBannerTexture(label, kanji);
  const cloth = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.6, 0.03),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.8
    })
  );
  cloth.position.y = -0.38;
  cloth.castShadow = true;
  bannerPivot.add(cloth);
  // Bottom wooden dowel & subtle gold tassel.
  const dowel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.26, 6), wood);
  dowel.rotation.z = Math.PI / 2;
  dowel.position.y = -0.68;
  bannerPivot.add(dowel);
  group.add(bannerPivot);

  group.userData.hotspot = hotspotKey;
  group.traverse((c) => { if (c.isMesh) c.userData.hotspot = hotspotKey; });
  parent.add(group);
  return { group, bannerPivot, cloth, phase: x * 0.4 + z * 0.3 };
}

// Grand silk balloon delegator (Phase 8: smooth 20-panel teardrop, fabric sheen, dynamic twisted PBR ropes).
function makeHeroBalloon(parent, pbr, sunDir) {
  return buildHeroBalloon(parent, pbr, sunDir, './media/profile.webp');
}

// Hero sakura tree delegator (keeps exact validate-project.mjs symbol `makeCherryTree`).
function makeCherryTree(parent, x, z, scale = 1, variant = 0, ctx, baseY = null) {
  return buildHeroSakuraTree(parent, x, z, scale, variant, { ...ctx, baseY });
}

function makeLeafTree(parent, x, z, scale = 1, type = 0, assets, baseY = null) {
  const group = new THREE.Group();
  const y0 = baseY !== null ? baseY : terrainHeight(x, z);
  group.position.set(x, y0, z);
  group.scale.setScalar(scale);
  const rand = seededRandom(9200 + Math.round((x * 13 + z * 29) * 10) + type * 17);

  const barkMat = new THREE.MeshStandardMaterial({
    map: assets.bark.map,
    bumpMap: assets.bark.bumpMap,
    bumpScale: 0.09,
    color: '#c9b79f',
    roughness: 0.92
  });

  const tCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.2, 0),
    new THREE.Vector3((type ? -0.18 : 0.18), 1.6, 0.05),
    new THREE.Vector3(0.05, 3.2, -0.05)
  ]);
  const trunk = new THREE.Mesh(buildTaperedBranch(tCurve, 0.34, 0.15, 8, 6), barkMat);
  trunk.castShadow = true;
  group.add(trunk);

  [[[0.0, 2.3, 0.0], [-1.3, 3.5, 0.35]], [[0.0, 2.6, 0.0], [1.3, 3.6, -0.3]], [[0.0, 2.8, 0.0], [0.1, 4.1, 0.6]]].forEach(([a, b]) => {
    const bc = new THREE.CatmullRomCurve3([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
    const bm = new THREE.Mesh(buildTaperedBranch(bc, 0.16, 0.05, 6, 5), barkMat);
    bm.castShadow = true;
    group.add(bm);
  });

  const anchors = [
    [0.0, 4.5, 0.0, 1.85], [-1.3, 3.8, 0.3, 1.45],
    [1.3, 3.9, -0.25, 1.45], [0.1, 4.3, 0.85, 1.35],
    [0.0, 5.2, -0.35, 1.3]
  ];
  const palette = type % 2 === 0
    ? ['#65a842', '#7ec24f', '#518c36', '#98d45c']
    : ['#55993e', '#72b84a', '#447d32', '#8fc956'];
  buildFoliageCanopy(group, anchors, assets.leafCard, 62, 2.45, rand, palette);
  parent.add(group);
  return group;
}

function makeBush(parent, x, z, scale, tex, tint, rand, baseY = null) {
  const group = new THREE.Group();
  const y0 = baseY !== null ? baseY : terrainHeight(x, z);
  group.position.set(x, y0 + 0.35 * scale, z);
  const anchors = [[0, 0.15 * scale, 0, 0.68 * scale], [0.35 * scale, 0.05, 0.25 * scale, 0.55 * scale], [-0.3 * scale, 0.05, -0.2 * scale, 0.52 * scale]];
  buildFoliageCanopy(group, anchors, tex, 16, 1.32 * scale, rand, [tint, '#ffffff']);
  parent.add(group);
  return group;
}

// Hanging mossy cliff vines trailing down off the floating island rim into the misty sky!
function makeCliffVines(parent, random) {
  const vineMat = new THREE.MeshStandardMaterial({ color: '#4d8739', roughness: 0.9, side: THREE.DoubleSide });
  const leafGeo = new THREE.PlaneGeometry(0.45, 0.35);
  const vineCount = 26;
  const leafPositions = [];
  for (let i = 0; i < vineCount; i++) {
    const a = -0.3 + random() * 3.8; // Focus along visible front/sides!
    const r = mainIslandRadius(a) - 0.12;
    const vx = Math.cos(a) * r;
    const vz = Math.sin(a) * r;
    const vy = terrainHeight(vx, vz) - 0.1;
    const len = 2.6 + random() * 4.8;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(vx, vy, vz),
      new THREE.Vector3(vx + (random() - 0.5) * 0.4, vy - len * 0.5, vz + (random() - 0.5) * 0.4),
      new THREE.Vector3(vx + (random() - 0.5) * 0.6, vy - len, vz + (random() - 0.5) * 0.6)
    ]);
    const strand = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.045, 4, false), vineMat);
    parent.add(strand);
    for (let lt = 0.15; lt <= 0.95; lt += 0.22) {
      leafPositions.push(curve.getPointAt(lt));
    }
  }
  const leaves = new THREE.InstancedMesh(leafGeo, vineMat, leafPositions.length);
  const dummy = new THREE.Object3D();
  leafPositions.forEach((p, idx) => {
    dummy.position.copy(p);
    dummy.rotation.set(random() * 0.8, random() * TAU, random() * 0.6);
    dummy.scale.setScalar(0.75 + random() * 0.65);
    dummy.updateMatrix();
    leaves.setMatrixAt(idx, dummy.matrix);
  });
  leaves.instanceMatrix.needsUpdate = true;
  parent.add(leaves);
}

// Pondside cattails / reeds framing the water edge naturally!
function makePondReeds(parent, random) {
  const stalkMat = attachAtmosphericShader(
    mat('#4e8438', 0.85),
    { key: 'pond-reed-stalk', cloudStrength: 0.95, wetnessScale: 0.45, windAmp: 0.14, windFreq: 1.45, windHeightBase: -0.5, windHeightSpan: 1.2, backlightColor: '#c2da6c', backlightStrength: 0.16 }
  );
  const headMat = attachAtmosphericShader(
    mat('#5c3926', 0.92),
    { key: 'pond-reed-head', cloudStrength: 0.95, wetnessScale: 0.35 }
  );
  const clusters = [[-1.6, -1.2], [-2.2, -4.5], [1.4, -7.2], [7.8, -5.6], [8.2, -1.8], [5.8, -0.4], [10.6, 11.4]];
  clusters.forEach(([cx, cz]) => {
    for (let i = 0; i < 6; i++) {
      const rx = cx + (random() - 0.5) * 1.4;
      const rz = cz + (random() - 0.5) * 1.4;
      const h = 1.0 + random() * 0.85;
      const stalk = addCyl(parent, 0.02, 0.036, h, [rx, WATER_Y + h / 2 - 0.1, rz], stalkMat, 5, false);
      stalk.rotation.z = (random() - 0.5) * 0.22;
      if (i % 2 === 0) {
        const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 3, 5), headMat);
        head.position.set(rx, WATER_Y + h - 0.28, rz);
        parent.add(head);
      }
    }
  });
}

// Parabolic multi-layer breaking waterfall delegator (keeps validate-project.mjs symbol `makeWaterfall`).
function makeWaterfall(parent, x, yTop, z, height, width, rotY = 0, tint = '#7db1c8', waterTex = null, opts = {}) {
  return buildWaterfall(parent, x, yTop, z, height, width, rotY, waterTex, { tintHex: tint, ...opts });
}

// SUPER DENSE lush meadow grass (14,500 curved blades!) + wildflowers + fallen pink sakura petals beneath the hero tree!
function makeGrass(parent, random, petalTex) {
  const bladeGeo = buildGrassBladeGeometry(0.46, 0.082);
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.84,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = { value: 0 };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWindTime;');
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float hFactor = clamp(position.y / 0.46, 0.0, 1.0);
       float sway = sin(uWindTime * 1.85 + instanceMatrix[3][0] * 0.24 + instanceMatrix[3][2] * 0.2) * 0.12;
       transformed.x += sway * hFactor * hFactor;
       transformed.z += sway * 0.52 * hFactor * hFactor;`
    );
    grassMat.userData.windShader = shader;
  };
  grassMat.customProgramCacheKey = () => 'sakura-dense-grass-v4';

  const maxCount = 14500;
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, maxCount);
  grassMesh.castShadow = false;
  grassMesh.receiveShadow = false;

  const flowerGeo = new THREE.IcosahedronGeometry(0.072, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 });
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, 680);

  const groundPetalGeo = new THREE.PlaneGeometry(0.24, 0.24);
  const groundPetalMat = new THREE.MeshBasicMaterial({ map: petalTex, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const groundPetals = new THREE.InstancedMesh(groundPetalGeo, groundPetalMat, 420);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const flowerColors = ['#fff6c8', '#ffd8e6', '#ffffff', '#ffd35c', '#e6b8f5', '#ffb3cf'];
  const petalColors = ['#ffc4d8', '#ffa8c8', '#ffe3ee', '#f58ab4'];
  let placed = 0;
  let fPlaced = 0;
  let pPlaced = 0;

  for (let i = 0; i < 24000 && placed < maxCount; i++) {
    const angle = random() * TAU;
    const edgeR = mainIslandRadius(angle) - 0.35;
    const r = Math.sqrt(random()) * edgeR;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const y = terrainHeight(x, z);
    if (y < WATER_Y + 0.1) continue;
    if (Math.hypot(x - 3.8, z - 6.2) < 3.95) continue;
    if (Math.hypot(x - 14.2, z + 1.8) < 3.4) continue;
    if (Math.hypot(x - 8.2, z - 1.2) < 1.2) continue;

    const nearRim = r > edgeR - 2.8 ? 0.22 : 0;
    const hScale = 0.58 + random() * 0.85 + nearRim;
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set((random() - 0.5) * 0.24, random() * TAU, (random() - 0.5) * 0.24);
    dummy.scale.set(0.8 + random() * 0.48, hScale, 0.8 + random() * 0.48);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(placed, dummy.matrix);

    const tone = random();
    color.setHSL(0.235 + tone * 0.075, 0.54 + random() * 0.18, 0.32 + tone * 0.24);
    grassMesh.setColorAt(placed, color);
    placed++;

    if (i % 4 === 0 && fPlaced < 680 && random() > 0.78) {
      dummy.position.set(x, y + 0.2 + random() * 0.16, z);
      dummy.rotation.set(random(), random() * TAU, random());
      dummy.scale.setScalar(0.6 + random() * 0.72);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(fPlaced, dummy.matrix);
      flowerMesh.setColorAt(fPlaced, color.set(flowerColors[Math.floor(random() * flowerColors.length)]));
      fPlaced++;
    }

    // Scattered fallen pink sakura petals carpeting the ground around the cherry blossom tree!
    if (pPlaced < 420 && Math.hypot(x + 3.2, z - 1.2) < 10.5 && random() > 0.82) {
      dummy.position.set(x, y + 0.045, z);
      dummy.rotation.set(-Math.PI / 2 + (random() - 0.5) * 0.2, random() * TAU, 0);
      dummy.scale.setScalar(0.7 + random() * 0.7);
      dummy.updateMatrix();
      groundPetals.setMatrixAt(pPlaced, dummy.matrix);
      groundPetals.setColorAt(pPlaced, color.set(petalColors[Math.floor(random() * petalColors.length)]));
      pPlaced++;
    }
  }

  grassMesh.count = placed;
  flowerMesh.count = fPlaced;
  groundPetals.count = pPlaced;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  flowerMesh.instanceMatrix.needsUpdate = true;
  if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
  groundPetals.instanceMatrix.needsUpdate = true;
  if (groundPetals.instanceColor) groundPetals.instanceColor.needsUpdate = true;
  parent.add(grassMesh, flowerMesh, groundPetals);
  return grassMat;
}

// Rising ember sparks drifting upward from both the Twisted Sword crater and the Campfire!
function makeSparkSystem(parent, centerPos, count, colorHex, sparkTex, random, spread = 1.4, rise = 4.2) {
  const geo = new THREE.PlaneGeometry(0.18, 0.18);
  const material = new THREE.MeshBasicMaterial({
    map: sparkTex,
    color: colorHex,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const mesh = new THREE.InstancedMesh(geo, material, count);
  const data = [];
  for (let i = 0; i < count; i++) {
    data.push({
      ox: (random() - 0.5) * spread,
      oz: (random() - 0.5) * spread,
      speed: 0.45 + random() * 0.75,
      phase: random(),
      wobble: 0.25 + random() * 0.45,
      size: 0.55 + random() * 0.95
    });
  }
  parent.add(mesh);
  return { mesh, data, centerPos: centerPos.clone(), rise };
}

function makeFlagstonePath(parent, waypoints, assets, random) {
  const stoneGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.16, 7);
  const stoneMat = new THREE.MeshStandardMaterial({
    map: assets.courtyard.map,
    bumpMap: assets.courtyard.bumpMap,
    bumpScale: 0.06,
    color: '#cca688',
    roughness: 0.88
  });
  const curve = new THREE.CatmullRomCurve3(waypoints.map(([x, z]) => new THREE.Vector3(x, terrainHeight(x, z), z)));
  const count = Math.max(4, Math.floor(curve.getLength() / 1.15));
  for (let i = 0; i <= count; i++) {
    const p = curve.getPointAt(i / count);
    const slab = new THREE.Mesh(stoneGeo, stoneMat);
    slab.position.set(p.x + (random() - 0.5) * 0.25, terrainHeight(p.x, p.z) + 0.02, p.z + (random() - 0.5) * 0.25);
    slab.scale.set(0.85 + random() * 0.45, 1, 0.7 + random() * 0.42);
    slab.rotation.y = random() * TAU;
    slab.receiveShadow = true;
    slab.castShadow = true;
    parent.add(slab);
  }
}

// Thin delegator wrappers preserving exact `validate-project.mjs` feature names.
function makeBambooGrove(parent, x, z, random, count = 20, assets) {
  return buildBambooGrove(parent, x, z, random, count, assets.bambooCard);
}
function makeSword(parent, x, z, pbr, assets) {
  return buildSwordCourtyard(parent, x, z, pbr, assets);
}
function makeBridge(parent, x, z, rotY, pbr, lanternTex, random) {
  return buildBridge(parent, x, z, rotY, pbr, lanternTex, random);
}
function makeTorii(parent, x, z, rotY, pbr, plaqueTex) {
  return buildTorii(parent, x, z, rotY, pbr, plaqueTex);
}
function makePagoda(parent, x, z, pbr, shojiTex, lanternTex) {
  return buildPagoda(parent, x, z, pbr, shojiTex, lanternTex);
}

function makeStylizedSkull(parent, pos) {
  const group = new THREE.Group();
  group.position.set(...pos);
  group.rotation.set(-0.22, 0.55, 0.18);
  const boneMat = mat('#e5d7d2', 0.8, { flatShading: true });
  const socketMat = mat('#2a2033', 0.95);
  const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), boneMat);
  cranium.scale.set(0.95, 0.98, 1.08); cranium.castShadow = true; group.add(cranium);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.32), boneMat);
  jaw.position.set(0, -0.24, 0.16); group.add(jaw);
  [-0.125, 0.125].forEach((ex) => {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.088, 6, 5), socketMat);
    socket.position.set(ex, -0.05, 0.31); socket.scale.set(0.95, 1.05, 0.45); group.add(socket);
  });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 3), socketMat);
  nose.position.set(0, -0.15, 0.34); group.add(nose);
  parent.add(group);
  return group;
}

function makeCampfire(parent, x, z) {
  const group = new THREE.Group();
  const baseY = terrainHeight(x, z);
  group.position.set(x, baseY, z);
  const logMat = mat('#4a3222', 0.92);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const log = addCyl(group, 0.09, 0.11, 1.15, [Math.cos(a) * 0.24, 0.14, Math.sin(a) * 0.24], logMat, 6);
    log.rotation.z = Math.PI / 2 - 0.35; log.rotation.y = a;
  }
  // Wooden cooking tripod & hanging cast-iron kettle!
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.3;
    addLimb(group, [Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95], [0, 1.95, 0], 0.045, '#593c28', 6);
  }
  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), mat('#5d473d', 0.45, { metalness: 0.72 }));
  kettle.position.y = 1.24; group.add(kettle);

  const stoneMat = mat('#52484a', 0.92, { flatShading: true });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), stoneMat);
    st.position.set(Math.cos(a) * 0.7, 0.08, Math.sin(a) * 0.7);
    st.scale.set(1.2, 0.7, 1.0); group.add(st);
  }
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.38, 1.0, 12, 6, true),
    createAnimatedFlameMaterial({ inner: false })
  );
  flameOuter.position.y = 0.52;
  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.72, 10, 5, true),
    createAnimatedFlameMaterial({ inner: true })
  );
  flameInner.position.y = 0.4;
  group.add(flameOuter, flameInner);

  const fireLight = new THREE.PointLight('#FFA64D', 9.0, 16, 1.5);
  fireLight.position.y = 1.4;
  group.add(fireLight);

  parent.add(group);
  return { group, flameOuter, flameInner, fireLight, worldPos: new THREE.Vector3(x, baseY + 0.6, z) };
}

function makeCertificationKiosk(parent, x, z, rotY, assets) {
  const group = new THREE.Group();
  group.position.set(x, terrainHeight(x, z), z);
  group.rotation.y = rotY;
  const wood = mat('#6e4b38', 0.88);
  const roofMat = new THREE.MeshStandardMaterial({ map: assets.roofTile.map, bumpMap: assets.roofTile.bumpMap, bumpScale: 0.08, color: '#6e5248', roughness: 0.82, side: THREE.DoubleSide });
  addBox(group, [3.2, 0.25, 1.5], [0, 0.12, 0], mat('#6b635e', 0.92));
  [-1.3, 1.3].forEach((px) => addCyl(group, 0.09, 0.11, 2.6, [px, 1.4, 0], wood, 8));
  addBox(group, [2.75, 1.35, 0.12], [0, 1.55, 0], mat('#4b3528', 0.9));
  const emaColors = ['#f0d6a8', '#e3c08d', '#f5e0c0', '#d8b27c'];
  const cordColors = ['#d94c5b', '#e6a856', '#729e8a', '#c96f8f'];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const ex = -0.88 + c * 0.58;
      const ey = 1.78 - r * 0.52;
      addBox(group, [0.46, 0.34, 0.05], [ex, ey, 0.11], emaColors[(r * 4 + c) % emaColors.length], [0, 0, (c % 2 ? 0.05 : -0.04)]);
      addBox(group, [0.03, 0.16, 0.03], [ex, ey + 0.22, 0.11], cordColors[(r * 4 + c) % cordColors.length]);
    }
  }
  const roof = new THREE.Mesh(buildCurvedRoofGeometry(3.8, 2.1, 0.72, 0.26, 8), roofMat);
  roof.position.y = 2.6; roof.castShadow = true; group.add(roof);

  group.userData.hotspot = 'certifications';
  group.traverse((c) => { if (c.isMesh) c.userData.hotspot = 'certifications'; });
  parent.add(group);
  return group;
}

function makeLantern(parent, x, z, withLight = false) {
  const group = new THREE.Group();
  group.position.set(x, terrainHeight(x, z), z);
  const stone = mat('#7a726a', 0.92, { flatShading: true });
  addCyl(group, 0.2, 0.32, 0.65, [0, 0.32, 0], stone, 6);
  addCyl(group, 0.12, 0.14, 0.7, [0, 0.92, 0], stone, 6);
  addBox(group, [0.56, 0.52, 0.56], [0, 1.48, 0], stone);
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.32, 0.62),
    new THREE.MeshStandardMaterial({ color: '#fff2d6', emissive: '#FFA64D', emissiveIntensity: 3.6, roughness: 0.5 })
  );
  glow.position.y = 1.48; group.add(glow);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.36, 4), stone);
  cap.position.y = 1.9; cap.rotation.y = Math.PI / 4; group.add(cap);
  // Keep total real point lights <= 6 (Spec §1C); remaining lanterns glow via HDR emissive.
  if (withLight) {
    const light = new THREE.PointLight('#FFA64D', 3.4, 10.0, 1.65);
    light.position.y = 1.55; group.add(light);
  }
  parent.add(group);
  return group;
}

function makeLilyPad(parent, x, z, radius = 0.62, color = '#4c8f4f', flower = '#ffdce8') {
  const group = new THREE.Group();
  group.position.set(x, WATER_Y + 0.03, z);
  group.userData.baseY = group.position.y;
  group.rotation.y = (x * 1.7 + z * 0.8) % TAU;
  const leaf = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 24, 0.25, TAU - 0.5),
    attachAtmosphericShader(
      new THREE.MeshStandardMaterial({ color, roughness: 0.42, side: THREE.DoubleSide }),
      { key: `lily-pad-${color}`, cloudStrength: 0.95, wetnessScale: 0.85 }
    )
  );
  leaf.rotation.x = -Math.PI / 2; group.add(leaf);
  if (flower) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 5), mat('#e3ba56', 0.7));
    c.position.set(radius * 0.14, 0.06, -radius * 0.08); group.add(c);
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), mat(flower, 0.72));
      const a = (i / 5) * TAU;
      p.position.set(radius * 0.14 + Math.cos(a) * 0.11, 0.07, -radius * 0.08 + Math.sin(a) * 0.11);
      p.scale.set(0.75, 0.3, 1.25); p.rotation.y = -a; group.add(p);
    }
  }
  parent.add(group);
  return group;
}


function makeSakuraPetals(parent, random, petalTex) {
  const count = 240;
  const geo = new THREE.PlaneGeometry(0.26, 0.26);
  const material = new THREE.MeshBasicMaterial({ map: petalTex, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, material, count);
  const data = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const colors = ['#ffc8dc', '#ff9ec2', '#ffeef4', '#f788b5'];
  for (let i = 0; i < count; i++) {
    const startX = (random() - 0.5) * 46;
    const startY = 2 + random() * 24;
    const startZ = (random() - 0.5) * 34;
    data.push({ x: startX, y: startY, z: startZ, speed: 0.65 + random() * 0.95, drift: 0.65 + random() * 0.9, phase: random() * TAU, spin: (random() - 0.5) * 2.4 });
    dummy.position.set(startX, startY, startZ); dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.set(colors[Math.floor(random() * colors.length)]));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  parent.add(mesh);
  return { mesh, data };
}

function makeRainSystem(scene, random) {
  const count = 780;
  const positions = new Float32Array(count * 6);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = (random() - 0.5) * 140;
    const y = -26 + random() * 136;
    const z = (random() - 0.5) * 105;
    const len = 2.1 + random() * 1.8;
    positions[i * 6] = x; positions[i * 6 + 1] = y; positions[i * 6 + 2] = z;
    positions[i * 6 + 3] = x + 0.18; positions[i * 6 + 4] = y - len; positions[i * 6 + 5] = z;
    speeds[i] = 26 + random() * 14;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#e6f0f7', transparent: true, opacity: 0.28, depthWrite: false }));
  scene.add(lines);
  return { lines, geo, speeds, count };
}

function makeCrystalCluster(parent, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const cMat = attachCrystalShader(
    new THREE.MeshStandardMaterial({ color: '#c89cff', emissive: '#9452f2', emissiveIntensity: 0.78, roughness: 0.16, metalness: 0.22, flatShading: true })
  );
  for (let i = 0; i < 5; i++) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.2 + i * 0.04, 1.15 + (i % 2) * 0.45, 5), cMat);
    shard.position.set((i - 2) * 0.24, 0, (i % 2) * 0.16);
    shard.rotation.z = Math.PI * 0.56 + (i - 2) * 0.14;
    shard.rotation.x = 0.2;
    group.add(shard);
  }
  parent.add(group);
  return group;
}

function makeFloatingRocks(parent, rockMat, random) {
  const rocks = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + random() * 0.4;
    const r = 13 + random() * 15;
    const y = -8 - random() * 11;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 + random() * 1.15, 0), rockMat);
    m.position.set(Math.cos(a) * r, y, Math.sin(a) * r * 0.8);
    m.scale.set(1.1 + random() * 0.6, 0.7 + random() * 0.9, 1.0 + random() * 0.4);
    m.rotation.set(random() * TAU, random() * TAU, random() * TAU);
    m.castShadow = true; parent.add(m);
    rocks.push({ mesh: m, baseY: y, phase: random() * TAU, amp: 0.28 + random() * 0.3 });
  }
  return rocks;
}

// Handcrafted camera poses:
// - `arrival`: gentle sweep in from mid-distance straight to the sweet-spot hero view!
// - `home`: frames BOTH the grand "PRINCE VYAS + portrait" balloon AND the detailed floating pink sakura island closely!
// Camera poses managed by src/scene/cameraRig.js (FOV 33° telephoto framing for 16:9 & 390×844 margins!)
const CAMERA_PRESETS = CAMERA_CONFIG.presets;
const responsivePreset = getResponsiveCameraPose;

const HOTSPOT_LABELS = {
  intro: 'Prince Vyas · Sky Balloon',
  about: 'About · Torii Gate',
  projects: 'Projects · Full Case Studies',
  experience: 'Journey · Waterfalls & Pond',
  skills: 'Toolkit · Pagoda',
  certifications: 'Milestones · 10 Credentials',
  contact: 'Contact · Timber Bridge'
};

export function createWorld({ onSelect, onBeforeArrive, onBackgroundClick }) {
  const canvas = document.getElementById('world');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(WEATHER_CONFIG.clouds.horizonColor);
  scene.fog = new THREE.FogExp2(WEATHER_CONFIG.clouds.horizonColor, 0.0014);

  const isMobile = window.innerWidth < 700;
  // Shared LoadingManager tracking asset readiness in the background (no blocking overlay)
  const manager = new THREE.LoadingManager();
  let loadProgress = 0;
  let assetsReady = false;
  const finishLoading = () => {
    if (assetsReady) return;
    assetsReady = true;
    loadProgress = 100;
  };
  manager.onProgress = (_url, loaded, total) => {
    loadProgress = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 100;
  };
  manager.onLoad = finishLoading;
  manager.onError = (url) => console.warn('Asset load warning:', url);
  // Safety fallback so quality sampling starts even if an optional asset stalls
  const loadFallbackTimer = window.setTimeout(finishLoading, 10000);

  const startPose = responsivePreset('arrival');
  const camera = new THREE.PerspectiveCamera(startPose.fov, window.innerWidth / window.innerHeight, 0.2, 1100);
  camera.position.copy(startPose.pos);

  const renderer = createRenderer(canvas, { isMobile });
  const hdri = loadHdriEnvironment(scene, renderer, { manager });
  const pipeline = createPipeline(renderer, scene, camera, {
    isMobile,
    initialToneMapping: resolveInitialToneMapping()
  });

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(startPose.target);
  configureOrbitControls(controls);

  // Golden-hour sun matching HDR sky + cool opposite fill (no ambient/hemisphere lights — HDR sky provides IBL).
  const { sun, fill, sunDir } = setupLighting(scene, { isMobile });
  syncSharedUniforms({ elapsed: 0, sunDir });

  const random = seededRandom(20261222);

  const assets = {
    balloon: createBalloonTextures(),
    balloonPlaque: createBalloonMedallionTexture('./media/profile.webp'),
    rock: createRockTextures(),
    ground: createGroundTextures(),
    courtyard: createCourtyardTextures(),
    bark: createBarkTextures(),
    wood: createWoodTextures(),
    roofTile: createRoofTileTextures('#9e3c3c'),
    sakuraCard: createFoliageClusterTexture({
      seed: 101,
      palette: ['#e06f99', '#f292b8', '#ffb5d1', '#ffd6e6', '#fff2f7'],
      leafCount: 84, blossom: true
    }),
    leafCard: createFoliageClusterTexture({
      seed: 202,
      palette: ['#2e5c28', '#447f35', '#62a240', '#86c052', '#aad964'],
      leafCount: 72, blossom: false
    }),
    bushYellowCard: createFoliageClusterTexture({
      seed: 303,
      palette: ['#8a6b20', '#b5922e', '#d6b640', '#eed55e', '#fff098'],
      leafCount: 56, blossom: true
    }),
    bushWhiteCard: createFoliageClusterTexture({
      seed: 404,
      palette: ['#9aa6aa', '#c6d1d4', '#e4ecef', '#f5f9fa', '#ffffff'],
      leafCount: 56, blossom: true
    }),
    bushPinkCard: createFoliageClusterTexture({
      seed: 505,
      palette: ['#d66b96', '#eb90b5', '#ffb8d4', '#ffd8e8', '#fff2f7'],
      leafCount: 56, blossom: true
    }),
    bambooCard: createBambooLeafTexture(),
    petal: createPetalTexture(),
    mist: createMistTexture(),
    spark: createSparkTexture(),
    shoji: createShojiTexture(),
    medallion: createMedallionTexture(),
    toriiPlaque: createToriiPlaqueTexture(),
    emberPit: createEmberPitTexture()
  };

  const pbr = createPbrAssets(manager);
  const islandAlpha = createIslandAlphaTextures();

  // Exact waterfall top positions fed into triplanar cliff shader for wet darkened streaks beside every fall!
  const waterfallSources = [
    { x: -1.6, yTop: UPPER_CENTER.y + 0.15, z: -5.2 },
    { x: 10.05, yTop: WATER_Y - 0.01, z: 14.55 },
    { x: -18.2, yTop: 0.35, z: 8.6 },
    { x: MINI_CENTER.x - 1.2, yTop: MINI_CENTER.y + 0.2, z: MINI_CENTER.z + 3.2 },
    { x: 6.2, yTop: 3.8, z: -7.2 }
  ];

  const groundMat = createMeadowGroundMaterial(pbr.ground);
  const rockMat = createTriplanarRockMaterial(pbr.cliff, pbr.ground, waterfallSources, { isFloating: false });
  const floatingRockMat = createTriplanarRockMaterial(pbr.cliff, pbr.ground, [], { isFloating: true });

  // Old grey triangle ConeGeometry mountains deleted — replaced by sea of clouds + hazy ridges in buildWeatherSystem!
  const world = new THREE.Group();
  scene.add(world);

  const mainIsland = buildSculptedIsland({
    radiusFn: mainIslandRadius, heightFn: terrainHeight,
    ...ISLAND_CONFIG.mainSubdiv,
    groundMaterial: groundMat, rockMaterial: rockMat,
    grassLipCard: islandAlpha.grassLipCard, lipTuftCount: ISLAND_CONFIG.lipTufts.mainCount,
    seedOffset: 0.0, keelOffsetX: -1.8, keelOffsetZ: -0.6, isMain: true
  });
  world.add(mainIsland.group);
  const islandBounds = new THREE.Box3().setFromObject(mainIsland.group);
  const islandDiameter = islandBounds.getSize(new THREE.Vector3()).x;
  pipeline.setAoRadiusFromDiameter(islandDiameter);

  const upperIsland = buildSculptedIsland({
    radiusFn: upperRadius, heightFn: upperHeight,
    ...ISLAND_CONFIG.upperSubdiv,
    groundMaterial: groundMat, rockMaterial: rockMat,
    grassLipCard: islandAlpha.grassLipCard, lipTuftCount: ISLAND_CONFIG.lipTufts.upperCount,
    seedOffset: 7.4, keelOffsetX: -0.8, keelOffsetZ: -0.5, isMain: false
  });
  upperIsland.group.position.copy(UPPER_CENTER);
  world.add(upperIsland.group);

  const miniIsland = buildSculptedIsland({
    radiusFn: miniRadius, heightFn: miniHeight,
    ...ISLAND_CONFIG.miniSubdiv,
    groundMaterial: groundMat, rockMaterial: rockMat,
    grassLipCard: islandAlpha.grassLipCard, lipTuftCount: ISLAND_CONFIG.lipTufts.miniCount,
    seedOffset: 19.2, keelOffsetX: 0.3, keelOffsetZ: 0.2, isMain: false
  });
  miniIsland.group.position.copy(MINI_CENTER);
  world.add(miniIsland.group);

  // Exposed curling roots emerging out of the soil layer beneath cliff edges.
  makeExposedRoots(world, mainIslandRadius, terrainHeight, pbr.bark, { count: ISLAND_CONFIG.roots.mainCount, seed: 404 });
  makeExposedRoots(world, upperRadius, upperHeight, pbr.bark, { count: ISLAND_CONFIG.roots.upperCount, seed: 511, offset: UPPER_CENTER });

  // Craggy subdivided cliff ledges topped with real fern & moss rosettes (smooth green balls deleted!).
  makeCliffShelfClusters(world, floatingRockMat, islandAlpha.fernCard, islandAlpha.grassLipCard);

  // Clustered swaying hanging vines with instanced botanical leaf cards.
  const cliffVines = makeSculptedCliffVines(world, random, islandAlpha.vineLeafCard);

  // 5 distinct sculpted floating rock archetypes + orbiting pebbles + bobbing (D*0.008, 5..9s).
  const floatingRocks = makeSculptedFloatingRocks(world, floatingRockMat, random, islandDiameter);
  makeCrystalCluster(world, -9.2, -7.8, 12.6);

  // Grand fabric Hot-Air Balloon (<= 0.7 D width, 20 quilted panels, dynamic PBR ropes!)
  const heroBalloon = makeHeroBalloon(world, pbr, sunDir);

  // Pond & outflow stream: subdivided Gerstner waves, Fresnel + golden sun glints, plunge foam, caustics, rain & koi wakes!
  const waterTex = createWaterTextures();
  const waterMat = createPondWaterMaterial(waterTex, { isStream: false, isXYPlane: true });
  const streamMat = createPondWaterMaterial(waterTex, { isStream: true, isXYPlane: true });
  const pond = new THREE.Mesh(buildPondDiscGeometry(64, 24), waterMat);
  pond.rotation.x = -Math.PI / 2; pond.scale.set(6.0, 4.5, 1); pond.position.set(3.2, WATER_Y, -3.4);
  pond.userData.hotspot = 'experience'; world.add(pond);
  // Build river ribbon in XY (y = -z) with clean 0..1 UVs so rotation.x = -Math.PI / 2
  // keeps pond/stream normals and ripples aligned, stopping strictly inside the cliff rim.
  const zSteps = 32;
  const zStart = -2.0;
  const zEnd = 14.38;
  const sPos = [];
  const sUvs = [];
  const sIdx = [];
  for (let i = 0; i <= zSteps; i++) {
    const v = i / zSteps;
    const z = zStart + v * (zEnd - zStart);
    const st = clamp((z + 0.8) / 14.5, 0, 1);
    const cx = 5.4 + st * 5.8 + Math.sin(st * Math.PI * 1.4) * 1.3;
    // Align mouth seamlessly with waterfall crest centered at (10.05, 14.58)
    const mouthBlend = smoothstep(10.5, 14.38, z);
    const alignedX = cx * (1 - mouthBlend) + 10.05 * mouthBlend;
    const halfW = v < 0.14 ? 2.25 : 1.85 - mouthBlend * 0.25;
    sPos.push(alignedX - halfW, -z, 0, alignedX + halfW, -z, 0);
    sUvs.push(0, v, 1, v);
  }
  for (let i = 0; i < zSteps; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    sIdx.push(a, c, b, b, c, d);
  }
  const streamGeo = new THREE.BufferGeometry();
  streamGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  streamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUvs, 2));
  streamGeo.setIndex(sIdx);
  streamGeo.computeVertexNormals();
  const stream = new THREE.Mesh(streamGeo, streamMat);
  stream.rotation.x = -Math.PI / 2;
  stream.position.y = WATER_Y - 0.01;
  stream.userData.hotspot = 'experience';
  world.add(stream);
  buildPondBedDetails(world, random);
  buildWaterfallSources(world, waterMat, floatingRockMat, UPPER_CENTER, MINI_CENTER, random, pbr.cliff);
  makePondReeds(world, random);
  // Wet darkened glistening stones ringing the pond shoreline (with waterline caustics & cloud shadows!)
  const wetRimMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: pbr.cliff.map,
      normalMap: pbr.cliff.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: pbr.cliff.roughnessMap,
      color: '#524840',
      roughness: 0.2,
      metalness: 0.06
    }),
    { key: 'wet-rim', cloudStrength: 1.0, wetnessScale: 0.96, causticsNearWater: true, waterY: WATER_Y }
  );
  const boulderGeos = [0, 2, 4].map((v) => buildSculptedRockGeometry(v, 0.65, 2));
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU + random() * 0.16;
    // Leave clean mouth gap for the outflow stream SE edge!
    if (a > 0.72 && a < 1.38) continue;
    const rx = 3.2 + Math.cos(a) * 5.95;
    const rz = -3.4 + Math.sin(a) * 4.45;
    const stone = new THREE.Mesh(boulderGeos[i % boulderGeos.length], wetRimMat);
    stone.position.set(rx, WATER_Y + 0.08 + random() * 0.08, rz);
    const sc = 0.75 + random() * 0.52;
    stone.scale.set(sc * (1.15 + random() * 0.35), sc * (0.65 + random() * 0.25), sc * (0.95 + random() * 0.3));
    stone.rotation.set((random() - 0.5) * 0.25, random() * TAU, (random() - 0.5) * 0.25);
    stone.castShadow = true; stone.receiveShadow = true;
    world.add(stone);
  }
  // Small handcrafted cedar viewing pier jutting peacefully onto the pond's west shore!
  const pierGroup = new THREE.Group();
  pierGroup.position.set(-1.3, WATER_Y + 0.28, -2.5);
  pierGroup.rotation.y = 0.25;
  const pierWood = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({ map: assets.wood.map, bumpMap: assets.wood.bumpMap, bumpScale: 0.06, color: '#9c6c4a', roughness: 0.86 }),
    { key: 'pier-wood', cloudStrength: 1.0, wetnessScale: 0.84, causticsNearWater: true, waterY: WATER_Y }
  );
  for (let i = 0; i < 7; i++) {
    addBox(pierGroup, [0.36, 0.08, 1.55], [i * 0.42, 0, 0], pierWood);
  }
  [-0.5, 2.2].forEach((px) => [-0.65, 0.65].forEach((pz) => addCyl(pierGroup, 0.08, 0.09, 1.0, [px, -0.32, pz], '#4a3122', 6)));
  world.add(pierGroup);
  // Fallen mossy log nestled beside the bamboo trail.
  const logMat = attachAtmosphericShader(mat('#5c4130', 0.92), { key: 'moss-log', cloudStrength: 1.0, wetnessScale: 0.68 });
  const mossLog = addCyl(world, 0.24, 0.32, 3.4, [-12.2, terrainHeight(-12.2, 0.6) + 0.16, 0.6], logMat, 7);
  mossLog.rotation.z = Math.PI / 2 - 0.08;
  mossLog.rotation.y = 0.52;

  // Frame both sides of the river mouth with wet dark stones to hide bank-to-lip seams.
  [
    [8.22, WATER_Y - 0.02, 14.22, 1.15, 0.72, 0.95],
    [11.88, WATER_Y - 0.02, 14.12, 1.2, 0.76, 1.0],
    [8.02, WATER_Y + 0.14, 13.45, 0.85, 0.58, 0.82],
    [12.08, WATER_Y + 0.16, 13.38, 0.9, 0.62, 0.86]
  ].forEach(([bx, by, bz, sx, sy, sz], i) => {
    const lipRock = new THREE.Mesh(boulderGeos[i % boulderGeos.length], wetRimMat);
    lipRock.position.set(bx, by, bz);
    lipRock.scale.set(sx, sy, sz);
    lipRock.rotation.set(0.08 * i, i * 1.3, -0.06 * i);
    lipRock.castShadow = true;
    lipRock.receiveShadow = true;
    world.add(lipRock);
  });

  // 5 varied parabolic breaking-up waterfalls (main river fall uses curved upstream spillover lip!)
  const falls = [
    makeWaterfall(world, -1.6, UPPER_CENTER.y + 0.15, -5.2, 10.35, 2.85, 0.12, '#78aec4', waterTex, { speed: 0.78, seed: 1.1, throwOut: 1.55 }),
    makeWaterfall(world, 10.05, WATER_Y - 0.01, 14.58, 18.0, 3.45, 0.07, '#6ea4ba', waterTex, { speed: 0.94, seed: 2.7, throwOut: 1.95, crestCurve: true }),
    makeWaterfall(world, -18.2, 0.35, 8.6, 16.5, 2.05, -0.58, '#7ab0c6', waterTex, { speed: 0.86, seed: 4.2, throwOut: 1.45 }),
    makeWaterfall(world, MINI_CENTER.x - 1.2, MINI_CENTER.y + 0.2, MINI_CENTER.z + 3.2, 10.5, 1.25, 0.22, '#86bace', waterTex, { speed: 0.72, seed: 5.5, throwOut: 1.15 }),
    makeWaterfall(world, 6.2, 3.8, -7.2, 4.3, 1.65, -0.25, '#82b6ca', waterTex, { speed: 1.05, seed: 6.9, throwOut: 1.05 })
  ];

  // Sculpted mossy boulders scattered naturally across the island plateau.
  [
    [-0.2, 0.6, 1.15], [1.6, 0.2, 0.95], [3.1, 0.5, 0.85], [4.5, 0.3, 0.95],
    [-4.8, 0.5, 1.05], [-6.2, 0.2, 0.82], [0.8, -1.8, 1.18], [-2.5, -2.5, 1.08],
    [6.1, -6.9, 1.25], [7.6, -6.4, 0.95], [-17.5, 8.0, 0.92]
  ].forEach(([rx, rz, rs], i) => {
    const b = new THREE.Mesh(boulderGeos[i % boulderGeos.length], floatingRockMat);
    b.position.set(rx, terrainHeight(rx, rz) + rs * 0.2, rz);
    b.scale.set(rs * (1.2 + (i % 3) * 0.2), rs * (0.72 + (i % 2) * 0.24), rs * 1.05);
    b.rotation.set((i % 3 - 1) * 0.12, i * 1.1, (i % 2 - 0.5) * 0.12);
    b.castShadow = true; b.receiveShadow = true; world.add(b);
  });

  // Multi-layer meadow: 34k curved blades (10.5k mobile), tall tufts, tiny wildflowers, ferns, clover & fallen petals!
  const floraTex = createFloraTextures();
  const meadowFlora = buildMeadowFlora(world, {
    random,
    isMobile,
    floraTex,
    fernCard: islandAlpha.fernCard,
    petalTex: assets.petal
  });
  makeSteppingStonePath(world, [[-12.6, 5.2], [-8.5, 6.2], [-3.5, 6.8], [0.6, 6.6]], pbr.stone, islandAlpha.grassLipCard, random);
  makeSteppingStonePath(world, [[12.4, 4.4], [14.0, 2.2], [14.2, 0.6]], pbr.stone, islandAlpha.grassLipCard, random);
  makeSteppingStonePath(world, [[-13.5, 3.0], [-14.8, 0.4], [-15.2, -1.6]], pbr.stone, islandAlpha.grassLipCard, random);

  const buildingAssets = createBuildingAssets();
  const sword = makeSword(world, 3.8, 6.2, pbr, assets);
  const bridgeRes = makeBridge(world, 9.2, 5.1, -0.35, pbr, buildingAssets.lanternTex, random);
  makeTorii(world, -13.8, 5.2, 0.92, pbr, assets.toriiPlaque);
  const pagodaRes = makePagoda(world, 14.2, -1.8, pbr, assets.shoji, buildingAssets.lanternTex);
  buildCertificationKiosk(world, -15.5, -2.8, 0.55, pbr);
  const campfire = makeCampfire(world, 6.2, 2.2);
  // 4 hero lights (burner + sword + campfire + pagoda) + 2 flanking stone lantern lights = 6 max (Spec §1C).
  buildStoneLantern(world, -10.8, 6.4, pbr, true);
  buildStoneLantern(world, -16.2, 6.8, pbr, false);
  buildStoneLantern(world, 1.0, 3.9, pbr, true);
  buildStoneLantern(world, 11.4, 1.2, pbr, false);
  buildStoneLantern(world, -13.4, -0.8, pbr, false);

  // Graceful sagging catenary ropes draped with ribbed glowing chochin paper lanterns!
  const lanternStrings = [
    buildCatenaryLanternString(
      world,
      new THREE.Vector3(-10.4, terrainHeight(-10.4, 7.2) + 2.85, 7.2),
      new THREE.Vector3(-5.2, terrainHeight(-5.2, 8.2) + 2.7, 8.2),
      4, 0.62, pbr, buildingAssets.lanternTex, random
    ),
    buildCatenaryLanternString(
      world,
      new THREE.Vector3(11.6, terrainHeight(11.6, 1.8) + 3.05, 1.8),
      new THREE.Vector3(13.6, terrainHeight(13.6, 4.4) + 2.95, 4.4),
      3, 0.45, pbr, buildingAssets.lanternTex, random
    )
  ];

  // Tactile diegetic wooden washi banners RIGHT in the surrounding (zero game HUD pins!).
  const banners = [
    buildSignBanner(world, 0.8, 7.6, 0.15, 'Projects', '剣', 'projects', pbr, createSignBannerTexture('Projects', '剣')),
    buildSignBanner(world, -11.4, 7.6, 0.35, 'About', '鳥', 'about', pbr, createSignBannerTexture('About', '鳥')),
    buildSignBanner(world, -3.4, -2.6, 0.25, 'Journey', '滝', 'experience', pbr, createSignBannerTexture('Journey', '滝')),
    buildSignBanner(world, 12.6, 1.6, -0.3, 'Toolkit', '塔', 'skills', pbr, createSignBannerTexture('Toolkit', '塔')),
    buildSignBanner(world, -14.2, -1.6, 0.4, 'Milestones', '証', 'certifications', pbr, createSignBannerTexture('Milestones', '証')),
    buildSignBanner(world, 11.6, 6.9, -0.22, 'Contact', '橋', 'contact', pbr, createSignBannerTexture('Contact', '橋'))
  ];

  const sakuraCards = createSakuraCardVariants();
  const sakuraBarkMat = createSakuraBarkMaterial(pbr.bark);
  const sakuraCtx = { barkMat: sakuraBarkMat, cardVariants: sakuraCards.variants, sunDir, isMobile };

  const trees = [
    makeCherryTree(world, -3.2, 1.2, 1.18, 0, sakuraCtx),
    makeCherryTree(upperIsland.group, -3.4, -1.6, 0.68, 1, sakuraCtx, upperHeight(-3.4, -1.6)),
    makeCherryTree(miniIsland.group, 0.6, -0.6, 0.52, 2, sakuraCtx, miniHeight(0.6, -0.6)),
    makeCherryTree(world, -18.5, -7.8, 0.76, 3, sakuraCtx)
  ];
  scatterPetalsOnLandmarks(world, assets.petal, random, {
    roofTiers: pagodaRes.worldRoofTiers,
    bridgeDef: bridgeRes.bridgeDef
  });

  // 3 distinct leaf-card green tree variants (rounded maple, upright cedar, wide canopy — zero smooth balls!).
  [
    [4.4, -6.2, 0.98], [7.8, -5.6, 1.12], [11.2, -6.8, 1.02],
    [18.8, -4.8, 0.92], [19.4, -1.2, 0.85], [-8.8, -7.5, 0.9]
  ].forEach(([tx, tz, ts], i) => buildGreenTree(world, tx, tz, ts, i % 3, pbr, assets.leafCard));

  [
    [-12.5, 11.8, 1.35, assets.bushYellowCard, '#f7da5a', -2.2],
    [-14.6, 8.8, 1.15, assets.bushWhiteCard, '#f2f7f7', null],
    [-8.6, 2.4, 1.05, assets.bushYellowCard, '#f0ce4f', null],
    [-15.8, 2.2, 1.0, assets.bushWhiteCard, '#f7fbfc', null],
    [16.8, 8.4, 1.2, assets.bushYellowCard, '#f2d457', null],
    [12.4, 8.8, 0.95, assets.bushYellowCard, '#ebd05c', null],
    [-5.8, 10.6, 0.88, assets.bushWhiteCard, '#edf5f7', null],
    [18.8, 0.8, 1.05, assets.bushPinkCard, '#ffc2d9', null],
    [1.2, 8.8, 0.88, assets.bushPinkCard, '#ffb8d4', null],
    [6.6, -1.8, 0.95, assets.bushYellowCard, '#f5d65c', null]
  ].forEach(([bx, bz, bs, tex, tint, overrideY]) => makeSculptedFlowerBush(world, bx, bz, bs, tex, floraTex.bushLeafCard, tint, random, overrideY));
  makeSculptedFlowerBush(upperIsland.group, -5.8, 3.2, 1.0, assets.bushYellowCard, floraTex.bushLeafCard, '#f5d65c', random, upperHeight(-5.8, 3.2));
  makeSculptedFlowerBush(upperIsland.group, 1.5, 4.4, 0.92, assets.bushWhiteCard, floraTex.bushLeafCard, '#ffffff', random, upperHeight(1.5, 4.4));
  makeSculptedFlowerBush(upperIsland.group, -1.5, 2.8, 0.85, assets.bushPinkCard, floraTex.bushLeafCard, '#ffc2d9', random, upperHeight(-1.5, 2.8));

  const bambooGrove = makeBambooGrove(world, -17.8, -4.5, random, 18, assets);

  const lilyPads = [
    makeLilyPad(world, 1.2, -2.6, 0.65, '#4b8f4f', '#ffdce8'),
    makeLilyPad(world, 4.8, -2.4, 0.58, '#559c56', '#fff2df'),
    makeLilyPad(world, 3.4, -5.4, 0.52, '#4f9452', '#ffdce8')
  ];
  // Full Phase 9 Wildlife System (GLB loader + SkeletonUtils + AnimationMixer + ground raycast + state machines + flock + fireflies!)
  const wildlifeSys = buildWildlifeSystem(world, mainIsland.topMesh, random, { isMobile });
  const koi = wildlifeSys.koi;

  const petals = createFallingPetalSystem(world, assets.petal, random, {
    isMobile,
    heroPos: new THREE.Vector3(-3.2, 11.2, 1.2)
  });
  const swordSparks = makeSparkSystem(world, new THREE.Vector3(4.1, terrainHeight(3.8, 6.2) + 0.55, 6.05), 34, '#ff9438', assets.spark, random, 1.8, 4.4);
  const fireSparks = makeSparkSystem(world, campfire.worldPos, 28, '#ffae44', assets.spark, random, 0.9, 4.8);
  const weatherSys = buildWeatherSystem(scene, world, sunDir, random, {
    isMobile,
    rockMat,
    waterMat
  });

  // Dynamic hero groups excluded from static geometry batching so animations stay silky & intact!
  const dynamicRoots = [
    heroBalloon.root,
    ...(heroBalloon.ropeMeshes || []),
    sword.userData.swordHolder,
    campfire.flameOuter,
    campfire.flameInner,
    bambooGrove.group,
    cliffVines.group,
    ...banners.map((b) => b.bannerPivot),
    ...lanternStrings.map((ls) => ls.group),
    ...floatingRocks.map((r) => r.mesh),
    ...lilyPads,
    ...falls.map((f) => f.group),
    petals.mesh,
    swordSparks.mesh,
    fireSparks.mesh,
    weatherSys.rainMesh,
    weatherSys.splashMesh,
    weatherSys.pollenMesh
  ];
  // Build lightweight invisible hotspot raycast proxy boxes BEFORE merging materials across landmarks!
  const hotspotProxies = buildHotspotProxyBoxes(world);

  // Deduplicate materials, collapse sibling solid parts inside animated pivots (wildlife included!), merge static world!
  const matDedupCount = deduplicateStandardMaterials(world);
  const subBatch = batchDynamicSubtreeMeshes(world);
  const worldExclude = [...dynamicRoots, mainIsland.topMesh, mainIsland.cliffMesh, heroBalloon.envelope];
  const mergeResult = mergeStaticMeshesByMaterial(world, { excludeRoots: worldExclude });
  const instMerge = mergeIdenticalInstancedMeshes(world);
  const shadowPrune = pruneShadowCasters(world);
  [weatherSys.rainMesh, weatherSys.splashMesh, weatherSys.pollenMesh, petals.mesh].forEach((m) => { if (m) m.castShadow = false; });
  // Rebuild hotspot raycast target list after static batching!
  const qualityMgr = createQualityManager({
    isMobile,
    pipeline,
    renderer,
    sun,
    meadowFlora,
    weatherSys,
    petals
  });
  let flyGoal = null;
  let arrivalTimer = null;
  let focusedSpot = null;
  let flyingToKey = null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dropDummy = new THREE.Object3D();
  const petalDummy = new THREE.Object3D();
  const sparkDummy = new THREE.Object3D();
  const arcMid = new THREE.Vector3();

  function setFocusedSpot(key) {
    focusedSpot = key;
    for (const p of pointElements) {
      p.el.classList.toggle('is-focused', p.key === key);
    }
  }

  function cancelPendingArrival() {
    if (arrivalTimer !== null) {
      window.clearTimeout(arrivalTimer);
      arrivalTimer = null;
    }
  }

  // Smooth quadratic-Bezier arc camera flight with subtle FOV breathing and optional arrival callback!
  function flyTo(presetKey, durationOverride = null, onArrive = null) {
    cancelPendingArrival();
    if (presetKey === 'home' || presetKey === 'arrival') {
      setFocusedSpot(null);
    }
    const preset = responsivePreset(presetKey);
    if (!preset) return;
    flyingToKey = presetKey;
    if (reducedMotion) {
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
      controls.update();
      flyingToKey = null;
      onArrive?.();
      return;
    }
    const startPos = camera.position.clone();
    const endPos = preset.pos.clone();
    arcMid.copy(startPos).lerp(endPos, 0.5);
    const dist = startPos.distanceTo(endPos);
    arcMid.y += Math.min(10, dist * 0.14); // Gentle graceful upward camera arc!
    const autoDuration = dist < 1.2 ? 0.18 : (presetKey === 'home' ? 1.35 : 1.15);
    flyGoal = {
      startPos,
      arcMid: arcMid.clone(),
      endPos,
      startTarget: controls.target.clone(),
      endTarget: preset.target.clone(),
      startFov: camera.fov,
      endFov: preset.fov,
      t: 0,
      duration: durationOverride ?? autoDuration,
      onArrive
    };
  }

  const idleRotate = createIdleAutoRotateTracker(controls, { reducedMotion });
  controls.addEventListener('start', () => {
    flyGoal = null;
    flyingToKey = null;
    cancelPendingArrival();
    idleRotate.markActive();
  });

  const hotspotMeshes = hotspotProxies.slice();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(2, 2);
  let pointerDown = null;
  let hovered = null;
  const labelEl = document.getElementById('landmark-label');

  function findHotspot(obj) {
    let curr = obj;
    while (curr) {
      if (curr.userData?.hotspot) return curr.userData.hotspot;
      curr = curr.parent;
    }
    return null;
  }
  function castAt(clientX, clientY) {
    pointer.x = (clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hotspotMeshes, false);
    for (const h of hits) {
      const key = findHotspot(h.object);
      if (key) return { key };
    }
    return null;
  }

  function clearHover() {
    hovered = null;
    canvas.style.cursor = 'grab';
    labelEl?.classList.remove('is-visible');
  }

  // Two-step interaction:
  // 1) Clicking a place zooms smoothly right to it and highlights its dot (NO auto card popup!).
  // 2) Clicking the dot (or landmark again) once zoomed there reveals the glassmorphism detail cards.
  // Optional `openOnArrive: true` is used by the ‹/› chapter stepper & top-right Contact shortcut.
  function selectHotspot(key, { openOnArrive = false } = {}) {
    clearHover();
    cancelPendingArrival();

    if (key === 'projects' && sword.userData.swordHolder) {
      const h = sword.userData.swordHolder;
      h.position.y = 0.44;
      window.setTimeout(() => { h.position.y = 0.25; }, 560);
    }

    if (!openOnArrive && focusedSpot === key && flyingToKey !== key) {
      onSelect?.(key);
      return;
    }

    onBeforeArrive?.(key);
    setFocusedSpot(key);
    flyTo(key, null, openOnArrive ? () => {
      arrivalTimer = window.setTimeout(() => {
        arrivalTimer = null;
        onSelect?.(key);
      }, reducedMotion ? 0 : 220);
    } : null);
  }

  function handlePointerDown(e) {
    if (e.button !== 0) return;
    pointerDown = { x: e.clientX, y: e.clientY };
  }
  function handlePointerMove(e) {
    if (pointerDown) return;
    if (document.getElementById('story-view')?.classList.contains('is-open')) {
      clearHover();
      return;
    }
    const hit = castAt(e.clientX, e.clientY);
    const next = hit?.key || null;
    if (next && labelEl) {
      if (next !== hovered) {
        hovered = next;
        canvas.style.cursor = 'pointer';
        labelEl.textContent = HOTSPOT_LABELS[next] || '';
        labelEl.classList.add('is-visible');
      }
      labelEl.style.left = `${clamp(e.clientX + 16, 12, window.innerWidth - 220)}px`;
      labelEl.style.top = `${clamp(e.clientY + 16, 12, window.innerHeight - 44)}px`;
    } else if (hovered !== null) {
      hovered = null;
      canvas.style.cursor = 'grab';
      labelEl?.classList.remove('is-visible');
    }
  }
  function handlePointerUp(e) {
    if (!pointerDown) return;
    const moved = Math.abs(e.clientX - pointerDown.x) + Math.abs(e.clientY - pointerDown.y);
    pointerDown = null;
    if (moved < 6) {
      const hit = castAt(e.clientX, e.clientY);
      if (hit) selectHotspot(hit.key);
      else onBackgroundClick?.();
    }
  }
  function handlePointerCancel() { pointerDown = null; }

  canvas.addEventListener('pointerdown', handlePointerDown);
  window.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('pointerup', handlePointerUp);
  window.addEventListener('pointercancel', handlePointerCancel);

  const keyState = new Set();
  const handleKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
    // Skip intro flight cleanly on any navigation key press!
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
      if (flyingToKey === 'home' && flyGoal) {
        const end = responsivePreset('home');
        if (end) {
          camera.position.copy(end.pos);
          controls.target.copy(end.target);
          camera.fov = end.fov;
          camera.updateProjectionMatrix();
        }
        flyGoal = null;
        flyingToKey = null;
      }
    }
    idleRotate.markActive();
    keyState.add(e.key.toLowerCase());
  };
  const handleKeyUp = (e) => keyState.delete(e.key.toLowerCase());
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);

  // Minimalist clickable landscape points (subtle pulsing pearl dots inspired by studio 3D portfolios!)
  const pointsContainer = document.getElementById('world-points');
  let pointsVisible = false;
  const pointDefs = [
    { key: 'intro', label: 'Prince Vyas · Sky Balloon', anchor: new THREE.Vector3(0.0, 32.8, 19.0) },
    { key: 'projects', label: 'Projects · 10 Case Studies', anchor: new THREE.Vector3(3.8, 3.6, 6.2) },
    { key: 'about', label: 'About · Torii Gate', anchor: new THREE.Vector3(-13.8, 5.4, 5.2) },
    { key: 'experience', label: 'Journey · Waterfalls & Pond', anchor: new THREE.Vector3(-1.4, 4.8, -4.8) },
    { key: 'skills', label: 'Toolkit · Pagoda', anchor: new THREE.Vector3(14.2, 4.6, -1.8) },
    { key: 'certifications', label: 'Milestones · 10 Credentials', anchor: new THREE.Vector3(-15.5, 2.6, -2.8) },
    { key: 'contact', label: 'Contact · Timber Bridge', anchor: new THREE.Vector3(9.4, 2.2, 5.2) }
  ];
  const pointElements = [];
  if (pointsContainer) {
    pointsContainer.innerHTML = '';
    pointDefs.forEach((def) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'landscape-point';
      btn.setAttribute('aria-label', def.label);
      btn.innerHTML = `<span class="pt-ring"></span><span class="pt-dot"></span><span class="pt-label">${def.label}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectHotspot(def.key);
      });
      pointsContainer.appendChild(btn);
      pointElements.push({ ...def, el: btn });
    });
  }
  const projPt = new THREE.Vector3();
  const occRay = new THREE.Raycaster();
  const occDir = new THREE.Vector3();
  const occTargets = [heroBalloon.envelope, mainIsland.topMesh, mainIsland.cliffMesh];
  let occTick = 0;

  function updatePoints() {
    if (!pointsContainer) return;
    const hideAll = !pointsVisible || document.getElementById('story-view')?.classList.contains('is-open');
    pointsContainer.classList.toggle('is-hidden', hideAll);
    if (hideAll) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const runOcclusion = (occTick++ % 6) === 0;

    for (const p of pointElements) {
      if (p.key === 'intro' && heroBalloon.getBannerAnchorWorld) {
        heroBalloon.getBannerAnchorWorld(p.anchor);
      }
      projPt.copy(p.anchor).project(camera);
      const ok = projPt.z > -1 && projPt.z < 1 && projPt.x > -0.94 && projPt.x < 0.94 && projPt.y > -0.92 && projPt.y < 0.92;
      if (!ok) {
        p.el.style.visibility = 'hidden';
        p.el.style.transform = 'translate3d(-200px,-200px,0)';
      } else {
        const sx = (projPt.x * 0.5 + 0.5) * w;
        const sy = (-projPt.y * 0.5 + 0.5) * h;
        p.el.style.visibility = 'visible';
        p.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        if (runOcclusion) {
          occDir.subVectors(p.anchor, camera.position);
          const distToAnchor = occDir.length();
          occDir.divideScalar(Math.max(1e-4, distToAnchor));
          occRay.set(camera.position, occDir);
          occRay.far = Math.max(0.5, distToAnchor - 1.15);
          const hits = occRay.intersectObjects(occTargets, false);
          p.el.classList.toggle('is-occluded', hits.length > 0);
        }
      }
    }
  }

  // Start gracefully with full balloon + island framed inside the right chooser pane!
  let chooserFraming = true;
  function applyChooserCameraView() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!chooserFraming) {
      camera.clearViewOffset();
      return;
    }
    if (w > 760) {
      // Shift scene center into middle of right pane & lift cleanly above lower copy block
      camera.setViewOffset(w, h, -w * 0.25, h * 0.145, w, h);
    } else {
      // Mobile stacked layout: frame island cleanly in upper band of bottom pane above copy
      camera.setViewOffset(w, h, 0, -h * 0.135, w, h);
    }
  }
  function getChooserPose() {
    const w = window.innerWidth;
    const base = CAMERA_CONFIG.presets.home;
    const target = base.target.clone();
    // Stay within controls.maxDistance (215) while widening mobile FOV slightly so full balloon fits
    const distScale = w > 760 ? 1.56 : 1.58;
    const fov = w > 760 ? base.fov : 48;
    const pos = target.clone().add(base.pos.clone().sub(target).multiplyScalar(distScale));
    return { pos, target, fov };
  }
  const cPose0 = getChooserPose();
  camera.position.copy(cPose0.pos);
  controls.target.copy(cPose0.target);
  camera.fov = cPose0.fov;
  applyChooserCameraView();
  camera.updateProjectionMatrix();
  controls.update();

  const timer = new Timer();
  timer.connect(document);
  let pointLightCount = 0;
  scene.traverse((obj) => { if (obj.isPointLight) pointLightCount++; });
  let frameCounter = 0;
  let lastFpsSample = performance.now();
  let currentFps = 0;
  let lastRenderInfo = { calls: 0, triangles: 0, lines: 0, points: 0 };

  window.__sakuraMetrics = {
    get fps() { return currentFps; },
    get drawCalls() { return lastRenderInfo.calls; },
    get triangles() { return lastRenderInfo.triangles; },
    get lines() { return lastRenderInfo.lines; },
    get toneMapping() { return pipeline.getToneMappingMode(); },
    get hdrLoaded() { return hdri.state.loaded; },
    get skyYaw() { return hdri.state.skyYaw; },
    get islandDiameter() { return islandDiameter; },
    get aoRadius() { return pipeline.n8aoPass.configuration.aoRadius; },
    get pointLightCount() { return pointLightCount; },
    get glbLoaded() { return wildlifeSys.glbStatus.loaded.slice(); },
    get glbMissing() { return wildlifeSys.glbStatus.missing.slice(); },
    get rainEnabled() { return weatherSys.rainEnabled; },
    get loadProgress() { return loadProgress; },
    get assetsReady() { return assetsReady; },
    get reducedMotion() { return reducedMotion; },
    get cameraFov() { return Math.round(camera.fov * 10) / 10; },
    get autoRotate() { return controls.autoRotate; },
    get idleSeconds() { return Math.round(idleRotate.idleSeconds * 10) / 10; },
    get quality() { return qualityMgr.tier; },
    get mergedBatches() { return mergeResult.batches; },
    get collapsedMeshes() { return mergeResult.collapsedMeshes + subBatch.collapsed + instMerge.collapsed; },
    get instancedMerged() { return instMerge.mergedBatches; },
    get dedupedMaterials() { return matDedupCount; },
    get shadowCasters() { return shadowPrune.kept; },
    get shadowPruned() { return shadowPrune.pruned; },
    dumpDraws() {
      let totalMeshes = 0, instanced = 0, casters = 0;
      const byType = {};
      const byParent = {};
      const sampleUnmerged = [];
      scene.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        totalMeshes++;
        if (o.isInstancedMesh) instanced++;
        if (o.castShadow) casters++;
        const k = o.material?.type || 'unknown';
        byType[k] = (byType[k] || 0) + 1;
        const pName = o.parent?.name || o.parent?.type || 'root';
        byParent[pName] = (byParent[pName] || 0) + 1;
        if (sampleUnmerged.length < 18 && pName === 'Group') {
          sampleUnmerged.push({
            mat: o.material?.type,
            map: !!o.material?.map,
            vc: !!o.geometry?.attributes?.color,
            tr: !!o.material?.transparent,
            cs: !!o.castShadow,
            gp: o.parent?.parent?.name || o.parent?.parent?.type || '',
            noM: !!(o.userData?.noMerge || o.parent?.userData?.noMerge)
          });
        }
      });
      return { totalMeshes, instanced, casters, byType, byParent, sampleUnmerged, renderCalls: lastRenderInfo.calls };
    },
    setQuality(tier) { return qualityMgr.setTier(tier); },
    setRainEnabled(flag) { weatherSys.setRainEnabled(flag); },
    setToneMapping(mode) { pipeline.setToneMappingMode(mode); },
    setSkyYaw(yaw) { hdri.setSkyYaw(yaw); }
  };

  const spherical = new THREE.Spherical();
  const offset = new THREE.Vector3();
  const qA = new THREE.Vector3();
  const qB = new THREE.Vector3();

  function updateSparks(sys, elapsed) {
    for (let i = 0; i < sys.data.length; i++) {
      const d = sys.data[i];
      const life = (elapsed * d.speed + d.phase) % 1;
      const sx = sys.centerPos.x + d.ox + Math.sin(elapsed * 2.5 + d.phase * 10) * d.wobble;
      const sy = sys.centerPos.y + life * sys.rise;
      const sz = sys.centerPos.z + d.oz + Math.cos(elapsed * 2.1 + d.phase * 8) * d.wobble;
      sparkDummy.position.set(sx, sy, sz);
      sparkDummy.lookAt(camera.position);
      sparkDummy.scale.setScalar(d.size * (1 - life * 0.72));
      sparkDummy.updateMatrix();
      sys.mesh.setMatrixAt(i, sparkDummy.matrix);
    }
    sys.mesh.instanceMatrix.needsUpdate = true;
  }

  function update(timestamp) {
    timer.update(timestamp);
    const delta = clamp(timer.getDelta(), 0, 0.04);
    const elapsed = Math.max(0, timer.getElapsed());

    if (flyGoal) {
      flyGoal.t = Math.min(1, flyGoal.t + delta / flyGoal.duration);
      // Smooth cubic ease-in-out.
      const u = flyGoal.t;
      const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      qA.lerpVectors(flyGoal.startPos, flyGoal.arcMid, ease);
      qB.lerpVectors(flyGoal.arcMid, flyGoal.endPos, ease);
      camera.position.lerpVectors(qA, qB, ease);
      controls.target.lerpVectors(flyGoal.startTarget, flyGoal.endTarget, ease);
      camera.fov = flyGoal.startFov + (flyGoal.endFov - flyGoal.startFov) * ease + Math.sin(ease * Math.PI) * 3.0;
      camera.updateProjectionMatrix();
      if (flyGoal.t >= 1) {
        const doneCb = flyGoal.onArrive;
        flyGoal = null;
        flyingToKey = null;
        doneCb?.();
      }
    }

    const rotateLeft = keyState.has('a') || keyState.has('arrowleft');
    const rotateRight = keyState.has('d') || keyState.has('arrowright');
    const zoomIn = keyState.has('w') || keyState.has('arrowup');
    const zoomOut = keyState.has('s') || keyState.has('arrowdown');
    if (rotateLeft || rotateRight || zoomIn || zoomOut) {
      flyGoal = null;
      flyingToKey = null;
      cancelPendingArrival();
      offset.copy(camera.position).sub(controls.target);
      spherical.setFromVector3(offset);
      if (rotateLeft) spherical.theta += delta * 0.85;
      if (rotateRight) spherical.theta -= delta * 0.85;
      if (zoomIn) spherical.radius = clamp(spherical.radius - delta * 26, controls.minDistance, controls.maxDistance);
      if (zoomOut) spherical.radius = clamp(spherical.radius + delta * 26, controls.minDistance, controls.maxDistance);
      offset.setFromSpherical(spherical);
      camera.position.copy(controls.target).add(offset);
    }

    const storyOpen = Boolean(document.getElementById('story-view')?.classList.contains('is-open'));
    idleRotate.setStoryOpen(storyOpen);
    idleRotate.update(delta, Boolean(flyGoal));
    controls.update();

    // Prevent camera from dipping into the island plateau when orbiting low!
    const distFromCenterXZ = Math.hypot(camera.position.x, camera.position.z);
    if (distFromCenterXZ < 23.0) {
      const floorY = terrainHeight(camera.position.x, camera.position.z) + 1.8;
      if (camera.position.y < floorY && camera.position.y > -2.0) {
        camera.position.y = floorY;
      }
    }

    if (!reducedMotion) {
      // Gentle living golden-hour solar sweep: rotates real cast shadows, HDR sky glow, cloud gobos, and water speculars in lockstep!
      const sunDeltaAz = Math.sin(elapsed * 0.095) * 0.14; // Calm ±8° golden-hour arc (~66s cycle)
      const sunAz = PIPELINE_CONFIG.sun.azimuthRad + sunDeltaAz;
      const sunElDeg = PIPELINE_CONFIG.sun.elevationDeg + Math.sin(elapsed * 0.065) * 1.9;
      const sunElRad = THREE.MathUtils.degToRad(sunElDeg);
      const cosE = Math.cos(sunElRad);
      sunDir.set(Math.cos(sunAz) * cosE, Math.sin(sunElRad), Math.sin(sunAz) * cosE).normalize();
      sun.position.copy(sunDir).multiplyScalar(PIPELINE_CONFIG.sun.distance);
      sun.position.y += 10;
      const fillAz = sunAz + Math.PI;
      const fillEl = THREE.MathUtils.degToRad(PIPELINE_CONFIG.fill.elevationDeg);
      fill.position.set(
        Math.cos(fillAz) * Math.cos(fillEl) * PIPELINE_CONFIG.fill.distance,
        Math.sin(fillEl) * PIPELINE_CONFIG.fill.distance + 8,
        Math.sin(fillAz) * Math.cos(fillEl) * PIPELINE_CONFIG.fill.distance
      );
      hdri.setSkyYaw(PIPELINE_CONFIG.skyYaw - sunDeltaAz);
      weatherSys.setSunDir?.(sunDir);
      syncSharedUniforms({ elapsed, sunDir });

      waterMat.userData.uniforms.uTime.value = elapsed;
      streamMat.userData.uniforms.uTime.value = elapsed;
      for (let k = 0; k < Math.min(3, koi.length); k++) {
        waterMat.userData.uniforms.uFishPos.value[k].set(koi[k].group.position.x, koi[k].group.position.z);
      }

      // Gentle buoyant sway (~0.6 deg / 9s) with dynamic PBR ropes pinned to load ring!
      heroBalloon.update(elapsed);

      // Swaying in-world landmark banners & catenary lantern strings!
      banners.forEach((b) => { b.bannerPivot.rotation.x = 0.08 + Math.sin(elapsed * 1.9 + b.phase) * 0.08; });
      lanternStrings.forEach((ls) => ls.update(elapsed));

      for (const fall of falls) {
        fall.update(elapsed, camera.position);
      }

      floatingRocks.forEach((r) => {
        r.mesh.position.y = r.baseY + Math.sin(elapsed * r.omega + r.phase) * r.amp;
        r.mesh.rotation.y += delta * r.rotSpeed;
      });
      cliffVines.update(elapsed);

      const fPulse = 0.88 + Math.sin(elapsed * 7.2) * 0.12 + Math.sin(elapsed * 13.5) * 0.06;
      campfire.flameOuter.scale.set(1, 0.92 + Math.sin(elapsed * 9.5) * 0.14, 1);
      campfire.flameInner.scale.set(1, 0.9 + Math.cos(elapsed * 11.2) * 0.16, 1);
      campfire.fireLight.intensity = 9.0 * fPulse;
      if (sword.userData.emberLight) sword.userData.emberLight.intensity = 8.5 * (0.9 + Math.sin(elapsed * 4.5) * 0.1);

      updateSparks(swordSparks, elapsed);
      updateSparks(fireSparks, elapsed);

      petals.update(delta, elapsed);

      weatherSys.update(delta, elapsed, camera.position, reducedMotion ? 0.25 : 1.0);

      for (let i = 0; i < trees.length; i++) {
        trees[i].update(elapsed);
      }
      bambooGrove.stems.forEach(({ stemGroup, baseZ = 0, phase, sway }) => { stemGroup.rotation.z = baseZ + Math.sin(elapsed * 0.65 + phase) * sway; });
      wildlifeSys.update(delta, elapsed);
      lilyPads.forEach((p, i) => {
        const px = p.position.x;
        const pz = p.position.z;
        const h0 = sampleWaterWaveHeight(px, pz, elapsed);
        const hx = sampleWaterWaveHeight(px + 0.25, pz, elapsed);
        const hz = sampleWaterWaveHeight(px, pz + 0.25, elapsed);
        p.position.y = p.userData.baseY + h0;
        p.rotation.z = clamp((h0 - hx) * 1.45, -0.14, 0.14);
        p.rotation.x = clamp((hz - h0) * 1.45, -0.14, 0.14) + Math.sin(elapsed * 0.7 + i) * 0.01;
      });
      meadowFlora.update(elapsed);
    }

    updatePoints();
    shadowFrameTick++;
    if (shadowFrameTick === 1 || (assetsReady && shadowFrameTick % 6 === 0)) {
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.info.reset();
    pipeline.render(delta);
    lastRenderInfo = {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      lines: renderer.info.render.lines,
      points: renderer.info.render.points
    };
    frameCounter++;
    const now = performance.now();
    if (now - lastFpsSample >= 500) {
      const sampleDt = (now - lastFpsSample) / 1000;
      currentFps = Math.round((frameCounter * 1000) / (now - lastFpsSample) * 10) / 10;
      qualityMgr.sampleFps(currentFps, sampleDt, assetsReady);
      frameCounter = 0;
      lastFpsSample = now;
    }
  }

  let rafId = null;
  let running = true;
  let tabPaused = false;
  let externalPaused = false;
  let shadowFrameTick = 0;
  function animate(timestamp) {
    if (!running || tabPaused || externalPaused) return;
    update(timestamp);
    rafId = requestAnimationFrame(animate);
  }
  function syncLoopState() {
    const shouldRun = running && !tabPaused && !externalPaused;
    if (!shouldRun) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else if (rafId === null) {
      timer.reset();
      lastFpsSample = performance.now();
      frameCounter = 0;
      rafId = requestAnimationFrame(animate);
    }
  }
  const handleVisibilityChange = () => {
    tabPaused = document.hidden;
    syncLoopState();
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);
  rafId = requestAnimationFrame(animate);

  function resize() {
    const mobile = window.innerWidth < 700;
    const dprCap = mobile ? PIPELINE_CONFIG.maxDprMobile : PIPELINE_CONFIG.maxDprDesktop;
    camera.aspect = window.innerWidth / window.innerHeight;
    applyChooserCameraView();
    camera.updateProjectionMatrix();
    pipeline.setSize(window.innerWidth, window.innerHeight, dprCap);
    if (chooserFraming && !flyGoal) {
      const cp = getChooserPose();
      camera.position.copy(cp.pos);
      controls.target.copy(cp.target);
      controls.update();
    }
  }
  window.addEventListener('resize', resize);

  return {
    resize,
    flyTo,
    cancelPendingArrival,
    clearFocusedSpot() { setFocusedSpot(null); },
    clearHover,
    selectHotspot,
    setChooserFraming(active) {
      chooserFraming = Boolean(active);
      applyChooserCameraView();
      if (chooserFraming) {
        const cp = getChooserPose();
        camera.position.copy(cp.pos);
        controls.target.copy(cp.target);
        camera.fov = cp.fov;
        camera.updateProjectionMatrix();
        controls.update();
      } else {
        camera.updateProjectionMatrix();
      }
    },
    enterCreative() {
      chooserFraming = false;
      camera.clearViewOffset();
      pointsVisible = true;
      const arr = responsivePreset('arrival');
      camera.position.copy(arr.pos);
      controls.target.copy(arr.target);
      camera.fov = arr.fov;
      camera.updateProjectionMatrix();
      controls.update();
      flyTo('home', CAMERA_CONFIG.introDurationSec);
    },
    setPointsVisible(flag) {
      pointsVisible = Boolean(flag);
      updatePoints();
    },
    setPaused(flag) {
      externalPaused = Boolean(flag);
      syncLoopState();
    },
    focusSpotImmediate(key) {
      clearHover();
      cancelPendingArrival();
      setFocusedSpot(key);
      flyTo(key, 0.01);
    },
    isRainEnabled() {
      return weatherSys.rainEnabled;
    },
    setRainEnabled(flag) {
      weatherSys.setRainEnabled(flag);
    },
    stop() {
      running = false;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      controls.dispose();
      window.clearTimeout(loadFallbackTimer);
      timer.dispose();
      pbr.dispose();
      islandAlpha.dispose();
      floraTex.dispose();
      sakuraCards.dispose();
      waterTex.dispose();
      buildingAssets.dispose();
      heroBalloon.dispose?.();
      wildlifeSys.dispose();
      weatherSys.dispose();
      hdri.dispose();
      pipeline.dispose();
      renderer.dispose();
    },
    camera,
    controls,
    get renderer() { return renderer; }
  };
}
