// targets.js — every scoring target and the seven systems' rules.
// Feed targets, transfer gate (arbitrage), signal flags, T-I-D rollovers,
// ramps, storm bounty. All payoffs land in the ledger via addScore.
import { FLAGS, LAMP, PAY, SKILL, STORM, TIDE, fmtCents, fmtRate } from './config.js';
import { addScore, addStorm, lampLevel, popup, southRateHundredths, stormWindowActive, tideWindow } from './state.js';

export const FEED_TARGETS = [
  { id: 'n0', lamp: 'north', x: 238, y: 336 },
  { id: 'n1', lamp: 'north', x: 300, y: 352 },
  { id: 'n2', lamp: 'north', x: 362, y: 336 },
  { id: 's0', lamp: 'south', x: 662, y: 336 },
  { id: 's1', lamp: 'south', x: 724, y: 352 },
  { id: 's2', lamp: 'south', x: 786, y: 336 },
];
export const ROLLOVERS = [
  { x: 380, y: 186, letter: 'T' },
  { x: 512, y: 168, letter: 'I' },
  { x: 644, y: 186, letter: 'D' },
];
export const TRANSFER_GATE = { x0: 470, x1: 554, y: 760 };
export const RAMP_SENSORS = [
  { side: 'left', x: 140, y: 720, label: 'TIDE RAMP' },
  { side: 'right', x: 857, y: 720, label: 'GALE RAMP' },
];

// --- lamp feeding -----------------------------------------------------------
function feedLamp(s, ball, t) {
  const rate = t.lamp === 'north' ? 100 : southRateHundredths(s.time);
  const key = t.lamp === 'north' ? 'northOil' : 'southOil';
  const bucket = t.lamp === 'north' ? 'north' : 'south';
  const label = t.lamp === 'north' ? 'NORTH' : 'SOUTH';
  if (s[key] >= LAMP.MAX_OIL) {
    addScore(s, bucket, PAY.FEED_OVERFLOW, label + ' overflow +' + fmtCents(PAY.FEED_OVERFLOW));
    popup(s, t.x, t.y - 24, '+' + fmtCents(PAY.FEED_OVERFLOW) + ' OVERFLOW', '#9fb4d8');
    return;
  }
  const gained = Math.min(LAMP.FEED_OIL, LAMP.MAX_OIL - s[key]);
  s[key] += gained;
  s.oilBanked += gained;
  const light = gained * rate; // cents: 10 oil x rate x 100 / 100
  addScore(s, bucket, light, label + ' feed +' + gained + ' oil @' + fmtRate(rate) + ' = +' + fmtCents(light));
  popup(s, t.x, t.y + 32, '+' + fmtCents(light), '#ffd76a');
  checkStormBounty(s, ball);
}

// --- transfer gate: arbitrage between the two lamps -------------------------
function doTransfer(s, ball) {
  const n = lampLevel(s.northOil), so = lampLevel(s.southOil);
  let from, to, toRate;
  if (n < so || (n === so && s.northOil <= s.southOil)) { from = 'northOil'; to = 'southOil'; toRate = southRateHundredths(s.time); }
  else { from = 'southOil'; to = 'northOil'; toRate = 100; }
  const toKey = to === 'southOil' ? 'southOil' : 'northOil';
  if (s[toKey] >= LAMP.MAX_OIL) {
    popup(s, 512, 726, 'LAMPS FULL — NO TRANSFER', '#9fb4d8');
    return;
  }
  // The keeper never empties a lamp: 10 oil stays in reserve.
  if (s[from] <= 10) {
    popup(s, 512, 726, 'RESERVE — 10 OIL STAYS IN THE LAMP', '#9fb4d8');
    return;
  }
  const moved = Math.min(PAY.TRANSFER_OIL, s[from] - 10, LAMP.MAX_OIL - s[toKey]);
  if (moved <= 0) return;
  s[from] -= moved;
  s[toKey] += moved;
  const win = tideWindow(s);
  const gain = Math.round((moved * toRate * (win.active ? 2 : 1)) / 1);
  addScore(s, 'transfer', gain,
    'transfer ' + moved + ' oil -> ' + (to === 'southOil' ? 'SOUTH' : 'NORTH') +
    ' @' + fmtRate(toRate) + (win.active ? ' x2 TIDE' : '') + ' = +' + fmtCents(gain));
  s.transfers += 1;
  popup(s, 512, 726, 'TRANSFER +' + fmtCents(gain) + (win.active ? '  x2 TIDE!' : ''), '#7dffb0');
  checkStormBounty(s, ball);
}

// --- storm bounty: both lamps full while the storm window is open ----------
function checkStormBounty(s, ball) {
  if (!stormWindowActive(s)) return;
  if (lampLevel(s.northOil) < LAMP.FULL_LEVEL || lampLevel(s.southOil) < LAMP.FULL_LEVEL) return;
  const winId = Math.floor(s.time / TIDE.WINDOW_EVERY_S);
  if (s.stormBountyPaidWindow === winId) return;
  s.stormBountyPaidWindow = winId;
  const bounty = PAY.STORM_BOUNTY_BASE + s.storm * PAY.STORM_BOUNTY_PER;
  addScore(s, 'storm', bounty, 'STORM BOUNTY storm ' + s.storm + ' = +' + fmtCents(bounty));
  popup(s, 512, 480, 'STORM BOUNTY +' + fmtCents(bounty), '#ff9d5c');
  s.storm = STORM.RESET_AFTER_BOUNTY;
}

// --- signal flags ------------------------------------------------------------
function hitMystery(s, ball) {
  s.flagRung += 1;
  if (s.flagRung > s.bestFlagRun) s.bestFlagRun = s.flagRung;
  if (s.flagRung >= FLAGS.RUNGS) {
    addScore(s, 'flags', PAY.GRAND_BEACON, 'GRAND BEACON 6/6 = +' + fmtCents(PAY.GRAND_BEACON));
    popup(s, 512, 460, 'GRAND BEACON +' + fmtCents(PAY.GRAND_BEACON), '#7dffb0');
    s.flagRung = 0;
    for (let i = 0; i < FLAGS.RUNGS; i++) s.flagsLit[i] = false;
  } else {
    const pay = PAY.FLAG_RUNG * s.flagRung;
    addScore(s, 'flags', pay, 'signal flag ' + s.flagRung + '/6 = +' + fmtCents(pay));
    popup(s, 512, 460, 'SIGNAL ' + s.flagRung + '/6  +' + fmtCents(pay), '#ffd76a');
    s.flagsLit[s.flagRung - 1] = true;
  }
}

// --- skill shot ---------------------------------------------------------------
export function skillTier(power) {
  if (power < SKILL.NORTH_MAX) return 'north';
  if (power < SKILL.SOUTH_MAX) return 'south';
  return 'twin';
}

export function awardSkillShot(s, power) {
  const tier = skillTier(power);
  const pay = tier === 'north' ? PAY.SKILL_NORTH : tier === 'south' ? PAY.SKILL_SOUTH : PAY.SKILL_TWIN;
  const name = tier === 'north' ? 'NORTH LAMP' : tier === 'south' ? 'SOUTH LAMP' : 'TWIN LIGHTS';
  addScore(s, 'skill', pay, 'skill shot ' + name + ' = +' + fmtCents(pay));
  popup(s, 512, 300, 'SKILL: ' + name + ' +' + fmtCents(pay), '#7dffb0');
  return tier;
}

// --- per-frame target checks --------------------------------------------------
export function checkTargets(s, ball, prev, dt, onEvent) {
  // Feed targets (small circles under each lamp).
  for (const t of FEED_TARGETS) {
    const d = Math.hypot(ball.x - t.x, ball.y - t.y);
    if (d < ball.r + 20 && s.feedCooldown[t.id] <= 0) {
      s.feedCooldown[t.id] = 0.45;
      feedLamp(s, ball, t);
      onEvent('feed');
    }
  }
  // Transfer gate: ball crossing the gate line inside the posts.
  const crossed = (prev.y < TRANSFER_GATE.y && ball.y >= TRANSFER_GATE.y) ||
    (prev.y > TRANSFER_GATE.y && ball.y <= TRANSFER_GATE.y);
  if (crossed && ball.x > TRANSFER_GATE.x0 && ball.x < TRANSFER_GATE.x1 && s.transferCooldown <= 0) {
    s.transferCooldown = 1.2;
    doTransfer(s, ball);
    onEvent('transfer');
  }
  // Mystery ? target (solid circle at 512,600): the physics hit reports it.
  // Rollover letters T-I-D under the top arc.
  for (let i = 0; i < ROLLOVERS.length; i++) {
    const r = ROLLOVERS[i];
    const d = Math.hypot(ball.x - r.x, ball.y - r.y);
    if (d < ball.r + 20 && s.rolloverArm[i]) {
      s.rolloverArm[i] = false;
      addStorm(s, STORM.ROLLOVER_GAIN);
      if (!s.tideLetters[i]) {
        s.tideLetters[i] = true;
        addScore(s, 'table', PAY.ROLLOVER, 'rollover ' + r.letter + ' = +' + fmtCents(PAY.ROLLOVER));
        popup(s, r.x, r.y + 30, r.letter + ' +' + fmtCents(PAY.ROLLOVER), '#9fd8ff');
        if (s.tideLetters.every(Boolean)) {
          addScore(s, 'table', PAY.TIDE_COMPLETE, 'T-I-D complete = +' + fmtCents(PAY.TIDE_COMPLETE));
          popup(s, 512, 230, 'T-I-D COMPLETE +' + fmtCents(PAY.TIDE_COMPLETE), '#7dffb0');
          s.tideLetters = [false, false, false];
        }
      }
    } else if (d > ball.r + 34) {
      s.rolloverArm[i] = true;
    }
  }
  // Ramp sensors at the loop lanes' far points.
  for (const rp of RAMP_SENSORS) {
    const d = Math.hypot(ball.x - rp.x, ball.y - rp.y);
    if (d < ball.r + 26 && s.rampCooldown[rp.side] <= 0) {
      s.rampCooldown[rp.side] = 2.0;
      addScore(s, 'table', PAY.RAMP, rp.label + ' = +' + fmtCents(PAY.RAMP));
      popup(s, rp.x, rp.y - 30, rp.label + ' +' + fmtCents(PAY.RAMP), '#ffd76a');
    }
  }
  // Cooldowns tick down.
  s.transferCooldown = Math.max(0, s.transferCooldown - dt);
  s.qCooldown = Math.max(0, s.qCooldown - dt);
  for (const k of Object.keys(s.feedCooldown)) s.feedCooldown[k] = Math.max(0, s.feedCooldown[k] - dt);
  for (const k of Object.keys(s.rampCooldown)) s.rampCooldown[k] = Math.max(0, s.rampCooldown[k] - dt);
}

// --- physics-hit events (bumper / sling / solid) -------------------------------
export function onPhysicsHit(s, ball, hit) {
  if (hit.type === 'bumper') {
    addScore(s, 'table', PAY.BUMPER, 'bumper = +' + fmtCents(PAY.BUMPER));
    addStorm(s, STORM.BUMPER_GAIN);
    popup(s, hit.x, hit.y - 44, '+' + fmtCents(PAY.BUMPER), '#ffd76a');
  } else if (hit.type === 'sling') {
    addScore(s, 'table', PAY.SLING, 'slingshot = +' + fmtCents(PAY.SLING));
    popup(s, hit.x, hit.y - 30, '+' + fmtCents(PAY.SLING), '#9fd8ff');
  } else if (hit.type === 'solid' && hit.kind === 'mystery') {
    if (s.qCooldown <= 0) {
      s.qCooldown = 0.6;
      hitMystery(s, ball);
    }
  }
}
