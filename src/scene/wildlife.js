import * as THREE from 'three';
import { WATER_Y, terrainHeight } from './geometry.js';

const TAU = Math.PI * 2;

function m(color, roughness = 0.82, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
}

function addTube(parent, pts, r0, r1, mat, radial = 8, segs = 12) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(segs, false);
  const pos = [];
  const idx = [];
  const v = new THREE.Vector3();
  const pt = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, pt);
    const r = r0 + (r1 - r0) * t;
    const n = frames.normals[i];
    const b = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * TAU;
      v.copy(pt).addScaledVector(n, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r);
      pos.push(v.x, v.y, v.z);
    }
  }
  const stride = radial + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j;
      const bb = (i + 1) * stride + j;
      const c = bb + 1;
      const d = a + 1;
      idx.push(a, bb, d, bb, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Sculpted Japanese Sika Deer with arched neck, spotted coat, dark hooves, leaf ears, eyes, and branching curved antlers!
export function makeDeer(parent, x, z) {
  const group = new THREE.Group();
  group.position.set(x, terrainHeight(x, z), z);
  const coat = m('#b67f52', 0.86);
  const darkCoat = m('#7e5134', 0.88);
  const cream = m('#f2dfbf', 0.9);
  const hoof = m('#2c2420', 0.72);
  const eyeMat = m('#1a1615', 0.25);

  // Curved organic torso + shoulder/haunch sculpting.
  addTube(group, [[-0.82, 1.04, 0], [-0.2, 1.0, 0], [0.45, 1.12, 0]], 0.36, 0.38, coat, 12, 10);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), coat);
  chest.position.set(0.46, 1.1, 0); chest.scale.set(1.15, 1.02, 0.88); chest.castShadow = true; group.add(chest);
  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), coat);
  rump.position.set(-0.78, 1.04, 0); rump.scale.set(1.12, 0.96, 0.86); rump.castShadow = true; group.add(rump);
  // Iconic white Sika deer rump & subtle dappled spots!
  const spotCoords = [[-0.55, 1.32, 0.25], [-0.28, 1.34, 0.28], [0.02, 1.34, 0.24], [-0.48, 1.3, -0.25], [-0.15, 1.34, -0.27], [0.16, 1.35, -0.22]];
  spotCoords.forEach(([sx, sy, sz]) => {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), cream);
    sp.position.set(sx, sy, sz); sp.scale.set(1.3, 0.6, 0.5); group.add(sp);
  });
  const tail = addTube(group, [[-1.08, 1.08, 0], [-1.25, 0.95, 0], [-1.22, 0.78, 0]], 0.08, 0.03, cream, 6, 6);

  // Articulated neck + graceful sculpted head + ears + eyes + branching curved antlers!
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0.56, 1.24, 0);
  addTube(neckPivot, [[0, 0, 0], [0.16, 0.45, 0], [0.28, 0.86, 0]], 0.24, 0.145, coat, 10, 8);
  const throat = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), cream);
  throat.position.set(0.24, 0.36, 0); throat.scale.set(0.8, 1.7, 0.7); neckPivot.add(throat);

  const head = new THREE.Group();
  head.position.set(0.32, 0.94, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), coat);
  skull.scale.set(1.18, 0.86, 0.8); skull.castShadow = true; head.add(skull);
  addTube(head, [[0.14, -0.02, 0], [0.46, -0.1, 0]], 0.13, 0.085, coat, 8, 6);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), hoof);
  nose.position.set(0.52, -0.09, 0); head.add(nose);
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 6), eyeMat);
    eye.position.set(0.18, 0.05, side * 0.155); head.add(eye);
    // Leaf-shaped deer ears with cream inner hollow.
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 6), coat);
    ear.position.set(-0.08, 0.24, side * 0.16);
    ear.rotation.set(side * 0.48, 0, 0.55); head.add(ear);
    // Graceful multi-tine curved antlers!
    const aMat = m('#e7d3b5', 0.65);
    addTube(head, [[0.0, 0.16, side * 0.08], [-0.08, 0.48, side * 0.22], [0.04, 0.74, side * 0.34], [0.16, 0.9, side * 0.3]], 0.036, 0.012, aMat, 6, 7);
    addTube(head, [[-0.04, 0.36, side * 0.16], [0.18, 0.54, side * 0.22]], 0.022, 0.008, aMat, 5, 5);
    addTube(head, [[0.0, 0.58, side * 0.28], [-0.14, 0.76, side * 0.4]], 0.018, 0.008, aMat, 5, 5);
  });
  neckPivot.add(head);
  group.add(neckPivot);

  // Sculpted jointed legs with knees & dark hooves!
  const legs = [];
  const legDefs = [
    [-0.78, -0.26, true], [-0.78, 0.26, true],
    [0.44, -0.26, false], [0.44, 0.26, false]
  ];
  legDefs.forEach(([lx, lz, hind]) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(lx, 0.96, lz);
    const pts = hind
      ? [[0, 0, 0], [-0.12, -0.44, 0], [0.02, -0.88, 0]]
      : [[0, 0, 0], [0.05, -0.46, 0], [0.02, -0.88, 0]];
    addTube(legGroup, pts, hind ? 0.14 : 0.105, 0.045, coat, 7, 6);
    const hMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.058, 0.1, 6), hoof);
    hMesh.position.set(0.02, -0.92, 0); legGroup.add(hMesh);
    group.add(legGroup);
    legs.push(legGroup);
  });

  parent.add(group);
  return { group, neckPivot, legs, tail, phase: 0.7 };
}

// Sculpted Japanese Kitsune Fox with pointed dark-tipped ears, cream chest ruff, socked legs, and lush sweeping brush tail!
export function makeFox(parent, x, z) {
  const group = new THREE.Group();
  group.position.set(x, terrainHeight(x, z), z);
  const orange = m('#d47639', 0.84);
  const dark = m('#3a2722', 0.88);
  const cream = m('#f8ebd7', 0.9);

  addTube(group, [[-0.56, 0.56, 0], [0, 0.62, 0], [0.48, 0.64, 0]], 0.25, 0.26, orange, 10, 8);
  const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), cream);
  ruff.position.set(0.5, 0.6, 0); ruff.scale.set(0.9, 1.05, 0.88); group.add(ruff);

  // Sculpted fox head, slender muzzle, dark ears, and alert eyes.
  const head = new THREE.Group();
  head.position.set(0.68, 0.92, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), orange);
  skull.scale.set(1.12, 0.9, 0.95); skull.castShadow = true; head.add(skull);
  addTube(head, [[0.14, -0.02, 0], [0.42, -0.09, 0]], 0.11, 0.048, cream, 7, 5);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 5), dark);
  nose.position.set(0.43, -0.08, 0); head.add(nose);
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), dark);
    eye.position.set(0.18, 0.06, s * 0.13); head.add(eye);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 5), orange);
    ear.position.set(-0.04, 0.26, s * 0.13); ear.rotation.set(s * 0.22, 0, 0.18); head.add(ear);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 4), dark);
    tip.position.set(-0.06, 0.36, s * 0.15); tip.rotation.set(s * 0.22, 0, 0.18); head.add(tip);
  });
  group.add(head);

  // Lush sweeping brush tail with cream tip.
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.6, 0.56, 0);
  addTube(tailPivot, [[0, 0, 0], [-0.4, 0.18, 0], [-0.85, 0.28, 0], [-1.05, 0.24, 0]], 0.14, 0.22, orange, 9, 8);
  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.38, 8), cream);
  tailTip.rotation.z = Math.PI / 2 + 0.15; tailTip.position.set(-1.18, 0.22, 0); tailPivot.add(tailTip);
  group.add(tailPivot);

  [[-0.48, -0.18], [-0.48, 0.18], [0.36, -0.18], [0.36, 0.18]].forEach(([lx, lz]) => {
    addTube(group, [[lx, 0.52, lz], [lx, 0.2, lz], [lx, 0.04, lz]], 0.085, 0.045, dark, 6, 4);
  });

  parent.add(group);
  return { group, tailPivot, head, phase: 1.9 };
}

// Graceful Red-Crowned Crane (Tancho) with curved S-neck, layered dark wing bustle, and slender wading legs!
export function makeCrane(parent, x, z) {
  const group = new THREE.Group();
  group.position.set(x, Math.max(WATER_Y - 0.04, terrainHeight(x, z)), z);
  const white = m('#f7f2ea', 0.8);
  const ink = m('#2c3336', 0.78);
  const crimson = m('#cf4848', 0.65);
  const legMat = m('#4a443f', 0.75);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), white);
  body.position.set(0, 1.32, 0); body.scale.set(1.42, 0.76, 0.72); body.castShadow = true; group.add(body);
  // Black secondary wing feathers & draped tail bustle.
  addTube(group, [[-0.22, 1.34, 0], [-0.62, 1.18, 0], [-0.78, 0.96, 0]], 0.24, 0.08, ink, 8, 6);
  [-0.26, 0.26].forEach((sz) => {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 7), white);
    w.position.set(-0.08, 1.38, sz); w.scale.set(1.3, 0.5, 0.35); group.add(w);
  });

  // Iconic graceful S-curved crane neck + red crown!
  const head = new THREE.Group();
  head.position.set(0.46, 1.5, 0);
  addTube(head, [[0, 0, 0], [0.22, 0.34, 0], [0.06, 0.82, 0], [0.22, 1.18, 0]], 0.11, 0.065, white, 8, 10);
  addTube(head, [[0.14, 0.45, 0], [0.1, 0.88, 0]], 0.075, 0.06, ink, 6, 6);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), white);
  skull.position.set(0.24, 1.24, 0); skull.scale.set(1.2, 0.92, 0.85); head.add(skull);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), crimson);
  crown.position.set(0.2, 1.35, 0); crown.scale.set(1.2, 0.5, 0.9); head.add(crown);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.48, 5), m('#c9a25e', 0.55));
  beak.rotation.z = -Math.PI / 2 + 0.08; beak.position.set(0.54, 1.21, 0); head.add(beak);
  group.add(head);

  [-0.14, 0.14].forEach((sz, i) => {
    const ox = i ? 0.06 : -0.06;
    addTube(group, [[ox, 1.1, sz], [ox - 0.06, 0.58, sz], [ox, 0.0, sz]], 0.036, 0.024, legMat, 5, 5);
    addTube(group, [[ox, 0.02, sz], [ox + 0.18, 0.02, sz + 0.04]], 0.02, 0.01, legMat, 4, 3);
    addTube(group, [[ox, 0.02, sz], [ox + 0.18, 0.02, sz - 0.04]], 0.02, 0.01, legMat, 4, 3);
  });

  parent.add(group);
  return { group, head, phase: x * 0.31 };
}

// Sculpted Mandarin-style Garden Duck with folded wing feathers, upturned tail, bill, and subtle water wake ring!
export function makeDuck(parent, x, z, color = '#e7bd72', headColor = '#3f6e5c', phase = 0) {
  const group = new THREE.Group();
  const bodyMat = m(color, 0.7);
  const headMat = m(headColor, 0.52);
  addTube(group, [[-0.42, 0.24, 0], [0, 0.18, 0], [0.34, 0.28, 0]], 0.18, 0.22, bodyMat, 10, 7);
  // Folded cream wing arcs.
  [-0.18, 0.18].forEach((sz) => {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), m('#f7e8d2', 0.78));
    wing.position.set(-0.08, 0.28, sz); wing.scale.set(1.3, 0.45, 0.32); group.add(wing);
  });
  addTube(group, [[0.28, 0.26, 0], [0.36, 0.56, 0]], 0.12, 0.085, headMat, 8, 5);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 8), headMat);
  head.position.set(0.38, 0.64, 0); head.scale.set(1.18, 0.92, 0.9); group.add(head);
  const bill = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.12), m('#e8993e', 0.55));
  bill.position.set(0.56, 0.6, 0); group.add(bill);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 5), bodyMat);
  tail.rotation.z = Math.PI / 2 - 0.55; tail.position.set(-0.46, 0.32, 0); group.add(tail);

  // Subtle trailing wake ripple ring on water surface!
  const wake = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.48, 24),
    new THREE.MeshBasicMaterial({ color: '#e6f6ff', transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
  );
  wake.rotation.x = -Math.PI / 2; wake.position.y = 0.02; group.add(wake);

  group.position.set(x, WATER_Y + 0.02, z);
  parent.add(group);
  return { group, wake, phase };
}

// Detailed Japanese Koi fish with tapered curve body, dorsal/pectoral fins, and translucent ribbon tail!
export function makeKoi(parent, x, z, baseHex = '#fff3e8', spotHex = '#e65838', phase = 0) {
  const group = new THREE.Group();
  const bodyMat = m(baseHex, 0.32);
  const finMat = m('#fff5e6', 0.45, { transparent: true, opacity: 0.78, side: THREE.DoubleSide });
  addTube(group, [[-0.28, 0, 0], [0, 0, 0], [0.28, 0, 0]], 0.055, 0.12, bodyMat, 9, 8);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), bodyMat);
  head.position.set(0.28, 0, 0); head.scale.set(1.2, 0.7, 0.85); group.add(head);
  // Kohaku vermilion dorsal spot!
  const spot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 5), m(spotHex, 0.35));
  spot.position.set(0.08, 0.065, 0); spot.scale.set(1.6, 0.45, 0.9); group.add(spot);
  [-1, 1].forEach((s) => {
    const pec = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.11), finMat);
    pec.rotation.x = -Math.PI / 2; pec.rotation.z = s * 0.6;
    pec.position.set(0.14, -0.02, s * 0.14); group.add(pec);
  });
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.28, 0, 0);
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.2), finMat);
  tail.position.set(-0.14, 0, 0); tailPivot.add(tail);
  group.add(tailPivot);

  group.position.set(x, WATER_Y - 0.13, z);
  parent.add(group);
  return { group, tail: tailPivot, x, z, phase };
}

export function makeFrog(parent, x, z) {
  const group = new THREE.Group();
  const baseY = WATER_Y + 0.04;
  group.position.set(x, baseY, z);
  const green = m('#5da851', 0.62);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), green);
  body.scale.set(1.3, 0.68, 1.05); body.position.y = 0.15; group.add(body);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 5), m('#fff4d8', 0.4));
    eye.position.set(0.14, 0.32, s * 0.1); group.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 5, 4), m('#1c261f', 0.2));
    pupil.position.set(0.185, 0.33, s * 0.1 + 0.02); group.add(pupil);
    addTube(group, [[-0.08, 0.1, s * 0.14], [-0.24, 0.16, s * 0.24], [-0.2, 0.04, s * 0.32]], 0.055, 0.03, green, 5, 4);
  }
  parent.add(group);
  return { group, baseY, phase: x * 0.8 };
}

export function makeRabbit(parent, x, z) {
  const group = new THREE.Group();
  group.position.set(x, terrainHeight(x, z), z);
  const fur = m('#f5ece0', 0.88);
  const innerEar = m('#f2b6c6', 0.9);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), fur);
  body.scale.set(1.25, 0.84, 0.9); body.position.y = 0.3; body.castShadow = true; group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), fur);
  head.position.set(0.22, 0.54, 0); head.castShadow = true; group.add(head);
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 5), m('#fffaf4', 0.9));
  tail.position.set(-0.33, 0.32, 0); group.add(tail);
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.34, 3, 6), fur);
    ear.position.set(0.15, 0.9, s * 0.09); ear.rotation.z = s > 0 ? 0.12 : -0.18; group.add(ear);
    const ie = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.22, 2, 4), innerEar);
    ie.position.set(0.18, 0.9, s * 0.09); ie.rotation.z = ear.rotation.z; group.add(ie);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 5, 4), m('#2a1d20', 0.3));
    eye.position.set(0.36, 0.58, s * 0.09); group.add(eye);
  });
  parent.add(group);
  return { group, baseX: x, baseZ: z, phase: x * 0.4 };
}

export function makeSquirrel(parent, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const fur = m('#b87042', 0.85);
  const cream = m('#f5e0c2', 0.9);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 9, 7), fur);
  body.scale.set(0.84, 1.25, 0.82); body.position.y = 0.22; group.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 5), cream);
  belly.position.set(0.09, 0.18, 0); group.add(belly);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), fur);
  head.position.set(0.12, 0.5, 0); group.add(head);
  const tail = new THREE.Group();
  tail.position.set(-0.18, 0.18, 0);
  addTube(tail, [[0, 0, 0], [-0.28, 0.22, 0], [-0.24, 0.62, 0], [-0.04, 0.72, 0]], 0.09, 0.14, fur, 7, 8);
  group.add(tail);
  parent.add(group);
  return { group, tail, phase: x * 0.5 };
}

export function makeBird(parent, color, x, y, z, radius, speed, phase, size = 1) {
  const group = new THREE.Group();
  const bodyMat = m(color, 0.58);
  addTube(group, [[-0.24 * size, 0, 0], [0, 0.02 * size, 0], [0.22 * size, 0.04 * size, 0]], 0.06 * size, 0.11 * size, bodyMat, 7, 5);
  const wShape = new THREE.Shape();
  wShape.moveTo(0, 0); wShape.quadraticCurveTo(-0.16 * size, 0.22 * size, -0.52 * size, 0.08 * size);
  wShape.lineTo(-0.26 * size, -0.06 * size); wShape.closePath();
  const wGeo = new THREE.ShapeGeometry(wShape);
  const wMat = m(color, 0.65, { side: THREE.DoubleSide });
  const wl = new THREE.Mesh(wGeo, wMat); wl.rotation.x = Math.PI / 2; wl.position.z = -0.06 * size;
  const wr = new THREE.Mesh(wGeo, wMat); wr.rotation.x = -Math.PI / 2; wr.position.z = 0.06 * size;
  group.add(wl, wr);
  group.position.set(x, y, z); parent.add(group);
  return { group, wl, wr, x, y, z, radius, speed, phase };
}

export function makeButterfly(parent, color, x, y, z, phase) {
  const group = new THREE.Group();
  const wingMat = m(color, 0.55, { emissive: color, emissiveIntensity: 0.6, side: THREE.DoubleSide });
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.quadraticCurveTo(-0.18, 0.16, -0.22, 0.02);
  shape.quadraticCurveTo(-0.16, -0.14, 0, -0.02);
  const wg = new THREE.ShapeGeometry(shape);
  const a = new THREE.Mesh(wg, wingMat); a.rotation.x = Math.PI / 2; a.position.z = -0.02;
  const b = new THREE.Mesh(wg, wingMat); b.rotation.x = -Math.PI / 2; b.position.z = 0.02;
  group.add(a, b);
  group.position.set(x, y, z); parent.add(group);
  return { group, a, b, phase, x, y, z };
}
