// physics.js — ball, walls, flippers, bumpers, slings. Fixed-step, real collisions.
// Table coordinates: canvas 1024x1280, HUD top 92, playfield bottom 1180.
import { BALL_R, GRAVITY, VIEW } from './config.js';

export function makeBall() {
  return { x: 940, y: 1167, vx: 0, vy: 0, r: BALL_R, trail: [] };
}

// --- table walls as line segments ------------------------------------------
function seg(x1, y1, x2, y2, rest) {
  return { x1, y1, x2, y2, rest: rest === undefined ? 0.4 : rest };
}

function arcSegs(cx, cy, rx, ry, a0, a1, n, rest) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t0 = a0 + ((a1 - a0) * i) / n;
    const t1 = a0 + ((a1 - a0) * (i + 1)) / n;
    out.push(seg(cx + rx * Math.cos(t0), cy + ry * Math.sin(t0), cx + rx * Math.cos(t1), cy + ry * Math.sin(t1), rest));
  }
  return out;
}

export function makeWalls() {
  const w = [];
  // Top arc (ellipse): left wall top (56,520) over (512,140) to (861,276).
  w.push(...arcSegs(512, 520, 456, 380, Math.PI, (Math.PI * 320) / 180, 26, 0.35));
  // Orbit roof over the plunger lane: a quarter-circle that bends the rising
  // ball left along the top instead of bouncing it back down the lane.
  w.push(...arcSegs(830, 420, 138, 138, 0, -Math.PI / 2, 10, 0.35));
  // Connector between the top arc's end and the roof's top end.
  w.push(seg(861, 276, 830, 282, 0.35));
  // Side walls. The right wall runs the full height to the floor so the
  // plunger lane is a clean vertical channel: no wall may cross the lane
  // below the roof, or the rising ball bounces off its underside.
  w.push(seg(56, 520, 56, 1040, 0.35));
  w.push(seg(968, 420, 968, 1180, 0.35));
  // Right-edge guard: closes the escape above the right wall's top so a ball
  // bounced off the orbit roof can never leave the table to the right.
  w.push(seg(968, 300, 968, 420, 0.35));
  // Slanted inlane guides down toward the flippers (outlane gap past each end).
  // The right guide attaches to the lane wall's left side, never crossing the lane.
  // Each guide ends just above its flipper's pivot so a ball riding it drops
  // onto the flipper; the gap past the end is the outlane.
  w.push(seg(56, 1040, 364, 1098, 0.35));
  w.push(seg(912, 1040, 660, 1098, 0.35));
  // Plunger lane: inner wall the ball rests against; open above y=420 so the
  // ball exits left under the orbit roof.
  w.push(seg(912, 1180, 912, 420, 0.35));
  w.push(seg(912, 1180, 968, 1180, 0.35));
  // Left ramp: a C-shaped loop lane the ball enters from the right.
  w.push(...arcSegs(300, 720, 190, 190, Math.PI / 2, (3 * Math.PI) / 2, 12, 0.3));
  // Right ramp, mirrored (opening faces left). Kept clear of the plunger
  // lane wall: its rightmost point (870) leaves a 42px gap to the lane wall.
  w.push(...arcSegs(700, 720, 170, 170, -Math.PI / 2, Math.PI / 2, 12, 0.3));
  return w;
}

// --- solid circles the ball bounces off: lamps, ? target --------------------
export function makeSolids() {
  return [
    { x: 300, y: 270, r: 52, kind: 'lampN', rest: 0.55 },
    { x: 724, y: 270, r: 52, kind: 'lampS', rest: 0.55 },
    { x: 512, y: 500, r: 36, kind: 'mystery', rest: 0.6 },
  ];
}

// --- pop bumpers ------------------------------------------------------------
export function makeBumpers() {
  return [
    { x: 330, y: 470, r: 36, flash: 0 },
    { x: 512, y: 400, r: 36, flash: 0 },
    { x: 694, y: 470, r: 36, flash: 0 },
  ];
}

// --- slingshots: two segments each, above the flippers ----------------------
export function makeSlings() {
  return [
    { segs: [seg(296, 972, 384, 1006, 0.2), seg(296, 972, 330, 1064, 0.2)], flash: 0 },
    { segs: [seg(728, 972, 640, 1006, 0.2), seg(728, 972, 694, 1064, 0.2)], flash: 0 },
  ];
}

// --- flippers ----------------------------------------------------------------
export function makeFlippers() {
  return {
    left: { px: 392, py: 1108, len: 118, rest: 0.56, active: -0.5, angle: 0.56, angVel: 0, pressed: false },
    right: { px: 632, py: 1108, len: 118, rest: Math.PI - 0.56, active: Math.PI + 0.5, angle: Math.PI - 0.56, angVel: 0, pressed: false },
  };
}

const FLIP_SPEED = 26; // rad/s

export function updateFlipper(f, dt) {
  const target = f.pressed ? f.active : f.rest;
  const prev = f.angle;
  const diff = target - f.angle;
  const step = Math.max(-FLIP_SPEED * dt, Math.min(FLIP_SPEED * dt, diff));
  f.angle += step;
  f.angVel = (f.angle - prev) / Math.max(dt, 1e-6);
}

function flipperTip(f) {
  return { x: f.px + f.len * Math.cos(f.angle), y: f.py + f.len * Math.sin(f.angle) };
}

// --- collision helpers -------------------------------------------------------
function collideSegment(ball, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy;
  let t = ((ball.x - s.x1) * dx + (ball.y - s.y1) * dy) / (len2 || 1);
  t = Math.max(0, Math.min(1, t));
  const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
  let nx = ball.x - cx, ny = ball.y - cy;
  let d = Math.hypot(nx, ny);
  if (d >= ball.r || d === 0) return null;
  nx /= d; ny /= d;
  ball.x = cx + nx * ball.r;
  ball.y = cy + ny * ball.r;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + s.rest) * vn * nx;
    ball.vy -= (1 + s.rest) * vn * ny;
  }
  return { nx, ny, vn };
}

function collideCircle(ball, cx, cy, r, rest) {
  let nx = ball.x - cx, ny = ball.y - cy;
  let d = Math.hypot(nx, ny);
  const min = ball.r + r;
  if (d >= min || d === 0) return null;
  nx /= d; ny /= d;
  ball.x = cx + nx * min;
  ball.y = cy + ny * min;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  return { nx, ny, vn };
}

export function stepBall(ball, walls, solids, bumpers, slings, flippers, dt, onHit) {
  ball.vy += GRAVITY * dt;
  // Clamp speed so the ball never tunnels through a wall.
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > 2400) { ball.vx *= 2400 / sp; ball.vy *= 2400 / sp; }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  for (const s of walls) collideSegment(ball, s);
  for (const c of solids) {
    if (collideCircle(ball, c.x, c.y, c.r, c.rest)) onHit({ type: 'solid', kind: c.kind, x: c.x, y: c.y });
  }
  for (const b of bumpers) {
    const hit = collideCircle(ball, b.x, b.y, b.r, 0.9);
    if (hit) {
      // Pop bumper kick: shove the ball away along the normal.
      ball.vx += hit.nx * 420;
      ball.vy += hit.ny * 420;
      b.flash = 1;
      onHit({ type: 'bumper', x: b.x, y: b.y });
    }
  }
  for (const sl of slings) {
    for (const s of sl.segs) {
      const hit = collideSegment(ball, s);
      if (hit && hit.vn < -60) {
        ball.vx += hit.nx * 320;
        ball.vy += hit.ny * 320;
        sl.flash = 1;
        onHit({ type: 'sling', x: ball.x, y: ball.y });
      }
    }
  }
  // Flippers: segment collision plus a kick from the flipper's angular velocity.
  for (const f of [flippers.left, flippers.right]) {
    const tip = flipperTip(f);
    const s = { x1: f.px, y1: f.py, x2: tip.x, y2: tip.y, rest: 0.25 };
    const hit = collideSegment(ball, s);
    if (hit) {
      // Point of contact along the flipper -> tip velocity from angular velocity.
      const dx = ball.x - f.px, dy = ball.y - f.py;
      const d = Math.max(20, Math.hypot(dx, dy));
      const tx = -Math.sin(f.angle) * f.angVel * d;
      const ty = Math.cos(f.angle) * f.angVel * d;
      ball.vx += tx * 0.7;
      ball.vy += ty * 0.7;
      if (Math.abs(f.angVel) > 4) onHit({ type: 'flipper', x: ball.x, y: ball.y });
    }
  }
  // Trail for the ball's motion blur.
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();
}

export function ballInLane(ball) {
  return ball.x > 912 && ball.y > 300;
}
