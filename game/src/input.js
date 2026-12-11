// input.js — keyboard + mouse: flippers, plunger, nudge, tilt.
// Left flipper: Z or ArrowLeft. Right flipper: / or ArrowRight.
// Plunger: hold Space or ArrowDown, release to launch.
// Nudge: ArrowUp (or W). Enter: restart after game over / start.
import { NUDGE } from './config.js';

export function createInput() {
  return {
    left: false, right: false, plunger: false, plungerReleased: false,
    nudge: false, enter: false, human: false, // human=true disables autopilot
    mouseX: 0, mouseY: 0,
  };
}

const KEYMAP = {
  KeyZ: 'left', ArrowLeft: 'left',
  Slash: 'right', ArrowRight: 'right',
  Space: 'plunger', ArrowDown: 'plunger',
  ArrowUp: 'nudge', KeyW: 'nudge',
  Enter: 'enter',
};

export function bindInput(input, onFirstHuman) {
  const down = (e) => {
    const k = KEYMAP[e.code];
    if (!k) return;
    e.preventDefault();
    if (!input.human && onFirstHuman) { input.human = true; onFirstHuman(); }
    if (k === 'plunger') {
      if (!input.plunger) input.plunger = true;
    } else if (k === 'nudge') {
      if (!input.nudge) input.nudge = true;
    } else if (k === 'enter') {
      input.enter = true;
    } else {
      input[k] = true;
    }
  };
  const up = (e) => {
    const k = KEYMAP[e.code];
    if (!k) return;
    e.preventDefault();
    if (k === 'plunger') {
      if (input.plunger) { input.plunger = false; input.plungerReleased = true; }
    } else if (k === 'nudge') {
      input.nudge = false;
    } else if (k !== 'enter') {
      input[k] = false;
    }
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    input.left = input.right = input.plunger = false;
  });
}

// Nudge: shove the ball, count toward tilt. dir: 'left' | 'right' pushes the
// ball that way (a save nudge toward the flipper), anything else is random.
// Returns 'nudge' | 'tilt' | null.
export function applyNudge(s, ball, rng, dir) {
  if (s.tilt > 0) return null;
  const now = s.time;
  s.nudges = s.nudges.filter((t) => now - t < NUDGE.WINDOW_S);
  s.nudges.push(now);
  if (s.nudges.length >= NUDGE.MAX) {
    s.tilt = NUDGE.TILT_S;
    s.nudges = [];
    return 'tilt';
  }
  if (dir === 'left') ball.vx -= 260;
  else if (dir === 'right') ball.vx += 260;
  else ball.vx += (rng() - 0.5) * 2 * NUDGE.IMPULSE;
  ball.vy -= NUDGE.IMPULSE * 0.9;
  return 'nudge';
}
