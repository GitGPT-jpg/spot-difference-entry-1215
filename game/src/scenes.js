// Twin Lanterns — procedural scene painters.
// Every scene is drawn in a 600x450 logical space. The left panel is painted
// with an empty diff set; the right panel with the chosen diff ids active.
// A painter checks D.has('id') to flip exactly one detail: a colour, a missing
// or extra object, a size, a pattern, a lamp on/off, a small shift.
// Decorative randomness is re-seeded on every paint, so both panels (and every
// animation frame) place stars, snow, books etc. identically — the only
// differences on screen are the intended ones.

export const SW = 600, SH = 450;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const TAU = Math.PI * 2;
function circ(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }
function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill(); }
function rect(c, x, y, w, h, fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); }
function rr(c, x, y, w, h, r, fill) {
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill();
}
function poly(c, pts, fill) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fillStyle = fill; c.fill();
}
function line(c, x1, y1, x2, y2, stroke, w = 2) {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
  c.strokeStyle = stroke; c.lineWidth = w; c.lineCap = 'round'; c.stroke();
}
function grad(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}
function glow(c, x, y, r, color, alpha = 0.55) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.save(); c.globalAlpha = alpha; c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
}
function cloud(c, x, y, s, fill) {
  ell(c, x, y, 34 * s, 13 * s, fill); ell(c, x - 24 * s, y + 4 * s, 24 * s, 10 * s, fill);
  ell(c, x + 26 * s, y + 4 * s, 26 * s, 11 * s, fill); ell(c, x + 2 * s, y - 9 * s, 22 * s, 12 * s, fill);
}
function pine(c, x, y, s, dark, light, snow = false) {
  rect(c, x - 3 * s, y - 14 * s, 6 * s, 16 * s, '#5b4030');
  for (let i = 0; i < 3; i++) {
    const w = (34 - i * 8) * s, top = y - (78 - i * 22) * s;
    poly(c, [[x - w / 2, top + 34 * s], [x + w / 2, top + 34 * s], [x, top]], i % 2 ? light : dark);
    if (snow) poly(c, [[x - w / 4, top + 18 * s], [x + w / 4, top + 18 * s], [x, top]], 'rgba(240,248,255,0.85)');
  }
}
function stars(c, seed, n, ymax, t, color = '#ffffff') {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = R() * SW, y = R() * ymax, r = 0.7 + R() * 1.6, ph = R() * TAU;
    c.save(); c.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.0016 + ph));
    circ(c, x, y, r, color); c.restore();
  }
}
function bunting(c, x1, y1, x2, y2, sag, colors, n = 9, skip = -1, flip = -1, flipColor = '#000') {
  c.beginPath(); c.moveTo(x1, y1);
  c.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag, x2, y2);
  c.strokeStyle = 'rgba(40,30,50,0.55)'; c.lineWidth = 1.6; c.stroke();
  for (let i = 0; i < n; i++) {
    if (i === skip) continue;
    const u = (i + 0.5) / n, v = 1 - u;
    const x = v * v * x1 + 2 * v * u * ((x1 + x2) / 2) + u * u * x2;
    const y = v * v * y1 + 2 * v * u * (Math.max(y1, y2) + sag) + u * u * y2;
    poly(c, [[x - 8, y], [x + 8, y], [x, y + 17]], i === flip ? flipColor : colors[i % colors.length]);
  }
}

/* ---------------- 1. Harbor Dawn ---------------- */
function drawHarbor(c, t, D) {
  rect(c, 0, 0, SW, SH, grad(c, 0, 0, 0, 300, [[0, '#2e4a7a'], [0.45, '#7d7fb8'], [0.75, '#e8907c'], [1, '#f7c489']]));
  // sun (diff: size)
  const sunR = D.has('sun') ? 30 : 40;
  glow(c, 452, 196, 120, 'rgba(255,190,110,0.9)', 0.8);
  circ(c, 452, 196, sunR, '#ffd98a'); circ(c, 452, 196, sunR * 0.78, '#ffe9b0');
  // clouds (diff: one missing)
  cloud(c, 110, 62, 1.1, 'rgba(255,205,190,0.85)');
  cloud(c, 300, 42, 0.8, 'rgba(255,215,200,0.7)');
  if (!D.has('cloud')) cloud(c, 520, 84, 0.95, 'rgba(255,200,185,0.8)');
  cloud(c, 205, 108, 0.65, 'rgba(250,190,180,0.55)');
  // distant headland + town silhouette
  poly(c, [[0, 268], [90, 214], [190, 238], [270, 268]], '#4a4e7d');
  poly(c, [[330, 268], [470, 222], [600, 252], [600, 268]], '#55588a');
  const R = rng(11);
  for (let i = 0; i < 26; i++) { const x = 20 + R() * 180, y = 238 + R() * 22; rect(c, x, y, 3, 4, R() > 0.5 ? '#ffd98a' : '#c9c4e8'); }
  // sea
  rect(c, 0, 268, SW, 182, grad(c, 0, 268, 0, 450, [[0, '#e8a37c'], [0.25, '#7d7fae'], [1, '#2c4470']]));
  const R2 = rng(23);
  for (let i = 0; i < 70; i++) {
    const x = R2() * SW, y = 278 + R2() * 160, w = 8 + R2() * 30;
    const near = Math.abs(x - 452) < 90;
    c.save(); c.globalAlpha = (near ? 0.5 : 0.22) * (0.6 + 0.4 * Math.sin(t * 0.002 + i));
    rect(c, x, y, w, 2.2, near ? '#ffd98a' : '#b9c4e8'); c.restore();
  }
  // lighthouse on rocks (diffs: stripe colour, lamp lit)
  poly(c, [[38, 450], [70, 348], [150, 348], [186, 450]], '#3d3a5c');
  poly(c, [[70, 348], [150, 348], [138, 380], [82, 380]], '#4c4870');
  const stripe = D.has('stripe') ? '#2e8f86' : '#d94f4f';
  for (let i = 0; i < 5; i++) {
    const y = 348 - (i + 1) * 34, wTop = 26 - i * 2.2, wBot = 28.2 - i * 2.2;
    poly(c, [[110 - wBot, y + 34], [110 + wBot, y + 34], [110 + wTop, y], [110 - wTop, y]], i % 2 ? '#f4ead8' : stripe);
  }
  rect(c, 88, 168, 44, 8, '#33304f');
  const lit = !D.has('lamp');
  if (lit) glow(c, 110, 152, 56, 'rgba(255,220,140,0.95)', 0.85);
  rr(c, 96, 140, 28, 26, 3, lit ? '#ffe9a8' : '#5a5f7d');
  line(c, 110, 140, 110, 166, '#33304f', 3);
  poly(c, [[90, 140], [130, 140], [110, 118]], '#33304f');
  circ(c, 110, 114, 4, '#d94f4f');
  rr(c, 102, 300, 16, 24, 7, '#33304f'); // door
  circ(c, 110, 262, 6, '#ffe9a8'); circ(c, 110, 262, 6, 'rgba(0,0,0,0)');
  // big sailboat (diff: sail colour)
  const bx = 300, by = 330;
  poly(c, [[bx - 52, by], [bx + 56, by], [bx + 38, by + 24], [bx - 34, by + 24]], '#7a4632');
  rect(c, bx - 52, by - 6, 108, 7, '#96603f');
  line(c, bx, by - 4, bx, by - 118, '#4a3226', 4);
  poly(c, [[bx + 4, by - 114], [bx + 4, by - 12], [bx + 52, by - 12]], D.has('sail') ? '#e8b13c' : '#f2e7d3');
  poly(c, [[bx - 4, by - 104], [bx - 4, by - 12], [bx - 42, by - 12]], '#e5d5ba');
  poly(c, [[bx, by - 118], [bx + 22, by - 110], [bx, by - 102]], '#d94f4f');
  ell(c, bx, by + 34, 52, 5, 'rgba(20,30,60,0.35)');
  // small boat (diff: shifted position)
  const sx = D.has('boat') ? 492 : 468, sy = 392;
  poly(c, [[sx - 34, sy], [sx + 36, sy], [sx + 24, sy + 16], [sx - 22, sy + 16]], '#2e6f8e');
  line(c, sx, sy - 2, sx, sy - 62, '#4a3226', 3);
  poly(c, [[sx + 3, sy - 60], [sx + 3, sy - 8], [sx + 30, sy - 8]], '#f2e7d3');
  ell(c, sx, sy + 22, 34, 4, 'rgba(20,30,60,0.35)');
  // buoy (diff: colour)
  const buoy = D.has('buoy') ? '#3f9e4d' : '#d94f4f';
  poly(c, [[196, 404], [214, 404], [208, 382], [202, 382]], buoy);
  rect(c, 198, 392, 14, 5, '#f4ead8'); circ(c, 205, 378, 4, '#ffd98a');
  ell(c, 205, 410, 18, 3.5, 'rgba(20,30,60,0.3)');
  // dock foreground right with crates (diff: crate missing), barrels, lantern post
  rect(c, 408, 424, 192, 26, '#5b4030');
  for (let i = 0; i < 6; i++) line(c, 420 + i * 32, 424, 420 + i * 32, 450, '#4a3226', 2);
  rr(c, 516, 392, 34, 32, 3, '#96603f'); line(c, 516, 392, 550, 424, '#7a4a2c', 3); line(c, 550, 392, 516, 424, '#7a4a2c', 3);
  if (!D.has('crate')) { rr(c, 524, 364, 28, 28, 3, '#a9713f'); line(c, 524, 364, 552, 392, '#7a4a2c', 3); line(c, 552, 364, 524, 392, '#7a4a2c', 3); }
  rr(c, 556, 396, 24, 28, 6, '#7a4632'); rect(c, 556, 404, 24, 4, '#5b4030'); rect(c, 556, 414, 24, 4, '#5b4030');
  line(c, 428, 424, 428, 372, '#33304f', 4);
  glow(c, 428, 364, 30, 'rgba(255,210,130,0.9)', 0.7);
  rr(c, 420, 354, 16, 18, 3, '#ffe9a8'); poly(c, [[417, 354], [439, 354], [428, 344]], '#33304f');
  // bunting between mast poles (diff: one flag colour)
  line(c, 238, 450, 238, 392, '#4a3226', 4); line(c, 392, 450, 392, 392, '#4a3226', 4);
  bunting(c, 238, 394, 392, 394, 26, ['#d94f4f', '#e8b13c', '#2e8f86', '#f2e7d3'], 9, -1, D.has('flag') ? 4 : -1, '#7d4fd9');
  // gulls (diff: extra gull)
  const gull = (x, y, s) => {
    c.beginPath(); c.arc(x - 9 * s, y, 9 * s, Math.PI * 1.15, Math.PI * 1.95);
    c.arc(x + 9 * s, y, 9 * s, Math.PI * 1.05, Math.PI * 1.85);
    c.strokeStyle = '#2c3550'; c.lineWidth = 2.4 * s; c.stroke();
  };
  gull(180, 84, 1); gull(232, 60, 0.8); gull(356, 96, 0.9); gull(140, 130, 0.7);
  if (D.has('gull')) gull(408, 66, 0.85);
}

/* ---------------- 2. Night Market ---------------- */
function drawMarket(c, t, D) {
  rect(c, 0, 0, SW, SH, grad(c, 0, 0, 0, 450, [[0, '#141b3d'], [0.55, '#2c2a5e'], [1, '#4a3060']]));
  stars(c, 7, 90, 240, t);
  // moon (diff: crescent vs full)
  glow(c, 516, 66, 62, 'rgba(240,235,200,0.8)', 0.6);
  circ(c, 516, 66, 26, '#f2ead0');
  if (D.has('moon')) circ(c, 528, 58, 22, '#1d2350');
  else { circ(c, 506, 58, 5, '#ddd2ae'); circ(c, 524, 76, 4, '#ddd2ae'); }
  // rooftops silhouette
  poly(c, [[0, 210], [70, 168], [150, 210]], '#1c1f42'); poly(c, [[120, 210], [220, 158], [320, 210]], '#22254a');
  poly(c, [[300, 210], [410, 166], [520, 210]], '#1c1f42'); poly(c, [[480, 210], [560, 176], [600, 200], [600, 210]], '#22254a');
  const R = rng(31);
  for (let i = 0; i < 30; i++) rect(c, 16 + R() * 568, 186 + R() * 20, 5, 7, R() > 0.4 ? '#ffd98a' : '#8a90c8');
  // ground
  rect(c, 0, 388, SW, 62, grad(c, 0, 388, 0, 450, [[0, '#3d2b52'], [1, '#241a38']]));
  const Rg = rng(41);
  for (let i = 0; i < 40; i++) ell(c, Rg() * SW, 396 + Rg() * 48, 14 + Rg() * 20, 3.5, 'rgba(255,200,150,0.07)');
  // lantern strings (diff: one lantern colour, one missing)
  const lantern = (x, y, col, s = 1) => {
    glow(c, x, y, 26 * s, col, 0.5);
    ell(c, x, y, 11 * s, 13 * s, col);
    c.save(); c.strokeStyle = 'rgba(90,40,30,0.5)'; c.lineWidth = 1.2;
    for (const dx of [-6, 0, 6]) { c.beginPath(); c.ellipse(x, y, Math.abs(dx) * s + 2, 13 * s, 0, 0, TAU); c.stroke(); }
    c.restore();
    rect(c, x - 5 * s, y - 16 * s, 10 * s, 4 * s, '#8a5a2b');
    line(c, x, y + 13 * s, x, y + 22 * s, '#e8b13c', 2);
  };
  const string = (y0, sag, cols, n, opts = {}) => {
    c.beginPath(); c.moveTo(-6, y0); c.quadraticCurveTo(300, y0 + sag * 2, 606, y0 - 8);
    c.strokeStyle = 'rgba(10,10,30,0.7)'; c.lineWidth = 2; c.stroke();
    for (let i = 0; i < n; i++) {
      if (opts.skip === i) continue;
      const u = (i + 0.5) / n, v = 1 - u;
      const x = v * v * -6 + 2 * v * u * 300 + u * u * 606;
      const y = v * v * y0 + 2 * v * u * (y0 + sag * 2) + u * u * (y0 - 8);
      line(c, x, y, x, y + 10, 'rgba(10,10,30,0.7)', 1.6);
      lantern(x, y + 24, opts.flip === i ? opts.flipColor : cols[i % cols.length], opts.s || 1);
    }
  };
  string(58, 34, ['#e85447', '#f2a03c', '#e85447', '#f7d154'], 8, { flip: D.has('lantern') ? 2 : -1, flipColor: '#3fbfae' });
  string(128, 30, ['#f7d154', '#e85447', '#f28bb4', '#f2a03c'], 9, { skip: D.has('gone') ? 6 : -1, s: 0.85 });
  // stalls
  const stall = (x, awnA, awnB, signCol, signGlyph) => {
    rect(c, x, 300, 168, 92, '#4a2f42');
    rect(c, x + 8, 312, 152, 56, '#5e3a4a');
    // awning stripes
    for (let i = 0; i < 8; i++) {
      const ax = x - 8 + i * 23;
      poly(c, [[ax, 300], [ax + 23, 300], [ax + 17, 262], [ax + 6, 262]], i % 2 ? awnA : awnB);
      ell(c, ax + 11.5, 300, 11.5, 6, i % 2 ? awnA : awnB);
    }
    line(c, x + 4, 300, x + 4, 392, '#33202e', 5); line(c, x + 164, 300, x + 164, 392, '#33202e', 5);
    // sign board
    rr(c, x + 52, 224, 64, 34, 5, signCol);
    c.strokeStyle = '#f7d154'; c.lineWidth = 2; c.strokeRect(x + 56, 228, 56, 26);
    c.fillStyle = '#fff3d6'; c.font = 'bold 20px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(signGlyph, x + 84, 242);
    // counter + goods shelf
    rect(c, x - 4, 368, 176, 12, '#7a4a3a');
  };
  stall(28, '#c9403d', '#f2e3c9', '#8e2f3c', D.has('sign') ? '茶' : '麺');
  stall(404, '#2e7f86', '#f2e3c9', '#1f5a63', '灯');
  // fruit piles on left stall (diff: one pile missing)
  const pile = (x, y, col, hi) => {
    const pts = [[0, 0], [16, 0], [32, 0], [8, -13], [24, -13], [16, -25]];
    for (const [dx, dy] of pts) { circ(c, x + dx, y + dy, 9, col); circ(c, x + dx - 3, y + dy - 3, 3, hi); }
    poly(c, [[x - 12, y + 8], [x + 44, y + 8], [x + 36, y + 20], [x - 4, y + 20]], '#8a5a2b');
  };
  pile(52, 344, '#f28c28', '#ffc46b');
  if (!D.has('fruit')) pile(118, 344, '#c9403d', '#ff9a8a');
  // jars on right stall (diff: jar colour)
  const jar = (x, col) => { rr(c, x, 330, 26, 38, 8, col); rect(c, x + 4, 322, 18, 9, '#8a5a2b'); rr(c, x + 5, 340, 16, 14, 3, '#f2e3c9'); };
  jar(428, '#3fbfae'); jar(466, D.has('jar') ? '#e85447' : '#f2a03c'); jar(504, '#7d6fd9');
  // steam swirls over middle pot
  const potX = 300;
  poly(c, [[potX - 34, 372], [potX + 34, 372], [potX + 26, 404], [potX - 26, 404]], '#3a3f5c');
  ell(c, potX, 372, 34, 7, '#f2a03c'); ell(c, potX, 371, 26, 5, '#f7c489');
  c.save(); c.strokeStyle = 'rgba(255,240,220,0.65)'; c.lineWidth = 3; c.lineCap = 'round';
  for (const dx of [-16, 0, 16]) {
    c.beginPath();
    const wob = Math.sin(t * 0.003 + dx) * 4;
    c.moveTo(potX + dx, 358); c.bezierCurveTo(potX + dx + wob, 342, potX + dx - wob, 330, potX + dx + wob, 314);
    c.stroke();
  }
  c.restore();
  rect(c, potX - 44, 404, 88, 8, '#33202e');
  // stools + crates
  rr(c, 238, 398, 30, 10, 3, '#a9403d'); line(c, 244, 408, 242, 428, '#6e2a28', 4); line(c, 262, 408, 264, 428, '#6e2a28', 4);
  rr(c, 340, 398, 30, 10, 3, '#2e7f86'); line(c, 346, 408, 344, 428, '#1f5a63', 4); line(c, 364, 408, 366, 428, '#1f5a63', 4);
  rr(c, 196, 404, 30, 28, 3, '#8a5a2b'); line(c, 196, 404, 226, 432, '#6e4520', 3); line(c, 226, 404, 196, 432, '#6e4520', 3);
  // cat on crate (diff: cat present/absent)
  if (!D.has('cat')) {
    ell(c, 211, 392, 15, 11, '#23233d');
    circ(c, 224, 382, 8.5, '#23233d');
    poly(c, [[218, 376], [220, 366], [225, 374]], '#23233d');
    poly(c, [[226, 374], [231, 366], [232, 376]], '#23233d');
    circ(c, 221, 382, 1.6, '#f7d154'); circ(c, 227, 382, 1.6, '#f7d154');
    c.beginPath(); c.arc(196, 398, 10, Math.PI * 0.9, Math.PI * 1.9);
    c.strokeStyle = '#23233d'; c.lineWidth = 4.5; c.stroke();
  }
  // hanging paper stars / fireflies
  const Rf = rng(53);
  for (let i = 0; i < 16; i++) {
    const x = Rf() * SW, y = 220 + Rf() * 160, ph = Rf() * TAU;
    c.save(); c.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t * 0.002 + ph));
    circ(c, x, y + Math.sin(t * 0.001 + ph) * 5, 2.2, '#ffe9a8'); c.restore();
  }
  // banner flags mid (diff: flag pattern — stripes vs plain handled by flip colour)
  bunting(c, 196, 252, 404, 252, 30, ['#e85447', '#f7d154', '#3fbfae'], 7, -1, D.has('banner') ? 3 : -1, '#f28bb4');
}

/* ---------------- 3. Greenhouse Garden ---------------- */
function drawGreenhouse(c, t, D) {
  rect(c, 0, 0, SW, SH, grad(c, 0, 0, 0, 450, [[0, '#bfe6dd'], [0.5, '#e6f2d8'], [1, '#cfe3b8']]));
  // sun rays through glass
  c.save(); c.globalAlpha = 0.16; c.fillStyle = '#fff6c9';
  for (const [x, w] of [[90, 60], [250, 84], [430, 66]]) poly(c, [[x, 0], [x + w, 0], [x + w - 130, 450], [x - 130, 450]], '#fff6c9');
  c.restore();
  glow(c, 520, 56, 80, 'rgba(255,240,170,0.9)', 0.7);
  circ(c, 520, 56, 26, '#ffedb0');
  // glass dome arcs + panes
  c.save(); c.strokeStyle = 'rgba(90,140,130,0.55)'; c.lineWidth = 3;
  for (const r of [150, 240, 330, 420]) { c.beginPath(); c.arc(300, 470, r, Math.PI, TAU); c.stroke(); }
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    line(c, 300 + Math.cos(a) * 140, 470 + Math.sin(a) * 140, 300 + Math.cos(a) * 430, 470 + Math.sin(a) * 430, 'rgba(90,140,130,0.4)', 2.5);
  }
  c.restore();
  // distant hedge
  ell(c, 80, 330, 130, 46, '#7fb069'); ell(c, 300, 322, 150, 52, '#8fbc72'); ell(c, 520, 330, 130, 46, '#7fb069');
  // ground + stone path (diff: one stone missing)
  rect(c, 0, 352, SW, 98, grad(c, 0, 352, 0, 450, [[0, '#a8c686'], [1, '#7fa65c']]));
  const stones = [[300, 366, 26], [292, 390, 34], [306, 416, 44], [296, 442, 54]];
  stones.forEach(([x, y, w], i) => { if (!(D.has('stone') && i === 1)) ell(c, x, y, w, w * 0.24, '#d8d2c0'); });
  // big monstera left (diff: extra leaf)
  const leaf = (x, y, s, rot, col) => {
    c.save(); c.translate(x, y); c.rotate(rot);
    ell(c, 0, -34 * s, 17 * s, 36 * s, col);
    line(c, 0, 0, 0, -66 * s, 'rgba(30,80,40,0.5)', 2.5);
    c.restore();
  };
  rr(c, 52, 372, 64, 52, 6, '#c96f4a'); rect(c, 46, 362, 76, 14, 5, '#b45a38');
  leaf(84, 366, 1.15, -0.5, '#2e7d4f'); leaf(84, 366, 1.3, -0.12, '#35965e');
  leaf(84, 366, 1.1, 0.34, '#2e7d4f'); leaf(84, 366, 0.85, 0.72, '#43a866');
  if (D.has('leaf')) leaf(84, 366, 0.95, -0.88, '#43a866');
  // flower bench centre-left: pots row (diffs: flower colour, pot size)
  rect(c, 150, 356, 150, 10, '#8a5a2b'); line(c, 162, 366, 162, 398, '#6e4520', 5); line(c, 288, 366, 288, 398, '#6e4520', 5);
  const flowerPot = (x, petal, s = 1) => {
    poly(c, [[x - 15 * s, 356], [x + 15 * s, 356], [x + 11 * s, 330], [x - 11 * s, 330]], '#c96f4a');
    rect(c, x - 16 * s, 324, 32 * s, 8, '#b45a38');
    for (const dx of [-11, 0, 11]) {
      line(c, x, 326, x + dx, 306, '#2e7d4f', 2.5);
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * TAU;
        ell(c, x + dx + Math.cos(a) * 7, 300 + Math.sin(a) * 7, 6, 4.5, petal, a);
      }
      circ(c, x + dx, 300, 4, '#f7d154');
    }
    ell(c, x - 8, 316, 8, 4, '#43a866', -0.6); ell(c, x + 9, 318, 8, 4, '#35965e', 0.6);
  };
  flowerPot(182, D.has('flower') ? '#7d6fd9' : '#e85d8a');
  flowerPot(228, '#f28c28');
  flowerPot(272, '#e85447', D.has('pot') ? 1.35 : 1);
  // tomato vine right on trellis (diff: tomato count/colour)
  line(c, 452, 402, 452, 210, '#8a5a2b', 5); line(c, 556, 402, 556, 210, '#8a5a2b', 5);
  for (const y of [238, 290, 342]) line(c, 452, y, 556, y, '#a9713f', 3.5);
  const Rv = rng(67);
  for (let i = 0; i < 34; i++) {
    const x = 458 + Rv() * 92, y = 216 + Rv() * 150;
    ell(c, x, y, 11, 6, Rv() > 0.5 ? '#35965e' : '#2e7d4f', Rv() * TAU);
  }
  const tomato = (x, y, col) => { circ(c, x, y, 10, col); circ(c, x - 3, y - 3, 3.5, 'rgba(255,255,255,0.55)'); poly(c, [[x - 6, y - 9], [x + 6, y - 9], [x, y - 3]], '#2e7d4f'); };
  tomato(478, 262, '#e23b2e'); tomato(524, 252, D.has('tomato') ? '#f2b13c' : '#e23b2e');
  tomato(500, 312, '#e23b2e'); tomato(540, 330, '#e23b2e'); tomato(470, 348, '#f28c28');
  rr(c, 470, 402, 70, 30, 5, '#a9713f');
  for (const dx of [484, 504, 524]) circ(c, dx, 402, 9, '#e23b2e');
  // watering can (diff: colour)
  const can = D.has('can') ? '#e85447' : '#3f8f7a';
  rr(c, 356, 384, 46, 34, 8, can);
  poly(c, [[402, 392], [432, 372], [438, 380], [404, 404]], can);
  ell(c, 436, 376, 8, 6, can, 0.7);
  c.beginPath(); c.arc(379, 384, 17, Math.PI, TAU); c.strokeStyle = can; c.lineWidth = 6; c.stroke();
  circ(c, 379, 402, 7, 'rgba(255,255,255,0.35)');
  // butterfly (diff: present/absent), wings flap
  if (!D.has('butterfly')) {
    const bx = 356 + Math.sin(t * 0.0009) * 26, by = 196 + Math.cos(t * 0.0013) * 16;
    const flap = 0.55 + 0.45 * Math.abs(Math.sin(t * 0.012));
    ell(c, bx - 13 * flap, by - 6, 14 * flap, 10, '#f28bb4', -0.5);
    ell(c, bx + 13 * flap, by - 6, 14 * flap, 10, '#f28bb4', 0.5);
    ell(c, bx - 10 * flap, by + 7, 10 * flap, 7, '#e85d8a', 0.4);
    ell(c, bx + 10 * flap, by + 7, 10 * flap, 7, '#e85d8a', -0.4);
    ell(c, bx, by, 3.5, 12, '#4a3060');
    line(c, bx, by - 11, bx - 8, by - 20, '#4a3060', 1.8); line(c, bx, by - 11, bx + 8, by - 20, '#4a3060', 1.8);
  }
  // hanging plant top-left (diff: pot colour) + birdhouse top-right (diff: roof)
  line(c, 96, 0, 96, 74, '#8a5a2b', 2.5);
  poly(c, [[74, 74], [118, 74], [108, 106], [84, 106]], D.has('hangpot') ? '#3f8f9e' : '#c96f4a');
  for (const dx of [-18, -6, 6, 18]) {
    c.beginPath(); c.moveTo(96 + dx * 0.4, 78);
    c.quadraticCurveTo(96 + dx, 104, 96 + dx * 1.15, 128 + Math.abs(dx));
    c.strokeStyle = '#35965e'; c.lineWidth = 3; c.stroke();
    ell(c, 96 + dx * 1.15, 130 + Math.abs(dx), 7, 4, '#43a866', dx * 0.04);
  }
  line(c, 500, 450, 500, 150, '#6e4520', 6);
  rr(c, 474, 104, 52, 48, 4, '#e8c98a');
  poly(c, [[468, 106], [532, 106], [500, 76]], D.has('roof') ? '#3f8f7a' : '#c9403d');
  circ(c, 500, 126, 10, '#4a3226'); line(c, 488, 142, 512, 142, '#8a5a2b', 4);
  // grass tufts + scattered blooms (diff: extra bloom cluster)
  const Rg2 = rng(71);
  for (let i = 0; i < 46; i++) {
    const x = Rg2() * SW, y = 392 + Rg2() * 52;
    line(c, x, y, x - 4, y - 11, '#5c8a44', 2); line(c, x, y, x + 1, y - 13, '#6da354', 2); line(c, x, y, x + 5, y - 10, '#5c8a44', 2);
  }
  const bloom = (x, y, col) => { for (let p = 0; p < 5; p++) { const a = p / 5 * TAU; circ(c, x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4.5, col); } circ(c, x, y, 3, '#f7d154'); };
  bloom(140, 424, '#f28bb4'); bloom(164, 438, '#ffffff'); bloom(420, 434, '#f28bb4'); bloom(452, 420, '#b49ae8');
  if (D.has('bloom')) { bloom(196, 414, '#e85447'); bloom(214, 428, '#e85447'); }
  // snail on path edge (diff: shell colour)
  ell(c, 238, 432, 20, 8, '#a8c686');
  circ(c, 228, 424, 12, D.has('snail') ? '#7d6fd9' : '#e8a13c');
  c.beginPath(); c.arc(228, 424, 7, 0, TAU * 0.8); c.strokeStyle = 'rgba(90,50,20,0.6)'; c.lineWidth = 2.5; c.stroke();
  circ(c, 254, 420, 5, '#a8c686'); line(c, 254, 416, 250, 406, '#7fa65c', 2); line(c, 257, 416, 260, 406, '#7fa65c', 2);
  circ(c, 250, 405, 2.4, '#33502a'); circ(c, 260, 405, 2.4, '#33502a');
}

/* ---------------- 4. Observatory ---------------- */
function drawObservatory(c, t, D) {
  rect(c, 0, 0, SW, SH, grad(c, 0, 0, 0, 450, [[0, '#070d2b'], [0.55, '#16245c'], [1, '#2c3a74']]));
  stars(c, 13, 170, 330, t);
  // milky way band
  c.save(); c.translate(300, 140); c.rotate(-0.42);
  const mw = c.createLinearGradient(0, -70, 0, 70);
  mw.addColorStop(0, 'rgba(160,180,255,0)'); mw.addColorStop(0.5, 'rgba(190,205,255,0.28)'); mw.addColorStop(1, 'rgba(160,180,255,0)');
  c.fillStyle = mw; c.fillRect(-420, -70, 840, 140);
  const Rm = rng(97);
  for (let i = 0; i < 130; i++) { c.globalAlpha = 0.25 + Rm() * 0.7; circ(c, -400 + Rm() * 800, (Rm() - 0.5) * 96, 0.6 + Rm() * 1.3, '#dfe8ff'); }
  c.restore();
  // ringed planet (diff: ring missing)
  glow(c, 96, 84, 54, 'rgba(240,200,150,0.8)', 0.55);
  circ(c, 96, 84, 24, '#e8b98a');
  c.save(); c.beginPath(); c.arc(96, 84, 24, 0, TAU); c.clip();
  rect(c, 72, 76, 48, 6, '#d99a68'); rect(c, 72, 88, 48, 5, '#f2d0a8'); rect(c, 72, 96, 48, 4, '#d99a68');
  c.restore();
  if (!D.has('ring')) {
    c.save(); c.translate(96, 84); c.rotate(-0.32);
    c.beginPath(); c.ellipse(0, 0, 44, 12, 0, 0, TAU); c.strokeStyle = '#f2d8ae'; c.lineWidth = 5; c.stroke();
    c.beginPath(); c.ellipse(0, 0, 52, 15, 0, 0, TAU); c.strokeStyle = 'rgba(242,216,174,0.5)'; c.lineWidth = 3; c.stroke();
    c.restore();
  }
  // moon (diff: phase)
  glow(c, 524, 70, 56, 'rgba(235,240,255,0.8)', 0.5);
  circ(c, 524, 70, 24, '#eef1fa');
  circ(c, 516, 62, 5, '#ccd4ea'); circ(c, 532, 80, 4, '#ccd4ea'); circ(c, 524, 82, 3, '#ccd4ea');
  if (D.has('moonphase')) circ(c, 538, 62, 20, '#101a48');
  // constellation (diff: one star missing + line)
  const con = [[238, 66], [282, 44], [326, 72], [356, 44], [392, 80]];
  c.save(); c.strokeStyle = 'rgba(170,195,255,0.55)'; c.lineWidth = 1.6; c.setLineDash([5, 5]);
  c.beginPath();
  con.forEach(([x, y], i) => { if (D.has('constellation') && i === 3) return; i === 0 ? c.moveTo(x, y) : c.lineTo(x, y); });
  c.stroke(); c.restore();
  con.forEach(([x, y], i) => {
    if (D.has('constellation') && i === 3) return;
    glow(c, x, y, 13, 'rgba(200,220,255,0.9)', 0.7); circ(c, x, y, 3.2, '#ffffff');
  });
  // shooting star (diff: extra)
  const shoot = (x, y) => {
    const g = c.createLinearGradient(x, y, x + 74, y - 40);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 74, y - 40); c.strokeStyle = g; c.lineWidth = 3; c.lineCap = 'round'; c.stroke();
    circ(c, x, y, 3, '#ffffff');
  };
  shoot(168, 148);
  if (D.has('shooting')) shoot(420, 168);
  // hills
  poly(c, [[0, 450], [0, 356], [140, 318], [300, 352], [450, 322], [600, 360], [600, 450]], '#1b2a52');
  poly(c, [[0, 450], [0, 398], [180, 366], [380, 392], [600, 372], [600, 450]], '#131f40');
  // observatory dome + tower
  rect(c, 356, 300, 128, 104, '#3d4a7d');
  rect(c, 356, 300, 128, 12, '#2c3862');
  for (let i = 0; i < 4; i++) rect(c, 368 + i * 30, 322, 16, 22, i === 1 && D.has('towerwin') ? '#232f57' : '#ffd98a');
  rr(c, 404, 362, 32, 42, 12, '#232f57'); circ(c, 428, 384, 3, '#ffd98a');
  c.beginPath(); c.arc(420, 300, 72, Math.PI, TAU); c.fillStyle = '#5a6ca8'; c.fill();
  c.save(); c.beginPath(); c.arc(420, 300, 72, Math.PI, TAU); c.clip();
  for (let i = -3; i <= 3; i++) line(c, 420 + i * 22, 228, 420 + i * 30, 300, 'rgba(30,42,84,0.55)', 3);
  rect(c, 348, 262, 144, 5, 'rgba(30,42,84,0.4)');
  // dome slit (diff: open wider / shutter position)
  const slitX = D.has('slit') ? 442 : 420;
  rect(c, slitX - 13, 224, 26, 78, '#0d1738');
  c.restore();
  // telescope poking out (diff: angle)
  const ang = D.has('telescope') ? -0.95 : -0.62;
  c.save(); c.translate(420, 262); c.rotate(ang);
  rr(c, -8, -86, 17, 92, 6, '#c8d2f2'); rr(c, -11, -96, 23, 16, 5, '#8a9ad0');
  circ(c, 0, -88, 6, '#bfe6ff');
  rect(c, -8, -40, 17, 7, '#8a9ad0');
  c.restore();
  // cabin left (diff: window lit/dark, chimney smoke)
  rect(c, 66, 344, 116, 66, '#4a3a52');
  poly(c, [[54, 346], [194, 346], [124, 300]], '#33263e');
  rect(c, 158, 306, 16, 30, '#3d2f47');
  if (!D.has('smoke')) {
    const ph = (t * 0.00012) % 1;
    for (let i = 0; i < 3; i++) {
      const u = (ph + i / 3) % 1;
      c.save(); c.globalAlpha = 0.5 * (1 - u);
      circ(c, 166 + u * 22, 300 - u * 52, 7 + u * 11, '#c9d2ee'); c.restore();
    }
  }
  rr(c, 84, 360, 30, 30, 3, D.has('cabinwin') ? '#2c2440' : '#ffd98a');
  line(c, 99, 360, 99, 390, '#4a3a52', 3); line(c, 84, 375, 114, 375, '#4a3a52', 3);
  rr(c, 134, 362, 28, 48, 3, '#33263e'); circ(c, 156, 388, 3, '#ffd98a');
  if (!D.has('cabinwin')) glow(c, 99, 375, 44, 'rgba(255,205,120,0.8)', 0.45);
  // pines (diff: one missing)
  pine(c, 36, 430, 1.15, '#16294d', '#1e3866');
  pine(c, 224, 436, 1.3, '#16294d', '#1e3866');
  if (!D.has('pine')) pine(c, 286, 428, 0.95, '#16294d', '#1e3866');
  pine(c, 532, 434, 1.25, '#16294d', '#1e3866');
  pine(c, 578, 424, 0.9, '#16294d', '#1e3866');
  // path with lanterns (diff: one lantern off)
  poly(c, [[404, 450], [436, 450], [428, 404], [412, 404]], '#2c3a68');
  const pathLamp = (x, y, on) => {
    line(c, x, y, x, y - 30, '#0f1836', 4);
    if (on) glow(c, x, y - 36, 26, 'rgba(255,215,140,0.9)', 0.75);
    rr(c, x - 6, y - 44, 12, 14, 3, on ? '#ffe9a8' : '#39466e');
  };
  pathLamp(392, 438, true); pathLamp(452, 430, !D.has('pathlamp')); pathLamp(398, 408, true);
  // astronomer silhouette with tripod scope (diff: scarf colour)
  const ax = 268, ay = 404;
  line(c, ax, ay - 34, ax - 12, ay + 8, '#0a122e', 7); line(c, ax, ay - 34, ax + 13, ay + 8, '#0a122e', 7);
  line(c, ax, ay - 58, ax, ay - 32, '#0a122e', 10);
  circ(c, ax, ay - 68, 10, '#0a122e');
  poly(c, [[ax - 12, ay - 74], [ax + 12, ay - 74], [ax + 6, ay - 84], [ax - 6, ay - 84]], '#0a122e');
  rr(c, ax - 9, ay - 60, 18, 7, 3, D.has('scarf') ? '#3fbfae' : '#e85447');
  line(c, ax + 4, ay - 50, ax + 24, ay - 62, '#0a122e', 6);
  c.save(); c.translate(ax + 34, ay - 66); c.rotate(-0.7);
  rr(c, -5, -30, 11, 36, 4, '#8a9ad0'); c.restore();
  line(c, ax + 34, ay - 58, ax + 22, ay + 8, '#0a122e', 4);
  line(c, ax + 34, ay - 58, ax + 48, ay + 8, '#0a122e', 4);
  // fireflies / ground sparkles
  const Rf2 = rng(103);
  for (let i = 0; i < 22; i++) {
    const x = Rf2() * SW, y = 386 + Rf2() * 56, ph = Rf2() * TAU;
    c.save(); c.globalAlpha = 0.3 + 0.65 * Math.abs(Math.sin(t * 0.0018 + ph));
    circ(c, x, y, 2, '#ffe9a8'); c.restore();
  }
}

/* ---------------- 5. Snowy Village ---------------- */
function drawSnow(c, t, D) {
  rect(c, 0, 0, SW, SH, grad(c, 0, 0, 0, 450, [[0, '#33477e'], [0.5, '#7d84b8'], [0.78, '#e8a58e'], [1, '#f2c9a4']]));
  stars(c, 19, 60, 150, t);
  glow(c, 84, 70, 52, 'rgba(240,242,255,0.85)', 0.55);
  circ(c, 84, 70, 23, '#f4f6ff'); circ(c, 76, 62, 4.5, '#d3daf2'); circ(c, 92, 80, 3.5, '#d3daf2');
  cloud(c, 250, 58, 1.0, 'rgba(230,225,245,0.75)');
  cloud(c, 470, 44, 0.8, 'rgba(235,228,248,0.65)');
  // mountains
  poly(c, [[0, 300], [110, 176], [220, 300]], '#5a6496');
  poly(c, [[110, 176], [146, 222], [124, 214], [108, 230], [88, 212], [74, 222]], '#eef2fb');
  poly(c, [[330, 300], [470, 158], [600, 300]], '#4c568a');
  poly(c, [[470, 158], [512, 210], [488, 200], [468, 218], [446, 198], [428, 210]], '#eef2fb');
  poly(c, [[170, 300], [290, 206], [410, 300]], '#66709f');
  poly(c, [[290, 206], [318, 240], [298, 232], [284, 246], [266, 232]], '#e6ecfa');
  // snowfield
  rect(c, 0, 300, SW, 150, grad(c, 0, 300, 0, 450, [[0, '#e9eefb'], [1, '#c3cfee']]));
  ell(c, 120, 356, 190, 34, '#f2f5fd'); ell(c, 480, 372, 200, 38, '#eef2fc');
  const Rs = rng(113);
  for (let i = 0; i < 50; i++) { c.save(); c.globalAlpha = 0.5; circ(c, Rs() * SW, 312 + Rs() * 130, 1.6, '#ffffff'); c.restore(); }
  // houses
  const house = (x, y, w, wall, roof, winLit) => {
    rect(c, x, y, w, 74, wall);
    poly(c, [[x - 10, y + 2], [x + w + 10, y + 2], [x + w / 2, y - 44]], roof);
    poly(c, [[x - 10, y + 2], [x + w + 10, y + 2], [x + w / 2, y - 44]], 'rgba(0,0,0,0)');
    c.beginPath(); c.moveTo(x - 10, y + 2); c.lineTo(x + w / 2, y - 44); c.lineTo(x + w + 10, y + 2);
    c.strokeStyle = '#f4f7fe'; c.lineWidth = 9; c.lineJoin = 'round'; c.stroke();
    rr(c, x + w / 2 - 13, y + 34, 26, 40, 10, '#4a3226');
    circ(c, x + w / 2 + 7, y + 55, 2.6, '#ffd98a');
    for (const dx of [16, w - 40]) {
      rr(c, x + dx, y + 20, 24, 24, 3, winLit ? '#ffd98a' : '#5a6496');
      line(c, x + dx + 12, y + 20, x + dx + 12, y + 44, wall, 3);
      line(c, x + dx, y + 32, x + dx + 24, y + 32, wall, 3);
      if (winLit) glow(c, x + dx + 12, y + 32, 30, 'rgba(255,210,130,0.75)', 0.4);
    }
  };
  house(44, 300, 128, '#8a5a4a', D.has('roofcolor') ? '#2e7f86' : '#a9403d', true);
  house(428, 292, 132, '#5e6a9e', '#3d4a7d', !D.has('housewin'));
  // chimneys + smoke (diff: smoke missing on left house)
  rect(c, 138, 246, 18, 34, '#6e4a3a'); rect(c, 134, 242, 26, 8, '#f4f7fe');
  rect(c, 462, 238, 18, 34, '#3d4a7d'); rect(c, 458, 234, 26, 8, '#f4f7fe');
  const smokePuffs = (x, y) => {
    const ph = (t * 0.0001) % 1;
    for (let i = 0; i < 3; i++) {
      const u = (ph + i / 3) % 1;
      c.save(); c.globalAlpha = 0.55 * (1 - u);
      circ(c, x + u * 26, y - u * 56, 8 + u * 12, '#e8ecfa'); c.restore();
    }
  };
  if (!D.has('smoke')) smokePuffs(147, 238);
  smokePuffs(471, 230);
  // church tower centre-back (diff: clock hands / bell window)
  rect(c, 272, 238, 56, 118, '#7d84b8');
  poly(c, [[264, 240], [336, 240], [300, 176]], '#3d4a7d');
  c.beginPath(); c.moveTo(264, 240); c.lineTo(300, 176); c.lineTo(336, 240);
  c.strokeStyle = '#f4f7fe'; c.lineWidth = 7; c.lineJoin = 'round'; c.stroke();
  line(c, 300, 176, 300, 158, '#ffd98a', 3); line(c, 292, 166, 308, 166, '#ffd98a', 3);
  circ(c, 300, 272, 17, '#f4ead8');
  c.beginPath(); c.arc(300, 272, 17, 0, TAU); c.strokeStyle = '#3d4a7d'; c.lineWidth = 3; c.stroke();
  const hourA = D.has('clock') ? 2.4 : -1.2;
  line(c, 300, 272, 300 + Math.sin(hourA) * 9, 272 - Math.cos(hourA) * 9, '#33304f', 3.5);
  line(c, 300, 272, 300 + Math.sin(0.6) * 13, 272 - Math.cos(0.6) * 13, '#33304f', 2.5);
  rr(c, 288, 312, 24, 34, 11, '#ffd98a');
  // pines with snow (diff: one missing)
  pine(c, 206, 392, 1.25, '#2c4a5e', '#38607a', true);
  if (!D.has('pine')) pine(c, 392, 396, 1.1, '#2c4a5e', '#38607a', true);
  pine(c, 24, 404, 1.0, '#2c4a5e', '#38607a', true);
  pine(c, 578, 398, 1.15, '#2c4a5e', '#38607a', true);
  // snowman (diffs: scarf colour, extra snowball stack / hat)
  const mx = 300, my = 404;
  ell(c, mx, my + 26, 40, 12, 'rgba(120,140,200,0.35)');
  circ(c, mx, my + 8, 30, '#f7faff'); circ(c, mx, my - 34, 21, '#f7faff'); circ(c, mx, my - 66, 15, '#f7faff');
  circ(c, mx - 5, my - 70, 2.4, '#26304f'); circ(c, mx + 5, my - 70, 2.4, '#26304f');
  poly(c, [[mx, my - 66], [mx + 20, my - 62], [mx, my - 60]], '#f28c28');
  for (let i = 0; i < 3; i++) circ(c, mx, my - 44 + i * 14, 2.6, '#26304f');
  const scarf = D.has('scarf') ? '#3fbfae' : '#d94f4f';
  rr(c, mx - 16, my - 56, 32, 9, 4, scarf);
  rr(c, mx + 6, my - 50, 10, 26, 4, scarf);
  line(c, mx - 18, my - 40, mx - 48, my - 62, '#6e4a2c', 4);
  line(c, mx + 18, my - 40, mx + 46, my - 58, '#6e4a2c', 4);
  if (D.has('hat')) { rect(c, mx - 15, my - 84, 30, 5, '#26304f'); rect(c, mx - 10, my - 102, 20, 19, '#26304f'); rect(c, mx - 10, my - 88, 20, 5, '#d94f4f'); }
  // sled (diff: present/absent)
  if (!D.has('sled')) {
    const sx2 = 128, sy2 = 420;
    rr(c, sx2 - 36, sy2 - 16, 72, 9, 4, '#a9403d');
    for (const dx of [-26, -9, 9, 26]) line(c, sx2 + dx, sy2 - 7, sx2 + dx, sy2 + 4, '#7a2e2c', 4);
    c.beginPath(); c.moveTo(sx2 - 44, sy2 + 6); c.lineTo(sx2 + 38, sy2 + 6);
    c.quadraticCurveTo(sx2 + 54, sy2 + 6, sx2 + 52, sy2 - 8);
    c.strokeStyle = '#8a5a2b'; c.lineWidth = 4.5; c.stroke();
    rr(c, sx2 - 20, sy2 - 32, 34, 17, 5, '#2e7f86'); rr(c, sx2 - 20, sy2 - 32, 34, 6, 3, '#f2e3c9');
  }
  // lampposts (diff: one off)
  const lampPost = (x, y, on) => {
    line(c, x, y, x, y - 64, '#26304f', 5);
    if (on) glow(c, x, y - 74, 40, 'rgba(255,220,150,0.9)', 0.8);
    rr(c, x - 9, y - 86, 18, 22, 4, on ? '#ffe9a8' : '#5a6496');
    poly(c, [[x - 13, y - 86], [x + 13, y - 86], [x, y - 98]], '#26304f');
    ell(c, x, y + 3, 20, 4, 'rgba(255,220,150,0.35)');
  };
  lampPost(238, 424, true);
  lampPost(372, 428, !D.has('lamp'));
  // footprints + snowball pile (diff: extra pile)
  const Rf3 = rng(127);
  for (let i = 0; i < 8; i++) ell(c, 330 + i * 16, 436 - (i % 2) * 7, 6, 3, 'rgba(140,160,215,0.55)', 0.4);
  circ(c, 486, 428, 12, '#f7faff'); circ(c, 506, 432, 10, '#f7faff'); circ(c, 496, 416, 9, '#f7faff');
  if (D.has('snowballs')) { circ(c, 84, 436, 11, '#f7faff'); circ(c, 102, 440, 9, '#f7faff'); circ(c, 93, 426, 8, '#f7faff'); }
  // falling snow (identical both sides: seeded by frame bucket)
  const bucket = Math.floor(t / 50);
  const Rsn = rng(131);
  c.save(); c.fillStyle = '#ffffff';
  for (let i = 0; i < 90; i++) {
    const x0 = Rsn() * SW, y0 = Rsn() * SH, sp = 0.5 + Rsn();
    const y = (y0 + bucket * sp * 2.2) % SH;
    const x = (x0 + Math.sin(bucket * 0.05 + i) * 8 + SW) % SW;
    c.globalAlpha = 0.35 + 0.55 * Rsn();
    c.beginPath(); c.arc(x, y, 1.4 + Rsn() * 1.8, 0, TAU); c.fill();
  }
  c.restore();
  // robin on branch (diff: present/absent)
  if (!D.has('robin')) {
    line(c, 548, 322, 596, 306, '#6e4a2c', 4);
    ell(c, 572, 300, 13, 10, '#7d6a58', -0.3);
    circ(c, 582, 292, 7.5, '#7d6a58');
    ell(c, 578, 302, 8, 7, '#e85447');
    poly(c, [[588, 290], [598, 293], [588, 296]], '#f2a03c');
    circ(c, 584, 290, 1.8, '#1c1c2c');
    poly(c, [[562, 306], [546, 318], [558, 312]], '#5e5044');
  }
}

/* ---------------- 6. Cozy Study ---------------- */
function drawStudy(c, t, D) {
  rect(c, 0, 0, SW, SH, grad(c, 0, 0, 0, 450, [[0, '#4a3a4e'], [0.7, '#5e4653'], [1, '#4a3542']]));
  // wallpaper diamonds
  const Rw = rng(139);
  c.save(); c.globalAlpha = 0.1; c.fillStyle = '#f2d8ae';
  for (let x = 24; x < SW; x += 48) for (let y = 24; y < 340; y += 48) {
    c.save(); c.translate(x + ((y / 48) % 2) * 24, y); c.rotate(Math.PI / 4); c.fillRect(-5, -5, 10, 10); c.restore();
  }
  c.restore();
  // floor + rug
  rect(c, 0, 356, SW, 94, grad(c, 0, 356, 0, 450, [[0, '#7a4a3a'], [1, '#5b3628']]));
  for (let i = 0; i < 8; i++) line(c, 0, 368 + i * 12, SW, 368 + i * 12, 'rgba(40,20,14,0.35)', 2);
  ell(c, 300, 414, 196, 34, '#8e3b4a');
  ell(c, 300, 414, 168, 27, '#a84a58');
  ell(c, 300, 414, 120, 19, '#8e3b4a');
  // window left with rain + moon (diff: moon vs sun in picture is separate; here curtain colour)
  rr(c, 36, 48, 132, 196, 8, '#33263e');
  rr(c, 46, 58, 112, 176, 5, grad(c, 0, 58, 0, 234, [[0, '#16245c'], [1, '#3d4a7d']]));
  stars(c, 149, 26, 200, t);
  c.save(); c.beginPath(); c.roundRect(46, 58, 112, 176, 5); c.clip();
  circ(c, 128, 96, 17, '#eef1fa'); circ(c, 122, 90, 3.5, '#ccd4ea');
  poly(c, [[46, 234], [90, 188], [130, 214], [158, 196], [158, 234]], '#1b2a52');
  const Rr = rng(151);
  c.strokeStyle = 'rgba(190,215,255,0.5)'; c.lineWidth = 1.6;
  for (let i = 0; i < 34; i++) {
    const x = 50 + Rr() * 104, y = 62 + Rr() * 166;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4, y + 13); c.stroke();
  }
  c.restore();
  line(c, 102, 58, 102, 234, '#33263e', 6); line(c, 46, 146, 158, 146, '#33263e', 6);
  const curtain = D.has('curtain') ? '#2e7f86' : '#a9403d';
  poly(c, [[36, 44], [66, 44], [58, 150], [66, 252], [38, 252]], curtain);
  poly(c, [[168, 44], [138, 44], [146, 150], [138, 252], [166, 252]], curtain);
  rect(c, 30, 38, 144, 8, '#8a5a2b');
  // bookshelf centre (diffs: one book missing, one spine colour)
  rect(c, 212, 52, 196, 300, '#4a3226');
  rect(c, 222, 62, 176, 280, '#5b4030');
  const bookCols = ['#c9403d', '#2e7f86', '#e8b13c', '#7d6fd9', '#3f9e4d', '#e87fa8', '#4a7fd9', '#d97b3c'];
  const Rb = rng(157);
  let bookIndex = 0;
  for (let shelf = 0; shelf < 4; shelf++) {
    const sy = 62 + shelf * 70;
    rect(c, 222, sy + 58, 176, 8, '#4a3226');
    let x = 228;
    while (x < 384) {
      const w = 11 + Rb() * 9, h = 40 + Rb() * 15;
      const idx = bookIndex++;
      if (!(D.has('bookgone') && idx === 14)) {
        const col = (D.has('bookcolor') && idx === 27) ? '#f2f2f2' : bookCols[Math.floor(Rb() * bookCols.length)];
        rr(c, x, sy + 58 - h, w, h, 2, col);
        rect(c, x + 2, sy + 58 - h + 6, w - 4, 3, 'rgba(255,240,210,0.75)');
        rect(c, x + 2, sy + 50, w - 4, 3, 'rgba(255,240,210,0.5)');
      } else { Rb(); }
      x += w + 2.5;
      if (Rb() > 0.93) x += 12;
    }
  }
  // globe on shelf top (diff: ocean colour)
  circ(c, 262, 34, 17, D.has('globe') ? '#3f9e4d' : '#4a90d9');
  ell(c, 254, 28, 8, 6, '#7fc46b', 0.5); ell(c, 270, 40, 7, 5, '#7fc46b', -0.4); ell(c, 266, 24, 5, 4, '#a8d88a');
  c.beginPath(); c.arc(262, 36, 20, Math.PI * 0.15, Math.PI * 0.95); c.strokeStyle = '#c9a24a'; c.lineWidth = 3; c.stroke();
  rect(c, 250, 52, 24, 5, '#8a5a2b');
  // plant on shelf top right (diff: extra flower)
  poly(c, [[356, 30], [388, 30], [382, 54], [362, 54]], '#c96f4a');
  for (const [dx, rot] of [[-14, -0.7], [-5, -0.25], [5, 0.25], [14, 0.7]]) {
    ell(c, 372 + dx, 18, 6, 15, '#35965e', rot);
  }
  if (D.has('plantflower')) { circ(c, 372, 8, 6, '#e85d8a'); circ(c, 372, 8, 2.5, '#f7d154'); }
  // picture frame right (diff: sun vs moon scene)
  rr(c, 448, 56, 116, 92, 4, '#8a5a2b');
  rr(c, 456, 64, 100, 76, 3, D.has('picture') ? '#16245c' : '#aee2f2');
  if (D.has('picture')) {
    circ(c, 528, 88, 12, '#eef1fa'); circ(c, 524, 84, 2.5, '#ccd4ea');
    const Rp = rng(163);
    for (let i = 0; i < 16; i++) circ(c, 460 + Rp() * 92, 68 + Rp() * 40, 1.4, '#ffffff');
  } else {
    circ(c, 484, 90, 13, '#ffd94a'); glow(c, 484, 90, 30, 'rgba(255,220,110,0.8)', 0.5);
    cloud(c, 524, 84, 0.55, 'rgba(255,255,255,0.9)');
  }
  poly(c, [[456, 140], [492, 108], [522, 128], [544, 112], [556, 124], [556, 140]], D.has('picture') ? '#1b2a52' : '#7fb069');
  // wall clock (diff: time)
  circ(c, 506, 196, 27, '#f4ead8');
  c.beginPath(); c.arc(506, 196, 27, 0, TAU); c.strokeStyle = '#4a3226'; c.lineWidth = 5; c.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU;
    circ(c, 506 + Math.sin(a) * 21, 196 - Math.cos(a) * 21, 1.8, '#4a3226');
  }
  const ha = D.has('clocktime') ? 5.6 : 1.85, ma = D.has('clocktime') ? 0.4 : 3.6;
  line(c, 506, 196, 506 + Math.sin(ha) * 13, 196 - Math.cos(ha) * 13, '#33304f', 4);
  line(c, 506, 196, 506 + Math.sin(ma) * 19, 196 - Math.cos(ma) * 19, '#33304f', 2.6);
  circ(c, 506, 196, 3, '#c9403d');
  // armchair right (diff: cushion colour)
  rr(c, 452, 292, 108, 78, 18, '#7d4a63');
  rr(c, 466, 262, 80, 58, 16, '#8e5a74');
  rr(c, 444, 318, 30, 56, 13, '#8e5a74'); rr(c, 538, 318, 30, 56, 13, '#8e5a74');
  rr(c, 482, 306, 48, 42, 10, D.has('cushion') ? '#3fbfae' : '#e8b13c');
  line(c, 466, 370, 462, 390, '#4a3226', 6); line(c, 546, 370, 550, 390, '#4a3226', 6);
  // floor lamp (diff: on/off)
  const lampOn = !D.has('floorlamp');
  line(c, 428, 392, 428, 268, '#33304f', 5);
  ell(c, 428, 394, 20, 5, '#33304f');
  if (lampOn) glow(c, 428, 246, 74, 'rgba(255,214,140,0.9)', 0.65);
  poly(c, [[404, 266], [452, 266], [440, 226], [416, 226]], lampOn ? '#f7d9a0' : '#8a7a8e');
  // desk left with teapot + books (diff: teapot steam / mug colour)
  rect(c, 44, 330, 150, 12, '#6e4520');
  line(c, 56, 342, 56, 398, '#54341c', 7); line(c, 182, 342, 182, 398, '#54341c', 7);
  rr(c, 62, 306, 44, 10, 2, '#2e7f86'); rr(c, 66, 294, 38, 12, 2, '#c9403d'); rr(c, 70, 284, 32, 10, 2, '#e8b13c');
  ell(c, 148, 316, 20, 14, '#3f8f9e');
  poly(c, [[166, 310], [182, 300], [184, 306], [168, 318]], '#3f8f9e');
  c.beginPath(); c.arc(132, 314, 10, Math.PI * 0.6, Math.PI * 1.5); c.strokeStyle = '#3f8f9e'; c.lineWidth = 4.5; c.stroke();
  circ(c, 148, 301, 4.5, '#2c6a75');
  if (!D.has('steam')) {
    c.save(); c.strokeStyle = 'rgba(255,245,230,0.7)'; c.lineWidth = 2.6; c.lineCap = 'round';
    const wob = Math.sin(t * 0.003) * 3;
    c.beginPath(); c.moveTo(178, 296); c.bezierCurveTo(178 + wob, 284, 178 - wob, 276, 178 + wob, 264); c.stroke();
    c.restore();
  }
  rr(c, 116, 314, 17, 16, 3, D.has('mug') ? '#e85d8a' : '#f2e3c9');
  c.beginPath(); c.arc(136, 322, 6, -Math.PI / 2, Math.PI / 2); c.strokeStyle = D.has('mug') ? '#e85d8a' : '#f2e3c9'; c.lineWidth = 3.5; c.stroke();
  // cat asleep on rug (diff: present/absent)
  if (!D.has('cat')) {
    ell(c, 300, 420, 44, 17, '#e8913c');
    ell(c, 300, 416, 38, 14, '#f2a354');
    circ(c, 262, 414, 15, '#f2a354');
    poly(c, [[252, 404], [254, 392], [261, 401]], '#f2a354');
    poly(c, [[264, 401], [270, 391], [273, 402]], '#f2a354');
    c.beginPath(); c.arc(258, 415, 4, Math.PI * 0.15, Math.PI * 0.85); c.strokeStyle = '#8a4a1c'; c.lineWidth = 2; c.stroke();
    for (const dx of [-16, 0, 16]) line(c, 300 + dx, 406, 300 + dx - 4, 420, 'rgba(160,90,30,0.65)', 4);
    c.beginPath(); c.arc(340, 424, 17, Math.PI * 1.05, Math.PI * 1.95); c.strokeStyle = '#e8913c'; c.lineWidth = 8; c.stroke();
    c.fillStyle = 'rgba(255,245,230,0.85)'; c.font = 'bold 15px Georgia, serif'; c.textAlign = 'left';
    const zoff = Math.sin(t * 0.002) * 2;
    c.fillText('z', 246, 398 + zoff); c.font = 'bold 11px Georgia, serif'; c.fillText('z', 238, 386 + zoff);
  }
  // fireplace glow far left edge? candles on mantel above desk (diff: candle count)
  const candle = (x, h) => {
    rr(c, x - 5, 262 - h, 10, h, 2, '#f2e3c9');
    glow(c, x, 256 - h, 17, 'rgba(255,200,110,0.9)', 0.7);
    ell(c, x, 256 - h, 3.4, 6, '#ffb13c');
  };
  rect(c, 44, 262, 120, 7, '#6e4520');
  candle(66, 30); candle(92, 42);
  if (!D.has('candle')) candle(118, 24);
  rr(c, 136, 238, 22, 24, 3, '#7d6fd9'); circ(c, 147, 250, 6, '#f7d154');
}

export const SCENES = [
  {
    id: 'harbor', name: 'Harbor Dawn', sub: 'Lighthouse, sails & gulls', draw: drawHarbor,
    diffs: [
      { id: 'sun', x: 452, y: 196, r: 44, label: 'the sun shrank' },
      { id: 'cloud', x: 520, y: 84, r: 40, label: 'a cloud drifted away' },
      { id: 'stripe', x: 110, y: 263, r: 32, label: 'lighthouse stripes changed colour' },
      { id: 'lamp', x: 110, y: 152, r: 28, label: 'the lighthouse lamp went out' },
      { id: 'sail', x: 326, y: 274, r: 36, label: 'the big sail changed colour' },
      { id: 'boat', x: 480, y: 368, r: 38, label: 'the little boat moved' },
      { id: 'buoy', x: 205, y: 394, r: 24, label: 'the buoy changed colour' },
      { id: 'crate', x: 538, y: 378, r: 26, label: 'a crate vanished from the dock' },
      { id: 'flag', x: 315, y: 408, r: 22, label: 'one bunting flag changed colour' },
      { id: 'gull', x: 408, y: 66, r: 24, label: 'an extra gull appeared' },
    ],
  },
  {
    id: 'market', name: 'Night Market', sub: 'Lanterns, stalls & steam', draw: drawMarket,
    diffs: [
      { id: 'moon', x: 516, y: 66, r: 32, label: 'the moon became a crescent' },
      { id: 'lantern', x: 185, y: 110, r: 26, label: 'one lantern turned teal' },
      { id: 'gone', x: 436, y: 172, r: 24, label: 'a lantern went missing' },
      { id: 'sign', x: 112, y: 241, r: 36, label: 'the stall sign changed' },
      { id: 'fruit', x: 134, y: 338, r: 32, label: 'a pile of fruit vanished' },
      { id: 'jar', x: 479, y: 344, r: 26, label: 'a jar changed colour' },
      { id: 'cat', x: 211, y: 388, r: 28, label: 'the cat slipped away' },
      { id: 'banner', x: 300, y: 272, r: 22, label: 'one banner flag changed colour' },
    ],
  },
  {
    id: 'greenhouse', name: 'Greenhouse', sub: 'Glass, blooms & a snail', draw: drawGreenhouse,
    diffs: [
      { id: 'stone', x: 292, y: 390, r: 32, label: 'a stepping stone vanished' },
      { id: 'leaf', x: 58, y: 340, r: 32, label: 'the monstera grew a leaf' },
      { id: 'flower', x: 182, y: 300, r: 32, label: 'the flowers changed colour' },
      { id: 'pot', x: 272, y: 338, r: 30, label: 'a flower pot grew' },
      { id: 'tomato', x: 524, y: 252, r: 22, label: 'a tomato ripened to gold' },
      { id: 'can', x: 392, y: 400, r: 32, label: 'the watering can changed colour' },
      { id: 'butterfly', x: 356, y: 196, r: 46, label: 'the butterfly fluttered off' },
      { id: 'hangpot', x: 96, y: 90, r: 30, label: 'the hanging pot changed colour' },
      { id: 'roof', x: 500, y: 92, r: 32, label: 'the birdhouse roof changed colour' },
      { id: 'bloom', x: 205, y: 420, r: 28, label: 'new red blooms appeared' },
      { id: 'snail', x: 228, y: 424, r: 24, label: "the snail's shell changed colour" },
    ],
  },
  {
    id: 'observatory', name: 'Observatory', sub: 'Dome, planet & pine hills', draw: drawObservatory,
    diffs: [
      { id: 'ring', x: 96, y: 84, r: 42, label: "the planet lost its ring" },
      { id: 'moonphase', x: 524, y: 70, r: 32, label: 'the moon changed phase' },
      { id: 'constellation', x: 356, y: 44, r: 26, label: 'a constellation star went out' },
      { id: 'shooting', x: 457, y: 148, r: 36, label: 'an extra shooting star' },
      { id: 'towerwin', x: 406, y: 333, r: 24, label: 'a tower window went dark' },
      { id: 'slit', x: 431, y: 262, r: 36, label: 'the dome slit slid sideways' },
      { id: 'telescope', x: 482, y: 196, r: 42, label: 'the telescope tilted' },
      { id: 'smoke', x: 178, y: 272, r: 36, label: 'the chimney smoke stopped' },
      { id: 'cabinwin', x: 99, y: 375, r: 28, label: 'the cabin window went dark' },
      { id: 'pine', x: 286, y: 392, r: 36, label: 'a pine tree vanished' },
      { id: 'pathlamp', x: 452, y: 394, r: 24, label: 'a path lantern went out' },
      { id: 'scarf', x: 268, y: 343, r: 22, label: "the astronomer's scarf changed colour" },
    ],
  },
  {
    id: 'snow', name: 'Snowy Village', sub: 'Snowman, sled & lamplight', draw: drawSnow,
    diffs: [
      { id: 'roofcolor', x: 108, y: 278, r: 40, label: 'a cottage roof changed colour' },
      { id: 'housewin', x: 494, y: 324, r: 44, label: 'the cottage windows went dark' },
      { id: 'smoke', x: 160, y: 212, r: 36, label: 'the chimney smoke stopped' },
      { id: 'clock', x: 300, y: 272, r: 26, label: 'the tower clock changed time' },
      { id: 'pine', x: 392, y: 352, r: 38, label: 'a snowy pine vanished' },
      { id: 'scarf', x: 300, y: 352, r: 28, label: "the snowman's scarf changed colour" },
      { id: 'hat', x: 300, y: 312, r: 26, label: 'the snowman gained a top hat' },
      { id: 'sled', x: 128, y: 408, r: 42, label: 'the sled vanished' },
      { id: 'lamp', x: 372, y: 354, r: 28, label: 'a lamppost went out' },
      { id: 'snowballs', x: 93, y: 430, r: 28, label: 'a snowball pile appeared' },
      { id: 'robin', x: 572, y: 300, r: 28, label: 'the robin flew away' },
    ],
  },
  {
    id: 'study', name: 'Cozy Study', sub: 'Books, candles & a sleeping cat', draw: drawStudy,
    diffs: [
      { id: 'curtain', x: 52, y: 150, r: 40, label: 'the curtains changed colour' },
      { id: 'bookgone', x: 310, y: 175, r: 40, label: 'a book vanished from the shelf' },
      { id: 'bookcolor', x: 310, y: 245, r: 40, label: 'a book spine turned white' },
      { id: 'globe', x: 262, y: 34, r: 26, label: 'the globe changed colour' },
      { id: 'plantflower', x: 372, y: 16, r: 24, label: 'the shelf plant bloomed' },
      { id: 'picture', x: 506, y: 102, r: 48, label: 'the painting turned to night' },
      { id: 'clocktime', x: 506, y: 196, r: 32, label: 'the wall clock changed time' },
      { id: 'cushion', x: 506, y: 327, r: 34, label: 'the cushion changed colour' },
      { id: 'floorlamp', x: 428, y: 246, r: 36, label: 'the floor lamp went out' },
      { id: 'steam', x: 178, y: 282, r: 26, label: 'the teapot stopped steaming' },
      { id: 'mug', x: 126, y: 322, r: 22, label: 'the mug changed colour' },
      { id: 'cat', x: 300, y: 416, r: 48, label: 'the cat woke and left' },
      { id: 'candle', x: 118, y: 248, r: 26, label: 'a candle vanished' },
    ],
  },
];
