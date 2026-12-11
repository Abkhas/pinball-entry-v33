// render.js — every pixel: night-sea table, two glowing lamps, dense HUD,
// live exchange rate, storm, signal flags, ball with trail, keeper's log.
import { BALLS_PER_GAME, BUCKET_LABEL, BUCKETS, FLAGS, RIVALS, VIEW, fmtCents, fmtRate } from './config.js';
import { lampLevel, score, southRateHundredths, stormWindowActive, tideWindow } from './state.js';
import { FEED_TARGETS, ROLLOVERS, RAMP_SENSORS, TRANSFER_GATE } from './targets.js';

const GOLD = '#ffd76a';
const CREAM = '#f4ead2';
const DIM = '#9fb4d8';
const TEAL = '#7dffb0';
const RED = '#ff7a6b';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, font, color, align, baseline) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = baseline || 'middle';
  ctx.fillText(s, x, y);
}

function lampGlow(ctx, x, y, r, level, color) {
  const g = ctx.createRadialGradient(x, y, 4, x, y, r * 2.2);
  const a = 0.25 + level * 0.13;
  g.addColorStop(0, color);
  g.addColorStop(0.35, color + '55');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawGame(ctx, s, ball, walls, solids, bumpers, slings, flippers, plunger, phaseInfo) {
  const { W, H } = VIEW;
  // --- night sea backdrop ---------------------------------------------------
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b1530');
  bg.addColorStop(0.55, '#0a1226');
  bg.addColorStop(1, '#060a18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // faint stars
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 173) % W, sy = (i * 97) % 300;
    ctx.fillRect(sx, sy, 2, 2);
  }
  drawTopHud(ctx, s);
  drawTable(ctx, s, walls, solids, bumpers, slings, flippers, plunger, phaseInfo);
  drawBall(ctx, ball, s);
  drawPopups(ctx, s);
  drawBottomHud(ctx, s);
  if (s.phase === 'title') drawTitle(ctx, s);
  if (s.phase === 'gameover') drawKeepersLog(ctx, s);
  if (s.tilt > 0) {
    ctx.fillStyle = 'rgba(120,10,10,0.25)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'TILT!', 512, 640, 'bold 92px Georgia', '#ff5a4a', 'center');
  }
}

// --- top HUD ------------------------------------------------------------------
function drawTopHud(ctx, s) {
  ctx.fillStyle = '#101c3a';
  ctx.fillRect(0, 0, 1024, 92);
  ctx.strokeStyle = '#3a2f14';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 92); ctx.lineTo(1024, 92); ctx.stroke();
  text(ctx, 'BEACON — TWIN LIGHTS', 512, 20, 'bold 22px Georgia', GOLD);
  text(ctx, 'SCORE', 70, 46, 'bold 15px Georgia', DIM, 'left');
  text(ctx, fmtCents(score(s)), 70, 72, 'bold 30px Georgia', CREAM, 'left');
  text(ctx, 'BALL', 420, 46, 'bold 15px Georgia', DIM);
  text(ctx, s.ballNumber + ' / ' + BALLS_PER_GAME, 420, 72, 'bold 28px Georgia', CREAM);
  text(ctx, 'OIL BANKED', 620, 46, 'bold 15px Georgia', DIM);
  text(ctx, s.oilBanked + ' bbl', 620, 72, 'bold 28px Georgia', CREAM);
  text(ctx, 'TRANSFERS', 830, 46, 'bold 15px Georgia', DIM);
  text(ctx, String(s.transfers), 830, 72, 'bold 28px Georgia', TEAL);
  text(ctx, '2 LAMPS · 1 TIDE · 6 SIGNALS', 954, 20, '13px Georgia', DIM, 'right');
}

// --- the table ------------------------------------------------------------------
function drawTable(ctx, s, walls, solids, bumpers, slings, flippers, plunger, phaseInfo) {
  // playfield
  ctx.fillStyle = '#12233f';
  ctx.fillRect(48, 92, 928, 1088);
  // felt shading: darker toward the drain
  const felt = ctx.createLinearGradient(0, 92, 0, 1180);
  felt.addColorStop(0, 'rgba(38,90,110,0.25)');
  felt.addColorStop(1, 'rgba(6,12,28,0.45)');
  ctx.fillStyle = felt;
  ctx.fillRect(48, 92, 928, 1088);
  // gold trim
  ctx.strokeStyle = '#8a6d2f';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 92, 928, 1088);

  // walls
  ctx.strokeStyle = '#c9a94f';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const w of walls) { ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); }
  ctx.stroke();

  // plunger lane shading
  ctx.fillStyle = 'rgba(255,215,106,0.08)';
  ctx.fillRect(912, 300, 56, 880);
  text(ctx, 'PLUNGER', 940, 1120, 'bold 13px Georgia', DIM);
  // plunger gauge
  if (phaseInfo.phase === 'ready') {
    const p = plunger.power;
    ctx.fillStyle = '#1a2c4e';
    ctx.fillRect(926, 1080 - 300, 28, 300);
    ctx.fillStyle = p < 40 ? '#7dffb0' : p < 75 ? '#ffd76a' : '#ff9d5c';
    ctx.fillRect(926, 1080 - 300 * (p / 100), 28, 300 * (p / 100));
    text(ctx, 'NORTH', 940, 1060, 'bold 12px Georgia', '#7dffb0');
    text(ctx, 'SOUTH', 940, 1010, 'bold 12px Georgia', GOLD);
    text(ctx, 'TWIN', 940, 960, 'bold 12px Georgia', '#ff9d5c');
    text(ctx, 'SKILL SHOT — HOLD SPACE, RELEASE TO LAUNCH', 512, 1230, 'bold 16px Georgia', GOLD);
  }

  // rollover letters T-I-D
  for (let i = 0; i < ROLLOVERS.length; i++) {
    const r = ROLLOVERS[i];
    ctx.beginPath();
    ctx.arc(r.x, r.y, 20, 0, Math.PI * 2);
    ctx.fillStyle = s.tideLetters[i] ? '#ffd76a' : '#1a2c4e';
    ctx.fill();
    ctx.strokeStyle = '#c9a94f';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, r.letter, r.x, r.y, 'bold 20px Georgia', s.tideLetters[i] ? '#1a1a1a' : CREAM);
  }
  text(ctx, 'T-I-D COMPLETE = 100.00', 512, 205, 'bold 14px Georgia', DIM);

  // lamps: North + South, glow by level
  drawLamp(ctx, s, 300, 270, 'north', 'NORTH LAMP', '#ffd76a');
  drawLamp(ctx, s, 724, 270, 'south', 'SOUTH LAMP', '#7dd8ff');
  // feed targets under each lamp
  for (const t of FEED_TARGETS) {
    ctx.beginPath();
    ctx.arc(t.x, t.y, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#2c4a6e';
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '+10', t.x, t.y, 'bold 11px Georgia', GOLD);
  }
  text(ctx, 'FEED +10 OIL', 300, 392, 'bold 13px Georgia', DIM);
  text(ctx, 'FEED +10 OIL', 724, 392, 'bold 13px Georgia', DIM);

  // pop bumpers
  for (const b of bumpers) {
    const g = ctx.createRadialGradient(b.x - 8, b.y - 10, 4, b.x, b.y, b.r);
    g.addColorStop(0, b.flash > 0.3 ? '#fff3c4' : '#ffe9a8');
    g.addColorStop(1, '#b8860b');
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#f4ead2';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, '1000', b.x, b.y, 'bold 15px Georgia', '#3a2f14');
  }
  text(ctx, 'BUMPERS 10.00', 512, 445, 'bold 13px Georgia', DIM);

  // slingshots
  for (const sl of slings) {
    ctx.beginPath();
    ctx.moveTo(sl.segs[0].x1, sl.segs[0].y1);
    ctx.lineTo(sl.segs[0].x2, sl.segs[0].y2);
    ctx.lineTo(sl.segs[1].x2, sl.segs[1].y2);
    ctx.closePath();
    ctx.fillStyle = sl.flash > 0.3 ? '#ffd76a' : '#274a72';
    ctx.fill();
    ctx.strokeStyle = '#c9a94f';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  text(ctx, 'SLING 5.00', 330, 1000, 'bold 12px Georgia', DIM);
  text(ctx, 'SLING 5.00', 694, 1000, 'bold 12px Georgia', DIM);

  // mystery ? target
  const q = solids.find((c) => c.kind === 'mystery');
  ctx.beginPath();
  ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
  ctx.fillStyle = '#3a2f6e';
  ctx.fill();
  ctx.strokeStyle = '#b79bff';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '?', q.x, q.y, 'bold 34px Georgia', '#e8ddff');
  text(ctx, 'SIGNAL ' + s.flagRung + '/6', q.x, q.y + 48, 'bold 14px Georgia', '#b79bff');

  // ramps: loop lanes + sensor labels
  for (const rp of RAMP_SENSORS) {
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, 26, 0, Math.PI * 2);
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, rp.label + ' 25.00', rp.x, rp.y + 44, 'bold 13px Georgia', TEAL);
  }

  // --- exchange rate: printed HUGE mid-table ---
  const rate = southRateHundredths(s.time);
  const win = tideWindow(s);
  ctx.fillStyle = 'rgba(10,18,38,0.85)';
  rr(ctx, 300, 660, 424, 84, 10);
  ctx.fill();
  ctx.strokeStyle = win.active ? TEAL : '#c9a94f';
  ctx.lineWidth = 3;
  rr(ctx, 300, 660, 424, 84, 10);
  ctx.stroke();
  text(ctx, 'EXCHANGE  N 1.00  /  S ' + fmtRate(rate), 512, 688, 'bold 30px Georgia', GOLD);
  text(ctx, win.active ? 'TIDE WINDOW ×2 — TRANSFER NOW!' : 'RATE TICKS WITH THE TIDE', 512, 720, 'bold 15px Georgia', win.active ? TEAL : DIM);

  // transfer gate
  ctx.strokeStyle = '#7dffb0';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(TRANSFER_GATE.x0, TRANSFER_GATE.y - 26);
  ctx.lineTo(TRANSFER_GATE.x0, TRANSFER_GATE.y + 26);
  ctx.moveTo(TRANSFER_GATE.x1, TRANSFER_GATE.y - 26);
  ctx.lineTo(TRANSFER_GATE.x1, TRANSFER_GATE.y + 26);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(TRANSFER_GATE.x0, TRANSFER_GATE.y);
  ctx.lineTo(TRANSFER_GATE.x1, TRANSFER_GATE.y);
  ctx.strokeStyle = 'rgba(125,255,176,0.6)';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'TRANSFER GATE — MOVE 10 OIL AT THE LIVE RATE', 512, 806, 'bold 14px Georgia', TEAL);

  // storm: cloud + meter
  drawStorm(ctx, s);
  // flippers
  drawFlipper(ctx, flippers.left);
  drawFlipper(ctx, flippers.right);
  // drain label
  text(ctx, 'DRAIN — A LOST BALL FEEDS THE STORM +25', 512, 1168, 'bold 13px Georgia', RED);
  // diverter at lane top shows the armed skill tier
  if (phaseInfo.phase === 'ready') {
    const tier = phaseInfo.tier;
    text(ctx, 'DIVERTER → ' + (tier === 'north' ? 'NORTH' : tier === 'south' ? 'SOUTH' : 'TWIN'), 880, 260, 'bold 15px Georgia', GOLD);
  }
}

function drawLamp(ctx, s, x, y, which, label, color) {
  const oil = which === 'north' ? s.northOil : s.southOil;
  const level = lampLevel(oil);
  lampGlow(ctx, x, y, 52, level, color);
  const g = ctx.createRadialGradient(x - 12, y - 14, 6, x, y, 52);
  g.addColorStop(0, '#fff8dc');
  g.addColorStop(0.5, color);
  g.addColorStop(1, '#5a4a12');
  ctx.beginPath();
  ctx.arc(x, y, 52, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#f4ead2';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, label, x, y - 62, 'bold 15px Georgia', CREAM);
  text(ctx, oil + ' OIL', x, y - 8, 'bold 22px Georgia', '#1a1a1a');
  text(ctx, 'LVL ' + level + '/5', x, y + 16, 'bold 15px Georgia', '#1a1a1a');
  // level pips
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(x - 32 + i * 16, y + 36, 5, 0, Math.PI * 2);
    ctx.fillStyle = i < level ? color : '#22345c';
    ctx.fill();
  }
}

function drawStorm(ctx, s) {
  // Lightning bolt over the table when the storm window is open.
  if (s.storm >= 60) {
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(522, 108);
    ctx.lineTo(508, 132);
    ctx.lineTo(520, 132);
    ctx.lineTo(506, 156);
    ctx.stroke();
  }
  // storm meter, right edge
  const mx = 986, my = 200, mh = 800;
  ctx.fillStyle = '#1a2c4e';
  ctx.fillRect(mx, my, 22, mh);
  const sh = (mh * s.storm) / 100;
  ctx.fillStyle = s.storm >= 60 ? '#ff5a4a' : '#ff9d5c';
  ctx.fillRect(mx, my + mh - sh, 22, sh);
  ctx.strokeStyle = '#c9a94f';
  ctx.lineWidth = 2;
  ctx.strokeRect(mx, my, 22, mh);
  text(ctx, 'STORM', 1020, my - 16, 'bold 13px Georgia', RED, 'right');
  text(ctx, String(s.storm), 1020, my + mh + 20, 'bold 18px Georgia', CREAM, 'right');
  if (stormWindowActive(s)) {
    text(ctx, 'STORM WINDOW — LIGHT BOTH LAMPS FOR THE BOUNTY', 512, 560, 'bold 15px Georgia', '#ff9d5c');
  }
}

function drawFlipper(ctx, f) {
  const tx = f.px + f.len * Math.cos(f.angle);
  const ty = f.py + f.len * Math.sin(f.angle);
  ctx.strokeStyle = '#f4ead2';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(f.px, f.py);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.strokeStyle = '#c9a94f';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(f.px, f.py);
  ctx.lineTo(f.px + (tx - f.px) * 0.55, f.py + (ty - f.py) * 0.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(f.px, f.py, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#8a6d2f';
  ctx.fill();
}

// --- ball: brightest object, trail, shadow -----------------------------------
function drawBall(ctx, ball, s) {
  if (s.phase === 'gameover' || s.phase === 'title') return;
  // shadow on the felt
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 16, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // trail
  for (let i = 0; i < ball.trail.length; i++) {
    const p = ball.trail[i];
    const a = (i / ball.trail.length) * 0.35;
    ctx.fillStyle = 'rgba(255,215,106,' + a.toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, ball.r * (0.4 + 0.6 * (i / ball.trail.length)), 0, Math.PI * 2);
    ctx.fill();
  }
  const g = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 2, ball.x, ball.y, ball.r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, '#ffe9a8');
  g.addColorStop(1, '#c98f1b');
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#fff8dc';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawPopups(ctx, s) {
  for (const p of s.popups) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    text(ctx, p.text, p.x, p.y, 'bold 17px Georgia', p.color);
  }
  ctx.globalAlpha = 1;
}

// --- bottom HUD ----------------------------------------------------------------
function drawBottomHud(ctx, s) {
  ctx.fillStyle = '#101c3a';
  ctx.fillRect(0, 1180, 1024, 100);
  ctx.strokeStyle = '#3a2f14';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 1180); ctx.lineTo(1024, 1180); ctx.stroke();
  const win = tideWindow(s);
  text(ctx, win.active ? 'TIDE WINDOW  ' + Math.ceil(win.remain) + 's  ×2' : 'NEXT TIDE  ' + Math.ceil(win.remain) + 's', 130, 1212, 'bold 20px Georgia', win.active ? TEAL : GOLD, 'left');
  text(ctx, 'STORM ' + s.storm + (stormWindowActive(s) ? ' — WINDOW OPEN' : ''), 130, 1242, 'bold 15px Georgia', s.storm >= 60 ? RED : DIM, 'left');
  // signal-flag pips
  text(ctx, 'SIGNAL FLAGS', 512, 1206, 'bold 14px Georgia', '#b79bff');
  for (let i = 0; i < FLAGS.RUNGS; i++) {
    ctx.beginPath();
    ctx.arc(442 + i * 28, 1236, 9, 0, Math.PI * 2);
    ctx.fillStyle = s.flagsLit[i] ? '#b79bff' : '#22345c';
    ctx.fill();
    ctx.strokeStyle = '#b79bff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  text(ctx, s.flagRung + ' / 6', 512, 1264, 'bold 14px Georgia', CREAM);
  text(ctx, 'Z / ←  LEFT FLIP    / / →  RIGHT FLIP', 994, 1212, 'bold 14px Georgia', DIM, 'right');
  text(ctx, 'SPACE PLUNGE    ↑ NUDGE (3 = TILT)', 994, 1242, 'bold 14px Georgia', DIM, 'right');
}

function drawTitle(ctx, s) {
  ctx.fillStyle = 'rgba(4,8,20,0.72)';
  ctx.fillRect(0, 0, 1024, 1280);
  text(ctx, 'BEACON', 512, 420, 'bold 110px Georgia', GOLD);
  text(ctx, '— TWIN LIGHTS —', 512, 500, 'bold 34px Georgia', CREAM);
  text(ctx, '2 lamps, 1 tide, 6 signals, 1 keeper’s log', 512, 560, 'bold 24px Georgia', DIM);
  text(ctx, 'Feed both lamps. Trade oil at the live rate.', 512, 620, '20px Georgia', CREAM);
  text(ctx, 'Transfer at the gate when the tide favours you.', 512, 652, '20px Georgia', CREAM);
  text(ctx, 'Light both lamps in a storm window for the bounty.', 512, 684, '20px Georgia', CREAM);
  text(ctx, 'PRESS SPACE — THE KEEPER IS ALREADY PLAYING', 512, 780, 'bold 20px Georgia', TEAL);
}

// --- keeper's log: the proof screen --------------------------------------------
function drawKeepersLog(ctx, s) {
  ctx.fillStyle = 'rgba(4,8,20,0.88)';
  ctx.fillRect(0, 0, 1024, 1280);
  ctx.fillStyle = '#141021';
  rr(ctx, 112, 90, 800, 1100, 14);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  rr(ctx, 112, 90, 800, 1100, 14);
  ctx.stroke();
  text(ctx, 'KEEPER’S LOG', 512, 150, 'bold 52px Georgia', GOLD);
  text(ctx, 'BEACON — TWIN LIGHTS  ·  ' + BALLS_PER_GAME + ' BALLS PLAYED  ·  GAME OVER', 512, 196, 'bold 17px Georgia', DIM);
  // ledger
  let y = 260;
  text(ctx, 'LEDGER — EVERY CENT ACCOUNTED', 512, y, 'bold 18px Georgia', CREAM);
  y += 44;
  let total = 0;
  for (const b of BUCKETS) {
    const v = s.ledger[b];
    total += v;
    text(ctx, BUCKET_LABEL[b], 200, y, 'bold 20px Georgia', DIM, 'left');
    text(ctx, fmtCents(v), 824, y, 'bold 22px Georgia', CREAM, 'right');
    y += 38;
  }
  ctx.strokeStyle = '#3a2f14';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(200, y - 6); ctx.lineTo(824, y - 6); ctx.stroke();
  text(ctx, 'GAME SCORE', 200, y + 26, 'bold 26px Georgia', GOLD, 'left');
  text(ctx, fmtCents(total), 824, y + 26, 'bold 30px Georgia', GOLD, 'right');
  y += 78;
  text(ctx, 'OIL BANKED ' + s.oilBanked + ' bbl   ·   TRANSFERS ' + s.transfers +
    '   ·   BEST SIGNAL RUN ' + s.bestFlagRun + '/6   ·   STORM PEAK ' + s.stormPeak, 512, y, 'bold 16px Georgia', DIM);
  // high-score chase table
  y += 64;
  text(ctx, 'HIGH SCORES — THE LIGHT TO CHASE', 512, y, 'bold 18px Georgia', CREAM);
  y += 40;
  const rows = RIVALS.map((r) => ({ name: r.name, score: r.score, you: false }));
  rows.push({ name: 'YOU — BEACON', score: score(s), you: true });
  rows.sort((a, b) => b.score - a.score);
  const shown = rows.slice(0, 5);
  for (let i = 0; i < shown.length; i++) {
    const r = shown[i];
    const ry = y + i * 40;
    if (r.you) {
      ctx.fillStyle = 'rgba(255,215,106,0.14)';
      rr(ctx, 170, ry - 20, 684, 36, 6);
      ctx.fill();
    }
    text(ctx, '#' + (i + 1), 200, ry, 'bold 20px Georgia', r.you ? GOLD : DIM, 'left');
    text(ctx, r.name, 280, ry, 'bold 20px Georgia', r.you ? GOLD : CREAM, 'left');
    text(ctx, fmtCents(r.score), 824, ry, 'bold 20px Georgia', r.you ? GOLD : CREAM, 'right');
  }
  y += 5 * 40 + 30;
  text(ctx, 'PRESS ENTER — LIGHT THE LAMPS AGAIN', 512, y, 'bold 20px Georgia', TEAL);
}
