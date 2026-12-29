import * as THREE from 'three';
import { terrainHeight } from './geometry.js';
import { seededRandom } from './textures.js';
import { SHARED_SHADER_UNIFORMS, attachAtmosphericShader } from './shaderEffects.js';

const TAU = Math.PI * 2;

export const BALLOON_CONFIG = {
  // Island diameter D ≈ 47.84 -> target max width <= 0.70 D (33.5).
  // With maxProfile = 1.025 and panel bulge 0.03: 15.2 * 2 * 1.025 * 1.03 ≈ 32.1u (0.67 D!)
  radius: 15.2,
  height: 28.5,
  position: new THREE.Vector3(0.0, 39.2, -4.5),
  panels: 20, // Spec §8: PANELS = 20
  bulge: 0.03, // Spec §8: BULGE = 0.03
  radialSegs: 160, // Spec §8: ~160 radial segs
  heightSegs: 56,
  palette: {
    cream: '#F3E6DA',
    rose: '#C45C73',
    crimson: '#7E2436',
    brass: '#C9A24B',
    woodDark: '#4A2E1F',
    lanternGlow: '#FFA64D'
  },
  fabric: {
    roughness: 0.71, // Spec §8: 0.65..0.75
    metalness: 0.0,
    sheen: 0.58,
    sheenRoughness: 0.78,
    sheenColor: '#f6dfe2'
  },
  banner: {
    canvasW: 2560, // Spec §8: >= 2048 wide
    canvasH: 1280,
    patchWidth: 21.8,
    patchHeight: 10.9,
    yCenter: 0.6
  },
  sway: {
    angleRad: THREE.MathUtils.degToRad(0.6), // Spec §8: ~0.6 deg over 9 s
    periodSec: 9.0,
    bobAmp: 0.24
  },
  ropeCount: 10 // Spec §8: 8..12 twisted ropes routed cleanly around canopy/landmarks
};

// Continuous C-infinity classic teardrop profile (zero equatorial pinch!)
export function teardropRadiusAtT(t, radius = BALLOON_CONFIG.radius) {
  const ct = Math.max(0, Math.min(1, t));
  const neck = 0.21 * Math.pow(1 - ct, 3.0);
  const body = Math.pow(Math.sin(Math.pow(ct, 1.05) * Math.PI), 0.85) * (0.48 + 0.56 * Math.sin(ct * Math.PI * 0.72));
  return Math.max(0.012, neck + body) * radius;
}

export function teardropYAtT(t, height = BALLOON_CONFIG.height) {
  const ct = Math.max(0, Math.min(1, t));
  return (-0.58 + ct * 1.12) * height;
}

function approxYToT(targetY, height = BALLOON_CONFIG.height) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) * 0.5;
    if (teardropYAtT(mid, height) < targetY) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * 0.5;
}

function panelBulgeFactor(angle, t) {
  // 20 bulging vertical gores fading smoothly to 0 at mouth/crown rings
  const env = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI);
  const goreWave = Math.abs(Math.sin((angle * BALLOON_CONFIG.panels) * 0.5));
  // Subtle puckered fabric wrinkles right above the mouth collar (t < 0.14)
  const wrinkle = t < 0.18
    ? Math.sin(angle * 48 + t * 24) * 0.008 * Math.pow(1 - t / 0.18, 1.6)
    : 0;
  return 1.0 + Math.pow(goreWave, 0.72) * BALLOON_CONFIG.bulge * env + wrinkle;
}

/**
 * 160-radial-segment quilted teardrop envelope geometry (20 bulging panels + mouth wrinkles).
 */
export function buildQuiltedBalloonGeometry() {
  const R = BALLOON_CONFIG.radius;
  const H = BALLOON_CONFIG.height;
  const rSegs = BALLOON_CONFIG.radialSegs;
  const hSegs = BALLOON_CONFIG.heightSegs;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= hSegs; iy++) {
    const t = iy / hSegs; // 0 = mouth, 1 = crown apex
    const baseR = teardropRadiusAtT(t, R);
    const y = teardropYAtT(t, H);

    for (let ix = 0; ix <= rSegs; ix++) {
      const u = ix / rSegs;
      const angle = (ix === rSegs ? 0 : u) * TAU;
      const r = baseR * panelBulgeFactor(angle, t);
      positions.push(Math.sin(angle) * r, y, Math.cos(angle) * r);
      uvs.push(u, t);
    }
  }
  const stride = rSegs + 1;
  for (let iy = 0; iy < hSegs; iy++) {
    for (let ix = 0; ix < rSegs; ix++) {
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
 * Curved silk banner patch conforming tightly to the 20-gore bulging envelope (zero card look!).
 */
function buildConformingBannerGeo() {
  const { patchWidth, patchHeight, yCenter } = BALLOON_CONFIG.banner;
  const R = BALLOON_CONFIG.radius;
  const H = BALLOON_CONFIG.height;
  const segsX = 48;
  const segsY = 24;

  const tMid = approxYToT(yCenter, H);
  const rMid = teardropRadiusAtT(tMid, R);

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segsY; iv++) {
    const v = iv / segsY; // 0 bottom .. 1 top
    const py = yCenter + (v - 0.5) * patchHeight;
    const t = approxYToT(py, H);
    const baseR = teardropRadiusAtT(t, R);

    for (let iu = 0; iu <= segsX; iu++) {
      const u = iu / segsX;
      const arcX = (u - 0.5) * patchWidth;
      const angle = arcX / Math.max(4, rMid);
      const r = baseR * panelBulgeFactor(angle, t) + 0.045;
      positions.push(Math.sin(angle) * r, py, Math.cos(angle) * r);
      uvs.push(u, v);
    }
  }
  const stride = segsX + 1;
  for (let iv = 0; iv < segsY; iv++) {
    for (let iu = 0; iu < segsX; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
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
 * Painted silk envelope texture (2048×1024): cream #F3E6DA, rose #C45C73, crimson #7E2436,
 * 20 load-tape seams, painted sakura branch & blossoms (NOT floating stickers!), brass trim bands.
 */
function createEnvelopeColorAndBump() {
  const W = 2048;
  const H = 1024;
  const cA = document.createElement('canvas'); cA.width = W; cA.height = H;
  const a = cA.getContext('2d');
  const cS = document.createElement('canvas'); cS.width = W; cS.height = H;
  const s = cS.getContext('2d');

  // Vertical gradient: deep crimson throat -> dusty rose -> calm cream equatorial belly -> rose/crimson crown.
  const g = a.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, '#7E2436');
  g.addColorStop(0.14, '#B34D66');
  g.addColorStop(0.28, '#F3E6DA');
  g.addColorStop(0.68, '#F6ECE2');
  g.addColorStop(0.80, '#C45C73');
  g.addColorStop(0.92, '#8F2D44');
  g.addColorStop(1.0, '#5B1A2A');
  a.fillStyle = g;
  a.fillRect(0, 0, W, H);

  s.fillStyle = '#808080';
  s.fillRect(0, 0, W, H);

  // 20 vertical gores + alternating subtle tint + stitched load tapes along seams!
  const panels = BALLOON_CONFIG.panels;
  const pw = W / panels;
  for (let i = 0; i < panels; i++) {
    const x = i * pw;
    if (i % 2 === 1) {
      const tint = a.createLinearGradient(0, 0, 0, H);
      tint.addColorStop(0.0, 'rgba(92, 22, 38, 0.22)');
      tint.addColorStop(0.28, 'rgba(196, 92, 115, 0.14)');
      tint.addColorStop(0.68, 'rgba(196, 92, 115, 0.18)');
      tint.addColorStop(1.0, 'rgba(72, 18, 30, 0.28)');
      a.fillStyle = tint;
      a.fillRect(x, 0, pw, H);
    }
    // Load-tape seam strip + soft seam AO shadow (whisper-soft through equatorial cream banner band so text stays spotless!)
    const drawSeam = (y0, y1, alpha, showStitch) => {
      a.fillStyle = `rgba(110, 42, 58, ${alpha * 0.65})`;
      a.fillRect(x - 6, y0, 12, y1 - y0);
      a.fillStyle = `rgba(201, 162, 75, ${alpha})`;
      a.fillRect(x - 2.5, y0, 5, y1 - y0);
      if (showStitch) {
        a.fillStyle = `rgba(72, 38, 22, ${alpha * 0.72})`;
        for (let yy = y0 + 8; yy < y1; yy += 14) {
          a.fillRect(x - 1, yy, 2, 6);
        }
      }
    };
    drawSeam(0, 288, 0.92, true);
    drawSeam(288, 695, 0.22, false);
    drawSeam(695, H, 0.92, true);
    // Stitching bump strip (lighter inside banner zone)
    s.fillStyle = '#525252';
    s.fillRect(x - 5, 0, 10, 288);
    s.fillRect(x - 5, 695, 10, H - 695);
    s.fillStyle = '#f0f0f0';
    s.fillRect(x - 2, 0, 4, 288);
    s.fillRect(x - 2, 695, 4, H - 695);
    s.fillStyle = '#929292';
    s.fillRect(x - 2, 288, 4, 407);
  }

  // Horizontal crimson/brass load bands
  const drawBand = (yPos) => {
    a.fillStyle = '#7E2436';
    a.fillRect(0, yPos - 14, W, 28);
    a.fillStyle = '#C9A24B';
    a.fillRect(0, yPos - 10, W, 3);
    a.fillRect(0, yPos + 7, W, 3);
    s.fillStyle = '#d8d8d8';
    s.fillRect(0, yPos - 14, W, 28);
  };
  drawBand(205);
  drawBand(288);
  drawBand(695);
  drawBand(820);

  // Hand-painted sakura boughs & blossoms around upper/lower rose borders (integrated into fabric!).
  const rand = seededRandom(8899);
  const paintBlossom = (cx, cy, r) => {
    a.save();
    a.translate(cx, cy);
    a.rotate(rand() * TAU);
    for (let p = 0; p < 5; p++) {
      const ang = (p / 5) * TAU;
      a.fillStyle = rand() > 0.35 ? '#FFF1F4' : '#F6C3D2';
      a.beginPath();
      a.ellipse(Math.cos(ang) * r * 0.55, Math.sin(ang) * r * 0.55, r * 0.62, r * 0.38, ang, 0, TAU);
      a.fill();
    }
    a.fillStyle = '#B8466B';
    a.beginPath(); a.arc(0, 0, r * 0.2, 0, TAU); a.fill();
    a.restore();
  };
  for (let b = 0; b < 8; b++) {
    const bx = (b / 8) * W + rand() * 80;
    const by = b % 2 === 0 ? 245 : 745;
    a.strokeStyle = 'rgba(78, 38, 30, 0.55)';
    a.lineWidth = 5;
    a.beginPath();
    a.moveTo(bx, by + 26);
    a.quadraticCurveTo(bx + 70, by - 12, bx + 150, by + 8);
    a.stroke();
    for (let k = 0; k < 5; k++) {
      paintBlossom(bx + 18 + k * 28 + (rand() - 0.5) * 14, by + (rand() - 0.5) * 28, 10 + rand() * 10);
    }
  }

  // Subtle crown vent seam darkening near top
  const ventGrad = a.createLinearGradient(0, 0, 0, 56);
  ventGrad.addColorStop(0, 'rgba(42, 16, 22, 0.72)');
  ventGrad.addColorStop(1, 'rgba(42, 16, 22, 0.0)');
  a.fillStyle = ventGrad;
  a.fillRect(0, 0, W, 56);

  const map = new THREE.CanvasTexture(cA);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 8; map.needsUpdate = true;

  const seamBump = new THREE.CanvasTexture(cS);
  seamBump.colorSpace = THREE.NoColorSpace;
  seamBump.wrapS = THREE.RepeatWrapping; seamBump.wrapT = THREE.ClampToEdgeWrapping;
  seamBump.anisotropy = 8; seamBump.needsUpdate = true;

  return { map, seamBump };
}

/**
 * 2560×1280 fabric crest banner painted directly onto the cream silk (zero dark rounded UI card!).
 * Waits for `document.fonts.ready` before drawing exact identity strings (`PRINCE VYAS`,
 * `AI / ML   ·   WEB3   ·   BUILDER`, `PV`) and 1:1 circular portrait with stitched gold ring.
 */
function createHighResBannerTexture(photoUrl = './media/profile.webp') {
  const { canvasW: W, canvasH: H } = BALLOON_CONFIG.banner;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;

  const drawSakura = (cx, cy, r, rot = 0) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    for (let p = 0; p < 5; p++) {
      ctx.save(); ctx.rotate((p / 5) * TAU);
      const pg = ctx.createRadialGradient(r * 0.45, 0, r * 0.08, r * 0.55, 0, r * 0.65);
      pg.addColorStop(0, '#FFF1F4'); pg.addColorStop(0.6, '#F6C3D2'); pg.addColorStop(1, '#B8466B');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(r * 0.35, -r * 0.45, r * 0.94, -r * 0.38, r * 1.0, -r * 0.09);
      ctx.lineTo(r * 0.84, 0); ctx.lineTo(r * 1.0, r * 0.09);
      ctx.bezierCurveTo(r * 0.94, r * 0.38, r * 0.35, r * 0.45, 0, 0);
      ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = '#C9A24B'; ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, TAU); ctx.fill();
    ctx.restore();
  };

  function paint(img = null) {
    ctx.clearRect(0, 0, W, H);
    const px = 560;
    const py = 640;
    const pr = 376;

    // Subtle astrolabe arcs
    ctx.save();
    ctx.strokeStyle = 'rgba(126, 36, 54, 0.25)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(px, py, pr + 86, -Math.PI * 0.78, Math.PI * 0.68); ctx.stroke();
    ctx.strokeStyle = 'rgba(201, 162, 75, 0.55)'; ctx.setLineDash([12, 18]);
    ctx.beginPath(); ctx.arc(px, py, pr + 114, -Math.PI * 0.55, Math.PI * 0.38); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Stitched gold + crimson embroidered ring framing 1:1 circular portrait
    ctx.save();
    ctx.shadowColor = 'rgba(62, 20, 32, 0.32)'; ctx.shadowBlur = 42; ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#C9A24B'; ctx.beginPath(); ctx.arc(px, py, pr + 26, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#7E2436'; ctx.beginPath(); ctx.arc(px, py, pr + 16, 0, TAU); ctx.fill();
    ctx.fillStyle = '#dfbd74'; ctx.beginPath(); ctx.arc(px, py, pr + 6, 0, TAU); ctx.fill();
    // Stitched dash thread ring
    ctx.save();
    ctx.strokeStyle = 'rgba(243, 230, 218, 0.85)'; ctx.lineWidth = 4; ctx.setLineDash([14, 12]);
    ctx.beginPath(); ctx.arc(px, py, pr + 21, 0, TAU); ctx.stroke();
    ctx.restore();

    // Undistorted 1:1 circular portrait
    ctx.save();
    ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.clip();
    if (img) {
      const aspect = img.width / Math.max(1, img.height);
      let dw = pr * 2, dh = pr * 2;
      if (aspect > 1) dw = dh * aspect;
      else dh = dw / aspect;
      ctx.drawImage(img, px - dw / 2, py - dh * 0.48, dw, dh);
      const vig = ctx.createRadialGradient(px, py, pr * 0.72, px, py, pr);
      vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(42,16,24,0.28)');
      ctx.fillStyle = vig; ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    } else {
      ctx.fillStyle = '#2c1820'; ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      ctx.fillStyle = '#f3e6da'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 220px Georgia, serif'; ctx.fillText('PV', px, py + 12);
    }
    ctx.restore();

    // Embroidered corner sakura sprigs
    drawSakura(px - 296, py - 306, 66, 0.35);
    drawSakura(px - 196, py - 388, 46, 1.15);
    drawSakura(px + 286, py + 292, 62, -0.5);

    // Crisp serif display name & crest (EXACT preserved strings!)
    const tx = 1085;
    const ruleEnd = 2375;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';

    // Top stitched brass flourish line
    ctx.strokeStyle = 'rgba(201, 162, 75, 0.72)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(tx, 412); ctx.lineTo(tx + 240, 412); ctx.lineTo(tx + 280, 384); ctx.lineTo(tx + 360, 384); ctx.lineTo(tx + 400, 412); ctx.lineTo(ruleEnd - 80, 412); ctx.stroke();

    // Display name — generous crisp serif sized to read >= 24 CSS px on desktop default camera!
    ctx.font = '700 184px Georgia, "Palatino Linotype", serif';
    ctx.fillStyle = 'rgba(255, 250, 244, 0.92)';
    ctx.fillText('PRINCE VYAS', tx + 4, 604 + 4, ruleEnd - tx);
    ctx.fillStyle = '#240f17';
    ctx.fillText('PRINCE VYAS', tx, 604, ruleEnd - tx);

    // Tapering embroidered divider
    const rg = ctx.createLinearGradient(tx, 0, ruleEnd, 0);
    rg.addColorStop(0, '#7E2436'); rg.addColorStop(0.3, '#C9A24B'); rg.addColorStop(0.88, '#C9A24B'); rg.addColorStop(1, 'rgba(201, 162, 75, 0.05)');
    ctx.strokeStyle = rg; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(tx, 742); ctx.lineTo(ruleEnd, 742); ctx.stroke();
    drawSakura(ruleEnd - 150, 742, 32, 0.25);

    // Subtitle — crisp high-contrast serif/sans
    ctx.fillStyle = '#6e2339';
    ctx.font = '700 64px "Segoe UI Variable", "Segoe UI", Arial, sans-serif';
    ctx.fillText('AI / ML   ·   WEB3   ·   BUILDER', tx, 876, ruleEnd - tx - 170);

    // Crimson Japanese hanko "PV" seal
    ctx.save();
    ctx.translate(ruleEnd - 64, 868); ctx.rotate(-0.07);
    ctx.fillStyle = '#7E2436';
    ctx.beginPath(); ctx.roundRect(-56, -56, 112, 112, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(243, 230, 218, 0.65)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(-46, -46, 92, 92, 10); ctx.stroke();
    ctx.fillStyle = '#F3E6DA'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 54px Georgia, serif'; ctx.fillText('PV', 0, 2);
    ctx.restore();

    tex.needsUpdate = true;
  }

  let loadedImg = null;
  paint(null);
  Promise.resolve(document.fonts?.ready).then(() => paint(loadedImg));
  if (photoUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImg = img;
      Promise.resolve(document.fonts?.ready).then(() => paint(img));
    };
    img.src = photoUrl;
  }
  return tex;
}

/**
 * Hero Fabric Hot-Air Balloon (<= 0.7 D width, 20 bulging panels, MeshPhysicalMaterial w/ sheen,
 * ZERO clearcoat/plastic shine, warm burner inner glow + backlight translucency below bloom threshold,
 * brass crown ring w/ vent seam, 2560px stitched silk crest, 10 dynamic twisted PBR ropes routed
 * cleanly around ALL landmarks!).
 */
export function buildHeroBalloon(parent, pbr, sunDir, photoUrl = './media/profile.webp') {
  const root = new THREE.Group();
  root.position.copy(BALLOON_CONFIG.position);

  const { radius: R, height: H } = BALLOON_CONFIG;
  const { map: silkColor, seamBump } = createEnvelopeColorAndBump();
  const bannerTex = createHighResBannerTexture(photoUrl);

  // MeshPhysicalMaterial: matte woven silk fabric with soft sheen, ZERO clearcoat!
  const envelopeMat = new THREE.MeshPhysicalMaterial({
    map: silkColor,
    normalMap: pbr.balloonFabric.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: pbr.balloonFabric.roughnessMap,
    bumpMap: seamBump,
    bumpScale: 0.08,
    roughness: BALLOON_CONFIG.fabric.roughness,
    metalness: BALLOON_CONFIG.fabric.metalness,
    sheen: BALLOON_CONFIG.fabric.sheen,
    sheenRoughness: BALLOON_CONFIG.fabric.sheenRoughness,
    sheenColor: new THREE.Color(BALLOON_CONFIG.fabric.sheenColor),
    clearcoat: 0.0
  });

  // Subtle warm inner burner glow rising from mouth + gentle wind fabric ripple + live sunlit silk translucency!
  const glowUniforms = {
    uBurnerPulse: { value: 1.0 },
    uEnvTime: SHARED_SHADER_UNIFORMS.uTime,
    uEnvSunDir: SHARED_SHADER_UNIFORMS.uSunDir
  };
  envelopeMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, glowUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uEnvTime;\nuniform vec3 uEnvSunDir;\nvarying float vEnvT;\nvarying vec3 vEnvSunDir;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vEnvT = uv.y;
        float _silkEnv = sin(uv.y * 3.14159);
        float _silkRip = (sin(uv.x * 62.8318 + uEnvTime * 1.45 + uv.y * 7.0) * 0.016 + cos(uv.y * 16.0 - uEnvTime * 1.1) * 0.011) * _silkEnv;
        transformed += normalize(objectNormal) * _silkRip;
        vEnvSunDir = normalize(mat3(viewMatrix) * uEnvSunDir);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBurnerPulse;\nvarying float vEnvT;\nvarying vec3 vEnvSunDir;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Warm inner burner glow rising softly inside the lower throat
        float _mouthGlow = pow(1.0 - smoothstep(0.0, 0.44, vEnvT), 2.2) * 0.46 * uBurnerPulse;
        totalEmissiveRadiance += vec3(0.95, 0.45, 0.14) * _mouthGlow;
        // Subtle silk sunlight translucency when backlit
        float _back = pow(clamp(dot(normalize(vViewPosition), -vEnvSunDir), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += vec3(0.26, 0.13, 0.08) * _back;`
      );
  };
  envelopeMat.customProgramCacheKey = () => 'sakura-balloon-fabric-v3';
  attachAtmosphericShader(envelopeMat, { key: 'balloon-env', cloudStrength: 0.62, wetnessScale: 0.22 });

  const envelope = new THREE.Mesh(buildQuiltedBalloonGeometry(), envelopeMat);
  envelope.castShadow = true;
  envelope.receiveShadow = true;
  root.add(envelope);

  // Raised physical horizontal load-tape bands following the EXACT 20-panel scalloped surface (zero clipping dashes!)
  const tapeMat = new THREE.MeshStandardMaterial({ color: '#7E2436', roughness: 0.72, metalness: 0.16 });
  const bandTs = [1 - 820 / 1024, 1 - 695 / 1024, 1 - 288 / 1024, 1 - 205 / 1024]; // exact match to canvas load bands!
  bandTs.forEach((tBand) => {
    const baseR = teardropRadiusAtT(tBand, R);
    const yBand = teardropYAtT(tBand, H);
    const pts = [];
    const segs = 120;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU;
      const r = baseR * panelBulgeFactor(a, tBand) + 0.032;
      pts.push(new THREE.Vector3(Math.sin(a) * r, yBand, Math.cos(a) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const band = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.068, 6, true), tapeMat);
    root.add(band);
  });

  // Conforming fabric banner patch (front + rear) with matching weave sheen!
  const bannerGeo = buildConformingBannerGeo();
  const bannerMat = attachAtmosphericShader(
    new THREE.MeshPhysicalMaterial({
      map: bannerTex,
      normalMap: pbr.balloonFabric.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.72,
      metalness: 0.0,
      sheen: 0.45,
      sheenRoughness: 0.8,
      sheenColor: new THREE.Color('#f6dfe2'),
      transparent: true,
      depthWrite: false,
      clearcoat: 0.0
    }),
    { key: 'balloon-banner', cloudStrength: 0.55, wetnessScale: 0.18, backlightColor: '#f6d5c0', backlightStrength: 0.08 }
  );
  const bannerFront = new THREE.Mesh(bannerGeo, bannerMat);
  bannerFront.renderOrder = 2;
  const bannerRear = new THREE.Mesh(bannerGeo, bannerMat);
  bannerRear.rotation.y = Math.PI;
  bannerRear.renderOrder = 2;
  root.add(bannerFront, bannerRear);

  // Brass crown ring with visible vent seam cap on apex
  const brass = new THREE.MeshStandardMaterial({ color: BALLOON_CONFIG.palette.brass, roughness: 0.28, metalness: 0.86 });
  const crownY = teardropYAtT(0.99, H);
  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.18, 12, 36), brass);
  crownRing.rotation.x = Math.PI / 2; crownRing.position.y = crownY - 0.15;
  const ventCap = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.65, 0.42, 24), new THREE.MeshStandardMaterial({ color: '#5c1f2e', roughness: 0.78 }));
  ventCap.position.y = crownY - 0.05;
  const finial = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.12, 10, 20), brass);
  finial.position.y = crownY + 0.78;
  root.add(crownRing, ventCap, finial);

  // Mouth throat ring + steel burner frame + forged load ring!
  const mouthY = teardropYAtT(0.0, H);
  const mouthR = teardropRadiusAtT(0.0, R);
  const ironMat = new THREE.MeshStandardMaterial({ color: '#383432', roughness: 0.42, metalness: 0.82 });
  const mouthCollar = new THREE.Mesh(new THREE.TorusGeometry(mouthR, 0.22, 12, 48), ironMat);
  mouthCollar.rotation.x = Math.PI / 2; mouthCollar.position.y = mouthY + 0.08;
  root.add(mouthCollar);

  const loadRingY = mouthY - 3.0;
  const loadRingR = mouthR * 0.82;
  const loadRing = new THREE.Mesh(new THREE.TorusGeometry(loadRingR, 0.22, 12, 36), ironMat);
  loadRing.rotation.x = Math.PI / 2; loadRing.position.y = loadRingY;
  root.add(loadRing);

  const ropeMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: pbr.rope.map,
      normalMap: pbr.rope.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: pbr.rope.roughnessMap,
      color: '#9c8260',
      roughness: 0.92
    }),
    { key: 'balloon-rope', cloudStrength: 0.8, wetnessScale: 0.3 }
  );

  // 12 short suspension cables from mouth ring to forged load ring
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * mouthR, mouthY + 0.08, Math.sin(a) * mouthR),
      new THREE.Vector3(Math.cos(a) * loadRingR, loadRingY, Math.sin(a) * loadRingR)
    ]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(c, 4, 0.075, 6, false), ropeMat));
  }

  // Burner assembly + small flickering flame + 1 warm point light
  const burnerCoil = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.09, 10, 20), brass);
  burnerCoil.rotation.x = Math.PI / 2; burnerCoil.position.y = mouthY - 0.85;
  root.add(burnerCoil);
  const burnerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.85, 2.75, 12),
    new THREE.MeshStandardMaterial({
      color: '#ffe8a8',
      emissive: BALLOON_CONFIG.palette.lanternGlow,
      emissiveIntensity: 3.6,
      roughness: 0.35,
      transparent: true,
      opacity: 0.94
    })
  );
  burnerFlame.position.set(0, mouthY + 0.45, 0);
  root.add(burnerFlame);
  const burnerLight = new THREE.PointLight(BALLOON_CONFIG.palette.lanternGlow, 36, 56, 1.25);
  burnerLight.position.set(0, mouthY + 2.8, 0.6);
  root.add(burnerLight);

  // Subtle dark-timber anchor frame / cradle right under load ring (compact, clear of pagoda & sakura!)
  const cradleRing = new THREE.Mesh(new THREE.TorusGeometry(loadRingR * 0.72, 0.14, 10, 28), brass);
  cradleRing.rotation.x = Math.PI / 2; cradleRing.position.y = loadRingY - 1.35;
  root.add(cradleRing);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const strut = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * loadRingR, loadRingY, Math.sin(a) * loadRingR),
      new THREE.Vector3(Math.cos(a) * loadRingR * 0.72, loadRingY - 1.35, Math.sin(a) * loadRingR * 0.72)
    ]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(strut, 3, 0.085, 6, false), ironMat));
  }

  // --- 10 dynamic twisted PBR rigging ropes anchored OUTSIDE ALL landmarks (zero ropes slicing across Torii/Sakura/Pagoda!) ---
  const anchorCoords = [
    [-20.8, 4.8],  // Far left rim (outside Torii!)
    [-20.2, -3.5], // West rear flank
    [-16.4, -10.8], // NW rear
    [-9.5, -14.8], // N-NW rear
    [0.0, -16.2],  // North rear center
    [10.2, -14.4], // N-NE rear
    [17.8, -10.2], // NE rear
    [21.4, -2.5],  // Far east flank (outside Pagoda!)
    [20.4, 5.2],   // Far SE flank (outside Bridge!)
    [-18.8, 8.6]   // SW outer corner (clear left of Torii!)
  ];

  const woodMat = attachAtmosphericShader(
    new THREE.MeshStandardMaterial({
      map: pbr.wood.map,
      normalMap: pbr.wood.normalMap,
      roughnessMap: pbr.wood.roughnessMap,
      color: BALLOON_CONFIG.palette.woodDark,
      roughness: 0.9
    }),
    { key: 'balloon-post', cloudStrength: 1.0, wetnessScale: 0.55 }
  );
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#45403c', roughness: 0.65, metalness: 0.55 });

  const dynamicRopes = [];
  const tmpTop = new THREE.Vector3();
  const tmpMid = new THREE.Vector3();

  anchorCoords.forEach(([ax, az]) => {
    const ay = terrainHeight(ax, az);
    // Wooden/iron mooring anchor post grounded firmly at the island perimeter
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.35, 10), woodMat);
    post.position.set(ax, ay + 0.52, az); post.castShadow = true; post.receiveShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.2, 10), bollardMat);
    collar.position.set(ax, ay + 1.05, az);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 12), brass);
    ring.position.set(ax, ay + 1.18, az);
    parent.add(post, collar, ring);

    const botPt = new THREE.Vector3(ax, ay + 1.18, az);
    const attachAngle = Math.atan2(az - BALLOON_CONFIG.position.z, ax - BALLOON_CONFIG.position.x);
    const localAttach = new THREE.Vector3(
      Math.cos(attachAngle) * loadRingR,
      loadRingY,
      Math.sin(attachAngle) * loadRingR
    );

    // Build reusable tubular rope geometry updated smoothly when balloon sways!
    const initWorldTop = localAttach.clone().add(BALLOON_CONFIG.position);
    const initMid = initWorldTop.clone().lerp(botPt, 0.5);
    initMid.y -= 1.4;
    // Slight outward bow so rigging lines gracefully clear outer branches/landmarks!
    const outDir = new THREE.Vector3(ax, 0, az).normalize();
    initMid.addScaledVector(outDir, 1.65);

    const ropeMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([initWorldTop, initMid, botPt]), 14, 0.068, 6, false),
      ropeMat
    );
    ropeMesh.castShadow = true;
    parent.add(ropeMesh);
    dynamicRopes.push({ mesh: ropeMesh, localAttach, botPt, outDir });
  });

  // Expose exact dynamic anchor point centered below the front crest typography (Phase 11 adds occlusion hiding!).
  const localBannerAnchor = new THREE.Vector3(
    0,
    BALLOON_CONFIG.banner.yCenter - 4.35,
    teardropRadiusAtT(approxYToT(BALLOON_CONFIG.banner.yCenter - 4.35, H), R) * 1.03 + 0.35
  );

  root.userData.hotspot = 'intro';
  root.userData.noMerge = true;
  root.traverse((c) => { if (c.isMesh) c.userData.hotspot = 'intro'; });
  parent.add(root);

  let lastRopeUpdate = -1;
  return {
    root,
    envelope,
    burnerFlame,
    burnerLight,
    ropeMeshes: dynamicRopes.map((r) => r.mesh),
    baseY: BALLOON_CONFIG.position.y,
    getBannerAnchorWorld(outVec) {
      root.updateMatrixWorld(true);
      return outVec.copy(localBannerAnchor).applyMatrix4(root.matrixWorld);
    },
    update(elapsed) {
      const omega = TAU / BALLOON_CONFIG.sway.periodSec;
      root.position.y = BALLOON_CONFIG.position.y + Math.sin(elapsed * omega) * BALLOON_CONFIG.sway.bobAmp;
      root.rotation.z = Math.sin(elapsed * omega) * BALLOON_CONFIG.sway.angleRad;
      root.rotation.x = Math.cos(elapsed * omega * 0.7) * BALLOON_CONFIG.sway.angleRad * 0.45;

      const pulse = 0.88 + Math.sin(elapsed * 6.5) * 0.1 + Math.sin(elapsed * 12.1) * 0.06;
      burnerFlame.scale.set(0.95 + Math.sin(elapsed * 9.0) * 0.08, 0.88 + Math.sin(elapsed * 11.4) * 0.18, 0.95);
      burnerLight.intensity = 34 * pulse;
      glowUniforms.uBurnerPulse.value = pulse;

      // Dynamically keep all 10 twisted ropes pinned to the swaying load ring (~15Hz geometry refresh is silky & fast!)
      if (elapsed - lastRopeUpdate > 0.066 || lastRopeUpdate < 0) {
        lastRopeUpdate = elapsed;
        root.updateMatrixWorld(true);
        for (let i = 0; i < dynamicRopes.length; i++) {
          const r = dynamicRopes[i];
          tmpTop.copy(r.localAttach).applyMatrix4(root.matrixWorld);
          tmpMid.lerpVectors(tmpTop, r.botPt, 0.5);
          tmpMid.y -= 1.4;
          tmpMid.addScaledVector(r.outDir, 1.65);
          const nextGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([tmpTop, tmpMid, r.botPt]), 12, 0.068, 5, false);
          r.mesh.geometry.dispose();
          r.mesh.geometry = nextGeo;
        }
      }
    },
    dispose() {
      silkColor.dispose();
      seamBump.dispose();
      bannerTex.dispose();
      dynamicRopes.forEach((r) => r.mesh.geometry.dispose());
    }
  };
}
