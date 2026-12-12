// The run itself: a lantern-keeper descending three depths. Movement is
// continuous with circle-vs-stone collision, the clock and the step counter
// never stop, oil is always burning down, and every wrong turn is priced —
// in time, in light, or in the ember gems hiding at the end of it.

import { DEPTHS, LANTERN, PLAYER, SCORE, VIEW, TILE, WRAITH } from './config.js';
import { generateDepth } from './maze-gen.js';

export function cellCenter(cell) {
  return { x: cell.x * 2 + 1.5, y: cell.y * 2 + 1.5 };
}

export function createRun(seed) {
  const state = {
    seed,
    phase: 'title', // title | playing | depth-clear | victory
    depthIndex: 0,
    level: null,
    explored: new Set(),
    player: {
      x: 0, y: 0, vx: 0, vy: 0, facing: -Math.PI / 2,
      bobPhase: 0, stamina: PLAYER.staminaMax, invulnerable: 0, slowed: 0,
    },
    camera: { x: 0, y: 0, shake: 0 },
    oil: 100,
    keysHeld: 0,
    gemsTaken: 0,
    gemsTotal: 0,
    wraithHits: 0,
    score: 0,
    timeTotal: 0,
    timeDepth: 0,
    distanceTiles: 0,
    stepAccumulator: 0,
    toast: null,
    toastClock: 0,
    lockedClock: 0,
    spikeClock: 0,
    clearClock: 0,
    depthTimes: [],
    finalGrade: null,
    dripClock: 3,
    banner: '',
  };
  loadDepth(state, 0);
  return state;
}

export function loadDepth(state, depthIndex) {
  state.depthIndex = depthIndex;
  state.level = generateDepth(depthIndex, state.seed);
  state.explored = new Set();
  const start = cellCenter(state.level.startCell);
  state.player.x = start.x;
  state.player.y = start.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.camera.x = start.x;
  state.camera.y = start.y;
  state.timeDepth = 0;
  state.oil = Math.max(state.oil, 72);
  state.gemsTotal += state.level.gems.length;
  state.banner = DEPTHS[depthIndex].name;
  markExplored(state);
}

export function stepsCounted(state) {
  return Math.floor(state.distanceTiles * 2);
}

export function lanternRadius(state, timeSeconds) {
  const fill = Math.max(0, Math.min(1, state.oil / 100));
  const base = LANTERN.emptyRadius + (LANTERN.fullRadius - LANTERN.emptyRadius) * Math.pow(fill, 0.65);
  const flicker = Math.sin(timeSeconds * 11) * 0.06 + Math.sin(timeSeconds * 23.7) * 0.04;
  return base + flicker;
}

function toast(state, text) {
  state.toast = text;
  state.toastClock = 2.6;
}

function isSolid(state, tileX, tileY) {
  const level = state.level;
  if (tileX < 0 || tileY < 0 || tileX >= level.tileCols || tileY >= level.tileRows) return true;
  if (level.tiles[tileY * level.tileCols + tileX] === 1) return true;
  for (const gate of level.gates) {
    if (!gate.open && gate.tileX === tileX && gate.tileY === tileY) return true;
  }
  return false;
}

// Move along one axis, then push the keeper's circle out of any stone it
// overlaps. Axis separation is what makes sliding along walls feel right.
function moveAxis(state, dx, dy) {
  const p = state.player;
  p.x += dx;
  p.y += dy;
  let bumped = false;
  const r = PLAYER.radius;
  for (let ty = Math.floor(p.y - r); ty <= Math.floor(p.y + r); ty++) {
    for (let tx = Math.floor(p.x - r); tx <= Math.floor(p.x + r); tx++) {
      if (!isSolid(state, tx, ty)) continue;
      const nearX = Math.max(tx, Math.min(p.x, tx + 1));
      const nearY = Math.max(ty, Math.min(p.y, ty + 1));
      const ox = p.x - nearX;
      const oy = p.y - nearY;
      const distSq = ox * ox + oy * oy;
      if (distSq >= r * r) continue;
      bumped = true;
      if (distSq > 0.000001) {
        const dist = Math.sqrt(distSq);
        p.x = nearX + (ox / dist) * r;
        p.y = nearY + (oy / dist) * r;
      } else if (dx > 0) p.x = tx - r;
      else if (dx < 0) p.x = tx + 1 + r;
      else if (dy > 0) p.y = ty - r;
      else if (dy < 0) p.y = ty + 1 + r;
    }
  }
  return bumped;
}

function markExplored(state) {
  const level = state.level;
  const pcx = Math.floor(state.player.x / 2);
  const pcy = Math.floor(state.player.y / 2);
  for (let y = pcy - 3; y <= pcy + 3; y++) {
    for (let x = pcx - 3; x <= pcx + 3; x++) {
      if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) continue;
      if (Math.hypot(x - pcx, y - pcy) <= 2.7) state.explored.add(y * level.cols + x);
    }
  }
}

function nearItem(state, item, radius = 0.62) {
  const c = cellCenter(item);
  return Math.hypot(state.player.x - c.x, state.player.y - c.y) < radius;
}

function collectItems(state, fx) {
  const level = state.level;
  for (const key of level.keys) {
    if (!key.taken && nearItem(state, key)) {
      key.taken = true;
      state.keysHeld++;
      toast(state, 'Brass key taken — a gate will open for it');
      fx.sfx.key();
      const c = cellCenter(key);
      fx.particles.spawn(c.x, c.y, { count: 16, color: '#ffd98a', speed: 1.4 });
    }
  }
  for (const gem of level.gems) {
    if (!gem.taken && nearItem(state, gem, 0.55)) {
      gem.taken = true;
      state.gemsTaken++;
      state.score += SCORE.gemPoints;
      toast(state, `Ember gem +${SCORE.gemPoints} — dead ends pay, sometimes`);
      fx.sfx.gem();
      const c = cellCenter(gem);
      fx.particles.spawn(c.x, c.y, { count: 20, color: '#ff9a3c', speed: 1.7, gravity: -0.6 });
    }
  }
  for (const flask of level.oil) {
    if (!flask.taken && nearItem(state, flask)) {
      flask.taken = true;
      state.oil = Math.min(100, state.oil + LANTERN.flaskRefill);
      toast(state, 'Oil flask — the lantern breathes again');
      fx.sfx.oil();
      const c = cellCenter(flask);
      fx.particles.spawn(c.x, c.y, { count: 14, color: '#ffe29a', speed: 1.1, vy: -0.5 });
    }
  }
}

function tryGates(state, fx, dt) {
  state.lockedClock -= dt;
  for (const gate of state.level.gates) {
    if (gate.open) continue;
    const gx = gate.tileX + 0.5;
    const gy = gate.tileY + 0.5;
    if (Math.hypot(state.player.x - gx, state.player.y - gy) > 1.05) continue;
    if (state.keysHeld > 0) {
      gate.open = true;
      state.keysHeld--;
      toast(state, 'The brass gate grinds open');
      fx.sfx.gate();
      state.camera.shake = Math.max(state.camera.shake, 0.12);
      fx.particles.spawn(gx, gy, { count: 26, color: '#c9a86a', speed: 1.6, gravity: 1.4 });
    } else if (state.lockedClock <= 0) {
      state.lockedClock = 2.2;
      toast(state, 'Locked. A brass key sleeps in a dead end somewhere');
      fx.sfx.locked();
    }
  }
}

function updateWraiths(state, fx, dt) {
  const level = state.level;
  for (const wraith of level.wraiths) {
    if (wraith.route.length > 1) {
      wraith.progress += (WRAITH.speed * dt) / 2; // adjacent centres are 2 tiles apart
      while (wraith.progress >= 1) {
        wraith.progress -= 1;
        wraith.leg += wraith.direction;
        if (wraith.leg >= wraith.route.length - 1) {
          wraith.leg = wraith.route.length - 1;
          wraith.direction = -1;
        } else if (wraith.leg <= 0) {
          wraith.leg = 0;
          wraith.direction = 1;
        }
      }
      const a = wraith.route[wraith.leg];
      const b = wraith.route[wraith.leg + wraith.direction] ?? a;
      const ax = (a % level.cols) * 2 + 1.5;
      const ay = Math.floor(a / level.cols) * 2 + 1.5;
      const bx = (b % level.cols) * 2 + 1.5;
      const by = Math.floor(b / level.cols) * 2 + 1.5;
      wraith.x = ax + (bx - ax) * wraith.progress;
      wraith.y = ay + (by - ay) * wraith.progress;
    }
    const dist = Math.hypot(state.player.x - wraith.x, state.player.y - wraith.y);
    if (dist < WRAITH.touchRadius && state.player.invulnerable <= 0) {
      state.player.invulnerable = 2;
      state.wraithHits++;
      state.timeTotal += WRAITH.timePenalty;
      state.timeDepth += WRAITH.timePenalty;
      state.oil = Math.max(0, state.oil - WRAITH.oilPenalty);
      state.camera.shake = 0.45;
      const push = Math.atan2(state.player.y - wraith.y, state.player.x - wraith.x);
      state.player.vx += Math.cos(push) * 4.2;
      state.player.vy += Math.sin(push) * 4.2;
      toast(state, `A wraith drinks your light — +${WRAITH.timePenalty}s, oil spilled`);
      fx.sfx.wraith();
      fx.particles.spawn(state.player.x, state.player.y,
        { count: 30, color: '#b8c7ff', speed: 2.0, life: 0.9 });
    }
  }
}

function checkSpikes(state, fx, dt) {
  state.spikeClock -= dt;
  for (const spike of state.level.spikes) {
    spike.sprung = Math.max(0, spike.sprung - dt * 2);
    if (state.spikeClock > 0) continue;
    if (nearItem(state, spike, 0.42)) {
      spike.sprung = 1;
      state.spikeClock = 0.9;
      state.player.slowed = 0.8;
      state.oil = Math.max(0, state.oil - 5);
      state.camera.shake = Math.max(state.camera.shake, 0.22);
      toast(state, 'Spikes! Oil leaks, stride broken');
      fx.sfx.spike();
      const c = cellCenter(spike);
      fx.particles.spawn(c.x, c.y, { count: 12, color: '#d8dee9', speed: 1.5 });
    }
  }
}

function finishDepth(state, fx) {
  const par = SCORE.parSeconds[state.depthIndex];
  const timeBonus = Math.max(0, Math.round((par - state.timeDepth) * 4));
  state.score += SCORE.depthBonus + timeBonus;
  state.depthTimes.push(state.timeDepth);
  const exit = cellCenter(state.level.exitCell);
  fx.particles.spawn(exit.x, exit.y,
    { count: 90, color: '#ffd98a', speed: 2.6, gravity: -1.2, life: 1.4, size: 0.07 });
  fx.particles.spawn(exit.x, exit.y,
    { count: 50, color: '#7fe7c4', speed: 1.8, gravity: -0.8, life: 1.2 });
  if (state.depthIndex >= DEPTHS.length - 1) {
    state.phase = 'victory';
    state.finalGrade = gradeRun(state);
    fx.sfx.victory();
  } else {
    state.phase = 'depth-clear';
    state.clearClock = 2.8;
    fx.sfx.clear();
  }
}

export function gradeRun(state) {
  const parTotal = SCORE.parSeconds.reduce((a, b) => a + b, 0);
  const gemShare = state.gemsTotal > 0 ? state.gemsTaken / state.gemsTotal : 0;
  const points = (parTotal / Math.max(1, state.timeTotal)) * 55
    + gemShare * 35 - state.wraithHits * 4 + 10;
  if (points >= 82) return 'S';
  if (points >= 64) return 'A';
  if (points >= 46) return 'B';
  return 'C';
}

export function updateRun(state, intent, dt, fx) {
  state.toastClock -= dt;
  if (state.toastClock <= 0) state.toast = null;
  state.camera.shake = Math.max(0, state.camera.shake - dt * 1.6);
  fx.particles.update(dt);

  if (state.phase === 'depth-clear') {
    state.clearClock -= dt;
    if (state.clearClock <= 0) advanceDepth(state);
    updateCamera(state, dt);
    return;
  }
  if (state.phase !== 'playing') {
    updateCamera(state, dt);
    return;
  }

  state.timeTotal += dt;
  state.timeDepth += dt;
  state.oil = Math.max(0, state.oil - DEPTHS[state.depthIndex].oilDrain * dt);
  state.player.invulnerable = Math.max(0, state.player.invulnerable - dt);
  state.player.slowed = Math.max(0, state.player.slowed - dt);

  const p = state.player;
  const sprinting = intent.sprint && p.stamina > 1 && (intent.x !== 0 || intent.y !== 0);
  if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  let speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (p.slowed > 0) speed *= 0.45;
  if (state.oil <= 0) speed *= 0.82;

  const targetVx = intent.x * speed;
  const targetVy = intent.y * speed;
  const blend = Math.min(1, PLAYER.accel * dt / Math.max(1, speed));
  p.vx += (targetVx - p.vx) * blend;
  p.vy += (targetVy - p.vy) * blend;
  if (intent.x !== 0 || intent.y !== 0) p.facing = Math.atan2(intent.y, intent.x);

  const beforeX = p.x;
  const beforeY = p.y;
  const bumpedX = moveAxis(state, p.vx * dt, 0);
  const bumpedY = moveAxis(state, 0, p.vy * dt);
  if ((bumpedX && Math.abs(p.vx) > 2.4) || (bumpedY && Math.abs(p.vy) > 2.4)) fx.sfx.bump();
  if (bumpedX) p.vx = 0;
  if (bumpedY) p.vy = 0;

  const moved = Math.hypot(p.x - beforeX, p.y - beforeY);
  state.distanceTiles += moved;
  p.bobPhase += moved * 2.4;
  state.stepAccumulator += moved;
  if (state.stepAccumulator > 0.48) {
    state.stepAccumulator = 0;
    fx.sfx.step();
    fx.particles.spawn(p.x, p.y + 0.28,
      { count: 2, color: '#9db8ad', speed: 0.25, life: 0.5, size: 0.035 });
  }

  markExplored(state);
  collectItems(state, fx);
  tryGates(state, fx, dt);
  checkSpikes(state, fx, dt);
  updateWraiths(state, fx, dt);

  state.dripClock -= dt;
  if (state.dripClock <= 0) {
    state.dripClock = 2.5 + Math.random() * 5;
    fx.sfx.drip();
  }

  const exit = cellCenter(state.level.exitCell);
  if (Math.hypot(p.x - exit.x, p.y - exit.y) < 0.62) finishDepth(state, fx);

  updateCamera(state, dt);
}

export function advanceDepth(state) {
  if (state.depthIndex < DEPTHS.length - 1) {
    loadDepth(state, state.depthIndex + 1);
    state.phase = 'playing';
    toast(state, DEPTHS[state.depthIndex].name);
  }
}

function updateCamera(state, dt) {
  const p = state.player;
  const lookX = p.x + p.vx * 0.32;
  const lookY = p.y + p.vy * 0.32;
  const halfW = VIEW.width / TILE / 2;
  const halfH = VIEW.height / TILE / 2;
  const clampX = Math.max(halfW, Math.min(state.level.tileCols - halfW, lookX));
  const clampY = Math.max(halfH, Math.min(state.level.tileRows - halfH, lookY));
  const blend = Math.min(1, dt * 5.5);
  state.camera.x += (clampX - state.camera.x) * blend;
  state.camera.y += (clampY - state.camera.y) * blend;
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
