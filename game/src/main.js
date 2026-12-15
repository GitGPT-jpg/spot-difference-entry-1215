// Twin Lanterns — spot the difference.
// Two near-identical procedural paintings hang side by side like twin lanterns;
// click either one where it differs from its twin. Six scenes, three
// difficulties, streaks, hints, a magnifier lens, star ratings and saved
// progress. Pure canvas + WebAudio, no assets, no network.
import { SCENES, SW, SH } from './scenes.js';
import { sfx, setMuted, isMuted } from './audio.js';

const W = 1280, H = 800;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = parseInt(params.get('seed') || '1', 10) || 1;

const PANEL_W = 596, PANEL_H = 447, PANEL_Y = 152;
const PANELS = [{ x: 28, y: PANEL_Y }, { x: 656, y: PANEL_Y }];
const SCALE = PANEL_W / SW;

const DIFFS = {
  relaxed: { label: 'Relaxed', count: 5, time: 240, hints: 4, mult: 1 },
  classic: { label: 'Classic', count: 7, time: 180, hints: 3, mult: 1.5 },
  expert: { label: 'Expert', count: 8, time: 135, hints: 2, mult: 2.2 },
};

// ---------- saved progress ----------
const SAVE_KEY = 'twin-lanterns-v1';
let save = { unlocked: 1, stars: {}, best: 0, muted: false, difficulty: 'classic' };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { /* fresh start */ }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } }
setMuted(!!save.muted);

// ---------- game state ----------
const G = {
  screen: 'title', // title | levels | play | end
  overlay: null, // help | pause
  sceneIdx: 0,
  difficulty: DIFFS[save.difficulty] ? save.difficulty : 'classic',
  diffs: [], // chosen diff objects {id,x,y,r,label,found,foundAt}
  score: 0, streak: 0, bestStreak: 0, mistakes: 0, hintsLeft: 3, hintsUsed: 0,
  timeLeft: 0, timeTotal: 0, elapsed: 0,
  message: '', messageUntil: 0,
  hintDiff: null, hintUntil: 0,
  magnifier: false,
  mouse: { x: -999, y: -999, down: false },
  cross: { panel: 0, x: 300, y: 225, visible: false },
  marks: [], // transient misclick X marks {panel,x,y,until}
  particles: [],
  confetti: [], // victory paper rain {x,y,vx,vy,rot,vr,w,h,color,life}
  zen: false, // untimed mode: no clock, no time bonus, pure looking
  floaters: [], // floating score text {x,y,text,until,color}
  won: false, starsEarned: 0, timeBonus: 0, attempt: 0,
  endAt: 0,
};
let buttons = [];
const offscreens = [document.createElement('canvas'), document.createElement('canvas')];
for (const o of offscreens) { o.width = SW; o.height = SH; }

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickDiffs(scene, count, seed) {
  const rand = mulberry(seed);
  const pool = [...scene.diffs];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  // Greedily prefer well-separated differences so rings never overlap.
  const chosen = [];
  for (const minDist of [130, 95, 60, 0]) {
    for (const d of pool) {
      if (chosen.length >= count) break;
      if (chosen.includes(d)) continue;
      if (chosen.every((o) => Math.hypot(o.x - d.x, o.y - d.y) >= minDist)) chosen.push(d);
    }
    if (chosen.length >= count) break;
  }
  return chosen.map((d) => ({ ...d, found: false, foundAt: 0 }));
}

function startLevel(sceneIdx, attempt = G.attempt) {
  G.sceneIdx = sceneIdx;
  const cfg = DIFFS[G.difficulty];
  const scene = SCENES[sceneIdx];
  const seed = SEED * 7919 + sceneIdx * 104729 + attempt * 1299709;
  G.diffs = pickDiffs(scene, Math.min(cfg.count, scene.diffs.length), seed);
  G.score = 0; G.streak = 0; G.bestStreak = 0; G.mistakes = 0;
  G.hintsLeft = cfg.hints; G.hintsUsed = 0;
  G.timeTotal = cfg.time; G.timeLeft = cfg.time; G.elapsed = 0;
  G.message = `Find ${G.diffs.length} differences — click either picture.`;
  G.messageUntil = performance.now() + 4200;
  G.hintDiff = null; G.marks = []; G.particles = []; G.floaters = []; G.confetti = [];
  G.won = false; G.starsEarned = 0; G.timeBonus = 0;
  G.screen = 'play'; G.overlay = null;
  announce(`${scene.name}. Find ${G.diffs.length} differences.`);
}

function announce(text) { if (statusEl) statusEl.textContent = text; }
function remaining() { return G.diffs.filter((d) => !d.found).length; }
function foundCount() { return G.diffs.length - remaining(); }

function burst(panelX, sx, sy, colors) {
  const cx = panelX + sx * SCALE, cy = PANEL_Y + sy * SCALE;
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 150;
    G.particles.push({
      x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0, ttl: 0.55 + Math.random() * 0.5, r: 2 + Math.random() * 3.4,
      color: colors[i % colors.length],
    });
  }
}

function guess(panel, sx, sy, now) {
  if (G.screen !== 'play' || G.overlay) return;
  // Nearest unfound difference within its radius (a little forgiving).
  let best = null, bestDist = Infinity;
  for (const d of G.diffs) {
    if (d.found) continue;
    const dist = Math.hypot(d.x - sx, d.y - sy);
    if (dist < d.r + 14 && dist < bestDist) { best = d; bestDist = dist; }
  }
  if (best) {
    best.found = true; best.foundAt = now;
    G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak);
    const cfg = DIFFS[G.difficulty];
    const gained = Math.round((100 + (G.streak - 1) * 25) * cfg.mult);
    G.score += gained;
    if (G.hintDiff === best) G.hintDiff = null;
    sfx.found(G.streak);
    for (const p of PANELS) burst(p.x, best.x, best.y, ['#ffd94a', '#ff9a5c', '#7fe0c3', '#ffffff']);
    G.floaters.push({
      x: PANELS[panel].x + sx * SCALE, y: PANEL_Y + sy * SCALE - 18,
      text: `+${gained}`, until: now + 1100, color: '#ffe9a8',
    });
    G.message = remaining() === 0 ? 'That was the last one!' :
      `Nice eye — ${best.label}. ${remaining()} to go.`;
    G.messageUntil = now + 3400;
    announce(`Found: ${best.label}. ${remaining()} remaining.`);
    if (remaining() === 0) finishLevel(true, now);
  } else {
    // Clicking an already-found ring is a gentle no-op, not a mistake.
    const already = G.diffs.some((d) => d.found && Math.hypot(d.x - sx, d.y - sy) < d.r + 10);
    if (already) {
      G.message = 'Already found that one — keep looking.';
      G.messageUntil = now + 2000;
      return;
    }
    G.mistakes++; G.streak = 0;
    if (!G.zen) G.timeLeft = Math.max(0, G.timeLeft - 5);
    G.score = Math.max(0, G.score - 40);
    G.marks.push({ panel, x: sx, y: sy, until: now + 650 });
    G.floaters.push({
      x: PANELS[panel].x + sx * SCALE, y: PANEL_Y + sy * SCALE - 16,
      text: G.zen ? '−40' : '−5s', until: now + 1000, color: '#ff9a8a',
    });
    sfx.wrong();
    G.message = G.zen
      ? 'Not there — the twins agree on that spot.'
      : 'Not there — the twins agree on that spot. −5 seconds.';
    G.messageUntil = now + 2600;
    announce('Not a difference. Five seconds lost.');
    if (G.timeLeft <= 0) finishLevel(false, now);
  }
}

function useHint(now) {
  if (G.screen !== 'play' || G.overlay) return;
  const left = G.diffs.filter((d) => !d.found);
  if (!left.length) return;
  if (G.hintsLeft <= 0) {
    G.message = 'No hints left — trust your eyes.';
    G.messageUntil = now + 2200;
    return;
  }
  G.hintsLeft--; G.hintsUsed++;
  G.score = Math.max(0, G.score - 120);
  G.hintDiff = left[Math.floor(Math.random() * left.length)];
  G.hintUntil = now + 2400;
  G.streak = 0;
  sfx.hint();
  G.message = 'A lantern glows near one difference… (−120)';
  G.messageUntil = now + 2600;
}

function finishLevel(won, now) {
  G.won = won;
  G.endAt = now;
  if (won) {
    G.timeBonus = G.zen ? 0 : Math.round(G.timeLeft) * 5;
    G.score += G.timeBonus;
    const frac = G.timeLeft / G.timeTotal;
    G.starsEarned = G.zen
      ? 1 + (G.mistakes <= 3 ? 1 : 0) + (G.mistakes === 0 && G.hintsUsed === 0 ? 1 : 0)
      : 1 + (frac > 0.28 && G.mistakes <= 3 ? 1 : 0) + (frac > 0.5 && G.mistakes === 0 && G.hintsUsed === 0 ? 1 : 0);
    const key = `${SCENES[G.sceneIdx].id}:${G.difficulty}`;
    if ((save.stars[key] || 0) < G.starsEarned) save.stars[key] = G.starsEarned;
    if (G.sceneIdx + 2 > save.unlocked && G.sceneIdx + 1 < SCENES.length) {
      save.unlocked = G.sceneIdx + 2;
      setTimeout(() => sfx.unlock(), 900);
    }
    if (G.score > save.best) save.best = G.score;
    persist();
    // Paper rain over the twin lanterns.
    const cols = ['#e85447', '#f2a03c', '#f7d154', '#3fbfae', '#e87fa8', '#7d9fe8'];
    for (let i = 0; i < 170; i++) {
      G.confetti.push({
        x: Math.random() * W, y: -30 - Math.random() * 420,
        vx: (Math.random() - 0.5) * 70, vy: 90 + Math.random() * 150,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 9,
        w: 6 + Math.random() * 7, h: 9 + Math.random() * 9,
        color: cols[i % cols.length], life: 0,
      });
    }
    sfx.win();
    announce(`Scene complete. Score ${G.score}.`);
  } else {
    sfx.lose();
    announce('Time up. The remaining differences are circled.');
  }
  G.screen = 'end';
}

// ---------- input ----------
function toLogical(ev) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2, oy = (rect.height - H * scale) / 2;
  return { x: (ev.clientX - rect.left - ox) / scale, y: (ev.clientY - rect.top - oy) / scale };
}

function panelAt(x, y) {
  for (let i = 0; i < 2; i++) {
    const p = PANELS[i];
    if (x >= p.x && x <= p.x + PANEL_W && y >= p.y && y <= p.y + PANEL_H) {
      return { panel: i, sx: (x - p.x) / SCALE, sy: (y - p.y) / SCALE };
    }
  }
  return null;
}

canvas.addEventListener('pointermove', (ev) => {
  const p = toLogical(ev);
  G.mouse.x = p.x; G.mouse.y = p.y;
});
canvas.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  const p = toLogical(ev);
  G.mouse.x = p.x; G.mouse.y = p.y; G.mouse.down = true;
  const now = performance.now();
  // Buttons first (topmost last drawn wins).
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      if (!b.disabled) { sfx.click(); b.action(now); }
      return;
    }
  }
  if (G.screen === 'play' && !G.overlay) {
    const hit = panelAt(p.x, p.y);
    if (hit) { G.cross.visible = false; guess(hit.panel, hit.sx, hit.sy, now); }
  }
});
canvas.addEventListener('pointerup', () => { G.mouse.down = false; });
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

window.addEventListener('keydown', (ev) => {
  const now = performance.now();
  const k = ev.key;
  if (k === 'm' || k === 'M') { toggleMute(); return; }
  if (G.overlay === 'help' && (k === 'Escape' || k === 'Enter' || k === ' ')) { G.overlay = null; return; }
  if (G.screen !== 'play') {
    if ((k === 'Enter' || k === ' ') && G.screen === 'title') startLevel(Math.min(save.unlocked, SCENES.length) - 1);
    if (k === 'Escape' && G.screen === 'levels') G.screen = 'title';
    return;
  }
  if (k === 'Escape' || k === 'p' || k === 'P') {
    G.overlay = G.overlay === 'pause' ? null : 'pause';
    return;
  }
  if (G.overlay) return;
  const step = ev.shiftKey ? 6 : 16;
  G.cross.visible = true;
  if (k === 'ArrowLeft') { G.cross.x = Math.max(8, G.cross.x - step); ev.preventDefault(); }
  else if (k === 'ArrowRight') { G.cross.x = Math.min(SW - 8, G.cross.x + step); ev.preventDefault(); }
  else if (k === 'ArrowUp') { G.cross.y = Math.max(8, G.cross.y - step); ev.preventDefault(); }
  else if (k === 'ArrowDown') { G.cross.y = Math.min(SH - 8, G.cross.y + step); ev.preventDefault(); }
  else if (k === 'Tab' || k === '1' || k === '2') {
    G.cross.panel = k === 'Tab' ? 1 - G.cross.panel : Number(k) - 1;
    ev.preventDefault();
  } else if (k === 'Enter' || k === ' ') {
    guess(G.cross.panel, G.cross.x, G.cross.y, now);
    ev.preventDefault();
  } else if (k === 'h' || k === 'H') useHint(now);
  else if (k === 'l' || k === 'L') G.magnifier = !G.magnifier;
});

function toggleMute() {
  setMuted(!isMuted());
  save.muted = isMuted();
  persist();
}

// ---------- drawing helpers ----------
const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
function rr(x, y, w, h, r, fill) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
}
function text(str, x, y, size, color, { font = FONT, weight = 600, align = 'center', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}
function button(x, y, w, h, label, action, { fill = '#2c3a6e', color = '#f2ead8', size = 17, disabled = false, accent = false } = {}) {
  const hover = !disabled && G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  ctx.save();
  if (accent) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, hover ? '#ffb13c' : '#f29a2e');
    g.addColorStop(1, hover ? '#f28c28' : '#e07f1f');
    rr(x, y, w, h, h / 2, g);
    ctx.strokeStyle = 'rgba(255,220,160,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.stroke();
  } else {
    rr(x, y, w, h, h / 2, disabled ? 'rgba(60,68,105,0.55)' : hover ? '#3d4f92' : fill);
    ctx.strokeStyle = 'rgba(190,205,255,0.35)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.stroke();
  }
  ctx.restore();
  text(label, x + w / 2, y + h / 2 + 1, size, disabled ? 'rgba(200,208,235,0.5)' : accent ? '#3a2408' : color, { weight: 700 });
  buttons.push({ x, y, w, h, action, disabled });
}
function lanternIcon(x, y, s, lit, hue = '#f2a03c') {
  ctx.save();
  if (lit) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, 30 * s);
    g.addColorStop(0, 'rgba(255,205,120,0.85)'); g.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 30 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(x, y, 11 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = lit ? hue : '#3a446e'; ctx.fill();
  ctx.strokeStyle = lit ? 'rgba(120,60,20,0.55)' : 'rgba(160,175,220,0.4)';
  ctx.lineWidth = 1.3;
  for (const dx of [-6, 0, 6]) {
    ctx.beginPath(); ctx.ellipse(x, y, (Math.abs(dx) + 2) * s, 13 * s, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = lit ? '#8a5a2b' : '#2c3557';
  ctx.fillRect(x - 5 * s, y - 16 * s, 10 * s, 4 * s);
  ctx.strokeStyle = lit ? '#e8b13c' : '#3a446e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y + 13 * s); ctx.lineTo(x, y + 21 * s); ctx.stroke();
  ctx.restore();
}
function drawBackground(now) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#101736'); g.addColorStop(0.55, '#1b2450'); g.addColorStop(1, '#2c2150');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // faint stars
  const rand = mulberry(4242);
  for (let i = 0; i < 110; i++) {
    const x = rand() * W, y = rand() * H, r = 0.6 + rand() * 1.4, ph = rand() * 6.28;
    ctx.save();
    ctx.globalAlpha = 0.18 + 0.4 * Math.abs(Math.sin(now * 0.0011 + ph));
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#dfe8ff'; ctx.fill();
    ctx.restore();
  }
  // hanging lantern strings across the top
  for (const [y0, sag, n, s] of [[-16, 52, 11, 0.95], [-30, 40, 13, 0.7]]) {
    ctx.beginPath(); ctx.moveTo(-20, y0);
    ctx.quadraticCurveTo(W / 2, y0 + sag * 2, W + 20, y0);
    ctx.strokeStyle = 'rgba(8,10,28,0.65)'; ctx.lineWidth = 2; ctx.stroke();
    const cols = ['#e85447', '#f2a03c', '#f7d154', '#e87fa8', '#3fbfae'];
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, v = 1 - u;
      const x = v * v * -20 + 2 * v * u * (W / 2) + u * u * (W + 20);
      const y = v * v * y0 + 2 * v * u * (y0 + sag * 2) + u * u * y0;
      const sway = Math.sin(now * 0.0012 + i * 1.7) * 3;
      ctx.strokeStyle = 'rgba(8,10,28,0.65)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sway, y + 12); ctx.stroke();
      lanternIcon(x + sway, y + 26 * s, s, true, cols[i % cols.length]);
    }
  }
}
function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawPanels(now, { revealAll = false } = {}) {
  const scene = SCENES[G.sceneIdx];
  const active = new Set(G.diffs.map((d) => d.id));
  // Paint both twins offscreen (identical clock => identical animation).
  for (let i = 0; i < 2; i++) {
    const octx = offscreens[i].getContext('2d');
    octx.clearRect(0, 0, SW, SH);
    scene.draw(octx, now, i === 0 ? new Set() : active);
  }
  for (let i = 0; i < 2; i++) {
    const p = PANELS[i];
    // frame + shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
    rr(p.x - 7, p.y - 7, PANEL_W + 14, PANEL_H + 14, 18, '#0d1330');
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.roundRect(p.x, p.y, PANEL_W, PANEL_H, 12); ctx.clip();
    ctx.drawImage(offscreens[i], p.x, p.y, PANEL_W, PANEL_H);
    ctx.restore();
    ctx.strokeStyle = 'rgba(247,209,132,0.65)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(p.x - 7, p.y - 7, PANEL_W + 14, PANEL_H + 14, 18); ctx.stroke();
    text(i === 0 ? 'ORIGINAL' : 'THE TWIN', p.x + PANEL_W / 2, p.y - 24, 14, 'rgba(220,228,255,0.85)', { weight: 700 });
    // found rings on both panels
    for (const d of G.diffs) {
      const cx = p.x + d.x * SCALE, cy = p.y + d.y * SCALE, r = Math.max(20, d.r * SCALE);
      if (d.found) {
        const age = Math.min(1, (now - d.foundAt) / 380);
        const rr2 = r * (1.7 - 0.7 * age);
        ctx.save();
        ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 4;
        ctx.shadowColor = 'rgba(255,190,60,0.9)'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(cx, cy, rr2, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(cx, cy, rr2 + 4, 0, Math.PI * 2); ctx.stroke();
        // check badge
        const bx = cx + rr2 * 0.72, by = cy - rr2 * 0.72;
        ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI * 2);
        ctx.fillStyle = '#3f9e4d'; ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx - 5, by); ctx.lineTo(bx - 1.5, by + 4); ctx.lineTo(bx + 5.5, by - 4); ctx.stroke();
        ctx.restore();
      } else if (revealAll) {
        const pulse = 1 + 0.08 * Math.sin(now * 0.006);
        ctx.save();
        ctx.strokeStyle = '#ff7a6b'; ctx.lineWidth = 3.6; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(cx, cy, r * pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    // hint glow region
    if (G.hintDiff && now < G.hintUntil && G.screen === 'play') {
      const d = G.hintDiff;
      const cx = p.x + d.x * SCALE, cy = p.y + d.y * SCALE;
      const pulse = 1 + 0.1 * Math.sin(now * 0.01);
      ctx.save();
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 84 * pulse);
      g.addColorStop(0, 'rgba(255,220,130,0.34)'); g.addColorStop(1, 'rgba(255,220,130,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, 84 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,217,74,0.9)'; ctx.lineWidth = 2.6; ctx.setLineDash([7, 7]);
      ctx.beginPath(); ctx.arc(cx, cy, 74 * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // misclick marks
    for (const m of G.marks) {
      if (m.panel !== i || now > m.until) continue;
      const a = Math.max(0, (m.until - now) / 650);
      const cx = p.x + m.x * SCALE, cy = p.y + m.y * SCALE;
      ctx.save(); ctx.globalAlpha = a;
      ctx.strokeStyle = '#ff6b5c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy - 13); ctx.lineTo(cx + 13, cy + 13);
      ctx.moveTo(cx + 13, cy - 13); ctx.lineTo(cx - 13, cy + 13);
      ctx.stroke(); ctx.restore();
    }
  }
  // keyboard crosshair
  if (G.cross.visible && G.screen === 'play' && !G.overlay) {
    const p = PANELS[G.cross.panel];
    const cx = p.x + G.cross.x * SCALE, cy = p.y + G.cross.y * SCALE;
    ctx.save();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 5;
    ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy); ctx.lineTo(cx - 9, cy);
    ctx.moveTo(cx + 9, cy); ctx.lineTo(cx + 26, cy);
    ctx.moveTo(cx, cy - 26); ctx.lineTo(cx, cy - 9);
    ctx.moveTo(cx, cy + 9); ctx.lineTo(cx, cy + 26);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd94a'; ctx.fill();
    ctx.restore();
  }
  // magnifier lens follows mouse (or crosshair)
  if (G.magnifier && G.screen === 'play' && !G.overlay) {
    let lx = G.mouse.x, ly = G.mouse.y;
    if (G.cross.visible) {
      const p = PANELS[G.cross.panel];
      lx = p.x + G.cross.x * SCALE; ly = p.y + G.cross.y * SCALE;
    }
    const hit = panelAt(lx, ly);
    if (hit) {
      const R = 112, zoom = 2.3;
      const srcW = (R * 2) / zoom / SCALE, srcH = srcW;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 22;
      ctx.beginPath(); ctx.arc(lx, ly, R, 0, Math.PI * 2);
      ctx.fillStyle = '#0d1330'; ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.arc(lx, ly, R - 5, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(offscreens[hit.panel],
        hit.sx - srcW / 2, hit.sy - srcH / 2, srcW, srcH,
        lx - R + 5, ly - R + 5, (R - 5) * 2, (R - 5) * 2);
      // rings inside lens
      for (const d of G.diffs) {
        if (!d.found) continue;
        const dx = (d.x - hit.sx) * SCALE * zoom, dy = (d.y - hit.sy) * SCALE * zoom;
        if (Math.hypot(dx, dy) > R) continue;
        ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.arc(lx + dx, ly + dy, Math.max(20, d.r * SCALE) * zoom, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(lx, ly, R - 2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 11; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx + R * 0.68, ly + R * 0.68);
      ctx.lineTo(lx + R * 0.68 + 52, ly + R * 0.68 + 52);
      ctx.stroke();
      text(`${zoom}×`, lx, ly - R + 24, 16, 'rgba(255,240,210,0.95)', { weight: 800 });
    }
  }
}

function drawHUD(now) {
  const scene = SCENES[G.sceneIdx];
  // scene title left
  text(scene.name.toUpperCase(), 36, 58, 27, '#f7ead0', { font: SERIF, weight: 700, align: 'left' });
  text(`${scene.sub} · ${DIFFS[G.difficulty].label}`, 37, 88, 15.5, 'rgba(200,212,250,0.85)', { align: 'left' });
  // centre counter pill — the number that matters
  const found = foundCount(), total = G.diffs.length, left = total - found;
  rr(430, 34, 420, 62, 31, 'rgba(13,19,48,0.82)');
  ctx.strokeStyle = 'rgba(247,209,132,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(430, 34, 420, 62, 31); ctx.stroke();
  lanternIcon(478, 62, 0.92, true, '#f2a03c');
  text(`${found} found`, 556, 65, 27, '#ffe9a8', { weight: 800 });
  text('·', 640, 63, 27, 'rgba(220,228,255,0.7)', { weight: 800 });
  text(left === 1 ? '1 to go!' : `${left} to go`, 716, 65, 27, left <= 1 ? '#7fe0c3' : '#f2ead8', { weight: 800 });
  // score + timer right
  text(`SCORE ${G.score.toLocaleString('en-US')}`, 1244, 52, 21, '#f7ead0', { weight: 800, align: 'right' });
  const urgent = !G.zen && G.timeLeft <= 20 && G.screen === 'play';
  text(G.zen ? '🕯 zen' : `⏱ ${fmtTime(G.timeLeft)}`, 1244, 84, 21, urgent && Math.floor(now / 400) % 2 ? '#ff8a7a' : '#cfe0ff', { weight: 800, align: 'right' });
  if (G.streak >= 2) {
    text(`🔥 streak ×${G.streak}`, 1096, 84, 17, '#ffb13c', { weight: 800, align: 'right' });
  }
  // timer bar
  const frac = G.zen ? 1 : Math.max(0, G.timeLeft / G.timeTotal);
  rr(430, 106, 420, 9, 4.5, 'rgba(60,72,125,0.8)');
  if (frac > 0) {
    const g = ctx.createLinearGradient(430, 0, 850, 0);
    g.addColorStop(0, frac < 0.15 ? '#ff6b5c' : '#f2a03c');
    g.addColorStop(1, frac < 0.15 ? '#ff9a5c' : '#ffd94a');
    rr(430, 106, 420 * frac, 9, 4.5, g);
  }
  // action buttons row (under header, above panels ends at 152; place at bottom instead)
  const by = 724;
  button(36, by, 168, 46, `💡 Hint ×${G.hintsLeft}`, (n) => useHint(n), { disabled: G.hintsLeft <= 0 || G.screen !== 'play' });
  button(216, by, 196, 46, G.magnifier ? '🔍 Lens: ON' : '🔍 Lens (L)', () => { G.magnifier = !G.magnifier; },
    { fill: G.magnifier ? '#7a5a1e' : '#2c3a6e' });
  button(424, by, 140, 46, '⏸ Pause', () => { if (G.screen === 'play') G.overlay = 'pause'; });
  button(576, by, 150, 46, isMuted() ? '🔇 Muted' : '🔊 Sound', () => toggleMute());
  button(738, by, 130, 46, '? Help', () => { G.overlay = 'help'; });
  button(880, by, 150, 46, '☰ Scenes', () => { G.screen = 'levels'; G.overlay = null; });
  button(1042, by, 202, 46, '↻ Restart scene', () => { G.attempt++; startLevel(G.sceneIdx); });
  // lantern trail progress + message
  const totalW = G.diffs.length * 52;
  let lx = W / 2 - totalW / 2 + 26;
  ctx.beginPath();
  ctx.moveTo(W / 2 - totalW / 2, 648);
  ctx.quadraticCurveTo(W / 2, 672, W / 2 + totalW / 2, 648);
  ctx.strokeStyle = 'rgba(8,10,28,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  const cols = ['#e85447', '#f2a03c', '#f7d154', '#3fbfae', '#e87fa8', '#7d9fe8'];
  G.diffs.forEach((d, i) => {
    const u = G.diffs.length === 1 ? 0.5 : i / (G.diffs.length - 1);
    const y = 648 + Math.sin(u * Math.PI) * 13;
    lanternIcon(lx, y + 16, 1.02, d.found, cols[i % cols.length]);
    lx += 52;
  });
  if (now < G.messageUntil && G.message) {
    text(G.message, W / 2, 706, 19, '#f2ead8', { weight: 650 });
  } else {
    text('Click either picture where it differs · H hint · L lens · arrows + Enter for keyboard play',
      W / 2, 706, 15.5, 'rgba(190,202,245,0.75)');
  }
}

function drawTitle(now) {
  text('TWIN LANTERNS', W / 2, 138, 76, '#f7ead0', { font: SERIF, weight: 700 });
  text('S P O T   T H E   D I F F E R E N C E', W / 2, 190, 21, '#ffd94a', { weight: 800 });
  text('Two paintings, lit by twin lanterns. One of them is lying — find every difference before the light runs out.',
    W / 2, 226, 18.5, 'rgba(222,230,255,0.92)');
  // preview twins (night market, a few rings shown)
  const scene = SCENES[1];
  const previewDiffs = scene.diffs.slice(0, 5);
  const active = new Set(previewDiffs.map((d) => d.id));
  const pw = 452, ph = 339, py = 258;
  [W / 2 - pw - 18, W / 2 + 18].forEach((px, i) => {
    const octx = offscreens[i].getContext('2d');
    octx.clearRect(0, 0, SW, SH);
    scene.draw(octx, now, i === 0 ? new Set() : active);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
    rr(px - 6, py - 6, pw + 12, ph + 12, 16, '#0d1330');
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 10); ctx.clip();
    ctx.drawImage(offscreens[i], px, py, pw, ph);
    ctx.restore();
    ctx.strokeStyle = 'rgba(247,209,132,0.65)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(px - 6, py - 6, pw + 12, ph + 12, 16); ctx.stroke();
    previewDiffs.slice(0, 2).forEach((d) => {
      const cx = px + d.x * (pw / SW), cy = py + d.y * (ph / SH);
      ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 3.6;
      ctx.shadowColor = 'rgba(255,190,60,0.9)'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(17, d.r * pw / SW), 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
    });
  });
  text('vs', W / 2, py + ph / 2, 30, '#ffd94a', { font: SERIF, weight: 700 });
  // difficulty pills
  const keys = Object.keys(DIFFS);
  keys.forEach((key, i) => {
    const cfg = DIFFS[key];
    const x = W / 2 - 330 + i * 228;
    const sel = G.difficulty === key;
    button(x, 624, 212, 48, `${cfg.label} · ${cfg.count} diffs`, () => {
      G.difficulty = key; save.difficulty = key; persist();
    }, { fill: sel ? '#7a5a1e' : '#2c3a6e', size: 17 });
  });
  const nextScene = Math.min(save.unlocked, SCENES.length) - 1;
  button(W / 2 - 330, 688, 320, 58, `▶  Play — ${SCENES[nextScene].name}`, () => startLevel(nextScene), { accent: true, size: 21 });
  button(W / 2 + 10, 688, 320, 58, '☰  Choose a scene', () => { G.screen = 'levels'; }, { size: 20 });
  if (save.best > 0) text(`Best scene score: ${save.best.toLocaleString('en-US')}`, W / 2, 772, 15.5, 'rgba(200,212,250,0.8)');
  button(36, 36, 216, 46, G.zen ? '🕯 Zen mode: ON' : '🕯 Zen mode: off', () => { G.zen = !G.zen; },
    { fill: G.zen ? '#7a5a1e' : '#2c3a6e', size: 16 });
  button(W - 216, 36, 180, 46, isMuted() ? '🔇 Muted' : '🔊 Sound', () => toggleMute(), { size: 16 });
  if (G.zen) text('Zen: no clock, no time bonus — just you and the twins.', W / 2, 606, 15.5, 'rgba(255,233,168,0.9)');
}

function drawLevels(now) {
  text('Choose a scene', W / 2, 96, 44, '#f7ead0', { font: SERIF, weight: 700 });
  text(`${DIFFS[G.difficulty].label} · ${DIFFS[G.difficulty].count} differences · ${fmtTime(DIFFS[G.difficulty].time)} on the clock`,
    W / 2, 134, 17, 'rgba(210,220,252,0.9)');
  const cw = 388, chh = 252, gap = 26;
  const x0 = (W - (cw * 3 + gap * 2)) / 2, y0 = 164;
  SCENES.forEach((scene, i) => {
    const x = x0 + (i % 3) * (cw + gap), y = y0 + Math.floor(i / 3) * (chh + 24);
    const locked = i + 1 > save.unlocked;
    const hover = !locked && G.mouse.x >= x && G.mouse.x <= x + cw && G.mouse.y >= y && G.mouse.y <= y + chh;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 7;
    rr(x - 5, y - 5, cw + 10, chh + 10, 16, '#0d1330');
    ctx.restore();
    const octx = offscreens[0].getContext('2d');
    octx.clearRect(0, 0, SW, SH);
    scene.draw(octx, now, new Set());
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, cw, chh - 58, 11); ctx.clip();
    ctx.drawImage(offscreens[0], x, y, cw, chh - 58);
    if (locked) { ctx.fillStyle = 'rgba(10,14,38,0.72)'; ctx.fillRect(x, y, cw, chh - 58); }
    ctx.restore();
    ctx.strokeStyle = hover ? '#ffd94a' : 'rgba(247,209,132,0.5)';
    ctx.lineWidth = hover ? 3.2 : 2;
    ctx.beginPath(); ctx.roundRect(x - 5, y - 5, cw + 10, chh + 10, 16); ctx.stroke();
    text(`${i + 1}. ${scene.name}`, x + 16, y + chh - 36, 21, '#f7ead0', { font: SERIF, weight: 700, align: 'left' });
    text(scene.sub, x + 16, y + chh - 12, 14.5, 'rgba(200,212,250,0.85)', { align: 'left' });
    const stars = save.stars[`${scene.id}:${G.difficulty}`] || 0;
    for (let s = 0; s < 3; s++) {
      text('★', x + cw - 76 + s * 30, y + chh - 28, 24, s < stars ? '#ffd94a' : 'rgba(140,152,200,0.45)');
    }
    if (locked) {
      text('🔒', x + cw / 2, y + (chh - 58) / 2 - 14, 40, '#f2ead8');
      text('Finish the previous scene to unlock', x + cw / 2, y + (chh - 58) / 2 + 26, 15.5, 'rgba(222,230,255,0.9)');
    }
    buttons.push({ x, y, w: cw, h: chh, disabled: locked, action: () => startLevel(i) });
  });
  button(36, 724, 170, 46, '← Title', () => { G.screen = 'title'; });
  const keys = Object.keys(DIFFS);
  keys.forEach((key, i) => {
    button(560 + i * 196, 724, 182, 46, DIFFS[key].label, () => {
      G.difficulty = key; save.difficulty = key; persist();
    }, { fill: G.difficulty === key ? '#7a5a1e' : '#2c3a6e', size: 16 });
  });
}

function drawOverlayPanel(title, lines, now) {
  ctx.fillStyle = 'rgba(8,11,30,0.72)';
  ctx.fillRect(0, 0, W, H);
  const pw = 640, ph = 120 + lines.length * 34 + 84;
  const x = (W - pw) / 2, y = (H - ph) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12;
  rr(x, y, pw, ph, 22, '#18224e');
  ctx.restore();
  ctx.strokeStyle = 'rgba(247,209,132,0.7)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.roundRect(x, y, pw, ph, 22); ctx.stroke();
  lanternIcon(x + 52, y + 52, 1.05, true, '#f2a03c');
  lanternIcon(x + pw - 52, y + 52, 1.05, true, '#e85447');
  text(title, W / 2, y + 56, 34, '#f7ead0', { font: SERIF, weight: 700 });
  lines.forEach((ln, i) => {
    text(ln, W / 2, y + 116 + i * 34, 17.5, 'rgba(228,235,255,0.95)', { weight: 550 });
  });
  return { x, y, pw, ph };
}

function drawHelp(now) {
  const { y, ph } = drawOverlayPanel('How to play', [
    'Two paintings hang side by side — near-twins, but not quite.',
    'Click or tap EITHER picture exactly where it differs from its twin.',
    'Found differences are ringed in gold on both sides; the counter',
    'at the top tells you how many are left, and lanterns light up below.',
    '',
    'Wrong clicks cost 5 seconds and break your streak.',
    'Streaks multiply your points. Hints (H) glow near a difference',
    'but cost 120 points. The lens (L) magnifies either picture.',
    'Keyboard: arrow keys move the crosshair, Tab switches picture,',
    'Enter confirms. Finish fast with no mistakes for three stars.',
  ], now);
  button(W / 2 - 110, y + ph - 72, 220, 50, 'Got it', () => { G.overlay = null; }, { accent: true, size: 19 });
}

function drawPause(now) {
  const { y, ph } = drawOverlayPanel('Paused', [
    'The lanterns wait. The clock is stopped,',
    'and the twins keep their secrets a little longer.',
  ], now);
  button(W / 2 - 240, y + ph - 74, 220, 52, '▶ Resume', () => { G.overlay = null; }, { accent: true, size: 19 });
  button(W / 2 + 20, y + ph - 74, 220, 52, '☰ Scenes', () => { G.screen = 'levels'; G.overlay = null; }, { size: 19 });
}

function drawEnd(now) {
  drawPanels(now, { revealAll: !G.won });
  drawHUD(now);
  ctx.fillStyle = 'rgba(8,11,30,0.62)';
  ctx.fillRect(0, 0, W, H);
  const pw = 600, ph = 516, x = (W - pw) / 2, y = (H - ph) / 2 - 6;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 38; ctx.shadowOffsetY = 14;
  rr(x, y, pw, ph, 24, '#18224e');
  ctx.restore();
  ctx.strokeStyle = 'rgba(247,209,132,0.8)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.roundRect(x, y, pw, ph, 24); ctx.stroke();
  lanternIcon(x + 56, y + 58, 1.1, G.won, '#f2a03c');
  lanternIcon(x + pw - 56, y + 58, 1.1, G.won, '#e85447');
  text(G.won ? 'Every difference found!' : 'The light ran out…', W / 2, y + 58, 36, '#f7ead0', { font: SERIF, weight: 700 });
  text(`${SCENES[G.sceneIdx].name} · ${DIFFS[G.difficulty].label}`, W / 2, y + 98, 16.5, 'rgba(205,216,252,0.9)');
  // stars pop in one by one
  for (let s = 0; s < 3; s++) {
    const appear = Math.min(1, Math.max(0, (now - G.endAt - 350 - s * 320) / 300));
    const scale = 0.4 + 0.6 * appear;
    const earned = G.won && s < G.starsEarned;
    ctx.save();
    ctx.translate(W / 2 + (s - 1) * 86, y + 158);
    ctx.scale(scale, scale);
    if (earned) { ctx.shadowColor = 'rgba(255,200,70,0.95)'; ctx.shadowBlur = 22; }
    text('★', 0, 0, 64, earned ? '#ffd94a' : 'rgba(140,152,200,0.4)');
    ctx.restore();
  }
  const rows = [
    [`Differences found`, `${foundCount()} / ${G.diffs.length}`],
    [`Best streak`, `×${G.bestStreak}`],
    [`Mistakes`, `${G.mistakes}`],
    [`Hints used`, `${G.hintsUsed}`],
  ];
  if (G.won && !G.zen) rows.push([`Time bonus (${fmtTime(G.timeLeft)} left)`, `+${G.timeBonus}`]);
  if (G.won && G.zen) rows.push([`Zen mode`, `no clock`]);
  rows.forEach(([k, v], i) => {
    const ry = y + 216 + i * 33;
    text(k, x + 84, ry, 18, 'rgba(222,230,255,0.92)', { align: 'left', weight: 550 });
    text(v, x + pw - 84, ry, 18, '#ffe9a8', { align: 'right', weight: 750 });
  });
  const scoreY = y + 216 + rows.length * 33 + 20;
  ctx.strokeStyle = 'rgba(247,209,132,0.45)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x + 84, scoreY - 26); ctx.lineTo(x + pw - 84, scoreY - 26); ctx.stroke();
  text('SCORE', x + 84, scoreY, 20, '#f7ead0', { align: 'left', weight: 800 });
  text(G.score.toLocaleString('en-US'), x + pw - 84, scoreY, 30, '#ffd94a', { align: 'right', weight: 850 });
  const by = y + ph - 74;
  if (G.won && G.sceneIdx + 1 < SCENES.length) {
    button(x + 36, by, 252, 54, `Next: ${SCENES[G.sceneIdx + 1].name} ▶`, () => startLevel(G.sceneIdx + 1), { accent: true, size: 18 });
  } else if (G.won) {
    button(x + 36, by, 252, 54, '☰ All scenes', () => { G.screen = 'levels'; }, { accent: true, size: 18 });
  } else {
    button(x + 36, by, 252, 54, '↻ Try again', () => { G.attempt++; startLevel(G.sceneIdx); }, { accent: true, size: 19 });
  }
  button(x + pw - 288, by, 118, 54, '↻ Replay', () => { G.attempt++; startLevel(G.sceneIdx); }, { size: 17 });
  button(x + pw - 156, by, 120, 54, '☰ Scenes', () => { G.screen = 'levels'; }, { size: 17 });
  if (!G.won) {
    text('The missed differences are circled in red behind this panel.', W / 2, y + ph + 30, 15.5, 'rgba(255,190,175,0.95)');
  }
}

function drawFx(now, dt) {
  // Victory confetti drifts down with a paper flutter.
  G.confetti = G.confetti.filter((p) => p.y < H + 40 && p.life < 9);
  for (const p of G.confetti) {
    p.life += dt;
    p.x += (p.vx + Math.sin(p.life * 3.1 + p.rot) * 46) * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.min(1, Math.max(0, (9 - p.life) / 2));
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w / 2, -p.h / 2 * Math.abs(Math.cos(p.life * 4 + p.rot)), p.w, p.h * Math.abs(Math.cos(p.life * 4 + p.rot)) + 1.5);
    ctx.restore();
  }
  G.particles = G.particles.filter((p) => p.life < p.ttl);
  for (const p of G.particles) {
    p.life += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 260 * dt; p.vx *= (1 - 1.6 * dt);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.ttl);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color; ctx.fill();
    ctx.restore();
  }
  G.floaters = G.floaters.filter((f) => now < f.until);
  for (const f of G.floaters) {
    const a = Math.min(1, (f.until - now) / 500);
    text(f.text, f.x, f.y - (1100 - (f.until - now)) * 0.045, 24, f.color, { weight: 850, alpha: a });
  }
}

// ---------- main loop ----------
let lastNow = performance.now();
let lastTickSecond = -1;
function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  buttons = [];
  ctx.setTransform(viewScale, 0, 0, viewScale, viewOx, viewOy);
  drawBackground(now);
  if (G.screen === 'title') {
    drawTitle(now);
  } else if (G.screen === 'levels') {
    drawLevels(now);
  } else if (G.screen === 'play') {
    if (!G.overlay && !SHOT && !G.zen) {
      G.timeLeft -= dt;
      G.elapsed += dt;
      const sec = Math.ceil(G.timeLeft);
      if (sec <= 10 && sec > 0 && sec !== lastTickSecond) { lastTickSecond = sec; sfx.tick(); }
      if (G.timeLeft <= 0) { G.timeLeft = 0; finishLevel(false, now); }
    }
    drawPanels(now);
    drawHUD(now);
    if (G.overlay === 'help') drawHelp(now);
    else if (G.overlay === 'pause') drawPause(now);
  } else if (G.screen === 'end') {
    drawEnd(now);
    if (G.overlay === 'help') drawHelp(now);
  }
  drawFx(now, dt);
  requestAnimationFrame(frame);
}

// ---------- viewport ----------
let viewScale = 1, viewOx = 0, viewOy = 0;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  viewScale = scale;
  viewOx = (canvas.width - W * scale) / 2;
  viewOy = (canvas.height - H * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

// ---------- screenshot presets (?shot=start|play|end|levels&seed=1) ----------
if (SHOT === 'start') {
  G.screen = 'title';
} else if (SHOT === 'levels') {
  save.unlocked = Math.max(save.unlocked, 4);
  save.stars['harbor:classic'] = 3;
  save.stars['market:classic'] = 2;
  save.stars['greenhouse:classic'] = 1;
  G.screen = 'levels';
} else if (SHOT === 'play' || SHOT === 'end') {
  startLevel(1); // Night Market — the most colourful twin
  const now = performance.now();
  if (SHOT === 'play') {
    // Mid-game: three found, streak running, clock and score alive.
    G.diffs.slice(0, 3).forEach((d, i) => { d.found = true; d.foundAt = now - 900 + i * 220; });
    G.score = 1240; G.streak = 3; G.bestStreak = 3;
    G.timeLeft = 107; G.hintsLeft = 2;
    G.message = `Nice eye — ${G.diffs[2].label}. ${remaining()} to go.`;
    G.messageUntil = now + 60000;
  } else {
    G.diffs.forEach((d, i) => { d.found = true; d.foundAt = now - 2400 + i * 160; });
    G.score = 2685; G.bestStreak = 7; G.mistakes = 1; G.hintsUsed = 0;
    G.timeLeft = 96; G.timeBonus = 480; G.starsEarned = 3; G.won = true;
    G.endAt = now - 2600; // stars already popped for the still
    G.screen = 'end';
  }
}

// Exposed for automated smoke tests (click logic, state checks).
window.__game = { G, SCENES, startLevel, guess, remaining, foundCount };

requestAnimationFrame(frame);
