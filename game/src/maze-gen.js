// Labyrinth generation: a recursive-backtracker maze, braided with a few
// loops so a wrong turn is a detour rather than a death sentence, then
// dressed with locked gates, brass keys, ember gems, oil, spikes and
// wraith patrols. Every placement is checked against a breadth-first
// search, so the way out always exists and every key is reachable before
// the gate it opens.

import { DEPTHS } from './config.js';
import { makeRng, shuffle } from './random.js';

export const WALL = { N: 1, E: 2, S: 4, W: 8 };
const DIRS = [
  { dx: 0, dy: -1, wall: WALL.N, opposite: WALL.S },
  { dx: 1, dy: 0, wall: WALL.E, opposite: WALL.W },
  { dx: 0, dy: 1, wall: WALL.S, opposite: WALL.N },
  { dx: -1, dy: 0, wall: WALL.W, opposite: WALL.E },
];

export function cellIndex(cols, x, y) {
  return y * cols + x;
}

function edgeKey(a, b) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

function carveMaze(cols, rows, rng) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const visited = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  visited[0] = 1;
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!visited[cellIndex(cols, nx, ny)]) options.push({ dir, nx, ny });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const { dir, nx, ny } = options[Math.floor(rng() * options.length)];
    walls[cellIndex(cols, cx, cy)] &= ~dir.wall;
    walls[cellIndex(cols, nx, ny)] &= ~dir.opposite;
    visited[cellIndex(cols, nx, ny)] = 1;
    stack.push([nx, ny]);
  }
  return walls;
}

// Knock out a share of remaining interior walls: loops reward explorers
// who scout instead of hugging one wall forever.
function braidMaze(walls, cols, rows, fraction, rng) {
  const candidates = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (x + 1 < cols && (walls[cellIndex(cols, x, y)] & WALL.E)) {
        candidates.push({ x, y, dir: DIRS[1] });
      }
      if (y + 1 < rows && (walls[cellIndex(cols, x, y)] & WALL.S)) {
        candidates.push({ x, y, dir: DIRS[2] });
      }
    }
  }
  const count = Math.floor(candidates.length * fraction);
  for (const { x, y, dir } of shuffle(rng, candidates).slice(0, count)) {
    walls[cellIndex(cols, x, y)] &= ~dir.wall;
    walls[cellIndex(cols, x + dir.dx, y + dir.dy)] &= ~dir.opposite;
  }
}

// Breadth-first distances over open passages, optionally treating some
// edges (locked gates) as sealed. Returns distances and parents.
export function bfsField(walls, cols, rows, from, blockedEdges = new Set()) {
  const dist = new Int32Array(cols * rows).fill(-1);
  const parent = new Int32Array(cols * rows).fill(-1);
  const queue = [from];
  dist[from] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % cols;
    const cy = Math.floor(cur / cols);
    for (const dir of DIRS) {
      if (walls[cur] & dir.wall) continue;
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const next = cellIndex(cols, nx, ny);
      if (dist[next] !== -1) continue;
      if (blockedEdges.has(edgeKey(cur, next))) continue;
      dist[next] = dist[cur] + 1;
      parent[next] = cur;
      queue.push(next);
    }
  }
  return { dist, parent };
}

export function pathBetween(walls, cols, rows, from, to, blockedEdges = new Set()) {
  const { dist, parent } = bfsField(walls, cols, rows, from, blockedEdges);
  if (dist[to] === -1) return null;
  const path = [];
  for (let cur = to; cur !== -1; cur = parent[cur]) path.push(cur);
  return path.reverse();
}

function openDegree(walls, index) {
  let degree = 0;
  for (const dir of DIRS) if (!(walls[index] & dir.wall)) degree++;
  return degree;
}

// Expand cells into a tile grid for collision and rendering: cell centres
// and open passages are floor, everything else is stone.
function buildTiles(walls, cols, rows) {
  const tileCols = cols * 2 + 1;
  const tileRows = rows * 2 + 1;
  const tiles = new Uint8Array(tileCols * tileRows).fill(1);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      tiles[(y * 2 + 1) * tileCols + (x * 2 + 1)] = 0;
      const w = walls[cellIndex(cols, x, y)];
      if (!(w & WALL.E) && x + 1 < cols) tiles[(y * 2 + 1) * tileCols + (x * 2 + 2)] = 0;
      if (!(w & WALL.S) && y + 1 < rows) tiles[(y * 2 + 2) * tileCols + (x * 2 + 1)] = 0;
    }
  }
  return { tiles, tileCols, tileRows };
}

// Place each gate on the solution route, then hide its brass key in the
// farthest dead end a player can reach without passing that gate.
function placeGatesAndKeys(walls, cols, rows, start, exit, gateCount, rng) {
  const gates = [];
  const keys = [];
  const blocked = new Set();
  const fractions = gateCount === 1 ? [0.55] : [0.38, 0.72];
  for (let g = 0; g < gateCount; g++) {
    const route = pathBetween(walls, cols, rows, start, exit, blocked);
    if (!route || route.length < 8) break;
    // Scan outward from the ideal spot for a gate edge that never seals an
    // earlier key behind it: keys must stay collectable in gate order.
    const ideal = Math.min(route.length - 2, Math.max(2, Math.floor(route.length * fractions[g])));
    let chosen = null;
    for (let offset = 0; offset < route.length && !chosen; offset++) {
      for (const at of [ideal + offset, ideal - offset]) {
        if (at < 2 || at > route.length - 2) continue;
        const a = route[at];
        const b = route[at + 1];
        const key = edgeKey(a, b);
        if (blocked.has(key)) continue;
        const sealed = new Set(blocked);
        sealed.add(key);
        const { dist } = bfsField(walls, cols, rows, start, sealed);
        if (keys.some((k) => dist[k.cell] === -1)) continue;
        chosen = { a, b, key, dist };
        break;
      }
    }
    if (!chosen) continue;
    const { a, b, key, dist } = chosen;
    let bestCell = -1;
    let bestScore = -1;
    for (let i = 0; i < cols * rows; i++) {
      if (dist[i] <= 2 || i === exit || keys.some((k) => k.cell === i)) continue;
      const deadEndBonus = openDegree(walls, i) === 1 ? 14 : 0;
      const score = dist[i] + deadEndBonus + rng() * 4;
      if (score > bestScore) {
        bestScore = score;
        bestCell = i;
      }
    }
    if (bestCell === -1) continue;
    const ax = a % cols;
    const ay = Math.floor(a / cols);
    const bx = b % cols;
    const by = Math.floor(b / cols);
    gates.push({
      id: g,
      edge: key,
      tileX: ax + bx + 1,
      tileY: ay + by + 1,
      open: false,
    });
    keys.push({ cell: bestCell, x: bestCell % cols, y: Math.floor(bestCell / cols), taken: false });
    blocked.add(key);
  }
  return { gates, keys };
}

function scatterItems(walls, cols, rows, start, exit, reserved, spec, rng) {
  const { dist } = bfsField(walls, cols, rows, start);
  const deadEnds = [];
  const farCells = [];
  for (let i = 0; i < cols * rows; i++) {
    if (i === start || i === exit || reserved.has(i) || dist[i] < 3) continue;
    if (openDegree(walls, i) === 1) deadEnds.push(i);
    else if (dist[i] > 6) farCells.push(i);
  }
  const gems = shuffle(rng, deadEnds).slice(0, spec.gems)
    .map((cell) => ({ cell, x: cell % cols, y: Math.floor(cell / cols), taken: false }));
  const used = new Set([...reserved, ...gems.map((g) => g.cell)]);
  const oil = shuffle(rng, farCells.filter((c) => !used.has(c))).slice(0, spec.oilFlasks)
    .map((cell) => ({ cell, x: cell % cols, y: Math.floor(cell / cols), taken: false }));
  for (const flask of oil) used.add(flask.cell);
  const spikeCells = shuffle(rng, farCells.filter((c) => !used.has(c) && openDegree(walls, c) >= 2))
    .slice(0, spec.spikes)
    .map((cell) => ({ cell, x: cell % cols, y: Math.floor(cell / cols), sprung: 0 }));
  return { gems, oil, spikes: spikeCells };
}

// A wraith drifts between two far-apart cells along real corridors, so it
// can be read, timed and dodged rather than endured.
function makeWraiths(walls, cols, rows, start, exit, count, rng) {
  const { dist } = bfsField(walls, cols, rows, start);
  const candidates = [];
  for (let i = 0; i < cols * rows; i++) {
    if (dist[i] > 8 && i !== exit) candidates.push(i);
  }
  const wraiths = [];
  const shuffled = shuffle(rng, candidates);
  for (let w = 0; w < count && shuffled.length > 2; w++) {
    const a = shuffled[(w * 7) % shuffled.length];
    let b = shuffled[(w * 7 + 11) % shuffled.length];
    if (a === b) b = shuffled[(w * 7 + 3) % shuffled.length];
    const route = pathBetween(walls, cols, rows, a, b) ?? [a];
    wraiths.push({
      route,
      leg: Math.floor(rng() * Math.max(1, route.length - 1)),
      progress: rng(),
      direction: 1,
      x: (a % cols) * 2 + 1.5,
      y: Math.floor(a / cols) * 2 + 1.5,
      phase: rng() * Math.PI * 2,
    });
  }
  return wraiths;
}

export function generateDepth(depthIndex, seed) {
  const spec = DEPTHS[depthIndex];
  const rng = makeRng(seed * 100003 + depthIndex * 7919 + 17);
  const { cols, rows } = spec;
  const walls = carveMaze(cols, rows, rng);
  braidMaze(walls, cols, rows, spec.braid, rng);
  const start = cellIndex(cols, 0, rows - 1);
  const { dist } = bfsField(walls, cols, rows, start);
  let exit = start;
  for (let i = 0; i < cols * rows; i++) if (dist[i] > dist[exit]) exit = i;
  const { gates, keys } = placeGatesAndKeys(walls, cols, rows, start, exit, spec.gates, rng);
  const reserved = new Set(keys.map((k) => k.cell));
  const { gems, oil, spikes } = scatterItems(walls, cols, rows, start, exit, reserved, spec, rng);
  const wraiths = makeWraiths(walls, cols, rows, start, exit, spec.wraiths, rng);
  const { tiles, tileCols, tileRows } = buildTiles(walls, cols, rows);
  const solution = pathBetween(walls, cols, rows, start, exit) ?? [start, exit];
  return {
    depthIndex, spec, cols, rows, walls, tiles, tileCols, tileRows,
    start, exit,
    startCell: { x: start % cols, y: Math.floor(start / cols) },
    exitCell: { x: exit % cols, y: Math.floor(exit / cols) },
    gates, keys, gems, oil, spikes, wraiths, solution,
  };
}

// Proof, not hope: simulate a player who collects each reachable key and
// opens gates in order; the exit must end up reachable.
export function depthIsSolvable(level) {
  const blocked = new Set(level.gates.map((g) => g.edge));
  let heldKeys = 0;
  const takenKeys = new Set();
  for (let round = 0; round < 12; round++) {
    const { dist } = bfsField(level.walls, level.cols, level.rows, level.start, blocked);
    if (dist[level.exit] !== -1) return true;
    let progressed = false;
    for (const key of level.keys) {
      if (!takenKeys.has(key.cell) && dist[key.cell] !== -1) {
        takenKeys.add(key.cell);
        heldKeys++;
        progressed = true;
      }
    }
    if (heldKeys > 0) {
      for (const gate of level.gates) {
        if (blocked.has(gate.edge)) {
          blocked.delete(gate.edge);
          heldKeys--;
          progressed = true;
          break;
        }
      }
    }
    if (!progressed) return false;
  }
  return false;
}
