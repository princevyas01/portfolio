import * as THREE from 'three';

const TAU = Math.PI * 2;

export function seededRandom(seed = 20261222) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finalizeTexture(canvas, { color = true, repeatX = 1, repeatY = 1, wrap = THREE.RepeatWrapping, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

// Executive 2048x1024 cream-and-rose silk hot-air balloon texture.
// Portrait & nameplate are mounted separately as exact 1:1 curved brass plaques (zero stretching!).
export function createBalloonTextures() {
  const { canvas: cA, ctx: a } = makeCanvas(2048, 1024);
  const { canvas: cB, ctx: b } = makeCanvas(2048, 1024);
  const texA = finalizeTexture(cA, { color: true, wrap: THREE.RepeatWrapping, anisotropy: 8 });
  const texB = finalizeTexture(cB, { color: false, wrap: THREE.RepeatWrapping, anisotropy: 4 });

  // Warm ivory silk base fading gently to dusty sakura rose near crown and deep burgundy-rose near throat.
  const baseGrad = a.createLinearGradient(0, 0, 0, 1024);
  baseGrad.addColorStop(0.0, '#b84c6a');
  baseGrad.addColorStop(0.14, '#e18ca7');
  baseGrad.addColorStop(0.26, '#fff5ef');
  baseGrad.addColorStop(0.60, '#f9e6dd');
  baseGrad.addColorStop(0.76, '#d47088');
  baseGrad.addColorStop(0.90, '#994356');
  baseGrad.addColorStop(1.0, '#5e2936');
  a.fillStyle = baseGrad;
  a.fillRect(0, 0, 2048, 1024);

  b.fillStyle = '#808080';
  b.fillRect(0, 0, 2048, 1024);

  // 16 vertical scalloped silk gores with subtle pillow shading and gold seam braid.
  const gores = 16;
  const gw = 2048 / gores;
  for (let i = 0; i < gores; i++) {
    const x = i * gw;
    if (i % 2 === 1) {
      const tint = a.createLinearGradient(0, 0, 0, 1024);
      tint.addColorStop(0.0, 'rgba(116, 36, 56, 0.24)');
      tint.addColorStop(0.26, 'rgba(238, 178, 194, 0.20)');
      tint.addColorStop(0.64, 'rgba(226, 146, 166, 0.24)');
      tint.addColorStop(1.0, 'rgba(84, 30, 42, 0.30)');
      a.fillStyle = tint;
      a.fillRect(x, 0, gw, 1024);
    }

    const pillow = a.createLinearGradient(x, 0, x + gw, 0);
    pillow.addColorStop(0.0, 'rgba(72, 32, 42, 0.20)');
    pillow.addColorStop(0.18, 'rgba(255, 250, 244, 0.08)');
    pillow.addColorStop(0.5, 'rgba(255, 252, 248, 0.14)');
    pillow.addColorStop(0.82, 'rgba(255, 245, 238, 0.06)');
    pillow.addColorStop(1.0, 'rgba(72, 32, 42, 0.20)');
    a.fillStyle = pillow;
    a.fillRect(x, 0, gw, 1024);

    const bp = b.createLinearGradient(x, 0, x + gw, 0);
    bp.addColorStop(0.0, '#3e3e3e');
    bp.addColorStop(0.12, '#a8a8a8');
    bp.addColorStop(0.5, '#e8e8e8');
    bp.addColorStop(0.88, '#a8a8a8');
    bp.addColorStop(1.0, '#3e3e3e');
    b.fillStyle = bp;
    b.fillRect(x, 0, gw, 1024);

    a.fillStyle = 'rgba(212, 168, 106, 0.62)';
    a.fillRect(x - 2, 0, 4, 1024);
  }

  // Broad calm cream equatorial silk band framed with crisp double-brass trim.
  const bandY = 300;
  const bandH = 385;
  const bandGrad = a.createLinearGradient(0, bandY, 0, bandY + bandH);
  bandGrad.addColorStop(0, '#fffaf5');
  bandGrad.addColorStop(0.5, '#fff5ed');
  bandGrad.addColorStop(1, '#f8e6dc');
  a.fillStyle = bandGrad;
  a.fillRect(0, bandY, 2048, bandH);
  b.fillStyle = '#c4c4c4';
  b.fillRect(0, bandY, 2048, bandH);

  const drawTrim = (yPos) => {
    a.fillStyle = '#8b3a4c';
    a.fillRect(0, yPos - 13, 2048, 26);
    a.fillStyle = '#e3b86e';
    a.fillRect(0, yPos - 9, 2048, 3);
    a.fillRect(0, yPos + 6, 2048, 3);
  };
  drawTrim(bandY);
  drawTrim(bandY + bandH);
  drawTrim(180);
  drawTrim(815);

  const rand = seededRandom(7788);
  const drawBlossom = (cx, cy, r, alpha = 0.65) => {
    a.save();
    a.translate(cx, cy);
    a.rotate(rand() * TAU);
    a.globalAlpha = alpha;
    for (let p = 0; p < 5; p++) {
      const ang = (p / 5) * TAU;
      a.fillStyle = rand() > 0.35 ? '#ffd6e5' : '#fff2f6';
      a.beginPath();
      a.ellipse(Math.cos(ang) * r * 0.56, Math.sin(ang) * r * 0.56, r * 0.58, r * 0.36, ang, 0, TAU);
      a.fill();
    }
    a.fillStyle = '#f2be6b';
    a.beginPath(); a.arc(0, 0, r * 0.2, 0, TAU); a.fill();
    a.restore();
  };
  for (let i = 0; i < 42; i++) {
    const cx = rand() * 2048;
    const cy = i % 2 === 0 ? 210 + rand() * 64 : 720 + rand() * 72;
    drawBlossom(cx, cy, 9 + rand() * 11, 0.52 + rand() * 0.25);
  }
  for (let i = 0; i < 700; i++) {
    a.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(90,50,55,0.025)';
    a.fillRect(rand() * 2048, rand() * 1024, 3 + rand() * 16, 2);
  }

  return { map: texA, bumpMap: texB };
}

// Hand-painted transparent silk airship crest — zero dark box sticker, zero college/portfolio labels!
// Blends Prince's 1:1 circular portrait, astrolabe/Web3 constellation nodes, sakura sprigs, and AI/ML · Web3 crest directly onto the cream silk.
export function createBalloonMedallionTexture(photoUrl = './media/profile.webp') {
  const W = 1280;
  const H = 640;
  const { canvas, ctx } = makeCanvas(W, H);
  const tex = finalizeTexture(canvas, { color: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 });

  const drawSakura = (cx, cy, r, rot = 0, tint = '#f49cb8') => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * TAU;
      ctx.save();
      ctx.rotate(a);
      const pg = ctx.createRadialGradient(r * 0.55, 0, r * 0.08, r * 0.58, 0, r * 0.65);
      pg.addColorStop(0, '#fff5f8');
      pg.addColorStop(0.55, tint);
      pg.addColorStop(1, '#c85078');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(r * 0.35, -r * 0.48, r * 0.96, -r * 0.38, r * 1.04, -r * 0.09);
      ctx.lineTo(r * 0.88, 0);
      ctx.lineTo(r * 1.04, r * 0.09);
      ctx.bezierCurveTo(r * 0.96, r * 0.38, r * 0.35, r * 0.48, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#d49a42';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, TAU); ctx.fill();
    for (let s = 0; s < 6; s++) {
      const sa = (s / 6) * TAU;
      ctx.fillStyle = '#fff0b8';
      ctx.beginPath();
      ctx.arc(Math.cos(sa) * r * 0.25, Math.sin(sa) * r * 0.25, r * 0.045, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  };

  const drawHexNode = (cx, cy, r, fill, stroke) => {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU - Math.PI / 6;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.restore();
  };

  const drawPetal = (cx, cy, r, rot, alpha = 0.72) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#f29ab8';
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.bezierCurveTo(-r * 0.7, r * 0.35, -r * 0.6, -r * 0.65, 0, -r);
    ctx.bezierCurveTo(r * 0.6, -r * 0.65, r * 0.7, r * 0.35, 0, r);
    ctx.fill();
    ctx.restore();
  };

  function paint(img = null) {
    ctx.clearRect(0, 0, W, H);

    // Subtle delicate astrolabe / neural constellation arcs sweeping gracefully across the silk!
    const px = 274;
    const py = 320;
    const pr = 194;

    ctx.save();
    ctx.strokeStyle = 'rgba(168, 72, 98, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, pr + 46, -Math.PI * 0.78, Math.PI * 0.68);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(196, 144, 62, 0.42)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 10]);
    ctx.beginPath();
    ctx.arc(px, py, pr + 62, -Math.PI * 0.55, Math.PI * 0.38);
    ctx.stroke();
    ctx.setLineDash([]);

    // Constellation / decentralized node links radiating gently off the medallion toward the name.
    const nodes = [
      [px + 185, 118, 9],
      [px + 258, 162, 6],
      [px - 178, 152, 7],
      [px + 168, 514, 8],
      [px + 246, 476, 5]
    ];
    ctx.strokeStyle = 'rgba(182, 128, 54, 0.46)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(nodes[0][0], nodes[0][1]);
    ctx.lineTo(nodes[1][0], nodes[1][1]);
    ctx.moveTo(nodes[3][0], nodes[3][1]);
    ctx.lineTo(nodes[4][0], nodes[4][1]);
    ctx.stroke();
    nodes.forEach(([nx, ny, nr], idx) => {
      drawHexNode(nx, ny, nr, idx % 2 === 0 ? '#c9933e' : '#b24b6b', 'rgba(255,248,242,0.85)');
    });
    ctx.restore();

    // Soft painted shadow behind portrait ring (grounds medallion directly onto quilted silk).
    ctx.save();
    ctx.shadowColor = 'rgba(66, 22, 34, 0.34)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#c89240';
    ctx.beginPath(); ctx.arc(px, py, pr + 13, 0, TAU); ctx.fill();
    ctx.restore();

    // Double filigree bezel: burgundy enamel + brushed gold.
    ctx.fillStyle = '#6c2438';
    ctx.beginPath(); ctx.arc(px, py, pr + 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e5be74';
    ctx.beginPath(); ctx.arc(px, py, pr + 4, 0, TAU); ctx.fill();

    // Fine radial astrolabe compass ticks around outer gold ring.
    ctx.save();
    ctx.strokeStyle = 'rgba(235, 198, 122, 0.72)';
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU;
      const inner = i % 3 === 0 ? pr + 16 : pr + 18;
      const outer = i % 3 === 0 ? pr + 29 : pr + 24;
      ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.3;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a) * inner, py + Math.sin(a) * inner);
      ctx.lineTo(px + Math.cos(a) * outer, py + Math.sin(a) * outer);
      ctx.stroke();
    }
    ctx.restore();

    // Exact 1:1 circular studio portrait (zero aspect stretch!).
    ctx.save();
    ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.clip();
    if (img) {
      const aspect = img.width / Math.max(1, img.height);
      let dw = pr * 2;
      let dh = pr * 2;
      if (aspect > 1) dw = dh * aspect;
      else dh = dw / aspect;
      ctx.drawImage(img, px - dw / 2, py - dh * 0.48, dw, dh);
      // Subtle silk-edge lens vignette for seamless framing.
      const vig = ctx.createRadialGradient(px, py, pr * 0.68, px, py, pr);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(34,14,20,0.28)');
      ctx.fillStyle = vig;
      ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    } else {
      ctx.fillStyle = '#2c1820';
      ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      ctx.fillStyle = '#f8e6ce';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 108px Georgia, serif';
      ctx.fillText('PV', px, py + 6);
    }
    ctx.restore();

    // Painted sakura branch curving delicately across top-left and bottom-right of bezel.
    ctx.save();
    ctx.strokeStyle = '#4e2722';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px - 210, py - 115);
    ctx.quadraticCurveTo(px - 160, py - 196, px - 72, py - 216);
    ctx.stroke();
    ctx.restore();
    drawSakura(px - 154, py - 158, 34, 0.35, '#f6aac4');
    drawSakura(px - 102, py - 202, 24, 1.15, '#ffcadb');
    drawSakura(px + 148, py + 150, 32, -0.5, '#f298b6');
    drawSakura(px + 190, py + 106, 20, 0.85, '#ffd4e3');

    // Drifting tiny silk petals tying portrait seamlessly to typography.
    drawPetal(532, 165, 11, 0.8, 0.55);
    drawPetal(1148, 178, 13, -0.6, 0.6);
    drawPetal(1108, 452, 10, 1.2, 0.48);

    // ===== RIGHT SIDE: Clean, creative hand-painted typography straight onto the cream silk =====
    const tx = 548;
    const ruleEnd = 1148;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    // Top geometric neural / decentralized node-chain crest line (zero "PORTFOLIO", zero "MMCOE"!).
    ctx.save();
    ctx.strokeStyle = 'rgba(176, 124, 48, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(tx, 212);
    ctx.lineTo(tx + 96, 212);
    ctx.lineTo(tx + 114, 198);
    ctx.lineTo(tx + 148, 198);
    ctx.lineTo(tx + 166, 212);
    ctx.lineTo(ruleEnd - 66, 212);
    ctx.stroke();
    drawHexNode(tx + 131, 198, 11, '#8b2f49', '#e3b86e');
    drawHexNode(tx + 96, 212, 6, '#d9a44e', null);
    drawHexNode(tx + 166, 212, 6, '#d9a44e', null);
    drawPetal(ruleEnd - 40, 210, 12, 0.5, 0.8);
    ctx.restore();

    // Sculptural espresso-burgundy serif display name with delicate warm ivory silk emboss.
    ctx.font = '700 82px Georgia, "Palatino Linotype", serif';
    ctx.fillStyle = 'rgba(255, 250, 245, 0.92)';
    ctx.fillText('PRINCE VYAS', tx + 2, 304 + 2, ruleEnd - tx);
    ctx.fillStyle = '#240f17';
    ctx.fillText('PRINCE VYAS', tx, 304, ruleEnd - tx);

    // Ornate tapering gold divider with diamond-blossom centerpiece.
    const rg = ctx.createLinearGradient(tx, 0, ruleEnd, 0);
    rg.addColorStop(0, '#8b2f49');
    rg.addColorStop(0.28, '#c8923a');
    rg.addColorStop(0.85, '#c8923a');
    rg.addColorStop(1, 'rgba(200, 146, 58, 0.05)');
    ctx.strokeStyle = rg;
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(tx, 372); ctx.lineTo(ruleEnd, 372); ctx.stroke();
    drawSakura(tx + 540, 372, 16, 0.25, '#f29ab8');

    // Bold, crisp discipline crest line — AI / ML · Web3!
    ctx.fillStyle = '#6e2339';
    ctx.font = '700 30px "Segoe UI Variable", "Segoe UI", Arial, sans-serif';
    ctx.fillText('AI / ML   ·   WEB3   ·   BUILDER', tx, 434, ruleEnd - tx - 86);

    // Minimalist crimson Japanese hanko-style "PV" seal stamp accent in lower-right!
    ctx.save();
    ctx.translate(ruleEnd - 30, 430);
    ctx.rotate(-0.07);
    ctx.fillStyle = '#9e2944';
    ctx.beginPath();
    ctx.roundRect(-28, -28, 56, 56, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 232, 224, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-23, -23, 46, 46, 5);
    ctx.stroke();
    ctx.fillStyle = '#fff5f0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 26px Georgia, serif';
    ctx.fillText('PV', 0, 1);
    ctx.restore();

    tex.needsUpdate = true;
  }

  paint(null);
  if (photoUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => paint(img);
    img.src = photoUrl;
  }
  return tex;
}

// Hanging cloth / wooden diegetic landmark signboard texture (used right inside the 3D scene!).
export function createSignBannerTexture(label, kanji = '桜') {
  const { canvas, ctx } = makeCanvas(256, 128);
  // Warm cream handmade washi parchment with delicate rose-gold border.
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#fff4ea');
  grad.addColorStop(1, '#f0d8c8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = '#9e4d5f';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.strokeStyle = '#d4a35d';
  ctx.lineWidth = 2;
  ctx.strokeRect(15, 15, 226, 98);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#b45a74';
  ctx.font = '600 28px Georgia, serif';
  ctx.fillText(kanji, 128, 43);

  ctx.fillStyle = '#361f24';
  ctx.font = '800 30px "Segoe UI Variable", "Segoe UI", Arial, sans-serif';
  ctx.fillText(label.toUpperCase(), 128, 86);

  return finalizeTexture(canvas, { color: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 4 });
}

// Layered cliff rock albedo + bump texture.
export function createRockTextures() {
  const rand = seededRandom(7103);
  const { canvas: cA, ctx: a } = makeCanvas(512, 512);
  const { canvas: cB, ctx: b } = makeCanvas(512, 512);

  a.fillStyle = '#85654d';
  a.fillRect(0, 0, 512, 512);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 6) {
    const shade = 0.8 + Math.sin(y * 0.045) * 0.14 + (rand() - 0.5) * 0.18;
    const r = Math.min(255, Math.round(140 * shade));
    const g = Math.min(255, Math.round(108 * shade));
    const bl = Math.min(255, Math.round(82 * shade));
    a.fillStyle = `rgb(${r},${g},${bl})`;
    a.fillRect(0, y, 512, 8 + Math.floor(rand() * 10));
    const bv = Math.min(255, Math.max(0, Math.round(128 + (shade - 0.85) * 190)));
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(0, y, 512, 7 + Math.floor(rand() * 8));
  }

  for (let i = 0; i < 460; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 14 + rand() * 48;
    const h = 8 + rand() * 24;
    const light = rand() > 0.44;
    a.fillStyle = light
      ? `rgba(196,160,126,${0.09 + rand() * 0.15})`
      : `rgba(58,42,32,${0.12 + rand() * 0.2})`;
    a.beginPath();
    a.moveTo(x, y);
    a.lineTo(x + w, y + (rand() - 0.5) * 8);
    a.lineTo(x + w * 0.85, y + h);
    a.lineTo(x - w * 0.1, y + h * 0.85);
    a.closePath();
    a.fill();

    const g = light ? 180 : 66;
    b.fillStyle = `rgba(${g},${g},${g},${0.18 + rand() * 0.18})`;
    b.fill();
  }

  a.strokeStyle = 'rgba(42,30,22,0.52)';
  b.strokeStyle = 'rgba(20,20,20,0.65)';
  for (let i = 0; i < 52; i++) {
    let cx = rand() * 512;
    let cy = rand() * 512;
    a.lineWidth = 1 + rand() * 2.5;
    b.lineWidth = a.lineWidth + 1;
    a.beginPath(); b.beginPath();
    a.moveTo(cx, cy); b.moveTo(cx, cy);
    for (let k = 0; k < 4 + Math.floor(rand() * 5); k++) {
      cx += (rand() - 0.5) * 32;
      cy += 14 + rand() * 34;
      a.lineTo(cx, cy); b.lineTo(cx, cy);
    }
    a.stroke(); b.stroke();
  }

  for (let i = 0; i < 110; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const rad = 4 + rand() * 14;
    const grad = a.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, `rgba(102,148,72,${0.14 + rand() * 0.16})`);
    grad.addColorStop(1, 'rgba(102,148,72,0)');
    a.fillStyle = grad;
    a.beginPath();
    a.arc(x, y, rad, 0, TAU);
    a.fill();
  }

  return {
    map: finalizeTexture(cA, { color: true, repeatX: 3, repeatY: 2 }),
    bumpMap: finalizeTexture(cB, { color: false, repeatX: 3, repeatY: 2 })
  };
}

// Dappled lush painterly meadow ground texture.
export function createGroundTextures() {
  const rand = seededRandom(8821);
  const { canvas: cA, ctx: a } = makeCanvas(512, 512);
  const { canvas: cB, ctx: b } = makeCanvas(512, 512);

  a.fillStyle = '#5f9940';
  a.fillRect(0, 0, 512, 512);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 3 + rand() * 14;
    const pick = rand();
    a.fillStyle = pick < 0.36
      ? `rgba(132,188,82,${0.2 + rand() * 0.22})`
      : pick < 0.72
        ? `rgba(66,120,44,${0.18 + rand() * 0.22})`
        : `rgba(164,204,96,${0.1 + rand() * 0.14})`;
    a.beginPath();
    a.arc(x, y, r, 0, TAU);
    a.fill();
    const v = Math.round(105 + rand() * 52);
    b.fillStyle = `rgba(${v},${v},${v},0.22)`;
    b.fill();
  }

  for (let i = 0; i < 3200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    a.strokeStyle = rand() > 0.45 ? 'rgba(154,212,96,0.32)' : 'rgba(38,82,28,0.3)';
    a.lineWidth = 1.25;
    a.beginPath();
    a.moveTo(x, y);
    a.lineTo(x + (rand() - 0.5) * 4, y - 4 - rand() * 5);
    a.stroke();
  }

  return {
    map: finalizeTexture(cA, { color: true, repeatX: 7, repeatY: 7 }),
    bumpMap: finalizeTexture(cB, { color: false, repeatX: 7, repeatY: 7 })
  };
}

// Warm carved flagstone courtyard tile texture.
export function createCourtyardTextures() {
  const rand = seededRandom(4420);
  const { canvas: cA, ctx: a } = makeCanvas(512, 512);
  const { canvas: cB, ctx: b } = makeCanvas(512, 512);

  a.fillStyle = '#5c3c2a';
  a.fillRect(0, 0, 512, 512);
  b.fillStyle = '#242424';
  b.fillRect(0, 0, 512, 512);

  const grid = 4;
  const cell = 512 / grid;
  const pad = 7;
  const drawRound = (ctx, ix, iy, iw, ih, ir) => {
    ctx.beginPath();
    ctx.moveTo(ix + ir, iy);
    ctx.lineTo(ix + iw - ir, iy);
    ctx.quadraticCurveTo(ix + iw, iy, ix + iw, iy + ir);
    ctx.lineTo(ix + iw, iy + ih - ir);
    ctx.quadraticCurveTo(ix + iw, iy + ih, ix + iw - ir, iy + ih);
    ctx.lineTo(ix + ir, iy + ih);
    ctx.quadraticCurveTo(ix, iy + ih, ix, iy + ih - ir);
    ctx.lineTo(ix, iy + ir);
    ctx.quadraticCurveTo(ix, iy, ix + ir, iy);
    ctx.closePath();
  };

  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const x = gx * cell + pad;
      const y = gy * cell + pad;
      const w = cell - pad * 2;
      const h = cell - pad * 2;
      const shift = (rand() - 0.5) * 22;
      const r = Math.min(255, Math.max(0, Math.round(196 + shift)));
      const g = Math.min(255, Math.max(0, Math.round(134 + shift * 0.8)));
      const bl = Math.min(255, Math.max(0, Math.round(92 + shift * 0.6)));

      drawRound(a, x, y, w, h, 16);
      const grad = a.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, `rgb(${Math.min(255, r + 18)},${Math.min(255, g + 14)},${Math.min(255, bl + 8)})`);
      grad.addColorStop(1, `rgb(${Math.max(0, r - 20)},${Math.max(0, g - 16)},${Math.max(0, bl - 14)})`);
      a.fillStyle = grad;
      a.fill();

      drawRound(a, x + 5, y + 5, w - 10, h - 10, 12);
      a.strokeStyle = 'rgba(255,224,186,0.28)';
      a.lineWidth = 2;
      a.stroke();

      for (let s = 0; s < 22; s++) {
        a.fillStyle = rand() > 0.5 ? 'rgba(255,232,200,0.09)' : 'rgba(65,38,24,0.12)';
        a.fillRect(x + 6 + rand() * (w - 12), y + 6 + rand() * (h - 12), 2 + rand() * 5, 2 + rand() * 4);
      }

      drawRound(b, x, y, w, h, 16);
      b.fillStyle = '#cfcfcf'; b.fill();
      drawRound(b, x + 8, y + 8, w - 16, h - 16, 11);
      b.fillStyle = '#f2f2f2'; b.fill();
    }
  }

  return {
    map: finalizeTexture(cA, { color: true, repeatX: 2.5, repeatY: 2.5 }),
    bumpMap: finalizeTexture(cB, { color: false, repeatX: 2.5, repeatY: 2.5 })
  };
}

// Aged warm cherry bark texture with horizontal lenticels.
export function createBarkTextures() {
  const rand = seededRandom(5519);
  const { canvas: cA, ctx: a } = makeCanvas(256, 512);
  const { canvas: cB, ctx: b } = makeCanvas(256, 512);

  a.fillStyle = '#8b7766';
  a.fillRect(0, 0, 256, 512);
  b.fillStyle = '#787878';
  b.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 130; i++) {
    let x = rand() * 256;
    const width = 2 + rand() * 6;
    const bright = rand() > 0.45;
    a.strokeStyle = bright
      ? `rgba(204,188,168,${0.22 + rand() * 0.25})`
      : `rgba(74,56,44,${0.26 + rand() * 0.3})`;
    b.strokeStyle = bright ? 'rgba(210,210,210,0.45)' : 'rgba(35,35,35,0.55)';
    a.lineWidth = width; b.lineWidth = width;
    a.beginPath(); b.beginPath();
    a.moveTo(x, 0); b.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 32) {
      x += (rand() - 0.5) * 14;
      a.lineTo(x, y); b.lineTo(x, y);
    }
    a.stroke(); b.stroke();
  }

  for (let i = 0; i < 110; i++) {
    const x = rand() * 256;
    const y = rand() * 512;
    const w = 12 + rand() * 26;
    a.fillStyle = rand() > 0.3 ? 'rgba(222,208,190,0.32)' : 'rgba(116,144,82,0.24)';
    a.fillRect(x, y, w, 2 + rand() * 3.5);
  }

  return {
    map: finalizeTexture(cA, { color: true, repeatX: 1, repeatY: 2 }),
    bumpMap: finalizeTexture(cB, { color: false, repeatX: 1, repeatY: 2 })
  };
}

export function createWoodTextures() {
  const rand = seededRandom(3301);
  const { canvas: cA, ctx: a } = makeCanvas(256, 256);
  const { canvas: cB, ctx: b } = makeCanvas(256, 256);

  a.fillStyle = '#9c6240';
  a.fillRect(0, 0, 256, 256);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.14) * 12 + (rand() - 0.5) * 10;
    const r = Math.min(255, Math.max(0, Math.round(158 + wave)));
    const g = Math.min(255, Math.max(0, Math.round(100 + wave * 0.65)));
    const bl = Math.min(255, Math.max(0, Math.round(64 + wave * 0.45)));
    a.fillStyle = `rgb(${r},${g},${bl})`;
    a.fillRect(0, y, 256, 2);
    const bv = Math.min(255, Math.max(0, Math.round(128 + wave * 2.5)));
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(0, y, 256, 2);
  }

  return {
    map: finalizeTexture(cA, { color: true, repeatX: 1, repeatY: 1 }),
    bumpMap: finalizeTexture(cB, { color: false, repeatX: 1, repeatY: 1 })
  };
}

export function createRoofTileTextures(tint = '#9c3b3b') {
  const { canvas: cA, ctx: a } = makeCanvas(256, 256);
  const { canvas: cB, ctx: b } = makeCanvas(256, 256);
  const base = new THREE.Color(tint);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  a.fillStyle = `rgb(${Math.round(r0 * 0.55)},${Math.round(g0 * 0.55)},${Math.round(b0 * 0.55)})`;
  a.fillRect(0, 0, 256, 256);
  b.fillStyle = '#383838';
  b.fillRect(0, 0, 256, 256);

  const cols = 8;
  const rows = 8;
  const cw = 256 / cols;
  const rh = 256 / rows;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const y = row * rh;
      const grad = a.createLinearGradient(x, y, x + cw, y);
      grad.addColorStop(0, `rgb(${Math.round(r0 * 0.62)},${Math.round(g0 * 0.62)},${Math.round(b0 * 0.62)})`);
      grad.addColorStop(0.42, `rgb(${Math.min(255, Math.round(r0 * 1.18))},${Math.min(255, Math.round(g0 * 1.18))},${Math.min(255, Math.round(b0 * 1.18))})`);
      grad.addColorStop(1, `rgb(${Math.round(r0 * 0.58)},${Math.round(g0 * 0.58)},${Math.round(b0 * 0.58)})`);
      a.fillStyle = grad;
      a.fillRect(x + 1, y, cw - 2, rh - 2);
      a.fillStyle = 'rgba(255,220,190,0.18)';
      a.fillRect(x + 2, y + rh - 5, cw - 4, 3);

      const bg = b.createLinearGradient(x, y, x + cw, y);
      bg.addColorStop(0, '#444'); bg.addColorStop(0.5, '#eaeaea'); bg.addColorStop(1, '#444');
      b.fillStyle = bg;
      b.fillRect(x + 1, y, cw - 2, rh - 2);
    }
  }

  return {
    map: finalizeTexture(cA, { color: true, repeatX: 2, repeatY: 1 }),
    bumpMap: finalizeTexture(cB, { color: false, repeatX: 2, repeatY: 1 })
  };
}

// Luminous true cherry-blossom PINK cluster texture (soft blush, petal pink, ivory-pink)!
export function createFoliageClusterTexture({
  seed = 101,
  palette = ['#df6f98', '#f08db3', '#faafc9', '#ffcedf', '#fff0f5'],
  leafCount = 80,
  size = 256,
  blossom = true
} = {}) {
  const rand = seededRandom(seed);
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  for (let i = 0; i < leafCount; i++) {
    const a = rand() * TAU;
    const rad = Math.pow(rand(), 0.6) * (size * 0.37);
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad * 0.88;
    const t = Math.max(0, Math.min(1, 0.2 + (1 - y / size) * 0.68 + (rand() - 0.5) * 0.3));
    const idx = Math.min(palette.length - 1, Math.floor(t * palette.length));
    ctx.fillStyle = palette[idx];

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * TAU);
    if (blossom) {
      const pr = size * (0.048 + rand() * 0.046);
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * TAU;
        ctx.beginPath();
        ctx.ellipse(Math.cos(pa) * pr * 0.55, Math.sin(pa) * pr * 0.55, pr * 0.68, pr * 0.44, pa, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,214,142,0.62)';
      ctx.beginPath();
      ctx.arc(0, 0, pr * 0.2, 0, TAU);
      ctx.fill();
    } else {
      const lw = size * (0.056 + rand() * 0.056);
      const lh = lw * (0.52 + rand() * 0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, lw, lh, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  return finalizeTexture(canvas, { color: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 4 });
}

export function createBambooLeafTexture() {
  const rand = seededRandom(904);
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const colors = ['#48893c', '#62a648', '#7cc452', '#95d464'];
  for (let i = 0; i < 18; i++) {
    const angle = -Math.PI * 0.85 + (i / 17) * Math.PI * 0.72 + (rand() - 0.5) * 0.25;
    const len = 72 + rand() * 75;
    const w = 10 + rand() * 9;
    ctx.save();
    ctx.translate(128, 224 - rand() * 34);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(w, -len * 0.45, 0, -len);
    ctx.quadraticCurveTo(-w, -len * 0.45, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  return finalizeTexture(canvas, { color: true, wrap: THREE.ClampToEdgeWrapping });
}

export function createPetalTexture() {
  const { canvas, ctx } = makeCanvas(64, 64);
  ctx.clearRect(0, 0, 64, 64);
  const grad = ctx.createRadialGradient(32, 34, 4, 32, 32, 28);
  grad.addColorStop(0, '#fff7fa');
  grad.addColorStop(0.65, '#ffc2d8');
  grad.addColorStop(1, '#f48cb5');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(32, 58);
  ctx.bezierCurveTo(6, 42, 6, 12, 24, 8);
  ctx.lineTo(32, 16);
  ctx.lineTo(40, 8);
  ctx.bezierCurveTo(58, 12, 58, 42, 32, 58);
  ctx.closePath();
  ctx.fill();
  return finalizeTexture(canvas, { color: true, wrap: THREE.ClampToEdgeWrapping });
}

export function createMistTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.45, 'rgba(232,248,255,0.42)');
  grad.addColorStop(1, 'rgba(220,245,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(canvas, { color: true, wrap: THREE.ClampToEdgeWrapping });
}

export function createSparkTexture() {
  const { canvas, ctx } = makeCanvas(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 250, 210, 1)');
  grad.addColorStop(0.35, 'rgba(255, 162, 72, 0.85)');
  grad.addColorStop(1, 'rgba(255, 92, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return finalizeTexture(canvas, { color: true, wrap: THREE.ClampToEdgeWrapping });
}

export function createShojiTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#fff0d6');
  grad.addColorStop(0.55, '#ffdba8');
  grad.addColorStop(1, '#f4be7a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#5a3525';
  ctx.lineWidth = 10;
  for (let i = 0; i <= 4; i++) {
    const p = i * 64;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke();
  }
  ctx.lineWidth = 18;
  ctx.strokeRect(0, 0, 256, 256);
  return finalizeTexture(canvas, { color: true, wrap: THREE.ClampToEdgeWrapping });
}

export function createMedallionTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  const cx = 256;
  const cy = 256;
  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 240);
  grad.addColorStop(0, '#d2a67a');
  grad.addColorStop(0.84, '#9b7252');
  grad.addColorStop(1, '#6f4f38');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 236, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = '#ebd09e';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, 212, 0, TAU); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 194, 0, TAU); ctx.stroke();

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const r0 = i % 4 === 0 ? 156 : 172;
    ctx.strokeStyle = i % 4 === 0 ? '#f6dfb2' : 'rgba(246,223,178,0.55)';
    ctx.lineWidth = i % 4 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * 190, cy + Math.sin(a) * 190);
    ctx.stroke();
  }

  ctx.fillStyle = '#ffe0eb';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * 32, cy - 30 + Math.sin(a) * 32, 22, 12, a, 0, TAU);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff5e1';
  ctx.font = '800 36px "Segoe UI Variable", "Segoe UI", Arial, sans-serif';
  ctx.fillText('PRINCE VYAS', cx, cy + 52);
  ctx.fillStyle = 'rgba(255,238,208,0.85)';
  ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
  ctx.fillText('SAKURA ISLES · 2026', cx, cy + 88);

  return finalizeTexture(canvas, { color: true, wrap: THREE.ClampToEdgeWrapping });
}

export function createToriiPlaqueTexture() {
  const { canvas, ctx } = makeCanvas(128, 256);
  ctx.fillStyle = '#2d1c16';
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = '#e6b962';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 108, 236);
  ctx.fillStyle = '#f8d27d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 76px Georgia, serif';
  ctx.fillText('桜', 64, 98);
  ctx.font = '700 48px Georgia, serif';
  ctx.fillText('島', 64, 178);
  return finalizeTexture(canvas, { color: true, wrap: THREE.ClampToEdgeWrapping });
}

export function createEmberPitTexture() {
  const rand = seededRandom(6661);
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const base = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  base.addColorStop(0, '#2c1e1a');
  base.addColorStop(0.68, '#382924');
  base.addColorStop(1, 'rgba(56,41,36,0)');
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = '#ff9642';
  ctx.lineWidth = 3.5;
  ctx.shadowColor = '#ff6a1c';
  ctx.shadowBlur = 10;
  for (let i = 0; i < 14; i++) {
    const a0 = (i / 14) * TAU;
    const r1 = 22 + rand() * 34;
    const r2 = 66 + rand() * 38;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a0) * 10, 128 + Math.sin(a0) * 10);
    ctx.lineTo(128 + Math.cos(a0 + 0.14) * r1, 128 + Math.sin(a0 + 0.14) * r1);
    ctx.lineTo(128 + Math.cos(a0 - 0.1) * r2, 128 + Math.sin(a0 - 0.1) * r2);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(128, 128, 44, 0, TAU); ctx.stroke();
  ctx.shadowBlur = 0;

  for (let i = 0; i < 28; i++) {
    const a = rand() * TAU;
    const r = 18 + rand() * 76;
    ctx.fillStyle = rand() > 0.4 ? '#4a3d38' : '#3a2f2c';
    ctx.beginPath();
    ctx.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 8 + rand() * 12, 6 + rand() * 10, rand() * TAU, 0, TAU);
    ctx.fill();
  }

  return finalizeTexture(canvas, { color: true, wrap: THREE.ClampToEdgeWrapping });
}
