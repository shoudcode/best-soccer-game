// Match state machine: title, countdown, play, goal, full time.
// Owns the players, the ball, the clock, the stats and the human controls.
// Rendering lives in render.js, decisions in ai.js, motion in physics.js.

import { PITCH, GOAL, TEAMS, FORMATION, MATCH_SECONDS, BALL_R, PLAYER_R } from './config.js';
import { makeRng } from './rng.js';
import { clamp, dist, len, norm, stepPlayer, stepBall, canTrap, gkCanCatch, separatePlayers } from './physics.js';
import { updateAI, homeSpot, bestPassMate } from './ai.js';

function makePlayers(state) {
  const players = [];
  for (const team of ['SUN', 'HAR']) {
    for (const f of FORMATION) {
      const attack = TEAMS[team].attack;
      const fx = attack < 0 ? 1 - f.fx : f.fx;
      players.push({
        team,
        num: f.num,
        role: f.role,
        x: PITCH.x + fx * PITCH.w,
        y: PITCH.y + f.fy * PITCH.h,
        vx: 0,
        vy: 0,
        tx: 0,
        ty: 0,
        tspeed: 0,
        face: attack > 0 ? 0 : Math.PI,
        stamina: 100,
        stagger: 0,
        settle: 0,
      });
    }
  }
  return players;
}

function makeCrowd(rng) {
  const dots = [];
  const cols = ['#e8b4b8', '#f5d9a8', '#a8c8f5', '#c9f5c0', '#f5a8c8', '#d8d8d8', '#f5c86e', '#9fd8f5'];
  for (let i = 0; i < 260; i++) {
    const top = i % 2 === 0;
    dots.push({
      x: 20 + rng.next() * 1240,
      y: top ? 8 + rng.next() * 46 : 668 + rng.next() * 44,
      c: cols[Math.floor(rng.next() * cols.length)],
      ph: rng.next() * 6.28,
    });
  }
  return dots;
}

export function createGame(seed = 7, opts = {}) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    phase: 'title',
    phaseT: 0,
    countDur: 3,
    clock: MATCH_SECONDS,
    score: { SUN: 0, HAR: 0 },
    players: [],
    ball: { x: 640, y: 360, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 'SUN', trail: [] },
    stats: { shots: { SUN: 0, HAR: 0 }, poss: { SUN: 0, HAR: 0 }, saves: { SUN: 0, HAR: 0 } },
    confetti: [],
    crowd: [],
    crowdExcite: 0,
    controlled: null,
    charging: false,
    charge: 0,
    chargeHeld: false,
    switchCooldown: 0,
    gkHold: 0,
    shotCooldown: { SUN: 0, HAR: 0 },
    winner: null,
    winnerTeam: null,
    frozen: false,
    auto: !!opts.auto,
    timeScale: 1,
    audio: null,
    api: null,
  };
  state.players = makePlayers(state);
  state.crowd = makeCrowd(rng);
  state.api = { shoot: (p, a, pw, l) => shootBall(state, p, a, pw, l), passTo: (p, m) => passBall(state, p, m) };
  resetPositions(state, 'SUN');
  return state;
}

function resetPositions(state, kickoffTeam) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  for (const p of state.players) {
    const spot = homeSpot({ ...state, ball: { x: cx, y: cy } }, p);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.tx = spot.x;
    p.ty = spot.y;
    p.tspeed = 0;
    p.stagger = 0;
    p.stamina = 100;
    p.face = TEAMS[p.team].attack > 0 ? 0 : Math.PI;
  }
  state.ball.x = cx;
  state.ball.y = cy;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.trail = [];
  state.ball.owner = state.players.find((p) => p.team === kickoffTeam && p.num === 9);
  state.ball.owner.settle = 0.6;
  // The kickoff taker stands on the centre spot.
  state.ball.owner.x = cx;
  state.ball.owner.y = cy;
  state.ball.lastTouch = kickoffTeam;
  state.charging = false;
  state.charge = 0;
  state.gkHold = 0;
}

export function startMatch(state) {
  state.score = { SUN: 0, HAR: 0 };
  state.clock = MATCH_SECONDS;
  state.stats = { shots: { SUN: 0, HAR: 0 }, poss: { SUN: 0, HAR: 0 }, saves: { SUN: 0, HAR: 0 } };
  state.winner = null;
  state.confetti = [];
  state.crowdExcite = 0;
  resetPositions(state, 'SUN');
  state.phase = 'countdown';
  state.phaseT = 0;
  state.countDur = 3;
}

function kickoff(state, team) {
  resetPositions(state, team);
  state.phase = 'countdown';
  state.phaseT = 0;
  state.countDur = 1.2;
}

function spawnConfetti(state, gx, gy) {
  const cols = ['#ffd23f', '#ff5a5a', '#3b82f6', '#22c55e', '#f6a821', '#ffffff'];
  for (let i = 0; i < 150; i++) {
    state.confetti.push({
      x: gx + state.rng.range(-260, 260),
      y: gy + state.rng.range(-120, 40),
      vx: state.rng.range(-40, 40),
      vy: state.rng.range(-30, 90),
      c: state.rng.pick(cols),
      s: state.rng.range(4, 8),
      rot: state.rng.range(0, 6.28),
      vr: state.rng.range(-6, 6),
      life: state.rng.range(1.6, 3.2),
    });
  }
}

function onGoal(state, team) {
  state.score[team] += 1;
  state.winnerTeam = team;
  state.crowdExcite = 1;
  state.phase = 'goal';
  state.phaseT = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  const gx = TEAMS[team].attack > 0 ? PITCH.x + PITCH.w : PITCH.x;
  spawnConfetti(state, gx, GOAL.cy);
  if (state.audio) {
    state.audio.cheer();
    state.audio.whistle('goal');
  }
}

function toFullTime(state) {
  state.clock = 0;
  state.phase = 'fulltime';
  state.phaseT = 0;
  const s = state.score;
  state.winner = s.SUN === s.HAR ? 'DRAW' : s.SUN > s.HAR ? 'SUN' : 'HAR';
  if (state.audio) state.audio.whistle('full');
}

// Shoot the ball from the carrier (or the ball's spot) toward an angle.
function shootBall(state, player, angle, power, loft) {
  const b = state.ball;
  b.owner = null;
  b.vx = Math.cos(angle) * power;
  b.vy = Math.sin(angle) * power;
  b.vz = loft > 0 ? loft * 260 : 0;
  b.lastTouch = player.team;
  state.stats.shots[player.team] += 1;
  state.shotCooldown[player.team] = 2.2;
  if (state.audio) state.audio.kick(0.6 + power / 900);
}

// Pass to a teammate, leading them slightly.
function passBall(state, player, mate) {
  const b = state.ball;
  const tx = mate.x + mate.vx * 0.25;
  const ty = mate.y + mate.vy * 0.25;
  const angle = Math.atan2(ty - b.y, tx - b.x);
  const d = dist(b.x, b.y, tx, ty);
  // Capped so the receiver can trap it on arrival (trap limit is 620).
  const power = clamp(420 + d * 0.55, 460, 600);
  b.owner = null;
  b.vx = Math.cos(angle) * power;
  b.vy = Math.sin(angle) * power;
  b.vz = 0;
  b.lastTouch = player.team;
  if (state.audio) state.audio.kick(0.35);
}

// Pick the SUN outfield player the human controls: the carrier when SUN has
// the ball, otherwise the closest to it, with a little switch hysteresis.
function chooseControlled(state) {
  if (state.auto) {
    state.controlled = null;
    return;
  }
  const outfield = state.players.filter((p) => p.team === 'SUN' && p.role !== 'GK');
  if (state.ball.owner && state.ball.owner.team === 'SUN' && state.ball.owner.role !== 'GK') {
    state.controlled = state.ball.owner;
    return;
  }
  let best = outfield[0];
  for (const p of outfield) {
    if (dist(p.x, p.y, state.ball.x, state.ball.y) < dist(best.x, best.y, state.ball.x, state.ball.y)) best = p;
  }
  if (!state.controlled) {
    state.controlled = best;
    return;
  }
  if (state.switchCooldown <= 0) {
    const cur = dist(state.controlled.x, state.controlled.y, state.ball.x, state.ball.y);
    const nxt = dist(best.x, best.y, state.ball.x, state.ball.y);
    if (best !== state.controlled && nxt < cur - 45) {
      state.controlled = best;
      state.switchCooldown = 0.5;
    }
  }
}

function humanControl(state, dt, input) {
  const p = state.controlled;
  if (!p) return;
  const axis = input.axis();
  const sprinting = (input.down('ShiftLeft') || input.down('ShiftRight')) && p.stamina > 12 && (axis.x !== 0 || axis.y !== 0);
  if (sprinting) p.stamina = Math.max(0, p.stamina - 30 * dt);
  else p.stamina = Math.min(100, p.stamina + 18 * dt);
  const hasBall = state.ball.owner === p;
  let speed = hasBall ? 225 : 250;
  if (sprinting) speed = hasBall ? 315 : 335;
  if (state.charging) speed *= 0.55;
  p.tx = p.x + axis.x * 100;
  p.ty = p.y + axis.y * 100;
  p.tspeed = axis.x === 0 && axis.y === 0 ? 0 : speed;
  if (axis.x !== 0 || axis.y !== 0) p.face = Math.atan2(axis.y, axis.x);

  // Charge a shot while holding Space or the mouse, release to shoot.
  // A player settling a first touch cannot shoot yet.
  const held = input.down('Space') || input.down('Mouse');
  if (held && hasBall && p.settle <= 0) {
    state.charging = true;
    state.charge = Math.min(1, state.charge + dt / 0.9);
  } else if (state.charging && !held) {
    const m = input.mouse;
    let angle;
    if (m.moved && dist(m.x, m.y, state.ball.x, state.ball.y) > 30) {
      angle = Math.atan2(m.y - state.ball.y, m.x - state.ball.x);
    } else {
      const goal = TEAMS[p.team].attack > 0 ? { x: PITCH.x + PITCH.w, y: GOAL.cy } : { x: PITCH.x, y: GOAL.cy };
      angle = Math.atan2(goal.y - state.ball.y, goal.x - state.ball.x);
    }
    const power = 380 + state.charge * 520;
    const loft = state.charge > 0.55 ? (state.charge - 0.55) / 0.45 : 0;
    shootBall(state, p, angle, power, loft);
    state.charging = false;
    state.charge = 0;
  } else if (!held) {
    state.charging = false;
    state.charge = 0;
  }
  // Pass on X or K.
  if ((input.wasPressed('KeyX') || input.wasPressed('KeyK')) && hasBall) {
    const mate = bestPassMate(state, p);
    if (mate) passBall(state, p, mate);
  }
}

function applyMovement(state, dt) {
  for (const p of state.players) {
    if (p.stagger > 0) p.stagger -= dt;
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const d = Math.hypot(dx, dy);
    let dvx = 0;
    let dvy = 0;
    if (d > 6 && p.tspeed > 0) {
      dvx = (dx / d) * p.tspeed;
      dvy = (dy / d) * p.tspeed;
    }
    stepPlayer(p, dvx, dvy, dt);
  }
  separatePlayers(state.players);
}

function updateBall(state, dt) {
  const b = state.ball;
  if (b.owner) {
    const o = b.owner;
    b.x = o.x + Math.cos(o.face) * 22;
    b.y = o.y + Math.sin(o.face) * 22;
    b.z = 0;
    b.vx = o.vx;
    b.vy = o.vy;
    // A goalkeeper holds the ball briefly, then distributes it.
    if (o.role === 'GK') {
      state.gkHold += dt;
      if (state.gkHold > 0.85) {
        const mate = bestPassMate(state, o);
        if (mate) passBall(state, o, mate);
        state.gkHold = 0;
      }
    } else {
      state.gkHold = 0;
    }
    return;
  }
  state.gkHold = 0;
  const scorer = stepBall(b, dt);
  if (scorer) {
    onGoal(state, scorer);
    return;
  }
  // Ball trail, only when it is moving fast.
  if (len(b.vx, b.vy) > 450) {
    b.trail.unshift({ x: b.x, y: b.y });
    if (b.trail.length > 10) b.trail.pop();
  } else if (b.trail.length > 0) {
    b.trail.pop();
  }
  // Steal: a defender reaching the dribbled ball pokes it loose.
  // (Handled when the ball is owned; see below.)
  // Trapping and goalkeeper catches, nearest eligible player first.
  const speed = len(b.vx, b.vy);
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.stagger > 0) continue;
    const d = dist(b.x, b.y, p.x, p.y);
    if (p.role === 'GK' && speed >= 420 && gkCanCatch(b, p)) {
      best = p;
      bestD = -1;
      break;
    }
    if (canTrap(b, p) && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  if (best) {
    if (best.role === 'GK' && speed >= 420) {
      state.stats.saves[best.team] += 1;
      if (state.audio) state.audio.kick(0.4);
    }
    b.owner = best;
    best.settle = 0.45;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    b.trail = [];
    return;
  }
  // Deflection: a fast ball hitting an OPPONENT loses pace. A teammate
  // never blocks a shot — the shooter’s own players let it through.
  if (speed >= 620) {
    for (const p of state.players) {
      if (p.role === 'GK') continue;
      if (p.team === b.lastTouch) continue;
      if (dist(b.x, b.y, p.x, p.y) < 14) {
        const a = Math.atan2(b.vy, b.vx) + state.rng.range(-0.5, 0.5);
        const s = speed * 0.35;
        b.vx = Math.cos(a) * s;
        b.vy = Math.sin(a) * s;
        break;
      }
    }
  }
}

// A defender touching the ball while it is dribbled knocks it loose.
function checkSteal(state) {
  const b = state.ball;
  if (!b.owner || b.owner.role === 'GK') return;
  const carrier = b.owner;
  for (const p of state.players) {
    if (p.team === carrier.team || p.stagger > 0) continue;
    if (dist(p.x, p.y, b.x, b.y) < 18) {
      const away = norm(b.x - p.x, b.y - p.y);
      b.owner = null;
      b.vx = away.x * 200 + state.rng.range(-40, 40);
      b.vy = away.y * 200 + state.rng.range(-40, 40);
      b.lastTouch = p.team;
      carrier.stagger = 0.45;
      return;
    }
  }
}

function updateConfetti(state, dt) {
  for (const c of state.confetti) {
    c.vy += 260 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    c.life -= dt;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < PITCH.y + PITCH.h + 30);
}

export function update(state, dt, input, audio) {
  state.audio = audio;
  if (state.frozen) {
    updateConfetti(state, dt);
    return;
  }
  state.phaseT += dt;
  if (state.phase === 'title') {
    if (input.wasPressed('Enter') || input.wasPressed('Space') || input.wasPressed('Mouse')) {
      startMatch(state);
    }
    return;
  }
  if (state.phase === 'countdown') {
    if (state.phaseT >= state.countDur) {
      state.phase = 'play';
      state.phaseT = 0;
      if (audio) audio.whistle('start');
    }
    return;
  }
  if (state.phase === 'goal') {
    updateConfetti(state, dt);
    state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.4);
    if (state.phaseT >= 2.6) {
      // The team that conceded kicks off: a goal in the right net was
      // scored by SUN, so HAR restarts, and vice versa.
      const restart = state.ball.x > PITCH.x + PITCH.w / 2 ? 'HAR' : 'SUN';
      kickoff(state, restart);
    }
    return;
  }
  if (state.phase === 'fulltime') {
    if (input.wasPressed('KeyR') || input.wasPressed('Enter')) startMatch(state);
    return;
  }
  // Phase: play.
  state.clock -= dt;
  if (state.clock <= 0) {
    toFullTime(state);
    return;
  }
  if (state.switchCooldown > 0) state.switchCooldown -= dt;
  state.shotCooldown.SUN = Math.max(0, state.shotCooldown.SUN - dt);
  state.shotCooldown.HAR = Math.max(0, state.shotCooldown.HAR - dt);
  for (const p of state.players) if (p.settle > 0) p.settle -= dt;
  state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.25);
  chooseControlled(state);
  humanControl(state, dt, input);
  updateAI(state, dt);
  applyMovement(state, dt);
  checkSteal(state);
  updateBall(state, dt);
  updateConfetti(state, dt);
  // Possession: the team that owns the ball, or last touched it when loose.
  const possTeam = state.ball.owner ? state.ball.owner.team : state.ball.lastTouch;
  state.stats.poss[possTeam] += dt;
}
