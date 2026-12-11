// autopilot.js — the keeper plays himself so every screenshot is live play.
// A human keypress hands control over at once (input.human). Deterministic
// per run: one seeded RNG, fixed flip timing, per-ball skill-shot tiers.
import { SKILL } from './config.js';
import { skillTier } from './targets.js';

export function createAutopilot(rng) {
  return {
    rng,
    flipSkip: 0.05,          // seeded chance to miss a save: balls do drain
    leftPressT: 0,           // hold timers: a flip is a sweep, not a tap
    rightPressT: 0,
    plungerTarget: 92,      // ball 1: TWIN tier
    tierPlan: [92, 55, 30, 55, 92], // TWIN, SOUTH, NORTH, SOUTH, TWIN
    nextNudgeAt: 0,
  };
}

// Returns {left, right, plungerHold, plungerRelease, nudge} for this frame.
export function autopilotStep(ap, s, ball, input, phase, plungerPower) {
  const out = { left: false, right: false, plungerHold: false, plungerRelease: false, nudge: false, nudgeDir: null };
  if (input.human) return out;
  if (phase === 'ready') {
    const target = ap.tierPlan[Math.min(s.ballNumber - 1, 4)];
    if (plungerPower < target) out.plungerHold = true;
    else out.plungerRelease = true;
    return out;
  }
  if (phase !== 'play') return out;
  // Flippers: the sweep must MEET the ball. Start the flip when the ball is
  // 15-70px above the flipper surface (y 1075..1145) and hold the press
  // 0.14s so the sweep completes even as the ball leaves the window.
  // Flipping early leaves a static ramp the ball bounces off into the outlane.
  ap.leftPressT = Math.max(0, ap.leftPressT - 0.016);
  ap.rightPressT = Math.max(0, ap.rightPressT - 0.016);
  const inWindow = ball.vy > 40 && ball.y > 1050 && ball.y < 1150;
  if (inWindow) {
    const leftZone = ball.x < 512 && ball.x > 180 && ball.x < 500;
    const rightZone = ball.x >= 512 && ball.x < 844 && ball.x > 524;
    // Centre gap: a ball dropping straight down the middle gets both flippers.
    const centreZone = ball.x >= 480 && ball.x <= 544;
    if (leftZone || rightZone || centreZone) {
      if (ap.rng() > ap.flipSkip) {
        if (leftZone || centreZone) ap.leftPressT = 0.18;
        if (rightZone || centreZone) ap.rightPressT = 0.18;
      }
    }
  }
  out.left = ap.leftPressT > 0;
  out.right = ap.rightPressT > 0;
  // Nudge a ball sliding toward an outlane, rarely, and never while tilted.
  // A ball already falling in an outlane gap gets a directed save nudge
  // toward its flipper instead of a random shove.
  if (s.tilt <= 0 && s.time > ap.nextNudgeAt) {
    const inRightGap = ball.x > 620 && ball.x < 700 && ball.y > 1020 && ball.vy > 0;
    const inLeftGap = ball.x > 324 && ball.x < 404 && ball.y > 1020 && ball.vy > 0;
    if (inRightGap) { out.nudge = true; out.nudgeDir = 'left'; ap.nextNudgeAt = s.time + 1.2; }
    else if (inLeftGap) { out.nudge = true; out.nudgeDir = 'right'; ap.nextNudgeAt = s.time + 1.2; }
    else {
      const toLeftOut = ball.x < 260 && ball.y > 1000 && ball.vx < -40;
      const toRightOut = ball.x > 764 && ball.y > 1000 && ball.vx > 40;
      if ((toLeftOut || toRightOut) && ap.rng() < 0.5) {
        out.nudge = true;
        out.nudgeDir = null;
        ap.nextNudgeAt = s.time + 3;
      } else {
        ap.nextNudgeAt = s.time + 0.7;
      }
    }
  }
  return out;
}

export { skillTier };
