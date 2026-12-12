// EMBERWICK entry point: wires input, simulation, sound and rendering into
// one requestAnimationFrame loop, and stages the four deterministic
// screenshot scenes (?shot=cover|map|deep|clear) from real mid-run states.

import { TILE, VIEW } from './config.js';
import { createInput } from './input.js';
import { createParticles } from './particles.js';
import { setPadDepth, sfx, startAudio } from './audio.js';
import {
  advanceDepth, cellCenter, createRun, gradeRun, loadDepth, updateRun,
} from './game-state.js';
import { bfsField } from './maze-gen.js';
import { drawWorld } from './render-world.js';
import { drawDepthClear, drawHud, drawTitleOverlay, drawVictory } from './render-hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;
const shot = params.get('shot');

let state = createRun(seed);
const particles = createParticles();
const fx = { particles, sfx };
let audioReady = false;

function ensureAudio() {
  if (shot) return; // screenshots are silent and deterministic
  startAudio();
  audioReady = true;
  setPadDepth(state.depthIndex);
}

function confirm() {
  if (state.phase === 'title') {
    state.phase = 'playing';
  } else if (state.phase === 'depth-clear') {
    advanceDepth(state);
    setPadDepth(state.depthIndex);
  } else if (state.phase === 'victory') {
    restart();
  }
}

function restart() {
  state = createRun(seed + Math.floor(Math.random() * 100000));
  state.phase = 'playing';
  setPadDepth(0);
}

const input = createInput(canvas, ensureAudio, confirm, () => {
  if (!shot) restart();
});
canvas.addEventListener('pointerdown', () => {
  if (state.phase === 'title' || state.phase === 'victory') confirm();
});

// ---- screenshot staging -------------------------------------------------
// Each scene is a genuine run state: a real generated depth, a keeper placed
// on the solution route, corridors inked exactly where the route has been.

function inkRoute(state, fraction, radius = 1) {
  const level = state.level;
  const upto = Math.floor(level.solution.length * fraction);
  for (let i = 0; i <= upto && i < level.solution.length; i++) {
    const cell = level.solution[i];
    const cx = cell % level.cols;
    const cy = Math.floor(cell / level.cols);
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        if (x >= 0 && y >= 0 && x < level.cols && y < level.rows) {
          state.explored.add(y * level.cols + x);
        }
      }
    }
  }
}

function placeOnRoute(state, fraction) {
  const level = state.level;
  const index = Math.min(level.solution.length - 1,
    Math.floor(level.solution.length * fraction));
  const cell = level.solution[index];
  const centre = cellCenter({ x: cell % level.cols, y: Math.floor(cell / level.cols) });
  state.player.x = centre.x;
  state.player.y = centre.y;
  const next = level.solution[Math.min(level.solution.length - 1, index + 1)];
  state.player.facing = Math.atan2(
    Math.floor(next / level.cols) - Math.floor(cell / level.cols),
    (next % level.cols) - (cell % level.cols));
  state.camera.x = centre.x;
  state.camera.y = centre.y;
  return centre;
}

function stageStats(state, { time, distance, gemsTaken, gemsTotal, score, oil, keys }) {
  state.timeTotal = time;
  state.timeDepth = time;
  state.distanceTiles = distance;
  state.gemsTaken = gemsTaken;
  state.gemsTotal = gemsTotal;
  state.score = score;
  state.oil = oil;
  state.keysHeld = keys;
}

function stageShot(mode) {
  state.phase = 'playing';
  if (mode === 'cover') {
    loadDepth(state, 1);
    inkRoute(state, 0.62);
    const centre = placeOnRoute(state, 0.52);
    stageStats(state, {
      time: 84, distance: 214, gemsTaken: 5, gemsTotal: 11, score: 1250, oil: 68, keys: 1,
    });
    state.toast = 'Brass key in hand — the gate is close';
    const wraith = state.level.wraiths[0];
    if (wraith) {
      wraith.x = centre.x + 2.8;
      wraith.y = centre.y - 1.8;
    }
    particles.spawn(centre.x, centre.y - 0.4,
      { count: 26, color: '#ffd98a', speed: 0.8, life: 1.2, vy: -0.4 });
    particles.spawn(centre.x + 1.6, centre.y + 1.2,
      { count: 16, color: '#ff9a3c', speed: 1.1, life: 1.1 });
  } else if (mode === 'map') {
    loadDepth(state, 0);
    // Ink everything within a generous walk of the entrance: the map reads
    // as a half-finished parchment, blank where the keeper has not been.
    const level = state.level;
    const { dist } = bfsField(level.walls, level.cols, level.rows, level.start);
    let farthest = 0;
    for (const d of dist) farthest = Math.max(farthest, d);
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] !== -1 && dist[i] <= farthest * 0.72) state.explored.add(i);
    }
    placeOnRoute(state, 0.68);
    stageStats(state, {
      time: 63, distance: 168, gemsTaken: 4, gemsTotal: 8, score: 900, oil: 74, keys: 1,
    });
    state.shotMap = true;
    state.toast = 'The parchment remembers every corridor you walk';
  } else if (mode === 'deep') {
    loadDepth(state, 2);
    inkRoute(state, 0.66);
    const centre = placeOnRoute(state, 0.52);
    stageStats(state, {
      time: 312, distance: 486, gemsTaken: 9, gemsTotal: 14, score: 2900, oil: 41, keys: 1,
    });
    state.toast = 'Depth III — wraiths hunt the light here';
    state.level.wraiths.forEach((wraith, i) => {
      wraith.x = centre.x + (i === 0 ? 3.2 : -4.4);
      wraith.y = centre.y + (i === 0 ? -1.6 : 2.4);
    });
    particles.spawn(centre.x, centre.y,
      { count: 22, color: '#ff7a2e', speed: 1.0, life: 1.1, vy: -0.5 });
  } else if (mode === 'clear') {
    loadDepth(state, 2);
    inkRoute(state, 1, 2);
    const exit = cellCenter(state.level.exitCell);
    state.player.x = exit.x;
    state.player.y = exit.y;
    state.camera.x = exit.x;
    state.camera.y = exit.y;
    stageStats(state, {
      time: 408, distance: 612, gemsTaken: 29, gemsTotal: 33, score: 4850, oil: 57, keys: 0,
    });
    state.wraithHits = 2;
    state.phase = 'victory';
    state.finalGrade = gradeRun(state);
    particles.spawn(exit.x, exit.y,
      { count: 80, color: '#ffd98a', speed: 2.2, gravity: -0.8, life: 1.5, size: 0.07 });
    particles.spawn(exit.x, exit.y,
      { count: 46, color: '#7fe7c4', speed: 1.6, gravity: -0.5, life: 1.3 });
  }
}

if (shot) stageShot(shot);

// ---- main loop ------------------------------------------------------------

let lastTimestamp = performance.now();
let clock = 12.34; // fixed in shot mode so renders are reproducible

function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!shot) {
    clock += dt;
    const playerScreenX = VIEW.width / 2
      + (state.player.x - state.camera.x) * TILE;
    const playerScreenY = VIEW.height / 2
      + (state.player.y - state.camera.y) * TILE;
    const intent = input.movementIntent(playerScreenX, playerScreenY);
    updateRun(state, intent, dt, fx);
    if (audioReady) setPadDepth(state.depthIndex);
  }
  drawWorld(ctx, state, clock, particles);
  drawHud(ctx, state, clock);
  if (state.phase === 'title') drawTitleOverlay(ctx, state, clock);
  if (state.phase === 'depth-clear') drawDepthClear(ctx, state);
  if (state.phase === 'victory') drawVictory(ctx, state, clock);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// A small handle for playtesting and screenshot verification.
window.__emberwick = {
  get state() { return state; },
  confirm,
  restart,
};
