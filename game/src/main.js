// main.js — BEACON: Twin Lights. Loop, phases, plunger, drain, keeper's log.
// Score is always the sum of the ledger (state.score), so the HUD and the
// keeper's log can never disagree.
import { BALLS_PER_GAME, SKILL, VIEW } from './config.js';
import { addScore, addStorm, createState, score, southRateHundredths, tideWindow } from './state.js';
import { makeBall, makeBumpers, makeFlippers, makeSlings, makeSolids, makeWalls, stepBall, updateFlipper } from './physics.js';
import { awardSkillShot, checkTargets, onPhysicsHit, skillTier } from './targets.js';
import { applyNudge, bindInput, createInput } from './input.js';
import { autopilotStep, createAutopilot } from './autopilot.js';
import { drawGame } from './render.js';
import { mulberry32 } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.W;
canvas.height = VIEW.H;

const rng = mulberry32(20261211);
const s = createState();
const ball = makeBall();
const walls = makeWalls();
const solids = makeSolids();
const bumpers = makeBumpers();
const slings = makeSlings();
const flippers = makeFlippers();
const input = createInput();
const ap = createAutopilot(rng);
const plunger = { power: 0, tier: 'twin' };

bindInput(input, () => { /* human takes over; autopilot stands down */ });

let last = performance.now();
let launchedTier = null;
let stillTime = 0;

function setPhase(p) {
  s.phase = p;
  s.phaseT = 0;
}

function launchBall() {
  const tier = skillTier(plunger.power);
  launchedTier = tier;
  awardSkillShot(s, plunger.power);
  ball.x = 940;
  ball.y = 1167;
  ball.vx = 0;
  ball.vy = SKILL.LAUNCH_VY;
  ball.trail = [];
  plunger.power = 0;
  setPhase('play');
}

function startBall(n) {
  s.ballNumber = n;
  ball.x = 940;
  ball.y = 1167;
  ball.vx = 0;
  ball.vy = 0;
  ball.trail = [];
  plunger.power = 0;
  launchedTier = null;
  setPhase('ready');
}

function drainBall() {
  addStorm(s, 25);
  s.popups.push({ x: 512, y: 1080, text: 'BALL LOST — STORM +25', color: '#ff7a6b', life: 1.6 });
  if (s.ballsLeft > 1) {
    s.ballsLeft -= 1;
    setPhase('drain');
  } else {
    s.ballsLeft = 0;
    setPhase('gameover');
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  s.phaseT += dt;
  if (s.phase === 'play' || s.phase === 'ready') s.time += dt;

  // --- phase machine -------------------------------------------------------
  if (s.phase === 'title' && s.phaseT > 1.0) startBall(1);
  if (s.phase === 'drain' && s.phaseT > 1.2) startBall(s.ballNumber + 1);
  if (s.phase === 'gameover' && input.enter) {
    input.enter = false;
    const fresh = createState();
    Object.assign(s, fresh);
    s.ballsLeft = BALLS_PER_GAME;
    startBall(1);
  }

  // --- autopilot + input ----------------------------------------------------
  const auto = autopilotStep(ap, s, ball, input, s.phase, plunger.power);
  if (s.phase === 'ready') {
    const holding = input.plunger || auto.plungerHold;
    if (holding) {
      plunger.power = Math.min(100, plunger.power + dt * 85);
      plunger.tier = skillTier(plunger.power);
    }
    if ((input.plungerReleased || auto.plungerRelease) && plunger.power > 0) {
      input.plungerReleased = false;
      launchBall();
    } else if (input.plungerReleased) {
      input.plungerReleased = false;
    }
  }
  flippers.left.pressed = s.tilt > 0 ? false : (input.left || auto.left);
  flippers.right.pressed = s.tilt > 0 ? false : (input.right || auto.right);
  updateFlipper(flippers.left, dt);
  updateFlipper(flippers.right, dt);

  // --- nudge -----------------------------------------------------------------
  let nudgeReq = null;
  if (input.nudge) { nudgeReq = 'random'; input.nudge = false; }
  if (auto.nudge) nudgeReq = auto.nudgeDir || 'random';
  if (nudgeReq) {
    const r = applyNudge(s, ball, rng, nudgeReq);
    if (r === 'tilt') s.popups.push({ x: 512, y: 900, text: 'TILT! FLIPPERS DEAD 3s', color: '#ff5a4a', life: 1.6 });
  }
  s.tilt = Math.max(0, s.tilt - dt);

  // --- physics ----------------------------------------------------------------
  if (s.phase === 'play') {
    const prev = { x: ball.x, y: ball.y };
    // Dynamic substeps: the ball must never move more than ~6px a substep,
    // or it can cross a thin wall's line and resolve to the wrong side.
    const speed = Math.hypot(ball.vx, ball.vy);
    const sub = Math.max(2, Math.min(8, Math.ceil((speed * dt) / 6)));
    for (let i = 0; i < sub; i++) {
      stepBall(ball, walls, solids, bumpers, slings, flippers, dt / sub, (hit) => onPhysicsHit(s, ball, hit));
    }
    // Skill-shot diverter: as the ball climbs the lane past y=420, the armed
    // tier steers it — North low and hard left, South higher and softer,
    // Twin straight over the top. Fires on the way up, before the roof.
    if (launchedTier && ball.y < 420 && ball.x > 850) {
      if (launchedTier === 'north') { ball.vx = -720; ball.vy = -700; }
      else if (launchedTier === 'south') { ball.vx = -340; ball.vy = -560; }
      else { ball.vx = -520; ball.vy = -680; }
      launchedTier = null;
    }
    checkTargets(s, ball, prev, dt, () => {});
    // One-way lane gate: a ball crossing from the playfield into the plunger
    // lane mouth while falling is bounced back into play; a real lane never
    // lets a live ball fall back down the shooter lane.
    if (prev.x <= 912 && ball.x > 912 && ball.y < 500 && ball.vy > -50) {
      ball.x = 912 - ball.r - 1;
      ball.vx = -Math.abs(ball.vx) - 250;
      ball.vy = Math.min(ball.vy, -200);
    }
    if (ball.y > 1210) drainBall();
    // Ball search: a ball that sits nearly still for 2.5s gets a nudge,
    // the way a real machine frees a ball wedged in a pocket. A ball stuck
    // in the lane is re-plunged outright.
    if (Math.hypot(ball.vx, ball.vy) < 40) {
      stillTime += dt;
      if (stillTime > 2.5) {
        if (ball.x > 912) {
          ball.vx = 0;
          ball.vy = -1750;
          launchedTier = ap.tierPlan[Math.min(s.ballNumber - 1, 4)] === 92 ? 'twin'
            : ap.tierPlan[Math.min(s.ballNumber - 1, 4)] === 55 ? 'south' : 'north';
        } else {
          ball.vy -= 380;
          ball.vx -= 160;
        }
        stillTime = 0;
      }
    } else {
      stillTime = 0;
    }
  }

  // --- decay ------------------------------------------------------------------
  for (const b of bumpers) b.flash = Math.max(0, b.flash - dt * 3);
  for (const sl of slings) sl.flash = Math.max(0, sl.flash - dt * 3);
  for (const p of s.popups) p.life -= dt;
  s.popups = s.popups.filter((p) => p.life > 0);

  // --- draw --------------------------------------------------------------------
  drawGame(ctx, s, ball, walls, solids, bumpers, slings, flippers, plunger, { phase: s.phase, tier: plunger.tier });

  // Read-only state for the screenshot driver (not a staging hook).
  window.BEACON = {
    phase: s.phase,
    score: score(s),
    ballNumber: s.ballNumber,
    ballsLeft: s.ballsLeft,
    ballX: Math.round(ball.x),
    ballY: Math.round(ball.y),
    ballVx: Math.round(ball.vx),
    ballVy: Math.round(ball.vy),
    northOil: s.northOil,
    southOil: s.southOil,
    storm: s.storm,
    flagRung: s.flagRung,
    transfers: s.transfers,
    oilBanked: s.oilBanked,
    southRate: southRateHundredths(s.time),
    tideWindow: tideWindow(s).active,
    time: s.time,
  };
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
