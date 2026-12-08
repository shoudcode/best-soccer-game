// Sunset Strikers — bootstrap: canvas, input, audio, the fixed-step loop.
// URL params: ?seed= (RNG seed, default 7), ?shot=goal|shot|action|fulltime
// (stage a screenshot moment), ?auto=1 (both teams AI, for play-testing).

import { createGame, update, startMatch } from './game.js';
import { draw } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '7');
const shot = params.get('shot');
const auto = params.get('auto') === '1';

const game = createGame(seed, { auto });
const input = createInput(canvas);
const audio = createAudio();

window.addEventListener('keydown', () => audio.unlock());
window.addEventListener('pointerdown', () => audio.unlock());

if (shot) {
  applyShot(game, shot);
} else if (auto) {
  // Demo match: skip the title screen so it plays itself.
  startMatch(game);
}

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt * game.timeScale;
  let steps = 0;
  while (acc >= STEP && steps < 5) {
    update(game, STEP, input, audio);
    acc -= STEP;
    steps++;
  }
  if (steps === 5) acc = 0;
  input.endFrame();
  draw(ctx, game, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks for automated play-tests: inspect state, fast-forward time,
// and force a goal by rolling the ball into the net.
window.__game = {
  state: game,
  phase: () => game.phase,
  score: () => ({ ...game.score }),
  clock: () => game.clock,
  start: () => startMatch(game),
  setTimeScale: (s) => {
    game.timeScale = s;
  },
  forceGoal: (team) => {
    const b = game.ball;
    b.owner = null;
    // Place the ball past the keeper's catch radius (30) so it is sure
    // to cross the line instead of being saved on the doorstep.
    if (team === 'SUN') {
      b.x = 1175;
      b.y = 360;
      b.vx = 600;
      b.vy = 0;
    } else {
      b.x = 105;
      b.y = 360;
      b.vx = -600;
      b.vy = 0;
    }
    b.z = 0;
    b.vz = 0;
  },
};
