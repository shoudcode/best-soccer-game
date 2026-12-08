// Movement, ball flight and collisions. Pure functions over plain objects,
// so the game step stays testable without a browser.

import { PITCH, GOAL, BALL_R, PLAYER_R } from './config.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const len = (x, y) => Math.hypot(x, y);

export function norm(x, y) {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}

// Steer a player toward a desired velocity: approach it at a fixed
// acceleration, then integrate and keep the player inside the pitch.
export function stepPlayer(p, dvx, dvy, dt) {
  const ACC = 2000;
  p.vx += clamp(dvx - p.vx, -ACC * dt, ACC * dt);
  p.vy += clamp(dvy - p.vy, -ACC * dt, ACC * dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

// Push overlapping players apart so they never stack on one spot.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 1;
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

const POSTS = [
  { x: PITCH.x, y: GOAL.top },
  { x: PITCH.x, y: GOAL.bottom },
  { x: PITCH.x + PITCH.w, y: GOAL.top },
  { x: PITCH.x + PITCH.w, y: GOAL.bottom },
];

// Advance the ball one step. Returns 'SUN' or 'HAR' when a goal is scored
// (the team that scored), otherwise null. A ball over the crossbar height
// bounces off the goal frame instead of counting.
export function stepBall(b, dt) {
  // Height: gravity pulls a lofted ball back to the ground.
  b.vz -= 900 * dt;
  b.z += b.vz * dt;
  if (b.z <= 0) {
    b.z = 0;
    b.vz = 0;
  }
  // Rolling friction on the ground, almost none in the air.
  const damp = Math.exp(-(b.z > 0 ? 0.12 : 0.9) * dt);
  b.vx *= damp;
  b.vy *= damp;
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  // Top and bottom walls.
  if (b.y - BALL_R < PITCH.y) {
    b.y = PITCH.y + BALL_R;
    b.vy = Math.abs(b.vy) * 0.55;
  } else if (b.y + BALL_R > PITCH.y + PITCH.h) {
    b.y = PITCH.y + PITCH.h - BALL_R;
    b.vy = -Math.abs(b.vy) * 0.55;
  }

  const inMouth = b.y > GOAL.top && b.y < GOAL.bottom;
  // Left goal line: HAR attacks left, so HAR scores here.
  if (b.x - BALL_R < PITCH.x) {
    if (inMouth && b.z < GOAL.crossZ) return 'HAR';
    b.x = PITCH.x + BALL_R;
    b.vx = Math.abs(b.vx) * 0.55;
  } else if (b.x + BALL_R > PITCH.x + PITCH.w) {
    // Right goal line: SUN attacks right.
    if (inMouth && b.z < GOAL.crossZ) return 'SUN';
    b.x = PITCH.x + PITCH.w - BALL_R;
    b.vx = -Math.abs(b.vx) * 0.55;
  }

  // Goalposts: solid circles the ball bounces off when it is low.
  if (b.z < GOAL.crossZ) {
    for (const post of POSTS) {
      const dx = b.x - post.x;
      const dy = b.y - post.y;
      const d = Math.hypot(dx, dy);
      const min = BALL_R + GOAL.postR;
      if (d > 0.01 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= 2 * dot * nx;
          b.vy -= 2 * dot * ny;
          b.vx *= 0.6;
          b.vy *= 0.6;
        }
        b.x = post.x + nx * min;
        b.y = post.y + ny * min;
      }
    }
  }
  return null;
}

// A player can trap a loose ball when it is close, slow enough and low.
export function canTrap(ball, p) {
  if (ball.owner) return false;
  if (ball.z > 30) return false;
  if (len(ball.vx, ball.vy) > 620) return false;
  return dist(ball.x, ball.y, p.x, p.y) < 26;
}

// A goalkeeper can catch a shot that arrives low and within reach.
export function gkCanCatch(ball, gk) {
  if (ball.owner) return false;
  if (ball.z > 34) return false;
  return dist(ball.x, ball.y, gk.x, gk.y) < 30;
}
