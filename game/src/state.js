// state.js — the whole game state: lamps, tide, storm, flags, ledger, balls.
// Score is NEVER stored separately: it is always the sum of the ledger buckets,
// so the keeper's log can never disagree with the HUD.
import { BALLS_PER_GAME, BUCKETS, LAMP, STORM, TIDE } from './config.js';

export function createState() {
  const s = {
    phase: 'title',        // title | ready | play | drain | gameover
    phaseT: 0,             // seconds in this phase
    time: 0,               // seconds of live play (tide clock runs on this)
    ballsLeft: BALLS_PER_GAME,
    ballNumber: 1,
    northOil: 20,          // lamps start dim but alive
    southOil: 20,
    storm: STORM.START,
    stormPeak: STORM.START,
    stormBountyPaidWindow: -1,
    flagRung: 0,
    bestFlagRun: 0,
    flagsLit: [false, false, false, false, false, false],
    tideLetters: [false, false, false], // T-I-D rollovers
    transfers: 0,
    transferCooldown: 0,
    feedCooldown: { n0: 0, n1: 0, n2: 0, s0: 0, s1: 0, s2: 0 },
    rolloverArm: [true, true, true],
    rampCooldown: { left: 0, right: 0 },
    qCooldown: 0,
    ledger: {},
    oilBanked: 0,
    tilt: 0,               // seconds of tilt remaining
    nudges: [],            // timestamps of recent nudges
    popups: [],
    log: [],               // ledger event lines for the keeper's log
  };
  for (const b of BUCKETS) s.ledger[b] = 0;
  return s;
}

export function score(s) {
  let total = 0;
  for (const b of BUCKETS) total += s.ledger[b];
  return total;
}

export function addScore(s, bucket, cents, label) {
  s.ledger[bucket] += cents;
  if (label) s.log.push(label);
}

export function lampLevel(oil) {
  return Math.min(LAMP.FULL_LEVEL, Math.floor(oil / LAMP.LEVEL_STEP));
}

// South rate in hundredths, live from the tide clock.
export function southRateHundredths(t) {
  return 100 + Math.round(TIDE.AMP_HUNDREDTHS * Math.sin((2 * Math.PI * t) / TIDE.PERIOD_S));
}

export function tideWindow(s) {
  const cyc = s.time % TIDE.WINDOW_EVERY_S;
  const active = cyc >= TIDE.FIRST_WINDOW_AT_S && cyc < TIDE.FIRST_WINDOW_AT_S + TIDE.WINDOW_LEN_S;
  const remain = active
    ? TIDE.FIRST_WINDOW_AT_S + TIDE.WINDOW_LEN_S - cyc
    : (TIDE.FIRST_WINDOW_AT_S - cyc + TIDE.WINDOW_EVERY_S) % TIDE.WINDOW_EVERY_S;
  return { active, remain };
}

export function stormWindowActive(s) {
  return s.storm >= STORM.WINDOW_AT;
}

export function popup(s, x, y, text, color) {
  s.popups.push({ x, y, text, color: color || '#ffd76a', life: 1.4 });
  if (s.popups.length > 24) s.popups.shift();
}

export function addStorm(s, n) {
  s.storm = Math.max(0, Math.min(100, s.storm + n));
  if (s.storm > s.stormPeak) s.stormPeak = s.storm;
}
