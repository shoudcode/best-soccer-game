// Team AI: positioning, pressing, dribbling, passing, shooting, goalkeeping.
// Every AI player gets a target point (tx, ty) and a target speed (tspeed);
// game.js turns those into velocity. Carriers act through state.api.

import { PITCH, GOAL, TEAMS, FORMATION } from './config.js';
import { clamp, dist, len, norm } from './physics.js';

// Formation home spot, shifted so the whole shape leans toward the ball,
// then clamped into the player's role zone.
export function homeSpot(state, p) {
  const f = FORMATION.find((s) => s.num === p.num);
  const attack = TEAMS[p.team].attack;
  const fx = attack < 0 ? 1 - f.fx : f.fx;
  const baseX = PITCH.x + fx * PITCH.w;
  const baseY = PITCH.y + f.fy * PITCH.h;
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  let x = baseX + (state.ball.x - cx) * 0.3;
  let y = baseY + (state.ball.y - cy) * 0.22;
  const own = attack > 0 ? PITCH.x : PITCH.x + PITCH.w;
  if (p.role === 'GK') {
    x = own + attack * 42;
    y = clamp(state.ball.y * 0.65 + cy * 0.35, GOAL.top - 30, GOAL.bottom + 30);
  } else if (p.role === 'DF') {
    const lo = Math.min(own, cx);
    const hi = Math.max(own, cx);
    x = clamp(x, lo + 20, hi - 40);
  } else if (p.role === 'MF') {
    x = clamp(x, cx - PITCH.w * 0.28, cx + PITCH.w * 0.28);
  } else {
    const lo = attack > 0 ? cx - 40 : PITCH.x + 60;
    const hi = attack > 0 ? PITCH.x + PITCH.w - 60 : cx + 40;
    x = clamp(x, lo, hi);
  }
  return { x, y };
}

function teamOf(state, team) {
  return state.players.filter((p) => p.team === team);
}
function otherTeam(team) {
  return team === 'SUN' ? 'HAR' : 'SUN';
}
function goalCentre(team) {
  // The goal this team attacks.
  const attack = TEAMS[team].attack;
  return attack > 0
    ? { x: PITCH.x + PITCH.w, y: GOAL.cy }
    : { x: PITCH.x, y: GOAL.cy };
}
function nearestOpponent(state, p) {
  let best = null;
  let bestD = Infinity;
  for (const q of teamOf(state, otherTeam(p.team))) {
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return { player: best, dist: bestD };
}

// Best passing target: forward, open, and roughly in the aim direction.
export function bestPassMate(state, p) {
  const attack = TEAMS[p.team].attack;
  let best = null;
  let bestScore = -Infinity;
  for (const m of teamOf(state, p.team)) {
    if (m === p || m.role === 'GK') continue;
    const forward = (m.x - p.x) * attack;
    const open = nearestOpponent(state, m).dist;
    const ahead = forward > 0 ? 60 : 0;
    // Forward progress matters most; openness breaks ties.
    const score = forward * 0.9 + open * 0.8 + ahead;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

function aiShoot(state, p) {
  const goal = goalCentre(p.team);
  const gx = goal.x;
  // Aim at a corner post, inset a little, with a small error.
  const postY = state.rng.chance(0.5) ? GOAL.top + 16 : GOAL.bottom - 16;
  const tx = gx - TEAMS[p.team].attack * 4;
  const ty = postY + state.rng.range(-26, 26);
  const angle = Math.atan2(ty - state.ball.y, tx - state.ball.x);
  const d = dist(state.ball.x, state.ball.y, gx, GOAL.cy);
  const power = clamp(480 + d * 0.95, 520, 880);
  const loft = d > 270 && state.rng.chance(0.45) ? state.rng.range(0.6, 1) : 0;
  state.api.shoot(p, angle, power, loft);
}

// The ball carrier's brain: dribble, shoot when in range, pass when pressed.
function carrierThink(state, p, dt) {
  const goal = goalCentre(p.team);
  const dGoal = dist(p.x, p.y, goal.x, GOAL.cy);
  const foe = nearestOpponent(state, p);
  if (dGoal < 300 && state.shotCooldown[p.team] <= 0 && p.settle <= 0) {
    // In shooting range: shoot unless a defender is right on top of us
    // and a pass is clearly better. From long range, usually dribble
    // closer first — a max-range shot down the middle is easy to block.
    const shootOdds = dGoal > 220 ? 0.35 : 0.7;
    if (foe.dist > 55 || state.rng.chance(shootOdds)) {
      aiShoot(state, p);
      return;
    }
  }
  if (foe.dist < 44) {
    const mate = bestPassMate(state, p);
    if (mate) {
      state.api.passTo(p, mate);
      return;
    }
  }
  // Dribble toward goal, steering away from the nearest defender.
  const toGoal = norm(goal.x - p.x, goal.y - p.y);
  let dx = toGoal.x;
  let dy = toGoal.y;
  if (foe.player && foe.dist < 90) {
    const away = norm(p.x - foe.player.x, p.y - foe.player.y);
    dx += away.x * 0.7;
    dy += away.y * 0.7;
  }
  const n = norm(dx, dy);
  p.tx = p.x + n.x * 120;
  p.ty = p.y + n.y * 120;
  // A carrier outruns the presser, so a good dribble creates a breakaway.
  p.tspeed = 258;
  p.face = Math.atan2(n.y, n.x);
}

// Goalkeeper: hold the line, track the ball, dive at fast shots on target.
function gkThink(state, p, dt) {
  const attack = TEAMS[p.team].attack;
  const lineX = (attack > 0 ? PITCH.x : PITCH.x + PITCH.w) + attack * 42;
  const b = state.ball;
  // Is a fast ball heading at our goal?
  const incoming = b.owner === null && len(b.vx, b.vy) > 420 && b.vx * -attack > 0;
  if (incoming) {
    // Where will it cross our line?
    const t = (lineX - b.x) / (b.vx || 1);
    if (t > 0 && t < 1.2) {
      const crossY = b.y + b.vy * t;
      if (crossY > GOAL.top - 40 && crossY < GOAL.bottom + 40) {
        p.tx = lineX;
        p.ty = clamp(crossY, GOAL.top - 10, GOAL.bottom + 10);
        p.tspeed = 460;
        p.face = attack > 0 ? 0 : Math.PI;
        return;
      }
    }
  }
  const spot = homeSpot(state, p);
  p.tx = spot.x;
  p.ty = spot.y;
  p.tspeed = 210;
  p.face = attack > 0 ? 0 : Math.PI;
}

// One frame of AI for every player the human is not controlling.
export function updateAI(state, dt) {
  const ball = state.ball;
  for (const p of state.players) {
    if (p.stagger > 0) continue;
    const human = !state.auto && state.controlled === p;
    if (human) continue;
    if (p.role === 'GK') {
      gkThink(state, p, dt);
      continue;
    }
    if (ball.owner === p) {
      carrierThink(state, p, dt);
      continue;
    }
    // Pressing: the closest outfield player on each team chases the ball.
    const mates = teamOf(state, p.team).filter((q) => q.role !== 'GK');
    let presser = mates[0];
    for (const q of mates) {
      if (dist(q.x, q.y, ball.x, ball.y) < dist(presser.x, presser.y, ball.x, ball.y)) presser = q;
    }
    if (presser === p) {
      // Chase, leading a moving ball a little.
      const lead = ball.owner ? 0.12 : 0.25;
      p.tx = ball.x + ball.vx * lead;
      p.ty = ball.y + ball.vy * lead;
      p.tspeed = 252;
      p.face = Math.atan2(ball.y - p.y, ball.x - p.x);
    } else {
      const spot = homeSpot(state, p);
      // Teammates of the carrier push up in support.
      if (ball.owner && ball.owner.team === p.team) {
        spot.x += TEAMS[p.team].attack * 55;
      }
      p.tx = spot.x;
      p.ty = spot.y;
      p.tspeed = 225;
      p.face = Math.atan2(ball.y - p.y, ball.x - p.x);
    }
  }
}
