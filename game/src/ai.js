// Sunset Strikers — the brains of both teams.
// One job: decide where every AI player runs and when they shoot or pass.
// The human's player is skipped; game.js drives that one from the input.

import { FORMATION, GOAL, PITCH, TEAMS } from './config.js';
import { kickBall } from './physics.js';

// Players carry their team as a key ('home' / 'away'); the team object with
// its direction and colours is TEAMS[key]. Every helper below takes the
// object, never the key.
function teamOf(p) {
  return TEAMS[p.team];
}

function goalCenter(team) {
  const cy = PITCH.y + PITCH.h / 2;
  return team.attacks === 1
    ? { x: PITCH.x + PITCH.w, y: cy }
    : { x: PITCH.x, y: cy };
}

function ownGoalCenter(team) {
  const cy = PITCH.y + PITCH.h / 2;
  return team.attacks === 1
    ? { x: PITCH.x, y: cy }
    : { x: PITCH.x + PITCH.w, y: cy };
}

// Where a player should stand when their team has no immediate job: their
// formation anchor, pulled toward the ball so the shape follows play.
function anchorOf(p, ball, team) {
  const f = FORMATION[p.slot];
  const fx = team.attacks === 1 ? f.x : 1 - f.x;
  const ax = PITCH.x + fx * PITCH.w;
  const ay = PITCH.y + f.y * PITCH.h;
  const pull = 0.28;
  return {
    x: ax + (ball.x - ax) * pull,
    y: ay + (ball.y - ay) * pull,
  };
}

function nearestOpponent(p, players) {
  let best = null;
  let bestD = Infinity;
  for (const q of players) {
    if (q.team === p.team) continue;
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return { player: best, dist: bestD };
}

// The best pass: a teammate ahead of the ball, open, and moving into space.
// Exported so the human's pass key can use the same judgement as the AI.
export function bestPassTarget(carrier, players) {
  const team = TEAMS[carrier.team];
  let best = null;
  let bestScore = -Infinity;
  for (const q of players) {
    if (q.team !== carrier.team || q === carrier || q.role === 'GK') continue;
    const forward = team.attacks === 1 ? q.x - carrier.x : carrier.x - q.x;
    const open = nearestOpponent(q, players).dist;
    const score = forward * 1.4 + open * 1.1 - Math.hypot(q.x - carrier.x, q.y - carrier.y) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  return best;
}

function dirTo(p, tx, ty) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { x: 0, y: 0 };
  return { x: dx / d, y: dy / d };
}

// The goalkeeper: hold the line, track the ball, and dive at real shots.
function keeperIntent(p, game) {
  const { ball } = game;
  const team = teamOf(p);
  const own = ownGoalCenter(team);
  const lineX = own.x + (team.attacks === 1 ? -14 : 14);
  // A shot is coming: sprint to where it will cross the line. The keeper
  // only reacts once the ball is close, so a well-placed shot beats them.
  const towardOwn = team.attacks === 1 ? ball.vx < -350 : ball.vx > 350;
  if (towardOwn && ball.z < 60) {
    const t = (lineX - ball.x) / ball.vx;
    if (t > 0 && t < 0.55) {
      const crossY = ball.y + ball.vy * t;
      const m = { top: PITCH.y + PITCH.h / 2 - GOAL.mouth / 2, bottom: PITCH.y + PITCH.h / 2 + GOAL.mouth / 2 };
      if (crossY > m.top - 50 && crossY < m.bottom + 50) {
        return { dir: dirTo(p, lineX, Math.max(m.top + 8, Math.min(m.bottom - 8, crossY))), sprint: true, action: null };
      }
    }
  }
  const cy = PITCH.y + PITCH.h / 2;
  const ty = cy + (ball.y - cy) * 0.45;
  return { dir: dirTo(p, lineX, ty), sprint: false, action: null };
}

function carrierIntent(p, game, dt) {
  const { ball, players, rng } = game;
  const goal = goalCenter(teamOf(p));
  const distGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
  const press = nearestOpponent(p, players).dist;
  // Shoot when close with a lane, or when the keeper is the only thing left.
  if (distGoal < 340 && (distGoal < 150 || rng() < dt * 1.4)) {
    const aim = Math.atan2(goal.y - p.y, goal.x - p.x) + (rng() - 0.5) * 0.3;
    return { dir: { x: 0, y: 0 }, sprint: false, action: 'shoot', aim, power: 0.65 + rng() * 0.35 };
  }
  // Pressured: pass to the most open teammate.
  if (press < 55 && rng() < dt * 2.2) {
    const target = bestPassTarget(p, players);
    if (target) return { dir: { x: 0, y: 0 }, sprint: false, action: 'pass', target };
  }
  // Otherwise dribble at the goal, sidestepping around the nearest defender:
  // run perpendicular to the line of attack, on the side the defender is
  // not on, so the carrier goes around them instead of into them.
  const opp = nearestOpponent(p, players);
  let tx = goal.x;
  let ty = goal.y;
  if (opp.player && opp.dist < 90) {
    const gx = goal.x - p.x;
    const gy = goal.y - p.y;
    const gl = Math.hypot(gx, gy) || 1;
    const px = -gy / gl;
    const py = gx / gl;
    const side =
      Math.sign((opp.player.x - p.x) * px + (opp.player.y - p.y) * py) || 1;
    tx = p.x + gx * 0.5 - px * side * 90;
    ty = p.y + gy * 0.5 - py * side * 90;
  }
  return { dir: dirTo(p, tx, ty), sprint: distGoal > 320, action: null };
}

// One AI decision per player, per frame. Returns an intent the game applies.
export function aiIntent(p, game, dt) {
  const { ball, players } = game;
  if (p.role === 'GK') {
    // A keeper who has caught the ball holds it a beat, then distributes.
    if (game.carrier === p) {
      if (game.time - game.carrierSince < 0.9) {
        return { dir: { x: 0, y: 0 }, sprint: false, action: null };
      }
      const target = bestPassTarget(p, players);
      if (target) return { dir: { x: 0, y: 0 }, sprint: false, action: 'pass', target };
    }
    return keeperIntent(p, game);
  }
  const carrier = game.carrier;
  const myTeamHasBall = carrier && carrier.team === p.team;
  if (carrier === p) return carrierIntent(p, game, dt);
  if (myTeamHasBall) {
    // Support: spread out, and the striker makes a run behind the defence.
    const a = anchorOf(p, ball, teamOf(p));
    if (p.role === 'FW') {
      const goal = goalCenter(teamOf(p));
      const run = { x: a.x + (goal.x - a.x) * 0.35, y: a.y + (goal.y - a.y) * 0.2 };
      return { dir: dirTo(p, run.x, run.y), sprint: false, action: null };
    }
    return { dir: dirTo(p, a.x, a.y), sprint: false, action: null };
  }
  // Defending: the closest outfield player presses, the next contains,
  // everyone else holds the shape.
  const outfield = players.filter((q) => q.team === p.team && q.role !== 'GK');
  const sorted = [...outfield].sort(
    (a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y),
  );
  const rank = sorted.indexOf(p);
  if (rank === 0) {
    return { dir: dirTo(p, ball.x, ball.y), sprint: true, action: null };
  }
  if (rank === 1) {
    const own = ownGoalCenter(teamOf(p));
    const mx = ball.x + (own.x - ball.x) * 0.35;
    const my = ball.y + (own.y - ball.y) * 0.35;
    return { dir: dirTo(p, mx, my), sprint: false, action: null };
  }
  const a = anchorOf(p, ball, teamOf(p));
  return { dir: dirTo(p, a.x, a.y), sprint: false, action: null };
}

// Execute a shoot or pass intent: put the ball in motion and count the shot.
export function applyAction(game, p, intent) {
  const { ball } = game;
  if (intent.action === 'shoot') {
    kickBall(ball, intent.aim, intent.power, intent.power > 0.7);
    ball.lastTouch = p.team;
    game.stats.shots[p.team] += 1;
    game.sounds.kick(intent.power);
    game.addDust(ball.x, ball.y, 6);
    p.kickCooldown = 0.4;
  } else if (intent.action === 'pass' && intent.target) {
    const t = intent.target;
    const lead = 0.35;
    const tx = t.x + t.vx * lead;
    const ty = t.y + t.vy * lead;
    const aim = Math.atan2(ty - ball.y, tx - ball.x);
    kickBall(ball, aim, 0.45, false);
    ball.lastTouch = p.team;
    game.sounds.kick(0.4);
    p.kickCooldown = 0.35;
  }
}
