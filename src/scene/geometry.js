import * as THREE from 'three';

const TAU = Math.PI * 2;
export const WATER_Y = -0.35;
export const UPPER_ISLAND_CENTER = new THREE.Vector3(-11.2, 9.6, -10.8);
export const MINI_ISLAND_CENTER = new THREE.Vector3(21.5, 4.4, -12.5);

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Deterministic 2D hash / value noise / fBM for sculptural terrain and cliffs.
function hash2(ix, iz) {
  const h = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

export function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x, z, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * (noise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.04;
    amp *= 0.48;
  }
  return value;
}

// Organic irregular lobed outline radius for the main floating island (polar angle in radians).
export function mainIslandRadius(angle) {
  const baseRx = 22.8;
  const baseRz = 17.6;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const ellipse = (baseRx * baseRz) / Math.hypot(baseRz * c, baseRx * s);
  const lobe =
    Math.sin(angle * 3 + 0.5) * 1.9 +
    Math.cos(angle * 5 - 1.1) * 1.15 +
    Math.sin(angle * 7 + 2.2) * 0.65;
  return ellipse + lobe;
}

export function isInsideMainIsland(x, z, margin = 0) {
  const a = Math.atan2(z, x);
  const r = Math.hypot(x, z);
  return r <= mainIslandRadius(a) - margin;
}

// Exact height of the main plateau (carves the central pond and outflow stream cleanly!).
export function terrainHeight(x, z) {
  const r = Math.hypot(x, z);
  const edgeR = mainIslandRadius(Math.atan2(z, x));
  const rimT = clamp(r / edgeR, 0, 1.25);

  // Rolling mossy swells: higher north-west sakura ridge & east pagoda hill.
  const ridgeNW = 1.65 * Math.exp(-((x + 6.5) ** 2 + (z + 2.5) ** 2) / 95);
  const ridgeEast = 1.1 * Math.exp(-((x - 14) ** 2 + (z + 4.5) ** 2) / 72);
  const ridgeWest = 0.9 * Math.exp(-((x + 15) ** 2 + (z - 5) ** 2) / 68);
  const micro = fbm(x * 0.095, z * 0.095, 3) * 0.55;

  // Flat-ish courtyard terrace around the twisted sword (4.2, 4.8) so flagstones sit cleanly.
  const courtBlend = 1 - smoothstep(3.8, 7.6, Math.hypot(x - 4.2, z - 4.8));
  let h = 0.25 + ridgeNW + ridgeEast + ridgeWest + micro;
  h = h * (1 - courtBlend) + 0.42 * courtBlend;

  // Central pond depression centered at (3.2, -3.4).
  const pondDist = Math.hypot((x - 3.2) / 6.3, (z + 3.4) / 4.8);
  const pondCarve = 1 - smoothstep(0.62, 1.18, pondDist);
  h -= pondCarve * 2.15;

  // Carved outflow stream running from pond SE edge (6.5, -0.5) toward cliff waterfall at (11.2, 13.8).
  const st = clamp((z + 0.8) / 14.5, 0, 1);
  const streamCx = 5.4 + st * 5.8 + Math.sin(st * Math.PI * 1.4) * 1.3;
  const streamDist = Math.abs(x - streamCx);
  if (z > -2.5 && z < 18) {
    const channelMask = smoothstep(-2.5, 0.5, z);
    const streamCarve = (1 - smoothstep(0.95, 2.55, streamDist)) * channelMask;
    h -= streamCarve * 1.15;
  }

  // Slight lip roll-down right at the jagged rocky rim.
  const lipDrop = smoothstep(0.88, 1.03, rimT) * 0.85;
  h -= lipDrop;

  return h;
}

export function upperIslandRadius(angle) {
  return 7.4 + Math.sin(angle * 3 - 0.8) * 1.1 + Math.cos(angle * 5 + 0.4) * 0.55;
}

export function upperIslandHeight(localX, localZ) {
  const r = Math.hypot(localX, localZ);
  const edge = upperIslandRadius(Math.atan2(localZ, localX));
  const bump = fbm(localX * 0.22 + 12, localZ * 0.22 - 4, 3) * 0.45;
  const springCarve = 1 - smoothstep(1.1, 3.2, Math.hypot(localX - 1.8, localZ - 2.6));
  const lip = smoothstep(0.84, 1.05, r / edge) * 0.55;
  return 0.4 + bump - springCarve * 0.72 - lip;
}

// Build a sculpted floating island with mossy grass top cap, draped turf rim, and jagged inverted cliff underside!
export function buildFloatingIsland({
  radiusFn,
  heightFn,
  radialSegments = 84,
  topRings = 18,
  cliffRings = 16,
  depth = 15.5,
  mossDrop = 1.9,
  groundMaterial,
  rockMaterial,
  grassRimMaterial,
  seedOffset = 0,
  keelOffsetX = -1.2,
  keelOffsetZ = 0.4
}) {
  const group = new THREE.Group();

  // --- 1. Top lush mossy terrain cap ---
  const topVerts = [];
  const topUvs = [];
  const topColors = [];
  const topIndices = [];

  const cLush = new THREE.Color('#6db246');
  const cDeep = new THREE.Color('#3b6e2f');
  const cSun = new THREE.Color('#8ec852');
  const cBank = new THREE.Color('#786346');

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
      topUvs.push(x * 0.08 + 0.5, z * 0.08 + 0.5);

      const n = fbm(x * 0.14 + seedOffset, z * 0.14 - seedOffset, 2) * 0.5 + 0.5;
      const c = cDeep.clone().lerp(cLush, clamp(0.35 + n * 0.65, 0, 1));
      if (y > 0.7) c.lerp(cSun, clamp((y - 0.7) * 0.45, 0, 0.55));
      if (y < WATER_Y + 0.35) c.lerp(cBank, clamp((WATER_Y + 0.35 - y) * 0.9, 0, 0.85));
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

  // --- 2. Craggy sculpted inverted floating cliff underside ---
  const cliffVerts = [];
  const cliffUvs = [];
  const cliffColors = [];
  const cliffIndices = [];

  const cTopRock = new THREE.Color('#b88d6a');
  const cMidRock = new THREE.Color('#8c684b');
  const cDarkKeel = new THREE.Color('#533d30');
  const cMoss = new THREE.Color('#66a145');

  for (let ir = 0; ir <= cliffRings; ir++) {
    const v = ir / cliffRings; // 0 = plateau rim, 1 = bottom crag tip
    // Overhanging bulbous upper shoulder -> jagged tapering rock keel!
    const profileScale = v < 0.16
      ? 1.0 + Math.sin((v / 0.16) * Math.PI) * 0.045
      : Math.pow(1 - (v - 0.16) / 0.84, 0.72);

    for (let ia = 0; ia <= radialSegments; ia++) {
      const angle = (ia / radialSegments) * TAU;
      const edgeR = radiusFn(angle);
      const rimX = Math.cos(angle) * edgeR;
      const rimZ = Math.sin(angle) * edgeR;
      const rimY = heightFn(rimX, rimZ);

      // Multi-scale angular crag ribs & shelves.
      const rib = fbm(Math.cos(angle) * 2.2 + seedOffset, Math.sin(angle) * 2.2 + v * 3.8, 4);
      const crag = Math.sin(angle * 9 + v * 5.0 + seedOffset) * 0.55;
      const radialDisp = v === 0 ? 0 : (rib * 2.1 + crag * 0.7) * Math.sin(Math.min(1, v * 1.15) * Math.PI);

      const scale = Math.max(0.015, profileScale);
      const x = rimX * scale + keelOffsetX * v * v + Math.cos(angle) * radialDisp * (depth / 15.5);
      const z = rimZ * scale + keelOffsetZ * v * v + Math.sin(angle) * radialDisp * (depth / 15.5);

      const yJitter = v === 0 ? 0 : (fbm(x * 0.14 + 3, z * 0.14 - 5, 3) * 1.7 + Math.sin(angle * 6) * 0.5) * v;
      const y = rimY - Math.pow(v, 0.92) * depth + yJitter;

      cliffVerts.push(x, y, z);
      cliffUvs.push((ia / radialSegments) * 4.5, v * 2.4);

      const col = cTopRock.clone().lerp(cMidRock, smoothstep(0.08, 0.55, v)).lerp(cDarkKeel, smoothstep(0.5, 0.96, v));
      // Subtle moss stain dripping right under the grassy overhang.
      const mossReach = 0.08 + (fbm(angle * 2.5 + seedOffset, 1.3, 2) * 0.5 + 0.5) * 0.18;
      if (v < mossReach) {
        col.lerp(cMoss, (1 - v / mossReach) * 0.85);
      }
      cliffColors.push(col.r, col.g, col.b);
    }
  }

  for (let ir = 0; ir < cliffRings; ir++) {
    for (let ia = 0; ia < radialSegments; ia++) {
      const a = ir * stride + ia;
      const b = a + 1;
      const c = (ir + 1) * stride + ia;
      const d = c + 1;
      // Outward-facing winding on the underside walls.
      cliffIndices.push(a, c, b, b, c, d);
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

  // --- 3. Lush overhanging turf skirt draping over the cliff lip (just like Image 3!) ---
  const rimVerts = [];
  const rimUvs = [];
  const rimColors = [];
  const rimIndices = [];
  const rimLevels = 4;

  for (let il = 0; il <= rimLevels; il++) {
    const t = il / rimLevels;
    for (let ia = 0; ia <= radialSegments; ia++) {
      const angle = (ia / radialSegments) * TAU;
      const edgeR = radiusFn(angle) + 0.25 - t * 0.18;
      const rx = Math.cos(angle) * edgeR;
      const rz = Math.sin(angle) * edgeR;
      const topY = heightFn(Math.cos(angle) * radiusFn(angle), Math.sin(angle) * radiusFn(angle)) + 0.12;
      // Scalloped hanging grass lobes that drape further down in some spots!
      const drapeWave = Math.max(0.25, 0.55 + Math.sin(angle * 7 + seedOffset) * 0.4 + Math.cos(angle * 13 - 1.2) * 0.25);
      const y = topY - t * mossDrop * drapeWave;
      const out = Math.sin(t * Math.PI) * 0.45;
      rimVerts.push(rx + Math.cos(angle) * out, y, rz + Math.sin(angle) * out);
      rimUvs.push((ia / radialSegments) * 10, t);
      const rc = cSun.clone().lerp(cLush, t * 0.65).lerp(cDeep, t * 0.5);
      rimColors.push(rc.r, rc.g, rc.b);
    }
  }
  for (let il = 0; il < rimLevels; il++) {
    for (let ia = 0; ia < radialSegments; ia++) {
      const a = il * stride + ia;
      const b = a + 1;
      const c = (il + 1) * stride + ia;
      const d = c + 1;
      rimIndices.push(a, c, b, b, c, d);
    }
  }
  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rimVerts, 3));
  rimGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rimUvs, 2));
  rimGeo.setAttribute('color', new THREE.Float32BufferAttribute(rimColors, 3));
  rimGeo.setIndex(rimIndices);
  rimGeo.computeVertexNormals();
  const rimMesh = new THREE.Mesh(rimGeo, grassRimMaterial);
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  group.add(rimMesh);

  return { group, topMesh, cliffMesh };
}

// Variable-radius organic tapered curved branch along a CatmullRom spline.
export function buildTaperedBranch(curve, rStart, rEnd, tubularSegs = 12, radialSegs = 7) {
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
    const r = rStart + (rEnd - rStart) * Math.pow(t, 0.85);
    // Slight organic bark gnarl.
    const gnarl = 1 + Math.sin(t * 14 + rStart * 7) * 0.06;

    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * TAU;
      const sin = Math.sin(a);
      const cos = -Math.cos(a);
      v.copy(p)
        .addScaledVector(n, r * gnarl * cos)
        .addScaledVector(b, r * gnarl * sin);
      positions.push(v.x, v.y, v.z);
      uvs.push(j / radialSegs, t * 2.5);
    }
  }
  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const bb = (i + 1) * stride + j;
      const c = (i + 1) * stride + j + 1;
      const d = i * stride + j + 1;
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

// Custom lofted helical twisted sword blade (inspired directly by Image 2!).
export function buildTwistedBladeGeometry(length = 4.6, baseWidth = 0.28, baseThickness = 0.14, turns = 1.65, segs = 44) {
  // 4-sided diamond cross-section that twists helically and undulates slightly along the spine.
  const positions = [];
  const indices = [];
  const ring = 4;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = t * length;
    const taper = 1 - Math.pow(t, 1.35) * 0.62;
    const w = baseWidth * taper;
    const th = baseThickness * taper;
    const twist = t * TAU * turns;
    const waveX = Math.sin(t * Math.PI * 3.1) * 0.08 * (1 - t * 0.25);
    const waveZ = Math.cos(t * Math.PI * 2.4) * 0.05 * (1 - t * 0.35);

    const profile = [
      [w, 0],
      [0, th],
      [-w, 0],
      [0, -th]
    ];
    const cs = Math.cos(twist);
    const sn = Math.sin(twist);
    for (let j = 0; j < ring; j++) {
      const px = profile[j][0];
      const pz = profile[j][1];
      positions.push(
        waveX + px * cs - pz * sn,
        y,
        waveZ + px * sn + pz * cs
      );
    }
  }

  for (let i = 0; i < segs; i++) {
    const row0 = i * ring;
    const row1 = (i + 1) * ring;
    for (let j = 0; j < ring; j++) {
      const jn = (j + 1) % ring;
      indices.push(row0 + j, row0 + jn, row1 + j);
      indices.push(row0 + jn, row1 + jn, row1 + j);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Curved upturned Japanese pagoda hip roof geometry.
export function buildCurvedRoofGeometry(width, depth, height, curveLift = 0.52, segs = 10) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iz = 0; iz <= segs; iz++) {
    const vz = iz / segs;
    const zNorm = vz * 2 - 1;
    for (let ix = 0; ix <= segs; ix++) {
      const vx = ix / segs;
      const xNorm = vx * 2 - 1;
      const cheb = Math.max(Math.abs(xNorm), Math.abs(zNorm)); // 0 at apex, 1 at eave
      const corner = Math.abs(xNorm) * Math.abs(zNorm); // 1 at the 4 upturned corners
      const concave = Math.pow(1 - cheb, 1.38);
      const lift = Math.pow(corner, 1.8) * curveLift;
      const x = xNorm * (width / 2);
      const z = zNorm * (depth / 2);
      const y = concave * height + lift;
      positions.push(x, y, z);
      uvs.push(vx * 2, cheb * 1.4);
    }
  }
  const stride = segs + 1;
  for (let iz = 0; iz < segs; iz++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Curved tapered 3-segment grass blade ribbon.
export function buildGrassBladeGeometry(height = 0.72, width = 0.13) {
  const positions = [
    -width, 0, 0,
     width, 0, 0,
    -width * 0.78, height * 0.36, 0.03,
     width * 0.78, height * 0.36, 0.03,
    -width * 0.42, height * 0.72, 0.09,
     width * 0.42, height * 0.72, 0.09,
     0, height, 0.18
  ];
  const indices = [
    0, 1, 2, 1, 3, 2,
    2, 3, 4, 3, 5, 4,
    4, 5, 6
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Authentic scalloped teardrop hot-air balloon envelope (carries the entire floating island!).
export function balloonRadiusAtT(t, radius = 22.0) {
  if (t < 0.25) {
    const lt = t / 0.25;
    return radius * (0.24 + Math.pow(lt, 1.35) * 0.48);
  }
  if (t < 0.62) {
    const lt = (t - 0.25) / 0.37;
    return radius * (0.72 + Math.sin(lt * Math.PI * 0.68) * 0.3);
  }
  const lt = (t - 0.62) / 0.38;
  return Math.max(0.01, radius * 0.99 * Math.cos(lt * Math.PI * 0.5));
}

export function balloonYAtT(t, height = 33.0) {
  if (t < 0.25) {
    return -height * 0.56 + (t / 0.25) * height * 0.28;
  }
  if (t < 0.62) {
    return -height * 0.28 + ((t - 0.25) / 0.37) * height * 0.38;
  }
  return height * 0.1 + Math.sin(((t - 0.62) / 0.38) * Math.PI * 0.5) * height * 0.34;
}

export function buildBalloonEnvelopeGeometry(radius = 22.0, height = 33.0, radialSegs = 64, heightSegs = 36) {
  const pts = [];
  for (let i = 0; i <= heightSegs; i++) {
    const t = i / heightSegs; // 0 = lower burner throat, 1 = rounded crown apex
    pts.push(new THREE.Vector2(balloonRadiusAtT(t, radius), balloonYAtT(t, height)));
  }
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  // Subtle 16-gore quilted pillowing along circumference!
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const rad = Math.hypot(x, z);
    if (rad > 0.25) {
      const a = Math.atan2(z, x);
      const puff = 1 + Math.abs(Math.sin(a * 8)) * 0.018;
      pos.setX(i, x * puff);
      pos.setZ(i, z * puff);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// Exact 1:1 world-unit UV curved plaque hugging the balloon belly (zero portrait distortion!).
export function buildBalloonMedallionGeometry(radius = 22.0, height = 33.0, yCenter = -0.1, patchWidth = 21.0, patchHeight = 10.5, segs = 28) {
  const approxYToT = (targetY) => {
    let lo = 0.2;
    let hi = 0.72;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) * 0.5;
      if (balloonYAtT(mid, height) < targetY) lo = mid;
      else hi = mid;
    }
    return (lo + hi) * 0.5;
  };
  const rMid = balloonRadiusAtT(approxYToT(yCenter), radius) * 1.022 + 0.1;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segs; iv++) {
    const v = iv / segs; // 0 = bottom, 1 = top
    const dy = (v - 0.5) * patchHeight;
    const py = yCenter + dy;
    const pt = approxYToT(py);
    const pr = balloonRadiusAtT(pt, radius) * 1.022 + 0.1;
    for (let iu = 0; iu <= segs; iu++) {
      const u = iu / segs; // 0 = left, 1 = right
      const arcX = (u - 0.5) * patchWidth;
      const theta = arcX / Math.max(4, rMid);
      const x = Math.sin(theta) * pr;
      const z = Math.cos(theta) * pr;
      positions.push(x, py, z);
      uvs.push(u, v);
    }
  }
  const stride = segs + 1;
  for (let iv = 0; iv < segs; iv++) {
    for (let iu = 0; iu < segs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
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
