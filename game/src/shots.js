// Sunset Strikers — staged scenes for screenshots.
// One job: put the game into a dramatic, readable moment on demand, so the
// screenshots are real renders of the game's own code, frozen in place.
// ?shot=kickoff | action | shot | save | goal | duel | fulltime

import { FORMATION, PITCH, TEAMS } from './config.js';
import { goalMouth } from './physics.js';
import { mulberry32 } from './rng.js';

function placeAt(game, teamKey, role, x, y) {
  const p = game.players.find((q) => q.team === teamKey && q.role === role);
  if (!p) return null;
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  return p;
}

function placeFormation(game, spread) {
  for (const p of game.players) {
    const f = FORMATION[p.slot];
    const team = TEAMS[p.team];
    const fx = team.attacks === 1 ? f.x : 1 - f.x;
    p.x = PITCH.x + fx * PITCH.w + (spread ? (p.slot % 2 === 0 ? 14 : -14) : 0);
    p.y = PITCH.y + f.y * PITCH.h;
    p.vx = 0;
    p.vy = 0;
    p.face = team.attacks === 1 ? 0 : Math.PI;
  }
}

function setBall(game, x, y, vx, vy, z, vz) {
  const b = game.ball;
  b.x = x;
  b.y = y;
  b.vx = vx || 0;
  b.vy = vy || 0;
  b.z = z || 0;
  b.vz = vz || 0;
}

function stage(game, { score, clock, phase, excitement, banner }) {
  game.frozen = true;
  game.rng = mulberry32(7);
  game.score = { ...score };
  game.clock = clock;
  game.phase = phase;
  game.excitement = excitement;
  game.banner = banner || null;
  game.particles = [];
  game.shake = 0;
  game.charge = 0;
  game.paused = false;
}

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;

export function applyShot(game, name) {
  const shots = {
    kickoff() {
      // Kick off under a banner, ball at the centre spot, both teams set.
      game.placeKickoff('home');
      stage(game, {
        score: { home: 0, away: 0 },
        clock: 120,
        phase: 'play',
        excitement: 0.4,
        banner: { text: 'KICK OFF', sub: 'Sunset Strikers to start', color: '#ffd54a', at: game.time, y: 235, size: 54 },
      });
    },
    action() {
      // A counter-attack through the middle: the striker carries it, a
      // defender chases, a winger breaks ahead, the keeper is set.
      placeFormation(game, true);
      const fw = placeAt(game, 'home', 'FW', 800, 368);
      setBall(game, 830, 360, 0, 0, 0, 0);
      game.controlled = fw;
      game.charge = 0.6;
      placeAt(game, 'away', 'DF', 756, 336);
      placeAt(game, 'home', 'MF', 1010, 296);
      placeAt(game, 'away', 'DF', 1036, 428);
      placeAt(game, 'away', 'GK', 1160, 350);
      placeAt(game, 'home', 'DF', 560, 430);
      stage(game, { score: { home: 1, away: 0 }, clock: 72, phase: 'play', excitement: 0.55 });
      game.addDust(790, 380, 5); // kicked-up grass at the striker's feet
    },
    shot() {
      // The ball is flying at the top corner; the keeper is already diving.
      placeFormation(game, true);
      setBall(game, 1005, 300, 640, -60, 46, 120);
      placeAt(game, 'away', 'GK', 1140, 262);
      placeAt(game, 'home', 'FW', 930, 330);
      placeAt(game, 'away', 'DF', 1030, 380);
      placeAt(game, 'home', 'MF', 860, 300);
      game.controlled = game.players.find((p) => p.team === 'home' && p.role === 'FW');
      stage(game, { score: { home: 1, away: 0 }, clock: 65, phase: 'play', excitement: 0.7 });
    },
    save() {
      // The keeper parries a rocket; the ball spins away, the crowd gasps.
      placeFormation(game, true);
      setBall(game, 1120, 318, -520, 90, 12, 0);
      const gk = placeAt(game, 'away', 'GK', 1152, 330);
      game.controlled = game.players.find((p) => p.team === 'home' && p.role === 'FW');
      placeAt(game, 'home', 'FW', 1010, 300);
      placeAt(game, 'away', 'DF', 1040, 400);
      stage(game, { score: { home: 0, away: 0 }, clock: 58, phase: 'play', excitement: 0.85 });
      game.addDust(1140, 330, 8); // turf kicked up by the diving keeper
      void gk;
    },
    goal() {
      // The ball is in the net, the crowd is on its feet, confetti falls.
      placeFormation(game, true);
      const m = goalMouth();
      setBall(game, PITCH.x + PITCH.w + 6, m.cy + 12, 0, 0, 0, 0);
      placeAt(game, 'home', 'FW', 1010, 340);
      placeAt(game, 'away', 'GK', 1150, 300);
      game.controlled = game.players.find((p) => p.team === 'home' && p.role === 'FW');
      stage(game, {
        score: { home: 2, away: 1 },
        clock: 47,
        phase: 'goal',
        excitement: 1,
        banner: { text: 'GOAL!', sub: 'SUNSET STRIKERS score!', color: '#ffd54a', at: game.time, y: 215 },
      });
      game.addConfetti('home');
      game.banner.at = game.time - 0.4; // banner fully popped, not yet fading
    },
    duel() {
      // A midfield duel: two players shoulder to shoulder over the ball.
      placeFormation(game, true);
      setBall(game, CX + 10, CY + 6, 0, 0, 0, 0);
      placeAt(game, 'home', 'MF', CX - 8, CY - 6);
      placeAt(game, 'away', 'MF', CX + 34, CY + 18);
      placeAt(game, 'home', 'FW', CX + 120, CY - 90);
      placeAt(game, 'away', 'DF', CX - 110, CY + 80);
      game.controlled = game.players.find((p) => p.team === 'home' && p.role === 'MF');
      stage(game, { score: { home: 0, away: 0 }, clock: 100, phase: 'play', excitement: 0.4 });
    },
    fulltime() {
      placeFormation(game, false);
      // The ball rests below the result text, clear of the stats rows.
      setBall(game, CX, 570, 0, 0, 0, 0);
      game.score = { home: 2, away: 1 };
      game.stats = {
        shots: { home: 9, away: 5 },
        saves: { home: 3, away: 2 },
        possession: { home: 66, away: 54 },
      };
      game.frozen = true;
      game.rng = mulberry32(7);
      game.clock = 0;
      game.phase = 'end';
      game.excitement = 0.9;
      game.banner = null;
      game.particles = [];
      game.paused = false;
    },
  };
  const fn = shots[name];
  if (fn) fn();
  return Boolean(fn);
}
