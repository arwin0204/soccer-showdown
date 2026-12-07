// Soccer Showdown — entry point. One job: wire the canvas, the input, the
// match engine and the renderer together, run the frame loop, and honour the
// ?shot= start/play/end scenes used for screenshots.
import { CANVAS } from './config.js';
import { createInput } from './input.js';
import { createMatch, startMatch, stepMatch } from './match.js';
import { renderWorld } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function readSeed(query) {
  const raw = Number(query.get('seed'));
  return Number.isFinite(raw) && raw !== 0 ? Math.floor(Math.abs(raw)) : 1;
}

const query = new URLSearchParams(window.location.search);
const shot = query.get('shot');
const seed = readSeed(query);
const world = createMatch(seed);
const input = createInput(canvas);

if (shot) {
  // Screenshot mode: a fixed seeded scene, drawn once, no live input.
  stageShot(shot, world);
  renderWorld(ctx, world, 1.2);
  document.title = `Soccer Showdown — ${shot}`;
  if (status) {
    status.textContent = `Soccer Showdown, ${shot} scene: Merah ${world.score.red}, Biru ${world.score.blue}.`;
  }
} else {
  // Live game: fixed-step simulation, render every animation frame.
  let last = performance.now();
  let accumulator = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += dt;
    while (accumulator >= STEP) {
      stepMatch(world, STEP, input, false);
      accumulator -= STEP;
    }
    renderWorld(ctx, world, now / 1000);
    if (status) {
      status.textContent =
        `Soccer Showdown: Merah ${world.score.red}, Biru ${world.score.blue}, ` +
        `menit ${Math.floor(world.elapsed / 60)}:${String(Math.floor(world.elapsed % 60)).padStart(2, '0')}.`;
    }
    requestAnimationFrame(frame);
  }
  // Restart with R after the final whistle.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && world.phase === 'over') startMatch(world);
  });
  requestAnimationFrame(frame);
}
