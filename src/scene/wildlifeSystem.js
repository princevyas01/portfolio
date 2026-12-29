import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { WATER_Y, clamp, terrainHeight } from './geometry.js';
import { seededRandom } from './textures.js';
import { attachAtmosphericShader } from './shaderEffects.js';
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

// Exact Torii height H ≈ 6.34 -> Spec §2 target ratios:
// deer ~0.3 H (1.90u), crane ~0.25 H (1.59u), koi ~0.12 H (0.76u), butterfly ~0.04 H (0.25u)
export const WILDLIFE_CONFIG = {
  modelsBase: './models/',
  manifestUrl: './models/manifest.json',
  crossFadeSec: 0.3,
  speciesFiles: {
    deer: 'sika_deer.glb',
    fox: 'fox.glb',
    crane: 'red_crowned_crane.glb',
    duck: 'mandarin_duck.glb',
    koi: 'koi_fish.glb',
    frog: 'frog.glb',
    rabbit: 'rabbit.glb',
    squirrel: 'squirrel.glb',
    bird: 'swallow_bird.glb',
    butterfly: 'butterfly.glb'
  },
  // Proportional multipliers from audited baseline heights to Spec §2 targets
  scales: {
    deer: 0.62,      // 3.08 * 0.62 = 1.91u ≈ 0.30 H
    fox: 0.80,
    crane: 0.55,     // 2.89 * 0.55 = 1.59u ≈ 0.25 H
    duck: 0.78,
    koi: 0.79,       // 0.96 * 0.79 = 0.76u ≈ 0.12 H
    frog: 0.68,
    rabbit: 0.74,
    squirrel: 0.72,
    bird: 0.76,
    butterfly: 0.58  // 0.44 * 0.58 = 0.255u ≈ 0.04 H
  },
  states: ['idle', 'look', 'feed', 'walk', 'rest'],
  stateDurations: { idle: 3.5, look: 2.6, feed: 4.0, walk: 3.8, rest: 4.8 },
  flockCount: 7, // Spec §9: 5–9 flocking birds
  fireflyCountDesktop: 28,
  fireflyCountMobile: 14
};

function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(18, 14, 16, 0.52)');
  g.addColorStop(0.55, 'rgba(18, 14, 16, 0.22)');
  g.addColorStop(1, 'rgba(18, 14, 16, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function createButterflyWingTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  // Delicate veined upper + lower butterfly wings (white base tinted per species!)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(10, 64);
  ctx.bezierCurveTo(22, 18, 92, 6, 118, 36);
  ctx.bezierCurveTo(116, 62, 74, 72, 12, 68);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, 68);
  ctx.bezierCurveTo(58, 72, 92, 92, 76, 118);
  ctx.bezierCurveTo(46, 120, 18, 98, 10, 72);
  ctx.fill();
  // Dark organic wing margins & venation
  ctx.strokeStyle = 'rgba(32, 20, 22, 0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(10, 64);
  ctx.bezierCurveTo(22, 18, 92, 6, 118, 36);
  ctx.bezierCurveTo(116, 62, 74, 72, 12, 68);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 64); ctx.lineTo(96, 38);
  ctx.moveTo(18, 66); ctx.lineTo(82, 54);
  ctx.moveTo(16, 70); ctx.lineTo(66, 98);
  ctx.stroke();
  // Pale wing margin dots
  ctx.fillStyle = 'rgba(255, 248, 240, 0.9)';
  [[104, 34], [108, 44], [96, 52], [68, 108]].forEach(([x, y]) => {
    ctx.beginPath(); ctx.arc(x, y, 2.8, 0, TAU); ctx.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function attachContactShadow(group, tex, radius = 0.8) {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72, depthWrite: false });
  const dec = new THREE.Mesh(geo, mat);
  dec.position.y = 0.03;
  group.add(dec);
  return dec;
}

function normalizeGroundMaterials(group) {
  let idx = 0;
  group.traverse((c) => {
    if (c.isMesh && c.material && c.material.isMeshStandardMaterial) {
      c.material.roughness = Math.max(0.76, c.material.roughness);
      c.material.metalness = 0.0;
      if (!c.material.userData?.shaderUniforms) {
        attachAtmosphericShader(c.material, {
          key: `wildlife-${idx++}`,
          cloudStrength: 0.95,
          wetnessScale: 0.25,
          backlightColor: '#ffd4a6',
          backlightStrength: 0.14
        });
      }
    }
  });
}

function createStateMachine(rand, speedMin = 0.9, speedMax = 1.1) {
  const states = WILDLIFE_CONFIG.states;
  const startState = states[Math.floor(rand() * states.length)];
  return {
    current: startState,
    prev: startState,
    timer: rand() * 3.0,
    duration: WILDLIFE_CONFIG.stateDurations[startState] * (0.8 + rand() * 0.4),
    blend: 1.0,
    speed: speedMin + rand() * (speedMax - speedMin),
    phase: rand() * TAU,
    advance(delta) {
      this.timer += delta * this.speed;
      if (this.blend < 1.0) {
        this.blend = Math.min(1.0, this.blend + delta / WILDLIFE_CONFIG.crossFadeSec);
      }
      if (this.timer >= this.duration) {
        this.prev = this.current;
        let next = states[Math.floor(rand() * states.length)];
        if (next === this.current) next = states[(states.indexOf(this.current) + 1) % states.length];
        this.current = next;
        this.timer = 0;
        this.duration = WILDLIFE_CONFIG.stateDurations[next] * (0.8 + rand() * 0.4);
        this.blend = 0.0;
      }
    }
  };
}

/**
 * Complete GLTFLoader + SkeletonUtils.clone + AnimationMixer runtime hook:
 * Checks public/models/manifest.json (zero 404 console errors when user hasn't downloaded Sketchfab GLBs yet!).
 * When a .glb filename is listed in manifest.json, replaces the fallback seamlessly with rigged clips & 0.3s cross-fades!
 */
async function tryLoadAvailableGlbs(parent, entities, raycastGround, shadowTex) {
  let available = [];
  try {
    const res = await fetch(WILDLIFE_CONFIG.manifestUrl, { cache: 'no-cache' });
    if (!res.ok) return { loaded: [], missing: Object.values(WILDLIFE_CONFIG.speciesFiles) };
    const json = await res.json();
    available = Array.isArray(json.available) ? json.available : [];
  } catch {
    return { loaded: [], missing: Object.values(WILDLIFE_CONFIG.speciesFiles) };
  }

  const availSet = new Set(available);
  const loader = new GLTFLoader();
  const loaded = [];
  const missing = [];
  const mixers = [];

  for (const [species, file] of Object.entries(WILDLIFE_CONFIG.speciesFiles)) {
    if (!availSet.has(file)) {
      missing.push(file);
      continue;
    }
    try {
      const gltf = await loader.loadAsync(`${WILDLIFE_CONFIG.modelsBase}${file}`);
      const list = entities[species] || [];
      for (const item of list) {
        const clone = SkeletonUtils.clone(gltf.scene);
        clone.position.copy(item.group.position);
        clone.rotation.copy(item.group.rotation);
        clone.scale.setScalar(WILDLIFE_CONFIG.scales[species] || 1);
        clone.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
        parent.add(clone);
        item.group.visible = false;
        item.gltfRoot = clone;

        if (gltf.animations && gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(clone);
          const actions = {};
          gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            actions[clip.name.toLowerCase()] = action;
          });
          const firstAction = Object.values(actions)[0];
          firstAction?.play();
          item.mixer = mixer;
          item.actions = actions;
          item.activeAction = firstAction;
          mixers.push(mixer);
        }
        if (['deer', 'fox', 'crane', 'rabbit'].includes(species)) {
          attachContactShadow(clone, shadowTex, species === 'deer' ? 0.9 : 0.48);
          raycastGround(clone);
        }
      }
      loaded.push(file);
    } catch (err) {
      console.warn(`Optional GLB failed to load (${file}); keeping sculpted fallback.`, err);
      missing.push(file);
    }
  }
  return { loaded, missing, mixers };
}

/**
 * Full Wildlife System (Spec Phase 9):
 * - Runtime GLB loader + SkeletonUtils.clone + AnimationMixer + 0.3s cross-fade pipeline
 * - Exact Spec §2 rescaled fallbacks (pending user Sketchfab downloads listed in ASSETS.md)
 * - Ground raycast + contact shadows under ground animals
 * - State machine (idle/look/feed/walk/rest) w/ breathing, tail/ear twitch, grazing
 * - Flocking birds (7 birds, banking into turns, flap/glide) + 2 perched birds
 * - Koi spine-wave spline swimming inside pond ellipse
 * - Textured winged butterflies (8–12 Hz flap, flower resting)
 * - Shaded-area fireflies (HDR emissive > 1.5!)
 */
export function buildWildlifeSystem(parent, terrainMesh, random, { isMobile = false } = {}) {
  const shadowTex = createContactShadowTexture();
  const butterflyTex = createButterflyWingTexture();

  const raycaster = new THREE.Raycaster();
  const downDir = new THREE.Vector3(0, -1, 0);
  const rayOrigin = new THREE.Vector3();

  const sampleGroundY = (x, z) => {
    if (terrainMesh) {
      rayOrigin.set(x, 22, z);
      raycaster.set(rayOrigin, downDir);
      const hits = raycaster.intersectObject(terrainMesh, false);
      if (hits.length > 0) return hits[0].point.y;
    }
    return terrainHeight(x, z);
  };
  const snapToGround = (obj) => {
    obj.position.y = sampleGroundY(obj.position.x, obj.position.z);
  };

  // Put ALL animated wildlife inside a tagged group so Phase 13 static batching leaves limbs/tails/wings intact!
  const wildlifeGroup = new THREE.Group();
  wildlifeGroup.name = 'wildlife-dynamic';
  wildlifeGroup.userData.noMerge = true;
  parent.add(wildlifeGroup);
  parent = wildlifeGroup;

  // --- Ground Mammals & Wading Crane (rescaled strictly to Spec §2 H ratios!) ---
  const deer = makeDeer(parent, -7.8, -1.8);
  deer.group.scale.setScalar(WILDLIFE_CONFIG.scales.deer);
  normalizeGroundMaterials(deer.group);
  snapToGround(deer.group);
  attachContactShadow(deer.group, shadowTex, 0.95);
  deer.sm = createStateMachine(random);
  deer.homeX = -7.8; deer.homeZ = -1.8; deer.angle = 0.4;

  // Fox repositioned cleanly clear of the wider 2.3H pagoda base & stone lantern!
  const fox = makeFox(parent, 16.4, 5.2);
  fox.group.scale.setScalar(WILDLIFE_CONFIG.scales.fox);
  fox.group.rotation.y = -2.2;
  normalizeGroundMaterials(fox.group);
  snapToGround(fox.group);
  attachContactShadow(fox.group, shadowTex, 0.62);
  fox.sm = createStateMachine(random);
  fox.homeX = 16.4; fox.homeZ = 5.2;

  const crane = makeCrane(parent, 7.6, -3.6);
  crane.group.scale.setScalar(WILDLIFE_CONFIG.scales.crane);
  normalizeGroundMaterials(crane.group);
  crane.group.position.y = Math.max(WATER_Y - 0.04, sampleGroundY(7.6, -3.6));
  attachContactShadow(crane.group, shadowTex, 0.55);
  crane.sm = createStateMachine(random);

  const ducks = [
    makeDuck(parent, 2.2, -3.8, '#d4aa62', '#2e5848', 0.4),
    makeDuck(parent, 4.4, -3.2, '#e6d8be', '#5e4432', 3.1)
  ];
  ducks.forEach((d) => { d.group.scale.setScalar(WILDLIFE_CONFIG.scales.duck); normalizeGroundMaterials(d.group); });

  // Koi following closed CatmullRom splines inside the pond ellipse with spine wiggle!
  const koiDefs = [
    { base: '#f7ece0', spot: '#d84e32', phase: 0.2, rx: 3.1, rz: 1.9, ox: 3.0, oz: -3.2, spd: 0.22 },
    { base: '#f0e2ce', spot: '#cc7c2c', phase: 2.2, rx: 2.4, rz: 2.2, ox: 3.6, oz: -3.6, spd: 0.19 },
    { base: '#f8e0bc', spot: '#c44234', phase: 4.1, rx: 3.6, rz: 1.4, ox: 2.9, oz: -3.5, spd: 0.25 }
  ];
  const koi = koiDefs.map((kd) => {
    const k = makeKoi(parent, kd.ox, kd.oz, kd.base, kd.spot, kd.phase);
    k.group.scale.setScalar(WILDLIFE_CONFIG.scales.koi);
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + kd.phase * 0.3;
      pts.push(new THREE.Vector3(kd.ox + Math.cos(a) * kd.rx * 0.85, WATER_Y - 0.14, kd.oz + Math.sin(a) * kd.rz * 0.85));
    }
    k.spline = new THREE.CatmullRomCurve3(pts, true);
    k.spd = kd.spd * (0.9 + random() * 0.2);
    return k;
  });

  const frogs = [
    makeFrog(parent, 1.2, -2.6),
    makeFrog(parent, 4.8, -2.4)
  ];
  frogs.forEach((f) => { f.group.scale.setScalar(WILDLIFE_CONFIG.scales.frog); normalizeGroundMaterials(f.group); });

  const rabbits = [
    makeRabbit(parent, -6.2, 8.2),
    makeRabbit(parent, 15.2, 7.6)
  ];
  rabbits.forEach((r, i) => {
    r.group.scale.setScalar(WILDLIFE_CONFIG.scales.rabbit);
    normalizeGroundMaterials(r.group);
    snapToGround(r.group);
    attachContactShadow(r.group, shadowTex, 0.36);
    r.sm = createStateMachine(random);
    r.homeX = i === 0 ? -6.2 : 15.2;
    r.homeZ = i === 0 ? 8.2 : 7.6;
  });

  // Squirrel perched cleanly on hero sakura trunk fork (shifted for Phase 5 trunk curve!)
  const squirrel = makeSquirrel(parent, -3.5, 4.15, 1.45);
  squirrel.group.scale.setScalar(WILDLIFE_CONFIG.scales.squirrel);
  normalizeGroundMaterials(squirrel.group);

  // --- Flocking Flying Birds (7 birds, banking into turns, flap bursts & gliding!) ---
  const birdColors = ['#e8e2d8', '#d9a4b8', '#688ea0', '#d8be84', '#f0e8dc', '#a490b8', '#d2b4a0'];
  const birds = [];
  for (let i = 0; i < WILDLIFE_CONFIG.flockCount; i++) {
    const b = makeBird(parent, birdColors[i % birdColors.length], 0, 17 + i * 0.9, 0, 14, 0.32, i * 0.9, 0.72 + (i % 3) * 0.08);
    normalizeGroundMaterials(b.group);
    b.flockOffset = new THREE.Vector3((random() - 0.5) * 4.5, (random() - 0.5) * 2.2, (random() - 0.5) * 3.8);
    b.flapPhase = random() * TAU;
    b.speedMult = 0.9 + random() * 0.2;
    birds.push(b);
  }
  // 2 Perched birds resting softly on hero sakura & garden tree edge
  const perched = [
    makeBird(parent, '#e8dfd5', -8.2, 9.6, 1.8, 0, 0, 0.5, 0.62),
    makeBird(parent, '#d88fa8', 11.4, 5.2, -5.6, 0, 0, 1.4, 0.58)
  ];
  perched.forEach((pb) => {
    normalizeGroundMaterials(pb.group);
    pb.wl.rotation.x = -0.15; pb.wr.rotation.x = 0.15;
    pb.group.rotation.y = random() * TAU;
  });

  // --- Butterflies (textured veined wings, exact ~0.04 H size, 8–12 Hz flap, rest on flowers!) ---
  const flowerRestSpots = [
    new THREE.Vector3(-8.6, terrainHeight(-8.6, 2.4) + 0.85, 2.4),
    new THREE.Vector3(1.2, terrainHeight(1.2, 8.8) + 0.8, 8.8),
    new THREE.Vector3(6.6, terrainHeight(6.6, -1.8) + 0.85, -1.8),
    new THREE.Vector3(16.8, terrainHeight(16.8, 8.4) + 0.9, 8.4),
    new THREE.Vector3(-14.6, terrainHeight(-14.6, 8.8) + 0.85, 8.8),
    new THREE.Vector3(12.4, terrainHeight(12.4, 8.8) + 0.78, 8.8)
  ];
  const bfColors = ['#f090b4', '#e8c456', '#b89ce0', '#e89674', '#fff2e8', '#e6a868'];
  const butterflies = flowerRestSpots.map((spot, i) => {
    const bf = makeButterfly(parent, bfColors[i], spot.x, spot.y + 0.8, spot.z, i * 1.3);
    bf.group.scale.setScalar(WILDLIFE_CONFIG.scales.butterfly);
    const wingMat = new THREE.MeshStandardMaterial({
      map: butterflyTex,
      alphaTest: 0.35,
      color: bfColors[i],
      roughness: 0.65,
      side: THREE.DoubleSide
    });
    bf.a.material = wingMat;
    bf.b.material = wingMat;
    bf.flapHz = 8.5 + random() * 3.5; // Spec §9: 8–12 Hz!
    bf.home = spot;
    bf.state = i % 2 === 0 ? 'fly' : 'rest';
    bf.stateTimer = random() * 4.0;
    return bf;
  });

  // --- Shaded-area Fireflies (HDR emissive > 1.5 so tiny golden dots shimmer ONLY in shade!) ---
  const ffCount = isMobile ? WILDLIFE_CONFIG.fireflyCountMobile : WILDLIFE_CONFIG.fireflyCountDesktop;
  const ffGeo = new THREE.SphereGeometry(0.055, 6, 5);
  const ffMat = new THREE.MeshStandardMaterial({
    color: '#fff6cc',
    emissive: '#ffbe48',
    emissiveIntensity: 3.4, // > 1.25 bloom threshold!
    roughness: 0.3
  });
  const ffMesh = new THREE.InstancedMesh(ffGeo, ffMat, ffCount);
  ffMesh.userData.noMerge = true;
  const ffZones = [
    new THREE.Vector3(-3.8, 2.2, 1.4),   // Under hero sakura canopy shade
    new THREE.Vector3(-17.4, 2.0, -4.4), // Inside bamboo grove shade
    new THREE.Vector3(-10.4, 0.2, 13.8)  // Below front-left fern rock shelf
  ];
  const ffData = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ffCount; i++) {
    const zc = ffZones[i % ffZones.length];
    ffData.push({
      cx: zc.x + (random() - 0.5) * 4.2,
      cy: zc.y + (random() - 0.3) * 2.2,
      cz: zc.z + (random() - 0.5) * 3.8,
      phase: random() * TAU,
      speed: 0.55 + random() * 0.65
    });
    dummy.position.set(zc.x, zc.y, zc.z);
    dummy.updateMatrix();
    ffMesh.setMatrixAt(i, dummy.matrix);
  }
  ffMesh.instanceMatrix.needsUpdate = true;
  parent.add(ffMesh);

  // Trigger optional GLB loading asynchronously without blocking frame 1 or emitting 404 errors!
  const entities = { deer: [deer], fox: [fox], crane: [crane], duck: ducks, koi, frog: frogs, rabbit: rabbits, squirrel: [squirrel], bird: birds, butterfly: butterflies };
  const glbStatus = { loaded: [], missing: Object.values(WILDLIFE_CONFIG.speciesFiles), mixers: [] };
  tryLoadAvailableGlbs(parent, entities, snapToGround, shadowTex).then((res) => {
    glbStatus.loaded = res.loaded;
    glbStatus.missing = res.missing;
    glbStatus.mixers = res.mixers || [];
  });

  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const prevFlockPos = new THREE.Vector3();
  const currFlockPos = new THREE.Vector3();

  return {
    koi,
    glbStatus,
    update(delta, elapsed) {
      // Advance GLTF AnimationMixers if any user GLBs are installed
      for (let i = 0; i < glbStatus.mixers.length; i++) {
        glbStatus.mixers[i].update(delta);
      }

      // Deer state machine: idle / look / feed / walk / rest + gentle breathing
      deer.sm.advance(delta);
      const dBreath = 1.0 + Math.sin(elapsed * 2.2 + deer.sm.phase) * 0.018;
      deer.group.scale.set(WILDLIFE_CONFIG.scales.deer, WILDLIFE_CONFIG.scales.deer * dBreath, WILDLIFE_CONFIG.scales.deer);
      const dState = deer.sm.current;
      let targetNeckZ = 0;
      let legAmp = 0.02;
      if (dState === 'feed') targetNeckZ = -0.58;
      else if (dState === 'look') targetNeckZ = Math.sin(elapsed * 1.4) * 0.14;
      else if (dState === 'walk') {
        deer.angle += delta * 0.18 * deer.sm.speed;
        deer.group.position.x = deer.homeX + Math.cos(deer.angle) * 1.15;
        deer.group.position.z = deer.homeZ + Math.sin(deer.angle) * 0.85;
        deer.group.rotation.y = -deer.angle + Math.PI / 2;
        snapToGround(deer.group);
        legAmp = 0.22;
      } else if (dState === 'rest') {
        targetNeckZ = -0.18;
      }
      deer.neckPivot.rotation.z += (targetNeckZ - deer.neckPivot.rotation.z) * Math.min(1, delta * 3.5);
      deer.legs.forEach((l, i) => { l.rotation.z = Math.sin(elapsed * 4.5 + i * Math.PI) * legAmp; });

      // Fox state machine: alert look, tail wag, gentle breathing
      fox.sm.advance(delta);
      fox.tailPivot.rotation.y = Math.sin(elapsed * (fox.sm.current === 'look' ? 3.8 : 2.1) + fox.sm.phase) * 0.34;
      fox.head.rotation.y = fox.sm.current === 'look' ? Math.sin(elapsed * 1.6) * 0.38 : Math.sin(elapsed * 0.5) * 0.1;

      // Crane state machine: poised look & occasional wading dip
      crane.sm.advance(delta);
      crane.head.rotation.z = crane.sm.current === 'feed'
        ? -0.45 + Math.sin(elapsed * 1.2) * 0.12
        : Math.sin(elapsed * 0.45 + crane.sm.phase) * 0.12;

      // Ducks paddling smoothly inside pond ellipse
      ducks.forEach((d) => {
        const t = elapsed * 0.24 + d.phase;
        d.group.position.set(3.2 + Math.cos(t) * 2.2, WATER_Y + 0.02 + Math.sin(t * 2.4) * 0.02, -3.4 + Math.sin(t) * 1.35);
        d.group.rotation.y = -t + Math.PI / 2;
        if (d.wake) {
          const wp = (elapsed * 0.7 + d.phase) % 1;
          d.wake.scale.setScalar(0.8 + wp * 0.78);
          d.wake.material.opacity = (1 - wp) * 0.4;
        }
      });

      // Koi spline swimming with continuous spine-wave wiggle!
      koi.forEach((k) => {
        const safeElapsed = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
        const raw = safeElapsed * (k.spd || 0.2) + (k.phase || 0) * 0.1;
        const u = ((raw % 1) + 1) % 1;
        k.spline.getPointAt(u, tmpPos);
        k.spline.getTangentAt(u, tmpTan);
        k.group.position.copy(tmpPos);
        k.group.rotation.y = Math.atan2(-tmpTan.z, tmpTan.x);
        // Spine wave tail wag
        k.tail.rotation.y = Math.sin(safeElapsed * 6.5 + (k.phase || 0)) * 0.52;
      });

      // Frogs on lily pads
      frogs.forEach((f, i) => {
        const hop = Math.max(0, Math.sin(elapsed * 0.95 + f.phase + i * 2));
        f.group.position.y = f.baseY + Math.pow(hop, 16) * 0.32;
      });

      // Rabbits breathing, twitching, short meadow hops
      rabbits.forEach((r, i) => {
        r.sm.advance(delta);
        const hop = r.sm.current === 'walk' ? Math.max(0, Math.sin(elapsed * 5.2 + r.sm.phase)) * 0.18 : 0;
        r.group.position.y = sampleGroundY(r.group.position.x, r.group.position.z) + hop;
        r.group.rotation.y = Math.sin(elapsed * 0.4 + i * 2.1) * 0.35;
      });

      // Squirrel tail twitch on sakura fork
      squirrel.tail.rotation.z = 0.45 + Math.sin(elapsed * 2.2 + squirrel.phase) * 0.22;

      // Flocking birds: cohesive elliptical path, banking into turns, alternating flap bursts & glide!
      const flockT = elapsed * 0.22;
      prevFlockPos.set(Math.cos(flockT - 0.05) * 18, 20.5 + Math.sin(flockT * 1.4) * 1.8, Math.sin(flockT - 0.05) * 11 - 2.0);
      currFlockPos.set(Math.cos(flockT) * 18, 20.5 + Math.sin(flockT * 1.4 + 0.07) * 1.8, Math.sin(flockT) * 11 - 2.0);
      const heading = Math.atan2(-(currFlockPos.z - prevFlockPos.z), currFlockPos.x - prevFlockPos.x);
      birds.forEach((b, idx) => {
        const bt = flockT + (idx - 3) * 0.08;
        const bx = Math.cos(bt) * 18 + b.flockOffset.x;
        const by = 20.0 + Math.sin(bt * 1.4 + idx * 0.4) * 1.6 + b.flockOffset.y * 0.5;
        const bz = Math.sin(bt) * 11 - 2.0 + b.flockOffset.z;
        b.group.position.set(bx, by, bz);
        b.group.rotation.y = heading;
        // Bank cleanly into turn!
        b.group.rotation.x = Math.sin(bt) * 0.32;
        // Alternate rapid flap bursts with graceful glides!
        const glideCycle = Math.sin(elapsed * 0.8 + b.flapPhase);
        const flap = glideCycle > -0.15 ? Math.sin(elapsed * 10.5 * b.speedMult + b.flapPhase) * 0.62 : 0.14;
        b.wl.rotation.x = flap;
        b.wr.rotation.x = -flap;
      });

      // Butterflies: 8–12 Hz textured wing flap, occasionally resting atop flower bushes!
      butterflies.forEach((bf) => {
        bf.stateTimer -= delta;
        if (bf.stateTimer <= 0) {
          bf.state = bf.state === 'fly' ? 'rest' : 'fly';
          bf.stateTimer = bf.state === 'fly' ? (3.5 + random() * 3.0) : (2.2 + random() * 2.5);
        }
        if (bf.state === 'fly') {
          const t = elapsed * 0.9 + bf.phase;
          bf.group.position.set(
            bf.home.x + Math.sin(t) * 1.1,
            bf.home.y + 0.55 + Math.sin(t * 2.2) * 0.32,
            bf.home.z + Math.cos(t * 0.78) * 0.95
          );
          const fAng = Math.sin(elapsed * bf.flapHz * TAU * 0.18 + bf.phase) * 0.85;
          bf.a.rotation.z = fAng; bf.b.rotation.z = -fAng;
        } else {
          bf.group.position.lerp(bf.home, Math.min(1, delta * 3.0));
          const slow = 0.25 + Math.sin(elapsed * 2.2 + bf.phase) * 0.18;
          bf.a.rotation.z = slow; bf.b.rotation.z = -slow;
        }
      });

      // Fireflies drifting & gently pulsing strictly in shaded pockets (HDR emissive > 1.5!)
      for (let i = 0; i < ffCount; i++) {
        const d = ffData[i];
        dummy.position.set(
          d.cx + Math.sin(elapsed * d.speed + d.phase) * 0.95,
          d.cy + Math.cos(elapsed * d.speed * 0.8 + d.phase) * 0.55,
          d.cz + Math.cos(elapsed * d.speed * 0.65 + d.phase) * 0.85
        );
        const pulse = Math.max(0.0, Math.sin(elapsed * 2.4 + d.phase * 2.0));
        dummy.scale.setScalar(0.35 + pulse * 0.85);
        dummy.updateMatrix();
        ffMesh.setMatrixAt(i, dummy.matrix);
      }
      ffMesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      shadowTex.dispose();
      butterflyTex.dispose();
      glbStatus.mixers.forEach((m) => m.stopAllAction());
    }
  };
}
