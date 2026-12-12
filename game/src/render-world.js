// Drawing the sunken labyrinth: beveled wet stone, slab floors with drowned
// pools, brass gates, a beacon-lit exit, and darkness that only the lantern
// argues with. Explored corridors stay faintly remembered after the light
// moves on; the parchment map in the HUD carries the rest.

import { TILE, VIEW } from './config.js';
import { cellCenter, lanternRadius } from './game-state.js';
import { tileHash } from './random.js';

export function cameraTopLeft(state) {
  const shakeX = (Math.random() - 0.5) * state.camera.shake;
  const shakeY = (Math.random() - 0.5) * state.camera.shake;
  return {
    x: state.camera.x - VIEW.width / TILE / 2 + shakeX,
    y: state.camera.y - VIEW.height / TILE / 2 + shakeY,
  };
}

function toScreen(camera, wx, wy) {
  return { x: (wx - camera.x) * TILE, y: (wy - camera.y) * TILE };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloorTile(ctx, sx, sy, tx, ty, palette, depthIndex, time) {
  const variant = tileHash(tx, ty, 1);
  ctx.fillStyle = variant > 0.5 ? palette.floorA : palette.floorB;
  ctx.fillRect(sx, sy, TILE, TILE);
  // Slab seams and a worn inner panel.
  ctx.strokeStyle = palette.floorLine;
  ctx.lineWidth = 2;
  ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
  ctx.globalAlpha = 0.16;
  ctx.strokeRect(sx + 9, sy + 9, TILE - 18, TILE - 18);
  ctx.globalAlpha = 1;
  // Drowned pools shimmer; on the ember depth they glow instead.
  if (tileHash(tx, ty, 2) < 0.10) {
    const shimmer = 0.5 + Math.sin(time * 2.2 + tx * 1.7 + ty) * 0.18;
    ctx.globalAlpha = shimmer;
    ctx.fillStyle = palette.water;
    ctx.beginPath();
    ctx.ellipse(sx + TILE / 2, sy + TILE / 2, TILE * 0.34, TILE * 0.22,
      tileHash(tx, ty, 3) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = shimmer * 0.8;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(sx + TILE / 2, sy + TILE / 2, TILE * (0.2 + 0.05 * Math.sin(time * 3 + tx)),
      TILE * 0.13, 0, Math.PI * 1.1, Math.PI * 1.7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Speckle and cracks, fixed per tile.
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  for (let i = 0; i < 3; i++) {
    const px = sx + tileHash(tx, ty, 10 + i) * TILE;
    const py = sy + tileHash(tx, ty, 20 + i) * TILE;
    ctx.fillRect(px, py, 3, 3);
  }
  if (tileHash(tx, ty, 4) < 0.16) {
    ctx.strokeStyle = depthIndex === 2 ? 'rgba(255,122,46,0.55)' : 'rgba(0,0,0,0.35)';
    ctx.lineWidth = depthIndex === 2 ? 2 : 1.5;
    ctx.beginPath();
    let cx = sx + tileHash(tx, ty, 5) * TILE;
    let cy = sy + 6;
    ctx.moveTo(cx, cy);
    for (let i = 0; i < 3; i++) {
      cx += (tileHash(tx, ty, 30 + i) - 0.5) * 22;
      cy += TILE / 3;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
}

function drawWallTile(ctx, sx, sy, tx, ty, palette, touchesFloor) {
  if (!touchesFloor) {
    // Deep stone away from any corridor stays plain and dark, so the lit
    // bevelled walls trace the maze shape instead of a checkerboard.
    ctx.fillStyle = palette.wallDark;
    ctx.fillRect(sx, sy, TILE, TILE);
    if (tileHash(tx, ty, 9) < 0.3) {
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.beginPath();
      ctx.arc(sx + tileHash(tx, ty, 11) * TILE, sy + tileHash(tx, ty, 12) * TILE, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // Drop shadow first: walls sit above the floor, and the eye knows it.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(sx + 3, sy + 7, TILE, TILE);
  const variant = tileHash(tx, ty, 6);
  ctx.fillStyle = palette.wallFace;
  ctx.fillRect(sx, sy, TILE, TILE);
  // Beveled top face with a lit upper edge.
  const inset = 5;
  ctx.fillStyle = palette.wallTop;
  roundRect(ctx, sx + inset, sy + inset - 2, TILE - inset * 2, TILE - inset * 2, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx + inset + 4, sy + inset);
  ctx.lineTo(sx + TILE - inset - 4, sy + inset);
  ctx.stroke();
  ctx.strokeStyle = palette.wallDark;
  ctx.lineWidth = 3;
  roundRect(ctx, sx + inset, sy + inset - 2, TILE - inset * 2, TILE - inset * 2, 7);
  ctx.stroke();
  // Brick courses, offset per tile.
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.5;
  const courseY = sy + TILE * (0.38 + variant * 0.2);
  ctx.beginPath();
  ctx.moveTo(sx + inset + 3, courseY);
  ctx.lineTo(sx + TILE - inset - 3, courseY);
  const jointX = sx + TILE * (0.3 + tileHash(tx, ty, 7) * 0.4);
  ctx.moveTo(jointX, sy + inset + 2);
  ctx.lineTo(jointX, courseY);
  ctx.stroke();
  // Moss creeping over the stone.
  if (tileHash(tx, ty, 8) < 0.4) {
    ctx.fillStyle = palette.moss;
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 4; i++) {
      const mx = sx + 8 + tileHash(tx, ty, 40 + i) * (TILE - 16);
      const my = sy + 8 + tileHash(tx, ty, 50 + i) * (TILE - 16);
      ctx.beginPath();
      ctx.arc(mx, my, 3 + tileHash(tx, ty, 60 + i) * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function glowDot(ctx, x, y, radius, color, alpha) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGate(ctx, camera, gate, time) {
  const { x, y } = toScreen(camera, gate.tileX, gate.tileY);
  if (gate.open) {
    // Open gates sink into the floor: two brass stubs and a dark slot.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x + 4, y + TILE / 2 - 4, TILE - 8, 8);
    ctx.fillStyle = '#a8823f';
    ctx.fillRect(x + 2, y + 6, 8, TILE - 12);
    ctx.fillRect(x + TILE - 10, y + 6, 8, TILE - 12);
    return;
  }
  ctx.fillStyle = '#2c2114';
  ctx.fillRect(x, y, TILE, TILE);
  // Brass bars with a keyhole plate; the shimmer says "bring a key".
  for (let i = 0; i < 5; i++) {
    const bx = x + 7 + i * 12;
    const shimmer = 0.75 + Math.sin(time * 2.4 + i) * 0.25;
    ctx.fillStyle = `rgba(216,178,92,${shimmer})`;
    roundRect(ctx, bx, y + 4, 7, TILE - 8, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.7)';
    ctx.fillRect(bx + 1, y + 6, 2, TILE - 12);
  }
  ctx.fillStyle = '#8a6a2f';
  ctx.fillRect(x + 2, y + 10, TILE - 4, 7);
  ctx.fillRect(x + 2, y + TILE - 17, TILE - 4, 7);
  ctx.fillStyle = '#5d451c';
  ctx.beginPath();
  ctx.arc(x + TILE / 2, y + TILE / 2, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(x + TILE / 2, y + TILE / 2 - 2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + TILE / 2 - 2, y + TILE / 2, 4, 7);
}

function drawExit(ctx, camera, level, time) {
  const c = cellCenter(level.exitCell);
  const { x, y } = toScreen(camera, c.x, c.y);
  glowDot(ctx, x, y, TILE * 2.1, 'rgba(127,231,196,0.55)', 0.85);
  // Rune ring turning slowly around the stair down (or up, on the last depth).
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#7fe7c4';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -time * 22;
  ctx.beginPath();
  ctx.arc(0, 0, TILE * 0.46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(Math.sin(time * 1.6) * 0.08);
  // Arch doorway with light spilling out.
  ctx.fillStyle = '#123b31';
  roundRect(ctx, -20, -30, 40, 58, 18);
  ctx.fill();
  const spill = ctx.createLinearGradient(0, -28, 0, 28);
  spill.addColorStop(0, '#d8fff0');
  spill.addColorStop(1, '#2fae86');
  ctx.fillStyle = spill;
  roundRect(ctx, -14, -24, 28, 50, 13);
  ctx.fill();
  ctx.fillStyle = 'rgba(10,40,32,0.85)';
  for (let i = 0; i < 3; i++) ctx.fillRect(-14, 4 + i * 8, 28, 3);
  ctx.restore();
  // Floating motes rising out of the doorway.
  for (let i = 0; i < 6; i++) {
    const phase = (time * 0.35 + tileHash(i, 99, 1)) % 1;
    const mx = x + Math.sin(time * 2 + i * 2.4) * 16;
    const my = y + 18 - phase * 64;
    ctx.globalAlpha = (1 - phase) * 0.9;
    ctx.fillStyle = '#b8ffe4';
    ctx.beginPath();
    ctx.arc(mx, my, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawItems(ctx, camera, level, time) {
  for (const spike of level.spikes) {
    const c = cellCenter(spike);
    const { x, y } = toScreen(camera, c.x, c.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    const lift = 0.55 + spike.sprung * 0.45;
    for (let i = -1; i <= 1; i++) {
      const bx = x + i * 15;
      const height = 26 * lift;
      const grad = ctx.createLinearGradient(bx, y + 14, bx, y + 14 - height);
      grad.addColorStop(0, '#5a6474');
      grad.addColorStop(1, '#e8eef7');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - 6, y + 14);
      ctx.lineTo(bx, y + 14 - height);
      ctx.lineTo(bx + 6, y + 14);
      ctx.closePath();
      ctx.fill();
    }
  }
  for (const gem of level.gems) {
    if (gem.taken) continue;
    const c = cellCenter(gem);
    const { x, y } = toScreen(camera, c.x, c.y);
    const bob = Math.sin(time * 2.6 + gem.cell) * 4;
    glowDot(ctx, x, y + bob, 34, 'rgba(255,140,50,0.6)', 0.8);
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(Math.sin(time * 1.8 + gem.cell) * 0.25);
    ctx.fillStyle = '#ff8c32';
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 15);
    ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const flask of level.oil) {
    if (flask.taken) continue;
    const c = cellCenter(flask);
    const { x, y } = toScreen(camera, c.x, c.y);
    const bob = Math.sin(time * 2.2 + flask.cell * 1.3) * 3;
    glowDot(ctx, x, y + bob, 30, 'rgba(255,220,130,0.55)', 0.75);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 15, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4a21';
    roundRect(ctx, x - 9, y - 8 + bob, 18, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#ffca5f';
    roundRect(ctx, x - 6, y - 2 + bob, 12, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#4a2c12';
    ctx.fillRect(x - 4, y - 14 + bob, 8, 7);
  }
  for (const key of level.keys) {
    if (key.taken) continue;
    const c = cellCenter(key);
    const { x, y } = toScreen(camera, c.x, c.y);
    const bob = Math.sin(time * 2.8 + key.cell) * 4;
    glowDot(ctx, x, y + bob, 40, 'rgba(255,217,138,0.65)', 0.9);
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(-0.6 + Math.sin(time * 1.6) * 0.15);
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-9, 0, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(17, 0);
    ctx.moveTo(11, 0);
    ctx.lineTo(11, 8);
    ctx.moveTo(17, 0);
    ctx.lineTo(17, 10);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWraith(ctx, camera, wraith, time) {
  const { x, y } = toScreen(camera, wraith.x, wraith.y);
  const hover = Math.sin(time * 2.4 + wraith.phase) * 5;
  glowDot(ctx, x, y + hover, 52, 'rgba(140,170,255,0.5)', 0.8);
  ctx.save();
  ctx.translate(x, y + hover);
  ctx.globalAlpha = 0.92;
  const body = ctx.createLinearGradient(0, -26, 0, 26);
  body.addColorStop(0, '#dfe9ff');
  body.addColorStop(0.6, '#8fa8e8');
  body.addColorStop(1, 'rgba(90,110,190,0.15)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-17, 22);
  ctx.quadraticCurveTo(-20, -18, 0, -27);
  ctx.quadraticCurveTo(20, -18, 17, 22);
  for (let i = 0; i < 4; i++) {
    const wx = 17 - i * 8.5;
    ctx.quadraticCurveTo(wx - 4, 14 + Math.sin(time * 6 + i * 1.7 + wraith.phase) * 5, wx - 8.5, 22);
  }
  ctx.closePath();
  ctx.fill();
  // Hollow eyes that track nothing and see everything.
  ctx.fillStyle = '#101a38';
  ctx.beginPath();
  ctx.ellipse(-6, -8, 3.4, 5.5, 0, 0, Math.PI * 2);
  ctx.ellipse(6, -8, 3.4, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 3, 3, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKeeper(ctx, camera, state, time) {
  const p = state.player;
  const { x, y } = toScreen(camera, p.x, p.y);
  const speed = Math.hypot(p.vx, p.vy);
  const bob = Math.abs(Math.sin(p.bobPhase)) * Math.min(1, speed / 3) * 4;
  const squash = 1 + Math.sin(p.bobPhase * 2) * 0.05 * Math.min(1, speed / 3);
  if (p.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(x, y + 17, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(1.3 / squash, 1.3 * squash);
  // Cloak: a teal bell with a warm hem, leaning into the run.
  const lean = Math.cos(p.facing) * Math.min(1, speed / 4) * 4;
  ctx.fillStyle = '#175e63';
  ctx.beginPath();
  ctx.moveTo(-15, 18);
  ctx.quadraticCurveTo(-17, -8, lean, -20);
  ctx.quadraticCurveTo(17, -8, 15, 18);
  ctx.quadraticCurveTo(0, 23, -15, 18);
  ctx.fill();
  ctx.fillStyle = '#0f4247';
  ctx.beginPath();
  ctx.moveTo(-15, 18);
  ctx.quadraticCurveTo(0, 10, 15, 18);
  ctx.quadraticCurveTo(0, 23, -15, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffb85c';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-13, 15);
  ctx.quadraticCurveTo(0, 20, 13, 15);
  ctx.stroke();
  // Hood and face in shadow, two ember eyes.
  ctx.fillStyle = '#1d737a';
  ctx.beginPath();
  ctx.arc(lean, -17, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b2226';
  ctx.beginPath();
  ctx.arc(lean + Math.cos(p.facing) * 3, -15 + Math.sin(p.facing) * 2, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  const eyeX = lean + Math.cos(p.facing) * 4;
  const eyeY = -15 + Math.sin(p.facing) * 2;
  ctx.beginPath();
  ctx.arc(eyeX - 3, eyeY, 1.7, 0, Math.PI * 2);
  ctx.arc(eyeX + 3, eyeY, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // The lantern swings from the keeper's hand, opposite the stride.
  const swing = Math.sin(p.bobPhase) * 0.35 * Math.min(1, speed / 3);
  const handX = x + Math.cos(p.facing + 0.9) * 17;
  const handY = y - 2 - bob + Math.sin(p.facing + 0.9) * 8;
  const lanternX = handX + Math.sin(swing) * 10;
  const lanternY = handY + 13;
  ctx.strokeStyle = '#3a2c18';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(lanternX, lanternY - 8);
  ctx.stroke();
  glowDot(ctx, lanternX, lanternY, 46, 'rgba(255,190,90,0.75)', 0.95);
  ctx.fillStyle = '#4a3418';
  roundRect(ctx, lanternX - 7, lanternY - 9, 14, 18, 3);
  ctx.fill();
  ctx.fillStyle = '#ffdf9e';
  roundRect(ctx, lanternX - 4.5, lanternY - 6, 9, 12, 2);
  ctx.fill();
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath();
  ctx.ellipse(lanternX, lanternY, 2.6, 4.4 + Math.sin(time * 13) * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, state, time, particles) {
  const level = state.level;
  const palette = level.spec.palette;
  const camera = cameraTopLeft(state);
  ctx.fillStyle = '#060a12';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const startTx = Math.max(0, Math.floor(camera.x));
  const startTy = Math.max(0, Math.floor(camera.y));
  const endTx = Math.min(level.tileCols - 1, Math.ceil(camera.x + VIEW.width / TILE));
  const endTy = Math.min(level.tileRows - 1, Math.ceil(camera.y + VIEW.height / TILE));
  for (let ty = startTy; ty <= endTy; ty++) {
    for (let tx = startTx; tx <= endTx; tx++) {
      const sx = (tx - camera.x) * TILE;
      const sy = (ty - camera.y) * TILE;
      if (level.tiles[ty * level.tileCols + tx] === 1) {
        const touchesFloor = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ox, oy]) => {
          const nx = tx + ox;
          const ny = ty + oy;
          return nx >= 0 && ny >= 0 && nx < level.tileCols && ny < level.tileRows
            && level.tiles[ny * level.tileCols + nx] === 0;
        });
        drawWallTile(ctx, sx, sy, tx, ty, palette, touchesFloor);
      } else drawFloorTile(ctx, sx, sy, tx, ty, palette, state.depthIndex, time);
    }
  }

  drawItems(ctx, camera, level, time);
  for (const gate of level.gates) drawGate(ctx, camera, gate, time);
  drawExit(ctx, camera, level, time);
  for (const wraith of level.wraiths) drawWraith(ctx, camera, wraith, time);
  drawKeeper(ctx, camera, state, time);
  particles.draw(ctx, camera, TILE);

  // Darkness: a lantern-shaped hole in the dark, warm at the centre.
  const playerScreen = toScreen(camera, state.player.x, state.player.y);
  const radius = lanternRadius(state, time) * TILE;
  const dark = ctx.createRadialGradient(
    playerScreen.x, playerScreen.y, radius * 0.25,
    playerScreen.x, playerScreen.y, radius);
  dark.addColorStop(0, 'rgba(6,8,18,0)');
  dark.addColorStop(0.55, 'rgba(6,8,18,0.10)');
  dark.addColorStop(0.82, 'rgba(5,7,16,0.58)');
  dark.addColorStop(1, 'rgba(4,6,14,0.84)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  glowDot(ctx, playerScreen.x, playerScreen.y, radius * 0.62, 'rgba(255,180,80,0.30)', 0.55);

  // Remembered corridors: explored cells keep a faint parchment ghost
  // through the dark, so backtracking is navigation, not guessing.
  ctx.save();
  for (const index of state.explored) {
    const cx = index % level.cols;
    const cy = Math.floor(index / level.cols);
    const { x, y } = toScreen(camera, cx * 2 + 0.5, cy * 2 + 0.5);
    if (x < -TILE * 2 || y < -TILE * 2 || x > VIEW.width || y > VIEW.height) continue;
    ctx.fillStyle = 'rgba(232,213,170,0.06)';
    roundRect(ctx, x, y, TILE * 2, TILE * 2, 10);
    ctx.fill();
  }
  ctx.restore();

  // The exit beacon burns through darkness: a pillar of green-gold light,
  // clamped to the screen edge when the door itself is out of view.
  const exit = cellCenter(level.exitCell);
  const exitScreen = toScreen(camera, exit.x, exit.y);
  // Clamp clear of the HUD panels so the beacon is never hidden under them.
  const clampedX = Math.max(46, Math.min(VIEW.width - 380, exitScreen.x));
  const clampedY = Math.max(150, Math.min(VIEW.height - 90, exitScreen.y));
  const pillar = ctx.createLinearGradient(clampedX, clampedY - 150, clampedX, clampedY + 30);
  pillar.addColorStop(0, 'rgba(127,231,196,0)');
  pillar.addColorStop(1, 'rgba(127,231,196,0.5)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = pillar;
  ctx.fillRect(clampedX - 9, clampedY - 150, 18, 180);
  ctx.restore();
  glowDot(ctx, clampedX, clampedY, 58, 'rgba(127,231,196,0.65)', 0.9);
  ctx.fillStyle = '#d8fff0';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', clampedX, clampedY - 34);

  // Vignette to seat the scene.
  const vignette = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
