// Boot and the one loop: the game moves between title, play and end screens.
// ?seed=N fixes the rack. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it, and sets window.__shotReady.
import { BEST_KEY } from './config.js';
import { createGame } from './alchemy.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
// Staged screenshots render every animation at its final state.
if (shot) document.documentElement.classList.add('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

let rngState = seed >>> 0;
function random() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

const root = document.getElementById('app');
const game = createGame(random);
const renderer = createRenderer(root);

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private windows */ }
}

let best = readBest();
let howOpen = false;

function redraw() {
  renderer.draw(game, best,
    (i) => { game.pick(i); redraw(); },
    () => { game.brew(); redraw(); },
    () => { game.clearPicked(); redraw(); },
    () => { howOpen = true; renderer.showHow(() => { howOpen = false; redraw(); }); },
    () => { game.start(); redraw(); },
    () => { game.distill(); redraw(); },
  );
}

const input = createInput(game, {
  brew() { game.brew(); redraw(); },
  redraw,
  how() { howOpen = true; renderer.showHow(() => { howOpen = false; redraw(); }); },
  start() { if (game.state.screen !== 'play') { game.start(); redraw(); } },
});

if (shot) {
  // Staged scene for a screenshot: paint twice, then signal readiness.
  const scene = stageShot(shot, game);
  best = Math.max(best, scene.best);
  let painted = 0;
  (function paint() {
    redraw();
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  })();
} else {
  redraw();
  let last = performance.now();
  (function loop(now) {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (!howOpen && game.state.screen === 'play') {
      const before = game.state.screen;
      game.tick(dt);
      if (game.state.screen === 'end' && before === 'play') {
        if (game.state.score > best) { best = game.state.score; saveBest(best); }
      }
      redraw();
    }
    requestAnimationFrame(loop);
  })(last);
}
