// Sunset Strikers — everything the eye sees, drawn on one canvas.
// One job: the stadium, the pitch, the players, the ball, the crowd, the
// scoreboard and every screen, so a screenshot always shows a whole game.

import { BALL, GOAL, PITCH, TEAMS, VIEW } from './config.js';
import { goalMouth } from './physics.js';
import { mulberry32, range } from './rng.js';

const CROWD_COLORS = ['#f5d0a9', '#e8b48c', '#c98d64', '#a06b42', '#f5d0a9', '#e8b48c', '#b98a2e', '#3a5f8c', '#a85a5a', '#d8d8d8'];
const ADVERTS = ['SUNSET COLA', 'GOLDEN HOUR CUP', 'HARBOUR FERRY', 'MAKEFUN FC'];

// The crowd is built once, from a fixed seed, so it looks the same every run.
let crowd = null;
function buildCrowd() {
  if (crowd) return crowd;
  const rng = mulberry32(20261207);
  crowd = [];
  const rows = [18, 46, 74];
  for (const y of rows) {
    for (let x = 16; x < VIEW.w - 10; x += 15) {
      if (y < 100 && x > 450 && x < 830) continue; // the scoreboard lives here
      crowd.push({ x: x + range(rng, -3, 3), y: y + range(rng, -2, 2), c: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], ph: rng() * Math.PI * 2 });
    }
  }
  for (const y of [652, 678, 704]) {
    for (let x = 16; x < VIEW.w - 10; x += 15) {
      crowd.push({ x: x + range(rng, -3, 3), y: y + range(rng, -2, 2), c: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], ph: rng() * Math.PI * 2 });
    }
  }
  return crowd;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, game, now) {
  // Night sky and floodlight glow behind the stands.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  sky.addColorStop(0, '#0b1e3a');
  sky.addColorStop(0.45, '#12294d');
  sky.addColorStop(1, '#0a1626');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const glow = ctx.createRadialGradient(640, 60, 10, 640, 60, 520);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.20)');
  glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Tiered stands: three bands of navy behind the crowd, so the dots read
  // as people in rows instead of confetti on a flat wall.
  ctx.fillStyle = '#101f3a';
  ctx.fillRect(0, 0, VIEW.w, 100);
  ctx.fillStyle = '#14294d';
  ctx.fillRect(0, 34, VIEW.w, 30);
  ctx.fillStyle = '#0d1a30';
  ctx.fillRect(0, 66, VIEW.w, 34);
  ctx.fillStyle = '#101f3a';
  ctx.fillRect(0, 648, VIEW.w, 72);
  ctx.fillStyle = '#14294d';
  ctx.fillRect(0, 648, VIEW.w, 26);

  // The crowd, bobbing gently, jumping when the game excites them.
  const ex = game.excitement;
  for (const d of buildCrowd()) {
    const jump = ex > 0.25 ? Math.max(0, Math.sin(now * 9 + d.ph)) * 11 * ex : 0;
    const bob = Math.sin(now * 2.4 + d.ph) * 1.2;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump + bob, 5.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Advertising boards down both sides of the pitch.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px Arial, sans-serif';
  const boards = [
    { x: 46, y: 240, rot: -Math.PI / 2, text: ADVERTS[0], bg: '#e5484d' },
    { x: 46, y: 480, rot: -Math.PI / 2, text: ADVERTS[1], bg: '#f5a623' },
    { x: 1234, y: 240, rot: Math.PI / 2, text: ADVERTS[2], bg: '#2f6fd0' },
    { x: 1234, y: 480, rot: Math.PI / 2, text: ADVERTS[3], bg: '#22c55e' },
  ];
  for (const b of boards) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    ctx.fillStyle = b.bg;
    roundRect(ctx, -105, -17, 210, 34, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.text, 0, 1);
    ctx.restore();
  }
  ctx.restore();
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da845' : '#359a3e';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  // Floodlight pool: the middle of the pitch glows a touch brighter.
  const pool = ctx.createRadialGradient(640, 375, 120, 640, 375, 720);
  pool.addColorStop(0, 'rgba(255, 255, 220, 0.07)');
  pool.addColorStop(1, 'rgba(255, 255, 220, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Line markings.
  const m = goalMouth();
  const cy = PITCH.y + PITCH.h / 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, cy, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty and goal boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.beginPath();
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), cy - 150, 150, 300);
    ctx.beginPath();
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), cy - 92, 62, 184);
    ctx.stroke();
    // Penalty spot and arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, cy, 88, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  // Corner arcs: quarter circles tucked into each corner.
  const corners = [
    { x: PITCH.x, y: PITCH.y, a0: 0, a1: Math.PI / 2 },
    { x: PITCH.x + PITCH.w, y: PITCH.y, a0: Math.PI / 2, a1: Math.PI },
    { x: PITCH.x, y: PITCH.y + PITCH.h, a0: -Math.PI / 2, a1: 0 },
    { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h, a0: Math.PI, a1: (Math.PI * 3) / 2 },
  ];
  for (const c of corners) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, 13, c.a0, c.a1);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const m = goalMouth();
  const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
  const w = GOAL.depth;
  // Net: a pale grid behind the line.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fillRect(Math.min(x0, x0 + w), m.top, w, GOAL.mouth);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.min(x0, x0 + w); x <= Math.max(x0, x0 + w); x += 7) {
    ctx.moveTo(x, m.top);
    ctx.lineTo(x, m.bottom);
  }
  for (let y = m.top; y <= m.bottom; y += 7) {
    ctx.moveTo(Math.min(x0, x0 + w), y);
    ctx.lineTo(Math.max(x0, x0 + w), y);
  }
  ctx.stroke();
  // Frame and posts.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.strokeRect(Math.min(x0, x0 + w), m.top, w, GOAL.mouth);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const y of [m.top, m.bottom]) {
    ctx.beginPath();
    ctx.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.w, y, GOAL.post + 1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, game, now) {
  const team = TEAMS[p.team];
  const R = 17;
  const speed = Math.hypot(p.vx, p.vy);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Running boots: two small feet that scissor with the run cycle, so a
  // sprinting player reads as running instead of gliding. Still when idle.
  if (speed > 40) {
    const step = Math.sin(now * 14 + p.slot * 1.7) * Math.min(7, speed / 40);
    const fx = Math.cos(p.face);
    const fy = Math.sin(p.face);
    const px = -fy;
    const py = fx;
    ctx.fillStyle = '#1f2937';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(p.x + fx * step * s + px * 7 * s, p.y + fy * step * s + py * 7 * s + 12, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Controlled player: a pulsing gold ring and a marker.
  if (game.controlled === p && game.phase === 'play') {
    const pulse = 23 + Math.sin(now * 6) * 2;
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd54a';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 33);
    ctx.lineTo(p.x - 6, p.y - 43);
    ctx.lineTo(p.x + 6, p.y - 43);
    ctx.closePath();
    ctx.fill();
  }
  // Shirt: team colour, clipped so the kit details stay inside the circle.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = p.role === 'GK' ? team.keeper : team.color;
  ctx.fillRect(p.x - R, p.y - R, R * 2, R * 2);
  // Shorts: a dark wedge at the bottom of the circle.
  ctx.fillStyle = team.dark;
  ctx.beginPath();
  ctx.moveTo(p.x - R, p.y + R * 0.45);
  ctx.lineTo(p.x + R, p.y + R * 0.45);
  ctx.lineTo(p.x + R, p.y + R);
  ctx.lineTo(p.x - R, p.y + R);
  ctx.closePath();
  ctx.fill();
  // Sash: a pale diagonal stripe across the shirt.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.beginPath();
  ctx.moveTo(p.x - R * 0.4, p.y - R);
  ctx.lineTo(p.x + R * 0.3, p.y - R);
  ctx.lineTo(p.x - R * 0.3, p.y + R * 0.4);
  ctx.lineTo(p.x - R, p.y + R * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, R, 0, Math.PI * 2);
  ctx.stroke();
  // Number, outlined so it reads on any shirt.
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.strokeText(String(p.number), p.x, p.y + 0.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.face) * 12, p.y + Math.sin(p.face) * 12);
  ctx.stroke();
  // Stamina bar over the controlled player.
  if (game.controlled === p && game.phase === 'play') {
    const w = 38;
    const frac = Math.max(0, p.stamina / 100);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(ctx, p.x - w / 2, p.y - 52, w, 6, 3);
    ctx.fill();
    ctx.fillStyle = frac > 0.35 ? '#7ee787' : '#ff7b72';
    roundRect(ctx, p.x - w / 2 + 1, p.y - 51, (w - 2) * frac, 4, 2);
    ctx.fill();
  }
  // Shot-charge ring while the controlled player winds up.
  if (game.controlled === p && game.charge > 0) {
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22, -Math.PI / 2, -Math.PI / 2 + game.charge * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, ball, now) {
  const speed = Math.hypot(ball.vx, ball.vy);
  const R = BALL.radius;
  // Trail when it flies.
  if (speed > 520) {
    for (let i = 1; i <= 3; i++) {
      const t = i * 0.016;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.32 - i * 0.08})`;
      ctx.beginPath();
      ctx.arc(ball.x - ball.vx * t, ball.y - ball.vy * t, R - i - 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const lift = ball.z * 0.55; // a rising ball draws higher than its shadow
  const scale = 1 + ball.z / 420;
  // Shadow stays on the grass.
  ctx.fillStyle = `rgba(0, 0, 0, ${Math.max(0.12, 0.32 - ball.z / 500)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, R * scale, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, R * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Patches, so the ball reads at speed.
  ctx.fillStyle = '#1f2937';
  const spin = now * 3;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 6.5 * scale, by + Math.sin(a) * 6.5 * scale, 3.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, particles) {
  for (const pt of particles) {
    const frac = pt.life / pt.maxLife;
    if (pt.kind === 'confetti') {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot + (1 - frac) * 6);
      ctx.globalAlpha = Math.min(1, frac * 1.5);
      ctx.fillStyle = pt.color;
      ctx.fillRect(-3, -2, 6, 4);
      ctx.restore();
    } else {
      ctx.globalAlpha = frac * 0.5;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * frac + 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, game) {
  const x = 480;
  const y = 12;
  const w = 320;
  const h = 66;
  ctx.fillStyle = 'rgba(8, 14, 26, 0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Team chips and score.
  const home = TEAMS.home;
  const away = TEAMS.away;
  ctx.font = 'bold 21px Arial, sans-serif';
  ctx.fillStyle = home.color;
  roundRect(ctx, x + 16, y + 10, 52, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.fillText('SUN', x + 42, y + 23);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText(String(game.score.home), x + 128, y + 24);
  ctx.fillText(':', x + 160, y + 22);
  ctx.fillText(String(game.score.away), x + 192, y + 24);
  ctx.font = 'bold 21px Arial, sans-serif';
  ctx.fillStyle = away.color;
  roundRect(ctx, x + 252, y + 10, 52, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText('HAR', x + 278, y + 23);
  // Clock.
  ctx.fillStyle = '#ffd54a';
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.fillText(game.clockText(), x + 160, y + 56);
}

function drawBanner(ctx, game, now) {
  const b = game.banner;
  if (!b) return;
  // Frozen scenes hold the banner fully popped: it must not fade away
  // before the screenshot is taken.
  const age = game.frozen ? 1.0 : now - b.at;
  if (age > 2.4) return;
  const pop = age < 0.18 ? age / 0.18 : 1;
  const fade = age > 1.9 ? Math.max(0, 1 - (age - 1.9) / 0.5) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(640, b.y ?? 330);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const size = b.size ?? 92;
  ctx.font = `900 ${size}px Arial, sans-serif`;
  ctx.lineWidth = Math.max(6, size / 9);
  ctx.strokeStyle = 'rgba(20, 10, 0, 0.85)';
  ctx.strokeText(b.text, 0, 0);
  ctx.fillStyle = b.color || '#ffd54a';
  ctx.fillText(b.text, 0, 0);
  if (b.sub) {
    ctx.font = `bold ${Math.round(size * 0.28)}px Arial, sans-serif`;
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(20, 10, 0, 0.85)';
    ctx.strokeText(b.sub, 0, size * 0.68);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.sub, 0, size * 0.68);
  }
  ctx.restore();
}

function drawCountdown(ctx, game) {
  if (game.phase !== 'countdown') return;
  const n = Math.ceil(game.countdown);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 120px Arial, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(20, 10, 0, 0.85)';
  ctx.strokeText(String(n), 640, 330);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(n), 640, 330);
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.fillStyle = '#ffd54a';
  ctx.fillText('KICK OFF', 640, 420);
  ctx.restore();
}

function drawTitle(ctx, game, now) {
  ctx.fillStyle = 'rgba(6, 12, 24, 0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd54a';
  ctx.font = '900 74px Arial, sans-serif';
  ctx.fillText('SUNSET STRIKERS', 640, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('GOLDEN HOUR CUP  •  5-A-SIDE  •  2-MINUTE MATCH', 640, 268);
  ctx.font = '19px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  const lines = [
    'WASD / Arrows — move      SHIFT — sprint (uses stamina)',
    'SPACE — shoot, hold to charge      X — pass to a teammate',
    'CLICK the pitch — shoot at the cursor      P — pause      M — mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 330 + i * 30));
  const pulse = 0.65 + Math.sin(now * 4) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd54a';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText('PRESS ENTER TO KICK OFF', 640, 470);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.font = '15px Arial, sans-serif';
  ctx.fillText('First to the final whistle wins. Beat Harbor Blues.', 640, 520);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6, 12, 24, 0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px Arial, sans-serif';
  ctx.fillText('PAUSED', 640, 330);
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = '#ffd54a';
  ctx.fillText('Press P to resume', 640, 390);
}

function drawEnd(ctx, game) {
  ctx.fillStyle = 'rgba(6, 12, 24, 0.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd54a';
  ctx.font = '900 64px Arial, sans-serif';
  ctx.fillText('FULL TIME', 640, 170);
  const home = game.score.home;
  const away = game.score.away;
  const result =
    home > away ? 'SUNSET STRIKERS WIN!' : home < away ? 'HARBOR BLUES WIN' : "IT'S A DRAW";
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(result, 640, 240);
  ctx.font = '900 52px Arial, sans-serif';
  ctx.fillStyle = TEAMS.home.color;
  ctx.fillText(String(home), 590, 310);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('—', 640, 310);
  ctx.fillStyle = TEAMS.away.color;
  ctx.fillText(String(away), 690, 310);
  // Match stats.
  const s = game.stats;
  const possTotal = Math.max(1, s.possession.home + s.possession.away);
  const possHome = Math.round((s.possession.home / possTotal) * 100);
  ctx.font = '20px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  const rows = [
    `Shots   ${s.shots.home}  —  ${s.shots.away}`,
    `Possession   ${possHome}%  —  ${100 - possHome}%`,
    `Saves   ${s.saves.home}  —  ${s.saves.away}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, 640, 380 + i * 32));
  const pulse = 0.65 + Math.sin(performance.now() / 1000 * 4) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd54a';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('PRESS R TO PLAY AGAIN', 640, 510);
  ctx.globalAlpha = 1;
}

// The whole frame: shake, stadium, pitch, goals, players, ball, effects,
// scoreboard, banners and the screen for the current phase.
export function drawScene(ctx, game, now) {
  ctx.save();
  if (game.shake > 0.01) {
    const s = game.shake * 9;
    ctx.translate((game.rng() - 0.5) * s, (game.rng() - 0.5) * s);
  }
  drawStands(ctx, game, now);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  for (const p of game.players) drawPlayer(ctx, p, game, now);
  drawBall(ctx, game.ball, now);
  drawParticles(ctx, game.particles);
  drawScoreboard(ctx, game);
  drawBanner(ctx, game, now);
  drawCountdown(ctx, game);
  ctx.restore();
  if (game.phase === 'title') drawTitle(ctx, game, now);
  if (game.phase === 'end') drawEnd(ctx, game);
  if (game.paused) drawPaused(ctx);
  // A soft vignette, so the frame reads as a broadcast.
  const vg = ctx.createRadialGradient(640, 360, 320, 640, 360, 760);
  vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vg.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}
