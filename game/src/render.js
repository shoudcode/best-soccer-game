// All canvas drawing: stands, boards, pitch, goals, scoreboard, players,
// ball, confetti and the phase overlays. Reads the state, draws everything.

import { W, H, PITCH, STAND_TOP, STAND_BOT, BOARD_L, BOARD_R, GOAL, TEAMS, BOARDS, COLORS, BALL_R, PLAYER_R, MATCH_SECONDS } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawStands(ctx, state, now) {
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, 0, W, STAND_TOP.h);
  ctx.fillRect(0, STAND_BOT.y, W, STAND_BOT.h);
  for (const d of state.crowd) {
    const bounce = state.crowdExcite > 0 ? -Math.abs(Math.sin(now * 6 + d.ph)) * 5 * state.crowdExcite : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y + bounce, 3.4, 0, 6.2832);
    ctx.fill();
  }
}

function drawBoards(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 21px system-ui, sans-serif';
  for (const b of BOARDS) {
    const bx = b.side === 'L' ? BOARD_L.x : BOARD_R.x;
    const bw = b.side === 'L' ? BOARD_L.w : BOARD_R.w;
    const by = b.top ? PITCH.y : PITCH.y + PITCH.h / 2;
    const bh = PITCH.h / 2;
    ctx.fillStyle = b.bg;
    rr(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.save();
    ctx.translate(bx + bw / 2, by + bh / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(b.text, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  ctx.fillStyle = COLORS.pitchA;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = COLORS.pitchB;
  const stripes = 12;
  for (let i = 0; i < stripes; i += 2) {
    ctx.fillRect(x + (i * w) / stripes, y, w / stripes, h);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.fillStyle = COLORS.line;
  // Boundary, halfway line, centre circle and spot.
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 70, 0, 6.2832);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, 6.2832);
  ctx.fill();
  // Penalty boxes, six-yard boxes, arcs and spots.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), y + 88, 150, h - 176);
    ctx.strokeRect(Math.min(gx, gx + dir * 66), y + 168, 66, h - 336);
    const spotX = gx + dir * 108;
    ctx.beginPath();
    ctx.arc(spotX, y + h / 2, 4, 0, 6.2832);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, y + h / 2, 92, dir > 0 ? -1.05 : Math.PI - 1.05, dir > 0 ? 1.05 : Math.PI + 1.05);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, 6.2832);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  // Nets behind each goal line, with a light grid.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const nx = side === 0 ? gx - GOAL.depth : gx;
    ctx.fillStyle = 'rgba(220,232,255,0.16)';
    ctx.fillRect(nx, GOAL.top, GOAL.depth, GOAL.bottom - GOAL.top);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const vy = GOAL.top + ((GOAL.bottom - GOAL.top) * i) / 4;
      ctx.beginPath();
      ctx.moveTo(nx, vy);
      ctx.lineTo(nx + GOAL.depth, vy);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const vx = nx + (GOAL.depth * i) / 3;
      ctx.beginPath();
      ctx.moveTo(vx, GOAL.top);
      ctx.lineTo(vx, GOAL.bottom);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#ffffff';
    for (const py of [GOAL.top, GOAL.bottom]) {
      ctx.beginPath();
      ctx.arc(gx, py, GOAL.postR, 0, 6.2832);
      ctx.fill();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx, GOAL.top);
    ctx.lineTo(gx, GOAL.bottom);
    ctx.stroke();
  }
}

function drawScoreboard(ctx, state) {
  const cx = W / 2;
  ctx.fillStyle = COLORS.scoreBg;
  rr(ctx, cx - 140, 6, 280, 52, 10);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Team badges.
  ctx.fillStyle = TEAMS.SUN.color;
  rr(ctx, cx - 128, 14, 52, 24, 5);
  ctx.fill();
  ctx.fillStyle = TEAMS.HAR.color;
  rr(ctx, cx + 76, 14, 52, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#0b1226';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('SUN', cx - 102, 27);
  ctx.fillText('HAR', cx + 102, 27);
  // Score and clock.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${state.score.SUN} : ${state.score.HAR}`, cx, 27);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(fmtClock(state.clock), cx, 47);
}

function drawPlayers(ctx, state, now) {
  for (const p of state.players) {
    const team = TEAMS[p.team];
    const isGk = p.role === 'GK';
    const color = isGk ? team.gk : team.color;
    let py = p.y;
    if (state.phase === 'goal' && p.team === state.winnerTeam) {
      py -= Math.abs(Math.sin(now * 8 + p.num)) * 6;
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 8, 13, 5, 0, 0, 6.2832);
    ctx.fill();
    // Body.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, py, PLAYER_R, 0, 6.2832);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Direction tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, py);
    ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER_R + 5), py + Math.sin(p.face) * (PLAYER_R + 5));
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, py + 0.5);
    // Controlled player: ring, marker and stamina bar.
    if (state.controlled === p) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, py, PLAYER_R + 6, 0, 6.2832);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, py - PLAYER_R - 16);
      ctx.lineTo(p.x - 6, py - PLAYER_R - 24);
      ctx.lineTo(p.x + 6, py - PLAYER_R - 24);
      ctx.closePath();
      ctx.fill();
      const bw = 34;
      const frac = Math.max(0, p.stamina / 100);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - bw / 2, py - PLAYER_R - 12, bw, 5);
      ctx.fillStyle = frac > 0.4 ? '#4ade80' : '#f87171';
      ctx.fillRect(p.x - bw / 2, py - PLAYER_R - 12, bw * frac, 5);
      // Charge ring while winding up a shot.
      if (state.charging) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, py, PLAYER_R + 12, -Math.PI / 2, -Math.PI / 2 + state.charge * 6.2832);
        ctx.stroke();
      }
    }
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  // Trail, fading with age.
  for (let i = 0; i < b.trail.length; i++) {
    const t = b.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${0.28 * (1 - i / b.trail.length)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL_R * (0.7 - i * 0.03), 0, 6.2832);
    ctx.fill();
  }
  // Shadow on the ground, then the ball itself, lifted by its height.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 6, 10 - Math.min(4, b.z * 0.05), 4, 0, 0, 6.2832);
  ctx.fill();
  const by = b.y - b.z;
  const r = BALL_R * (1 + b.z * 0.002);
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(b.x, by, r, 0, 6.2832);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Black patches.
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(b.x, by, r * 0.32, 0, 6.2832);
  ctx.fill();
  for (const [dx, dy] of [[-0.62, -0.45], [0.62, -0.45], [0, 0.72]]) {
    ctx.beginPath();
    ctx.arc(b.x + dx * r, by + dy * r, r * 0.2, 0, 6.2832);
    ctx.fill();
  }
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.c;
    ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
    ctx.restore();
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,24,0.55)';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('SUNSET STRIKERS', W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('GOLDEN HOUR CUP', W / 2, 295);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#dbeafe';
  ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', W / 2, 350);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('WASD / Arrows — move      Mouse — aim      Hold SPACE / Click — charge shot', W / 2, 395);
  ctx.fillText('X — pass      SHIFT — sprint      R — restart after full time', W / 2, 420);
}

function drawCountdown(ctx, state) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (state.countDur > 2) {
    const n = Math.max(1, Math.ceil(state.countDur - state.phaseT));
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 110px system-ui, sans-serif';
    ctx.fillText(String(n), W / 2, H / 2 - 20);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('KICK OFF', W / 2, H / 2 - 20);
  }
}

function drawGoalBanner(ctx, state) {
  const pulse = 1 + Math.sin(state.phaseT * 6) * 0.04;
  ctx.save();
  ctx.translate(W / 2, 200);
  ctx.scale(pulse, pulse);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = COLORS.banner;
  ctx.fillText('GOAL!', 0, 0);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  const scorer = TEAMS[state.winnerTeam || 'SUN'].name;
  ctx.strokeText(`${scorer} score!`, W / 2, 268);
  ctx.fillText(`${scorer} score!`, W / 2, 268);
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,24,0.62)';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('FULL TIME', W / 2, 200);
  const win = state.winner;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(win === 'DRAW' ? "IT'S A DRAW!" : `${TEAMS[win].name} WIN!`, W / 2, 258);
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.SUN.color;
  ctx.fillText(String(state.score.SUN), W / 2 - 60, 322);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('—', W / 2, 322);
  ctx.fillStyle = TEAMS.HAR.color;
  ctx.fillText(String(state.score.HAR), W / 2 + 60, 322);
  const total = state.stats.poss.SUN + state.stats.poss.HAR;
  const possS = total > 1 ? Math.round((state.stats.poss.SUN / total) * 100) : 50;
  const rows = [
    ['Shots', `${state.stats.shots.SUN} — ${state.stats.shots.HAR}`],
    ['Possession', `${possS}% — ${100 - possS}%`],
    ['Saves', `${state.stats.saves.SUN} — ${state.stats.saves.HAR}`],
  ];
  ctx.font = '21px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const y = 392 + i * 34;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.textAlign = 'right';
    ctx.fillText(label, W / 2 - 90, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(value, W / 2 + 40, y);
  });
  const pulse = 0.65 + Math.sin(state.phaseT * 4) * 0.35;
  ctx.fillStyle = `rgba(255,210,63,${pulse})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PRESS R TO PLAY AGAIN', W / 2, 520);
}

export function draw(ctx, state, now) {
  // Backdrop.
  ctx.fillStyle = '#0a0f22';
  ctx.fillRect(0, 0, W, H);
  drawStands(ctx, state, now);
  drawBoards(ctx);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, state, now);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'countdown') drawCountdown(ctx, state);
  else if (state.phase === 'goal') drawGoalBanner(ctx, state);
  else if (state.phase === 'fulltime') drawFullTime(ctx, state);
}
