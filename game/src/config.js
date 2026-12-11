// config.js — BEACON: Twin Lights. Every sim constant, payoff and ledger rule.
// All money is integer CENTS internally so the keeper's log sums exactly.
export const VIEW = { W: 1024, H: 1280 };
export const HUD_TOP = 92;
export const PLAY_BOTTOM = 1180;
export const BALL_R = 13;
export const GRAVITY = 1350;
export const BALLS_PER_GAME = 5;

// --- lamps: two oil economies -------------------------------------------
export const LAMP = {
  MAX_OIL: 100,
  FEED_OIL: 10,          // oil added per feed-target hit
  LEVEL_STEP: 20,        // oil per brightness level (0..5)
  FULL_LEVEL: 5,
};
// --- tide / exchange rate ------------------------------------------------
// South rate (in hundredths) = 100 + 45 * sin(2*pi*t / TIDE_PERIOD).
// North is always 1.00. Rate is printed live, mid-table, huge.
export const TIDE = {
  PERIOD_S: 40,
  AMP_HUNDREDTHS: 45,
  WINDOW_EVERY_S: 120,   // tide-window cycle
  WINDOW_LEN_S: 30,      // doubled transfer rate inside the window
  FIRST_WINDOW_AT_S: 30, // first window opens 30s in: reachable in shot 3
};
// --- payoffs, in cents ----------------------------------------------------
export const PAY = {
  BUMPER: 1000,          // $10.00
  SLING: 500,
  RAMP: 2500,
  ROLLOVER: 1500,
  TIDE_COMPLETE: 10000,  // T-I-D all lit
  FEED_BASE: 100,        // per oil fed, x live rate (x100 cents)
  FEED_OVERFLOW: 500,    // feeding a full lamp
  TRANSFER_OIL: 10,      // oil moved per transfer
  SKILL_NORTH: 5000,
  SKILL_SOUTH: 5000,
  SKILL_TWIN: 10000,
  FLAG_RUNG: 2000,       // per rung: rung n pays 2000 * n
  GRAND_BEACON: 20000,
  STORM_BOUNTY_BASE: 10000,
  STORM_BOUNTY_PER: 100, // per storm point at payout
};
// --- storm boss ------------------------------------------------------------
export const STORM = {
  START: 30,
  DRAIN_GAIN: 25,        // a drained ball feeds the storm
  BUMPER_GAIN: 1,
  ROLLOVER_GAIN: 2,
  WINDOW_AT: 60,         // storm window opens at 60+
  RESET_AFTER_BOUNTY: 20,
};
// --- signal flags ----------------------------------------------------------
export const FLAGS = { RUNGS: 6 };
// --- skill shot ------------------------------------------------------------
export const SKILL = {
  NORTH_MAX: 40,         // plunger power bands
  SOUTH_MAX: 75,
  LAUNCH_VY: -1750,      // fixed: power picks the diverter, not the height
};
// --- nudge / tilt ----------------------------------------------------------
export const NUDGE = { MAX: 3, WINDOW_S: 4, TILT_S: 3, IMPULSE: 200 };
// --- ledger buckets (every cent of score lives in exactly one) ------------
export const BUCKETS = ['north', 'south', 'transfer', 'storm', 'flags', 'skill', 'table'];
export const BUCKET_LABEL = {
  north: 'NORTH LAMP LIGHT',
  south: 'SOUTH LAMP LIGHT',
  transfer: 'TRANSFER ARBITRAGE',
  storm: 'STORM BOUNTY',
  flags: 'SIGNAL FLAGS',
  skill: 'SKILL SHOTS',
  table: 'TABLE PLAY',
};
// --- high-score chase table (rivals are fixed; YOU is inserted live) -----
export const RIVALS = [
  { name: 'teman-rehanja', score: 124000 },
  { name: 'kiencx', score: 108500 },
  { name: 'gentle-badger-68', score: 97300 },
  { name: 'el-net', score: 82400 },
  { name: 'europa-nova', score: 61000 },
];

// --- formatting ------------------------------------------------------------
export function fmtCents(c) {
  const neg = c < 0;
  const a = Math.abs(Math.round(c));
  const dollars = Math.floor(a / 100);
  const cents = a % 100;
  return (neg ? '-' : '') + dollars.toLocaleString('en-US') + '.' + String(cents).padStart(2, '0');
}
export function fmtRate(hundredths) {
  return (hundredths / 100).toFixed(2);
}
