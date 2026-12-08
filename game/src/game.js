// Sunset Strikers — the match itself.
// One job: the state machine (title, countdown, play, goal, full time), the
// human's player, stamina, goals, and the numbers on the result screen.

import { BALL, FORMATION, MATCH_SECONDS, NUMBERS, PITCH, TEAMS } from './config.js';
import { aiIntent, applyAction, bestPassTarget } from './ai.js';
import { dribblePush, goalMouth, kickBall, makeBall, separatePlayers, stepBall, stepPlayer } from './physics.js';
import { mulberry32 } from './rng.js';

function makePlayer(team, slot) {
  const f = FORMATION[slot];
  return {
    team: team.key,
    role: f.role,
    slot,
    number: NUMBERS[f.role] + (f.role === 'DF' && slot === 2 ? 1 : 0),
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    face: team.attacks === 1 ? 0 : Math.PI,
    stamina: 100,
    kickCooldown: 0,
  };
}

export class Game {
  constructor(sounds) {
    this.sounds = sounds;
    this.rng = mulberry32((Math.random() * 1e9) | 0);
    this.players = [];
    for (const team of [TEAMS.home, TEAMS.away]) {
      for (let slot = 0; slot < 5; slot++) this.players.push(makePlayer(team, slot));
    }
    this.ball = makeBall();
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.stats = {
      shots: { home: 0, away: 0 },
      saves: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
    };
    this.phase = 'title';
    this.paused = false;
    this.countdown = 0;
    this.goalTimer = 0;
    this.controlled = null;
    this.switchTimer = 0;
    this.lastCarrier = null;
    this.carrierSince = 0;
    this.lastHumanInput = 0; // idle assist: the AI takes over a player the human ignores
    this.charge = 0;
    this.excitement = 0.15;
    this.banner = null;
    this.particles = [];
    this.shake = 0;
    this.frozen = false; // screenshot scenes: the picture holds still
    this.time = 0;
  }

  get carrier() {
    let best = null;
    let bestD = 30;
    for (const p of this.players) {
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestD && this.ball.z < 26) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  clockText() {
    const s = Math.max(0, Math.ceil(this.clock));
    const m = Math.floor(s / 60);
    return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  placeKickoff(kickoffTeam) {
    const cy = PITCH.y + PITCH.h / 2;
    for (const p of this.players) {
      const f = FORMATION[p.slot];
      const team = TEAMS[p.team];
      const fx = team.attacks === 1 ? f.x : 1 - f.x;
      p.x = PITCH.x + fx * PITCH.w;
      p.y = PITCH.y + f.y * PITCH.h;
      // The kickoff striker stands beside the ball, and the midfielder drops
      // off so the striker — not the midfielder — takes the kickoff.
      if (p.role === 'FW' && p.team === kickoffTeam) {
        p.x = PITCH.x + PITCH.w / 2 + (team.attacks === 1 ? -26 : 26);
        p.y = cy;
      }
      if (p.role === 'MF' && p.team === kickoffTeam) {
        p.x += team.attacks === 1 ? -50 : 50;
      }
      p.vx = 0;
      p.vy = 0;
      p.stamina = 100;
      p.kickCooldown = 0;
    }
    this.ball.x = PITCH.x + PITCH.w / 2;
    this.ball.y = cy;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.z = 0;
    this.ball.vz = 0;
    this.ball.lastTouch = kickoffTeam;
    // Nobody crowds the kickoff: opponents stay outside the centre circle,
    // or the ball is stolen before the human can touch it.
    for (const p of this.players) {
      if (p.team === kickoffTeam) continue;
      const dx = p.x - this.ball.x;
      const dy = p.y - this.ball.y;
      const d = Math.hypot(dx, dy);
      if (d < 95 && d > 0.01) {
        p.x = this.ball.x + (dx / d) * 95;
        p.y = this.ball.y + (dy / d) * 95;
      }
    }
    this.controlled = this.players.find((p) => p.team === 'home' && p.role === 'FW');
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.stats = {
      shots: { home: 0, away: 0 },
      saves: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
    };
    this.placeKickoff('home');
    this.phase = 'countdown';
    this.countdown = 3;
    this.banner = null;
    this.sounds.whistle(1);
  }

  onGoal(scoringTeam) {
    this.score[scoringTeam] += 1;
    const team = TEAMS[scoringTeam];
    this.phase = 'goal';
    this.goalTimer = 2.4;
    this.banner = { text: 'GOAL!', sub: `${team.name} score!`, color: '#ffd54a', at: this.time, y: 215 };
    this.excitement = 1;
    this.shake = 1;
    this.sounds.cheer();
    this.sounds.whistle(1);
    this.addConfetti(scoringTeam);
  }

  endMatch() {
    this.clock = 0;
    this.phase = 'end';
    this.banner = null;
    this.sounds.whistle(3);
    this.excitement = this.score.home >= this.score.away ? 0.9 : 0.4;
  }

  addDust(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        kind: 'dust',
        x: x + (this.rng() - 0.5) * 14,
        y: y + (this.rng() - 0.5) * 10,
        vx: (this.rng() - 0.5) * 30,
        vy: -this.rng() * 24,
        size: 3 + this.rng() * 3,
        color: '#c9e39a',
        life: 0.5,
        maxLife: 0.5,
        rot: 0,
      });
    }
  }

  addConfetti(scoringTeam) {
    const colors = [TEAMS[scoringTeam].color, '#ffd54a', '#ffffff', '#e5484d'];
    for (let i = 0; i < 130; i++) {
      this.particles.push({
        kind: 'confetti',
        x: 60 + this.rng() * (PITCH.w + 60),
        y: 20 + this.rng() * 60,
        vx: (this.rng() - 0.5) * 60,
        vy: 60 + this.rng() * 120,
        size: 3,
        color: colors[Math.floor(this.rng() * colors.length)],
        life: 1.6 + this.rng(),
        maxLife: 2.4,
        rot: this.rng() * Math.PI,
      });
    }
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'confetti') pt.vy += 60 * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  // The human's player: the ball carrier when Sunset has it, else the
  // closest Striker to the ball. Hysteresis keeps it from flickering.
  updateControlled(dt) {
    this.switchTimer -= dt;
    if (this.switchTimer > 0 && this.controlled) return;
    const carrier = this.carrier;
    let next = null;
    if (carrier && carrier.team === 'home' && carrier.role !== 'GK') {
      next = carrier;
    } else {
      let bestD = Infinity;
      for (const p of this.players) {
        if (p.team !== 'home' || p.role === 'GK') continue;
        const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
        if (d < bestD) {
          bestD = d;
          next = p;
        }
      }
    }
    if (next && next !== this.controlled) {
      this.controlled = next;
      this.switchTimer = 0.25;
    }
  }

  humanIntent(input, dt) {
    const p = this.controlled;
    if (!p) return;
    const move = input.moveVector();
    const nearBall = Math.hypot(p.x - this.ball.x, p.y - this.ball.y) < 34 && this.ball.z < 26;
    let sprint = input.sprinting && p.stamina > 12;
    // Charging a shot: hold Space by the ball, release to strike.
    if (input.held('Space') && nearBall && p.kickCooldown <= 0) {
      this.charge = Math.min(1, this.charge + dt / 0.8);
      sprint = false;
    } else if (input.releasedShoot && this.charge > 0 && nearBall && p.kickCooldown <= 0) {
      const goal = { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 };
      const aim = Math.atan2(goal.y - this.ball.y, goal.x - this.ball.x) + (this.rng() - 0.5) * 0.12;
      kickBall(this.ball, aim, 0.45 + this.charge * 0.55, this.charge > 0.6);
      this.ball.lastTouch = 'home';
      this.stats.shots.home += 1;
      this.sounds.kick(this.charge);
      this.addDust(this.ball.x, this.ball.y, 6);
      this.excitement = Math.max(this.excitement, 0.6);
      p.kickCooldown = 0.4;
      this.charge = 0;
    } else if (!input.held('Space')) {
      this.charge = 0;
    }
    // Click the pitch to shoot at the cursor.
    if (input.clicked && nearBall && p.kickCooldown <= 0) {
      const aim = Math.atan2(input.clicked.y - this.ball.y, input.clicked.x - this.ball.x);
      kickBall(this.ball, aim, 0.8, true);
      this.ball.lastTouch = 'home';
      this.stats.shots.home += 1;
      this.sounds.kick(0.8);
      this.addDust(this.ball.x, this.ball.y, 6);
      p.kickCooldown = 0.4;
    }
    // X passes to the most open teammate, or calls for the ball.
    if (input.wasPressed('KeyX') && p.kickCooldown <= 0) {
      const carrier = this.carrier;
      if (carrier === p && nearBall) {
        const target = bestPassTarget(p, this.players);
        if (target) applyAction(this, p, { action: 'pass', target });
      } else if (carrier && carrier.team === 'home') {
        applyAction(this, carrier, { action: 'pass', target: p });
      }
    }
    this.applyMovement(p, move, sprint, nearBall, dt);
  }

  applyMovement(p, dir, sprint, hasBall, dt) {
    if (sprint) {
      p.stamina = Math.max(0, p.stamina - 34 * dt);
      if (p.stamina <= 0) sprint = false;
    } else {
      p.stamina = Math.min(100, p.stamina + 20 * dt);
    }
    stepPlayer(p, dir, sprint, hasBall, dt);
    if (sprint && Math.hypot(p.vx, p.vy) > 240 && this.rng() < dt * 14) {
      this.addDust(p.x, p.y + 10, 1);
    }
  }

  // Steals, blocks and saves: what happens when a player meets a loose ball.
  // While someone is dribbling, the ball is theirs: nearby players cannot
  // trap it out from under them, or the ball glues itself to every crowd.
  // Only a loose ball is trapped, blocked or saved.
  handleBallContacts(dt) {
    const { ball } = this;
    const speed = Math.hypot(ball.vx, ball.vy);
    const carrier = this.carrier;
    if (!carrier) {
      for (const p of this.players) {
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (d > 24 || ball.z > 60) continue;
        const towardOwn =
          (p.team === 'home' && ball.vx < 0) || (p.team === 'away' && ball.vx > 0);
        if (p.role === 'GK' && speed > 380 && towardOwn) {
          // A save: parry it away from goal and count it. The keeper can
          // reach a ball up to chest height, so a lofted shot is saveable.
          const out = p.team === 'home' ? 0.6 : Math.PI - 0.6;
          const side = ball.y < PITCH.y + PITCH.h / 2 ? 1 : -1;
          kickBall(ball, out + side * 0.5, 0.55, false);
          ball.lastTouch = p.team;
          this.stats.saves[p.team] += 1;
          this.sounds.kick(0.6);
          this.excitement = Math.max(this.excitement, 0.75);
          p.kickCooldown = 0.5;
        } else if (speed > 300) {
          // A body block: the ball pings off.
          const nx = (ball.x - p.x) / (d || 1);
          const ny = (ball.y - p.y) / (d || 1);
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            ball.vx *= 0.8;
            ball.vy *= 0.8;
            ball.vx += p.vx * 0.4;
            ball.vy += p.vy * 0.4;
            this.sounds.bounce();
          }
        } else if (ball.z < 26) {
          // A trap: the ball dies at their feet and they take it.
          ball.vx *= 0.15;
          ball.vy *= 0.15;
        }
      }
    }
    // A defender snapping at the carrier's heels can poke it loose — but
    // only once the carrier has held the ball a beat, so a fresh touch
    // always gets a chance to pass or shoot.
    if (carrier && this.time - this.carrierSince > 0.6) {
      for (const q of this.players) {
        if (q.team === carrier.team) continue;
        const d = Math.hypot(q.x - ball.x, q.y - ball.y);
        if (d < 24 && ball.z < 26 && this.rng() < dt * 0.7) {
          // A poke loose: the ball squirts sideways out of the duel, so it
          // becomes a real loose ball instead of bouncing straight back
          // into the carrier's feet and deadlocking the two players.
          const base = Math.atan2(q.y - carrier.y, q.x - carrier.x);
          const side = this.rng() < 0.5 ? 1 : -1;
          const away = base + side * (Math.PI / 2) + (this.rng() - 0.5) * 0.5;
          kickBall(ball, away, 0.35, false);
          ball.lastTouch = q.team;
          carrier.kickCooldown = 0.3;
          this.sounds.kick(0.3);
          this.addDust(ball.x, ball.y, 4);
          break;
        }
      }
    }
  }

  update(dt, input) {
    this.time += dt;
    if (this.frozen) {
      this.updateParticles(dt);
      return;
    }
    // Global keys, whatever the phase.
    if (input.wasPressed('KeyM')) this.sounds.toggleMute();
    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
      if (this.phase === 'play' || this.phase === 'countdown' || this.phase === 'goal') {
        this.paused = !this.paused;
        this.sounds.click();
      }
    }
    if (this.phase === 'title') {
      if (input.wasPressed('Enter') || input.clicked) {
        this.sounds.unlock();
        this.sounds.click();
        this.startMatch();
      }
      return;
    }
    if (this.phase === 'end') {
      if (input.wasPressed('KeyR') || input.wasPressed('Enter')) {
        this.sounds.click();
        this.startMatch();
      }
      return;
    }
    if (this.paused) return;
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.excitement = Math.max(0.15, this.excitement - dt * 0.22);
    this.updateParticles(dt);

    if (this.phase === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) this.phase = 'play';
      return;
    }
    if (this.phase === 'goal') {
      this.goalTimer -= dt;
      if (this.goalTimer <= 0) {
        this.placeKickoff(this.score.home > this.score.away ? 'away' : 'home');
        this.phase = 'countdown';
        this.countdown = 2;
        this.banner = null;
      }
      return;
    }
    // Phase 'play'.
    this.clock -= dt;
    if (this.clock <= 0) {
      this.endMatch();
      return;
    }
    this.updateControlled(dt);
    // Any key or click counts as the human playing; after 1.2s of silence
    // the AI drives the controlled player too, so play never stalls.
    if (input.down.size > 0 || input.clicked) this.lastHumanInput = this.time;
    // Possession: whoever carries it, or whose half it sits in.
    const carrier = this.carrier;
    if (carrier !== this.lastCarrier) {
      this.lastCarrier = carrier;
      this.carrierSince = this.time;
    }
    if (carrier) this.stats.possession[carrier.team] += dt;
    else this.stats.possession[this.ball.x < PITCH.x + PITCH.w / 2 ? 'away' : 'home'] += dt;

    for (const p of this.players) {
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      const isControlled = p === this.controlled;
      const humanActive = isControlled && this.time - this.lastHumanInput < 1.2;
      if (humanActive) {
        this.humanIntent(input, dt);
      } else {
        const intent = aiIntent(p, this, dt);
        let sprint = intent.sprint && p.stamina > 12;
        if (intent.action) applyAction(this, p, intent);
        const nearBall = this.carrier === p;
        this.applyMovement(p, intent.dir, sprint, nearBall, dt);
      }
      if (this.carrier === p) dribblePush(this.ball, p, dt);
    }
    separatePlayers(this.players);
    this.handleBallContacts(dt);
    const goal = stepBall(this.ball, dt, () => this.sounds.bounce());
    if (goal === 'home' || goal === 'away') this.onGoal(goal);
    else if (goal === 'post') {
      this.sounds.kick(0.7);
      this.excitement = Math.max(this.excitement, 0.8);
      this.shake = Math.max(this.shake, 0.5);
    }
  }
}
