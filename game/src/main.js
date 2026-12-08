// Sunset Strikers — boot and the frame loop.
// One job: size the canvas, wire input and sound, run the game, and expose a
// small debug handle so the game can be driven and checked from outside.

import { SoundBank } from './audio.js';
import { Game } from './game.js';
import { Input } from './input.js';
import { drawScene } from './render.js';
import { applyShot } from './shots.js';
import { VIEW } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const sounds = new SoundBank();
const game = new Game(sounds);
const input = new Input(canvas);

// Fit the 1280x720 frame into the window, keeping its shape.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

window.addEventListener('keydown', () => sounds.unlock());
canvas.addEventListener('mousedown', () => sounds.unlock());

// A staged screenshot scene (?shot=action) or a plain title screen.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  game.placeKickoff('home');
  applyShot(game, shot);
}

// A small read-only handle for tests: state, clock control, nothing a
// player could use to cheat a live match.
window.__game = {
  game,
  state() {
    return {
      phase: game.phase,
      score: { ...game.score },
      clock: game.clock,
      ball: { x: Math.round(game.ball.x), y: Math.round(game.ball.y) },
      controlled: game.controlled ? `${game.controlled.team}-${game.controlled.role}` : null,
      shots: { ...game.stats.shots },
      saves: { ...game.stats.saves },
    };
  },
  setClock(seconds) {
    game.clock = seconds;
  },
  start() {
    if (game.phase === 'title') game.startMatch();
  },
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt, input);
  drawScene(ctx, game, now / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
