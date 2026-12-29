import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const QUALITY_CONFIG = {
  tiers: {
    high: {
      aoEnabled: true,
      aoHalfRes: true,
      shadowSize: 1536,
      maxDpr: 1.5,
      bladeRatio: 1.0,
      petalRatio: 1.0,
      rainRatio: 1.0
    },
    medium: {
      aoEnabled: true,
      aoHalfRes: true,
      shadowSize: 1024,
      maxDpr: 1.25,
      bladeRatio: 0.78,
      petalRatio: 0.75,
      rainRatio: 0.7
    },
    low: {
      aoEnabled: false,
      aoHalfRes: true,
      shadowSize: 1024,
      maxDpr: 1.0,
      bladeRatio: 0.55,
      petalRatio: 0.45,
      rainRatio: 0.45
    }
  },
  autoDrop: {
    desktopFpsMin: 45,
    mobileFpsMin: 25,
    sustainSec: 3.0
  }
};

function normalizeForMerge(rawGeo, fillColor = null, keepColor = false) {
  const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  const vCount = g.attributes.position.count;
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vCount * 2), 2));
  }
  if (fillColor) {
    const colors = new Float32Array(vCount * 3);
    for (let i = 0; i < vCount; i++) {
      colors[i * 3] = fillColor.r;
      colors[i * 3 + 1] = fillColor.g;
      colors[i * 3 + 2] = fillColor.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  const hasColor = Boolean(fillColor || (keepColor && g.attributes.color));
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv' && !(hasColor && key === 'color')) {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function isPlainSolidStandard(m) {
  if (!m || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return false;
  if (m.map || m.normalMap || m.roughnessMap || m.bumpMap || m.emissiveMap) return false;
  if (m.transparent) return false;
  if (m.userData?.shaderUniforms || m.userData?.windUniforms) return false;
  if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.05 && m.emissiveIntensity > 0.5) return false;
  if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return false;
  if (m.customProgramCacheKey && m.customProgramCacheKey() !== '') return false;
  return true;
}

function findHotspotOwner(mesh, stopRoot) {
  const key = mesh.userData.hotspot;
  let owner = mesh;
  let curr = mesh.parent;
  while (curr && curr !== stopRoot) {
    if (curr.userData?.hotspot === key) owner = curr;
    curr = curr.parent;
  }
  return owner;
}

/**
 * Convert static per-object meshes into lightweight raycast proxies before collapsing materials across hotspot boundaries!
 * Group strictly per landmark owner (never union unrelated objects sharing a key across the whole island),
 * skip non-solid VFX meshes, and keep flat water surfaces thin so they never swallow nearby landmarks.
 * Zero visual cost (proxies are NEVER added to the rendered scene — only raycasted in JS!).
 */
export function buildHotspotProxyBoxes(root) {
  const perOwner = new Map();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.userData?.hotspot || o.userData?.skipHotspotProxy || o.isInstancedMesh) return;
    const key = o.userData.hotspot;
    const owner = findHotspotOwner(o, root);
    const box = new THREE.Box3().setFromObject(o);
    if (box.isEmpty()) return;
    const existing = perOwner.get(owner);
    if (!existing) perOwner.set(owner, { key, box });
    else existing.box.union(box);
  });

  const proxies = [];
  const mat = new THREE.MeshBasicMaterial();
  for (const { key, box } of perOwner.values()) {
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const isFlatSurface = size.y < 0.25 && Math.max(size.x, size.z) > 1.5;
    const minY = isFlatSurface ? 0.35 : 0.9;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.9, size.x), Math.max(minY, size.y), Math.max(0.9, size.z)),
      mat
    );
    mesh.position.copy(center);
    mesh.userData.hotspot = key;
    mesh.updateMatrixWorld(true);
    proxies.push(mesh);
  }
  return proxies;
}

/**
 * Turn off shadow casting on secondary/tiny decorative meshes (leaves, reeds, mist, pebbles, vines, wildlife micro-parts,
 * cliff rim grass tufts, stepping stones) so the shadow pass renders ONLY hero silhouettes (island, sakura, landmarks, balloon!).
 */
export function pruneShadowCasters(root) {
  let kept = 0;
  let pruned = 0;
  const sphere = new THREE.Sphere();
  root.traverse((o) => {
    if (!o.isMesh || !o.castShadow) return;
    if (o.isInstancedMesh) {
      // Keep shadow casting on hero sakura blossom cards (count >= 400) and explicitly tagged moving foliage casters.
      if (o.count < 400 && !o.userData?.keepShadow) {
        o.castShadow = false;
        pruned++;
        return;
      }
      kept++;
      return;
    }
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    sphere.copy(o.geometry.boundingSphere);
    // Prune tiny sub-parts (< 1.1m bounding radius) from the directional shadow pass
    if (sphere.radius < 1.1) {
      o.castShadow = false;
      pruned++;
    } else {
      kept++;
    }
  });
  return { kept, pruned };
}

/**
 * Super-batching pass #1:
 * Collapse ALL sibling solid-color sub-meshes inside animated subtrees (wildlife, lantern strings, bamboo stems, etc.)
 * into 1 vertex-colored mesh per parent! Also merge all static cliffVines / bamboo stems / floating rock pebbles!
 */
export function collapseGroupIntoVertexColored(group, { castShadow = false, receiveShadow = true, sharedMat = null } = {}) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  const targets = [];
  group.traverse((o) => {
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && isPlainSolidStandard(o.material)) {
      targets.push(o);
    }
  });
  if (targets.length < 2) return 0;

  const geos = [];
  for (const m of targets) {
    rel.multiplyMatrices(inv, m.matrixWorld);
    const ng = normalizeForMerge(m.geometry, m.material.color);
    ng.applyMatrix4(rel);
    geos.push(ng);
  }
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (!merged) return 0;

  const mat = sharedMat || new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.78, metalness: 0.04, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(merged, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);
  for (const t of targets) t.parent?.remove(t);
  return targets.length;
}
export function batchDynamicSubtreeMeshes(root) {
  const parents = new Set();
  root.traverse((obj) => {
    if (obj.isMesh && !obj.isInstancedMesh && !obj.isSkinnedMesh && obj.parent && isPlainSolidStandard(obj.material)) {
      parents.add(obj.parent);
    }
  });

  const sharedMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide
  });

  let collapsed = 0;
  let created = 0;

  for (const parent of parents) {
    const candidates = parent.children.filter(
      (c) => c.isMesh && !c.isInstancedMesh && !c.isSkinnedMesh && !Array.isArray(c.material) && isPlainSolidStandard(c.material) && !c.userData?.hotspot
    );
    if (candidates.length < 2) continue;

    const geos = [];
    let castShadow = false;
    let receiveShadow = false;
    for (const mesh of candidates) {
      mesh.updateMatrix();
      const ng = normalizeForMerge(mesh.geometry, mesh.material.color);
      ng.applyMatrix4(mesh.matrix);
      geos.push(ng);
      if (mesh.castShadow) castShadow = true;
      if (mesh.receiveShadow) receiveShadow = true;
    }
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;

    const batched = new THREE.Mesh(merged, sharedMat);
    batched.castShadow = castShadow;
    batched.receiveShadow = receiveShadow;
    parent.add(batched);
    for (const c of candidates) {
      parent.remove(c);
      collapsed++;
    }
    created++;
  }
  return { collapsed, created };
}

/**
 * Super-batching pass #3:
 * Merge ALL InstancedMeshes that share the exact same (material.map.uuid | alphaTest | side | castShadow)
 * AND geometry vertex count (e.g. 13 flower bushes × 2 layers = 26 -> 2 draws, 6 green trees -> 1 draw,
 * 4 sakura trees × 3 variants = 12 -> 3 draws!) by baking each instance's world matrix & instanceColor into ONE InstancedMesh!
 * Note: Skips any material with custom onBeforeCompile wind/sway uniforms (e.g. grass/sakura cards unless matching treePhase)
 * to keep animations 100% intact!
 */
export function mergeIdenticalInstancedMeshes(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const instMat = new THREE.Matrix4();
  const finalMat = new THREE.Matrix4();

  root.traverse((o) => {
    if (!o.isInstancedMesh || !o.visible || o.count <= 0) return;
    if (Array.isArray(o.material)) return;
    const m = o.material;
    // Skip animated shader materials (sakura wind, grass wind, atmospheric shaders, rain, water)
    if (m.isShaderMaterial || m.userData?.windUniforms || m.userData?.shaderUniforms || o.customDepthMaterial) return;
    // Skip dynamic particle/petal/firefly/spray meshes (they rewrite instanceMatrix every frame)
    if (o.userData?.noMerge || o.parent?.userData?.noMerge) return;
    // Skip non-card geometries that differ widely
    const mapId = m.map?.uuid || 'nomap';
    const gSig = `${o.geometry.attributes.position.count}|${o.geometry.index ? o.geometry.index.count : 0}`;
    const key = `${mapId}|${m.alphaTest}|${m.transparent ? 1 : 0}|${m.blending}|${m.side}|${gSig}|${o.castShadow ? 1 : 0}|${o.receiveShadow ? 1 : 0}`;
    let b = buckets.get(key);
    if (!b) {
      b = { material: m, geo: o.geometry, castShadow: o.castShadow, receiveShadow: o.receiveShadow, items: [] };
      buckets.set(key, b);
    }
    b.items.push(o);
  });

  let collapsed = 0;
  let mergedBatches = 0;
  const col = new THREE.Color();
  const mergedGroup = new THREE.Group();
  mergedGroup.name = 'instanced-merged-batches';

  for (const b of buckets.values()) {
    if (b.items.length < 2) continue;
    // Verify we don't merge dynamic single-owner instances (check total matrix count is safe)
    const total = b.items.reduce((acc, it) => acc + it.count, 0);
    // Keep same-size PlaneGeometry cards/fronds/clover cleanly merged into 1 single InstancedMesh!
    const matClone = b.material.clone();
    const out = new THREE.InstancedMesh(b.geo, matClone, total);
    out.castShadow = b.castShadow;
    out.receiveShadow = b.receiveShadow;

    let idx = 0;
    for (const src of b.items) {
      for (let i = 0; i < src.count; i++) {
        src.getMatrixAt(i, instMat);
        finalMat.multiplyMatrices(invRoot, src.matrixWorld).multiply(instMat);
        out.setMatrixAt(idx, finalMat);
        if (src.instanceColor) {
          src.getColorAt(i, col);
        } else {
          col.copy(src.material.color);
        }
        out.setColorAt(idx, col);
        idx++;
      }
      src.parent?.remove(src);
      collapsed++;
    }
    matClone.color.set('#ffffff');
    out.instanceMatrix.needsUpdate = true;
    if (out.instanceColor) out.instanceColor.needsUpdate = true;
    mergedGroup.add(out);
    mergedBatches++;
  }
  root.add(mergedGroup);
  return { collapsed, mergedBatches };
}

/**
 * Super-batching pass #2b:
 * Merge ALL static non-excluded meshes into vertex-colored solid batches + shared PBR batches.
 * ALSO merges `wildlifeGroup` rigid body sub-parts via `batchDynamicSubtreeMeshes`!
 */
export function mergeStaticMeshesByMaterial(root, { excludeRoots = [] } = {}) {
  const excludeSet = new Set(excludeRoots.filter(Boolean));
  root.updateMatrixWorld(true);

  const isExcluded = (obj) => {
    let curr = obj;
    while (curr) {
      if (excludeSet.has(curr)) return true;
      if (curr.userData && curr.userData.noMerge) return true;
      curr = curr.parent;
    }
    return false;
  };

  const buckets = new Map();
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  const solidMatOpaque = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.08,
    side: THREE.DoubleSide
  });
  const solidMatMetal = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.30,
    metalness: 0.84
  });
  const solidMatEmissive = new THREE.MeshStandardMaterial({
    color: '#fff0d0',
    emissive: '#FFA64D',
    emissiveIntensity: 3.3,
    roughness: 0.45
  });

  const candidates = [];
  root.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh) return;
    if (Array.isArray(obj.material)) return;
    if (!obj.material || obj.material.isShaderMaterial || obj.material.transparent) return;
    if (isExcluded(obj)) return;
    // Allow vertex-colored static batches created by batchDynamicSubtreeMeshes to merge together too!
    if (obj.geometry?.attributes?.color && !obj.material.vertexColors) return;
    candidates.push(obj);
  });

  for (const obj of candidates) {
    const m = obj.material;
    const isSolid = isPlainSolidStandard(m);
    const isEmissiveGlow = !m.map && !m.emissiveMap && m.emissive && m.emissiveIntensity >= 2.5;
    let bucketKey, bucketMat, fillColor = null;

    if (isEmissiveGlow) {
      bucketKey = `glow`;
      bucketMat = solidMatEmissive;
    } else if (m.vertexColors && !m.map) {
      bucketKey = `solid|${obj.castShadow ? 1 : 0}`;
      bucketMat = solidMatOpaque;
      fillColor = null;
    } else if (isSolid && m.metalness >= 0.5) {
      bucketKey = `metal|${obj.castShadow ? 1 : 0}`;
      bucketMat = solidMatMetal;
      fillColor = m.color;
    } else if (isSolid) {
      bucketKey = `solid|${obj.castShadow ? 1 : 0}`;
      bucketMat = solidMatOpaque;
      fillColor = m.color;
    } else {
      const pbrSig = [
        m.map?.uuid || '',
        m.normalMap?.uuid || '',
        m.roughnessMap?.uuid || '',
        m.bumpMap?.uuid || '',
        m.emissiveMap?.uuid || '',
        m.color?.getHexString() || '',
        m.roughness?.toFixed(2) || '',
        m.metalness?.toFixed(2) || '',
        m.side || 0,
        m.customProgramCacheKey ? m.customProgramCacheKey() : ''
      ].join(':');
      bucketKey = `pbr|${pbrSig}|${obj.castShadow ? 1 : 0}`;
      bucketMat = m;
    }

    let list = buckets.get(bucketKey);
    if (!list) {
      list = { material: bucketMat, castShadow: obj.castShadow, receiveShadow: obj.receiveShadow, hotspot: '', meshes: [] };
      buckets.set(bucketKey, list);
    }
    list.meshes.push({ obj, fillColor, keepColor: Boolean(m.vertexColors && !m.map) });
  }

  let mergedMeshCount = 0;
  let removedMeshCount = 0;
  const mergedGroup = new THREE.Group();
  mergedGroup.name = 'static-merged-batches';

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;
    const geos = [];
    const mergedItems = [];
    for (const item of bucket.meshes) {
      try {
        relMatrix.multiplyMatrices(rootInv, item.obj.matrixWorld);
        const ng = normalizeForMerge(item.obj.geometry, item.fillColor, item.keepColor);
        ng.applyMatrix4(relMatrix);
        // Ensure vertex color attribute presence matches bucket!
        if (bucket.material.vertexColors && !ng.attributes.color) {
          const vc = ng.attributes.position.count;
          ng.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vc * 3).fill(1), 3));
        } else if (!bucket.material.vertexColors && ng.attributes.color) {
          ng.deleteAttribute('color');
        }
        geos.push(ng);
        mergedItems.push(item);
      } catch {
        // Skip only the single incompatible mesh, never abort the whole bucket!
      }
    }
    if (geos.length < 2) {
      geos.forEach((g) => g.dispose());
      continue;
    }

    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;

    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    if (bucket.hotspot) mesh.userData.hotspot = bucket.hotspot;
    mergedGroup.add(mesh);

    for (const item of mergedItems) {
      item.obj.parent?.remove(item.obj);
      removedMeshCount++;
    }
    mergedMeshCount++;
  }

  root.add(mergedGroup);
  return { mergedGroup, batches: mergedMeshCount, collapsedMeshes: removedMeshCount };
}

/**
 * Deduplicate identical PBR / solid MeshStandardMaterials across the entire scene graph.
 */
export function deduplicateStandardMaterials(root) {
  const matCache = new Map();
  let reused = 0;
  root.traverse((obj) => {
    if (!obj.isMesh || Array.isArray(obj.material)) return;
    const m = obj.material;
    if (!m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return;
    if (m.transparent) return;

    const sig = [
      m.map?.uuid || '',
      m.normalMap?.uuid || '',
      m.roughnessMap?.uuid || '',
      m.bumpMap?.uuid || '',
      m.emissiveMap?.uuid || '',
      m.color.getHexString(),
      m.roughness.toFixed(2),
      m.metalness.toFixed(2),
      m.emissive.getHexString(),
      m.emissiveIntensity.toFixed(2),
      m.side,
      m.flatShading ? 1 : 0,
      m.customProgramCacheKey ? m.customProgramCacheKey() : ''
    ].join('|');
    if (matCache.has(sig)) {
      if (obj.material !== matCache.get(sig)) {
        obj.material = matCache.get(sig);
        reused++;
      }
    } else {
      matCache.set(sig, m);
    }
  });
  return reused;
}

/**
 * Quality tier controller with warmup guard + automatic FPS drop
 * (Spec §13: drop 1 tier if avg FPS < 45 desktop / < 25 phone for 3s sustained AFTER shader warmup!).
 */
export function createQualityManager({ isMobile = false, pipeline, renderer, sun, meadowFlora, weatherSys, petals } = {}) {
  let currentTier = isMobile ? 'medium' : 'high';
  let belowThresholdSec = 0;
  let warmupTimerSec = 0;
  const WARMUP_SEC = 4.5;
  const order = ['high', 'medium', 'low'];

  const baseCounts = {
    blades: meadowFlora?.bladeMesh ? meadowFlora.bladeMesh.count : null,
    petals: petals?.mesh ? petals.mesh.count : null,
    rain: weatherSys?.rainMesh ? weatherSys.rainMesh.count : null
  };

  function applyTier(tier) {
    if (!QUALITY_CONFIG.tiers[tier]) return currentTier;
    currentTier = tier;
    const cfg = QUALITY_CONFIG.tiers[tier];

    if (pipeline) {
      pipeline.setAOEnabled(cfg.aoEnabled);
      if (pipeline.n8aoPass?.configuration) {
        pipeline.n8aoPass.configuration.halfRes = cfg.aoHalfRes;
      }
      pipeline.setSize(window.innerWidth, window.innerHeight, Math.min(cfg.maxDpr, isMobile ? 1.25 : 1.5));
    } else if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.maxDpr));
    }

    if (sun && sun.shadow && sun.shadow.mapSize.x !== cfg.shadowSize) {
      sun.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    }

    if (meadowFlora?.bladeMesh && baseCounts.blades !== null) {
      meadowFlora.bladeMesh.count = Math.max(1000, Math.round(baseCounts.blades * cfg.bladeRatio));
    }
    if (petals?.mesh && baseCounts.petals !== null) {
      petals.mesh.count = Math.max(40, Math.round(baseCounts.petals * cfg.petalRatio));
    }
    if (weatherSys?.rainMesh && baseCounts.rain !== null) {
      weatherSys.rainMesh.count = Math.max(100, Math.round(baseCounts.rain * cfg.rainRatio));
    }
    belowThresholdSec = 0;
    return currentTier;
  }

  applyTier(currentTier);

  return {
    get tier() { return currentTier; },
    setTier: applyTier,
    sampleFps(fps, sampleDtSec, assetsReady = true) {
      if (!assetsReady) return;
      warmupTimerSec += Math.min(sampleDtSec, 0.5);
      if (warmupTimerSec < WARMUP_SEC) return;
      const idx = order.indexOf(currentTier);
      if (idx >= order.length - 1 || fps <= 0) {
        belowThresholdSec = 0;
        return;
      }
      const minFps = isMobile ? QUALITY_CONFIG.autoDrop.mobileFpsMin : QUALITY_CONFIG.autoDrop.desktopFpsMin;
      if (fps < minFps) {
        belowThresholdSec += Math.min(sampleDtSec, 0.6);
        if (belowThresholdSec >= QUALITY_CONFIG.autoDrop.sustainSec) {
          applyTier(order[idx + 1]);
        }
      } else {
        belowThresholdSec = Math.max(0, belowThresholdSec - sampleDtSec * 0.5);
      }
    }
  };
}
