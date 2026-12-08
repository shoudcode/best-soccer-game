// Screenshot staging: set the match state to a chosen moment (?shot=...)
// so the game's own renderer draws it. Nothing here draws anything itself;
// it only positions players, the ball, the score and the clock, then freezes
// the simulation so the moment stays still for the capture.

import { PITCH, GOAL, TEAMS } from './config.js';
import { homeSpot } from './ai.js';

function place(state, team, num, x, y, face) {
  const p = state.players.find((q) => q.team === team && q.num === num);
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.tx = x;
  p.ty = y;
  p.tspeed = 0;
  p.face = face === undefined ? (TEAMS[team].attack > 0 ? 0 : Math.PI) : face;
  return p;
}

function toFormation(state) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  state.ball.x = cx;
  state.ball.y = cy;
  for (const p of state.players) {
    const s = homeSpot(state, p);
    place(state, p.team, p.num, s.x, s.y);
  }
}

function scatterConfetti(state, gx, gy) {
  const cols = ['#ffd23f', '#ff5a5a', '#3b82f6', '#22c55e', '#f6a821', '#ffffff'];
  for (let i = 0; i < 150; i++) {
    state.confetti.push({
      x: gx + state.rng.range(-320, 120),
      y: gy + state.rng.range(-190, 60),
      vx: state.rng.range(-30, 30),
      vy: state.rng.range(10, 60),
      c: state.rng.pick(cols),
      s: state.rng.range(4, 8),
      rot: state.rng.range(0, 6.28),
      vr: state.rng.range(-4, 4),
      life: state.rng.range(2, 4),
    });
  }
}

function setBall(state, x, y, z, vx, vy, trail) {
  const b = state.ball;
  b.x = x;
  b.y = y;
  b.z = z || 0;
  b.vx = vx || 0;
  b.vy = vy || 0;
  b.vz = 0;
  b.owner = null;
  b.trail = trail || [];
}

// GOAL! — the cover: ball in the right net, banner up, confetti everywhere.
function stageGoal(state) {
  state.score = { SUN: 2, HAR: 1 };
  state.clock = 47;
  state.phase = 'goal';
  state.phaseT = 0.5;
  state.winnerTeam = 'SUN';
  state.crowdExcite = 1;
  toFormation(state);
  setBall(state, PITCH.x + PITCH.w + 12, 350, 0, 0, 0, [
    { x: 1120, y: 344 },
    { x: 1150, y: 347 },
    { x: 1175, y: 349 },
  ]);
  place(state, 'SUN', 9, 1050, 330, 0);
  place(state, 'SUN', 8, 980, 430, 0);
  place(state, 'SUN', 4, 860, 250, 0);
  place(state, 'HAR', 1, 1152, 392, Math.PI);
  place(state, 'HAR', 4, 1085, 300, Math.PI);
  state.controlled = state.players.find((p) => p.team === 'SUN' && p.num === 9);
  scatterConfetti(state, PITCH.x + PITCH.w, GOAL.cy);
}

// A shot rising at the top corner, keeper set, shooter winding up.
function stageShot(state) {
  state.score = { SUN: 1, HAR: 0 };
  state.clock = 65;
  state.phase = 'play';
  state.phaseT = 0;
  toFormation(state);
  setBall(state, 1090, 305, 26, 520, -40, [
    { x: 960, y: 335 },
    { x: 1000, y: 325 },
    { x: 1045, y: 315 },
  ]);
  state.ball.vz = 30;
  const shooter = place(state, 'SUN', 9, 955, 340, -0.2);
  state.controlled = shooter;
  state.charging = true;
  state.charge = 0.8;
  place(state, 'SUN', 8, 900, 430, 0);
  place(state, 'SUN', 4, 830, 250, 0);
  place(state, 'HAR', 1, 1158, 302, Math.PI);
  place(state, 'HAR', 4, 1115, 385, Math.PI);
  place(state, 'HAR', 5, 1010, 470, Math.PI);
}

// Open play: a counter-attack, striker carrying the ball, defender chasing.
function stageAction(state) {
  state.score = { SUN: 1, HAR: 0 };
  state.clock = 72;
  state.phase = 'play';
  state.phaseT = 0;
  toFormation(state);
  const striker = place(state, 'SUN', 9, 880, 380, 0);
  state.ball.owner = striker;
  state.ball.x = striker.x + 22;
  state.ball.y = striker.y;
  state.ball.lastTouch = 'SUN';
  state.controlled = striker;
  place(state, 'HAR', 4, 818, 362, 0);
  place(state, 'HAR', 5, 1050, 300, Math.PI);
  place(state, 'SUN', 8, 1020, 300, 0);
  place(state, 'SUN', 4, 700, 250, 0);
}

// Full time: the match has ended, stats on screen.
function stageFullTime(state) {
  state.score = { SUN: 2, HAR: 1 };
  state.clock = 0;
  state.phase = 'fulltime';
  state.phaseT = 0.5;
  state.winner = 'SUN';
  state.stats = {
    shots: { SUN: 9, HAR: 5 },
    poss: { SUN: 55, HAR: 45 },
    saves: { SUN: 3, HAR: 2 },
  };
  toFormation(state);
  setBall(state, PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2 + 90, 0, 0, 0, []);
}

export function applyShot(state, name) {
  state.frozen = true;
  state.confetti = [];
  state.charging = false;
  state.charge = 0;
  if (name === 'goal') stageGoal(state);
  else if (name === 'shot') stageShot(state);
  else if (name === 'action') stageAction(state);
  else if (name === 'fulltime') stageFullTime(state);
  else if (name === 'start') {
    state.phase = 'title';
    toFormation(state);
  } else {
    // 'play': a plain mid-match moment.
    state.score = { SUN: 1, HAR: 0 };
    state.clock = 80;
    state.phase = 'play';
    toFormation(state);
  }
}
