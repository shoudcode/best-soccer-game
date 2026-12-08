// Sunset Strikers — how the ball and the players move.
// One job: step things forward, bounce them, and say when the ball crosses
// the line for a goal.

import { BALL, GOAL, PITCH } from './config.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    z: 0, // height above the pitch; a hard shot rises
    vz: 0,
    lastTouch: null, // team key of the last player to touch it
  };
}

export function goalMouth() {
  const cy = PITCH.y + PITCH.h / 2;
  return { top: cy - GOAL.mouth / 2, bottom: cy + GOAL.mouth / 2, cy };
}

export function goalPosts() {
  const m = goalMouth();
  return [
    { x: PITCH.x, y: m.top },
    { x: PITCH.x, y: m.bottom },
    { x: PITCH.x + PITCH.w, y: m.top },
    { x: PITCH.x + PITCH.w, y: m.bottom },
  ];
}

// A player runs toward `dir` (a unit vector, or zero to stop). Sprinting is
// faster but only while stamina lasts; carrying the ball slows a player down.
export function stepPlayer(p, dir, sprint, hasBall, dt) {
  const speed = (sprint ? 305 : 235) * (hasBall ? 0.86 : 1);
  p.vx += dir.x * 2600 * dt;
  p.vy += dir.y * 2600 * dt;
  const drag = Math.exp(-6.5 * dt);
  p.vx *= drag;
  p.vy *= drag;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > speed) {
    p.vx = (p.vx / sp) * speed;
    p.vy = (p.vy / sp) * speed;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (sp > 20) p.face = Math.atan2(p.vy, p.vx);
  // Players stay on the pitch, but may step into the goal mouths.
  const m = goalMouth();
  const inMouth = p.y > m.top - 6 && p.y < m.bottom + 6;
  const minX = inMouth ? PITCH.x - GOAL.depth + 6 : PITCH.x + 14;
  const maxX = inMouth ? PITCH.x + PITCH.w + GOAL.depth - 6 : PITCH.x + PITCH.w - 14;
  p.x = Math.min(maxX, Math.max(minX, p.x));
  p.y = Math.min(PITCH.y + PITCH.h - 14, Math.max(PITCH.y + 14, p.y));
}

// Kick the ball in direction `angle` with a power 0..1 and an optional lift.
export function kickBall(ball, angle, power, lift) {
  const speed = 520 + power * 420;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift ? 300 * power + 60 : 0;
  ball.z = Math.max(ball.z, 0.1);
}

// A player overlapping the ball dribbles it: the ball is pushed along.
export function dribblePush(ball, p, dt) {
  const dx = ball.x - p.x;
  const dy = ball.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 26 || ball.z > 26) return false;
  // A ball already moving fast is a shot or a pass, not a dribble: leave it
  // alone, or the dribble overwrites the kick and the ball dies at the
  // shooter's feet. A dribbled ball never tops ~310, a kick never drops
  // below 520, so 350 splits them cleanly.
  if (Math.hypot(ball.vx, ball.vy) > 350) return false;
  const push = 1.15;
  ball.vx = p.vx * push + (d > 1 ? (dx / d) * 40 : 0);
  ball.vy = p.vy * push + (d > 1 ? (dy / d) * 40 : 0);
  ball.lastTouch = p.team;
  return true;
}

// Separate two overlapping players so they cannot stand inside each other.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 28;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// Roll the ball one step. Returns 'home' or 'away' when a goal is scored
// (the team that scored), 'post' when it clanged a post, else null.
export function stepBall(ball, dt, onBounce) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: a rising ball arcs and falls back to the pitch.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = -ball.vz * 0.35;
      if (Math.abs(ball.vz) < 40) ball.vz = 0;
    }
  }
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }

  const m = goalMouth();
  const inMouthY = ball.y > m.top && ball.y < m.bottom;
  // Goal: the ball crosses the goal line inside the mouth. Checked before
  // the walls, so the net behind the line can never swallow a goal.
  if (inMouthY && ball.x < PITCH.x - 2) return 'away';
  if (inMouthY && ball.x > PITCH.x + PITCH.w + 2) return 'home';
  // Walls: the ball bounces off the boundary, except through the mouths,
  // where the net behind the goal stops it.
  if (ball.x < PITCH.x + BALL.radius) {
    if (inMouthY) {
      if (ball.x < PITCH.x - GOAL.depth + BALL.radius) {
        ball.x = PITCH.x - GOAL.depth + BALL.radius;
        ball.vx = Math.abs(ball.vx) * BALL.bounce;
        if (onBounce) onBounce();
      }
    } else {
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * BALL.bounce;
      if (onBounce) onBounce();
    }
  }
  if (ball.x > PITCH.x + PITCH.w - BALL.radius) {
    if (inMouthY) {
      if (ball.x > PITCH.x + PITCH.w + GOAL.depth - BALL.radius) {
        ball.x = PITCH.x + PITCH.w + GOAL.depth - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * BALL.bounce;
        if (onBounce) onBounce();
      }
    } else {
      ball.x = PITCH.x + PITCH.w - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * BALL.bounce;
      if (onBounce) onBounce();
    }
  }
  if (ball.y < PITCH.y + BALL.radius) {
    ball.y = PITCH.y + BALL.radius;
    ball.vy = Math.abs(ball.vy) * BALL.bounce;
    if (onBounce) onBounce();
  }
  if (ball.y > PITCH.y + PITCH.h - BALL.radius) {
    ball.y = PITCH.y + PITCH.h - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * BALL.bounce;
    if (onBounce) onBounce();
  }
  // Posts: small circles the ball pings off.
  for (const post of goalPosts()) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const d = Math.hypot(dx, dy);
    const min = BALL.radius + GOAL.post;
    if (d > 0.01 && d < min) {
      const nx = dx / d;
      const ny = dy / d;
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.9;
        ball.vy *= 0.9;
        return 'post';
      }
    }
  }
  return null;
}
