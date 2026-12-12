// The heads-up display: run clock, step counter, oil, keys and gems always
// in view, a brass compass that leans toward the exit, and the parchment
// map that fills in cell by cell as the keeper explores. Title, depth-clear
// and victory panels live here too, drawn over the living maze.

import { DEPTHS, VIEW } from './config.js';
import { cellCenter, formatClock, stepsCounted } from './game-state.js';
import { WALL } from './maze-gen.js';

function panel(ctx, x, y, w, h, fill = 'rgba(10,14,24,0.78)') {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(216,178,92,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function statBlock(ctx, x, y, label, value, color = '#f3e9d2') {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(243,233,210,0.62)';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = color;
  ctx.font = 'bold 23px Georgia, serif';
  ctx.fillText(value, x, y + 25);
}

function bar(ctx, x, y, w, h, fraction, fill, label) {
  ctx.fillStyle = 'rgba(243,233,210,0.62)';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  if (fraction > 0.01) {
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, Math.max(h - 3, (w - 3) * fraction), h - 3, (h - 3) / 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(216,178,92,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.stroke();
}

// The parchment map: only explored cells are inked, passages included, so
// the shape of the known labyrinth grows exactly as fast as the keeper does.
export function drawParchmentMap(ctx, state, x, y, w, h, time) {
  const level = state.level;
  panel(ctx, x - 8, y - 30, w + 16, h + 42, 'rgba(24,18,10,0.85)');
  ctx.fillStyle = '#e8d5aa';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'left';
  const exploredShare = Math.round((state.explored.size / (level.cols * level.rows)) * 100);
  ctx.fillText(`PARCHMENT MAP — ${exploredShare}% inked`, x, y - 10);
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#cdb181');
  grad.addColorStop(1, '#b99c66');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  const cellW = w / level.cols;
  const cellH = h / level.rows;
  // Unexplored parchment stays blank but textured with faint guide dots.
  ctx.fillStyle = 'rgba(120,90,50,0.20)';
  for (let cy = 0; cy < level.rows; cy++) {
    for (let cx = 0; cx < level.cols; cx++) {
      ctx.fillRect(x + (cx + 0.5) * cellW - 1, y + (cy + 0.5) * cellH - 1, 2, 2);
    }
  }
  // Ink the known corridors pale, then draw each real wall as a heavy
  // brown stroke: the map reads as a maze, not a grid of boxes.
  for (const index of state.explored) {
    const cx = index % level.cols;
    const cy = Math.floor(index / level.cols);
    const px = x + cx * cellW;
    const py = y + cy * cellH;
    ctx.fillStyle = '#fdf6df';
    ctx.fillRect(px, py, cellW, cellH);
    const walls = level.walls[index];
    if (!(walls & WALL.E)) ctx.fillRect(px + cellW - 1, py + cellH * 0.24, 2, cellH * 0.52);
    if (!(walls & WALL.S)) ctx.fillRect(px + cellW * 0.24, py + cellH - 1, cellW * 0.52, 2);
  }
  ctx.strokeStyle = '#5d4020';
  ctx.lineWidth = Math.max(2, cellW * 0.16);
  ctx.lineCap = 'round';
  for (const index of state.explored) {
    const cx = index % level.cols;
    const cy = Math.floor(index / level.cols);
    const px = x + cx * cellW;
    const py = y + cy * cellH;
    const walls = level.walls[index];
    ctx.beginPath();
    if (walls & WALL.N) { ctx.moveTo(px, py); ctx.lineTo(px + cellW, py); }
    if (walls & WALL.S) { ctx.moveTo(px, py + cellH); ctx.lineTo(px + cellW, py + cellH); }
    if (walls & WALL.W) { ctx.moveTo(px, py); ctx.lineTo(px, py + cellH); }
    if (walls & WALL.E) { ctx.moveTo(px + cellW, py); ctx.lineTo(px + cellW, py + cellH); }
    ctx.stroke();
  }
  // Ink marks for things the keeper has actually seen.
  const mark = (cell, color, radius) => {
    if (!state.explored.has(cell.y * level.cols + cell.x)) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + (cell.x + 0.5) * cellW, y + (cell.y + 0.5) * cellH, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const gem of level.gems) if (!gem.taken) mark(gem, '#e07a1e', 3.4);
  for (const key of level.keys) if (!key.taken) mark(key, '#b8860b', 4.2);
  for (const gate of level.gates) {
    if (gate.open) continue;
    const gx = x + (gate.tileX / 2) * cellW;
    const gy = y + (gate.tileY / 2) * cellH;
    ctx.fillStyle = '#8a5a1e';
    ctx.fillRect(gx - 3, gy - 3, 6, 6);
  }
  // Exit star, always inked: the beacon is known, the route is the puzzle.
  const ex = x + (level.exitCell.x + 0.5) * cellW;
  const ey = y + (level.exitCell.y + 0.5) * cellH;
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(time * 0.8);
  ctx.fillStyle = '#0e8a63';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 9 : 4;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#0b5c42';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', ex, ey - 13);
  // The keeper, pulsing.
  const px = x + (state.player.x / 2) * cellW;
  const py = y + (state.player.y / 2) * cellH;
  ctx.fillStyle = `rgba(23,94,99,${0.35 + Math.sin(time * 4) * 0.15})`;
  ctx.beginPath();
  ctx.arc(px, py, 10 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#175e63';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawCompass(ctx, state, cx, cy) {
  const exit = cellCenter(state.level.exitCell);
  const angle = Math.atan2(exit.y - state.player.y, exit.x - state.player.x);
  const distance = Math.round(Math.hypot(exit.x - state.player.x, exit.y - state.player.y) / 2);
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,24,0.8)';
  ctx.strokeStyle = 'rgba(216,178,92,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(243,233,210,0.7)';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - 21);
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = '#7fe7c4';
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(-6, -7);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#b8ffe4';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${distance} cells to exit`, cx, cy + 50);
}

export function drawHud(ctx, state, time) {
  // Top strip: the run, timed and counted, impossible to miss.
  panel(ctx, 14, 12, 700, 86);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('EMBERWICK', 30, 40);
  ctx.fillStyle = 'rgba(243,233,210,0.75)';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(DEPTHS[state.depthIndex].name, 30, 60);
  ctx.fillText(`Depth ${state.depthIndex + 1} of 3`, 30, 79);
  statBlock(ctx, 252, 38, 'TIME', formatClock(state.timeTotal), '#ffffff');
  statBlock(ctx, 348, 38, 'STEPS', String(stepsCounted(state)), '#ffffff');
  statBlock(ctx, 448, 38, 'GEMS', `${state.gemsTaken}/${state.gemsTotal}`, '#ffb85c');
  statBlock(ctx, 548, 38, 'KEYS', String(state.keysHeld), '#ffd98a');
  statBlock(ctx, 622, 38, 'SCORE', String(state.score), '#7fe7c4');
  bar(ctx, 252, 80, 190, 12, state.oil / 100,
    state.oil < 25 ? '#e04a3a' : '#ffca5f', 'LANTERN OIL');
  bar(ctx, 462, 80, 150, 12, state.player.stamina / 100, '#7fe7c4', 'SPRINT');

  drawCompass(ctx, state, 766, 56);

  if (state.shotMap) {
    drawParchmentMap(ctx, state, VIEW.width - 560, 130, 520, 470, time);
  } else {
    const mapW = 300;
    const mapH = Math.round(mapW * state.level.rows / state.level.cols);
    drawParchmentMap(ctx, state, VIEW.width - mapW - 22, 46, mapW, mapH, time);
  }

  // Controls, small and honest, bottom-left.
  panel(ctx, 14, VIEW.height - 52, 560, 40, 'rgba(10,14,24,0.62)');
  ctx.fillStyle = 'rgba(243,233,210,0.85)';
  ctx.font = '14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows or hold mouse to walk · Shift sprint · R restart', 28, VIEW.height - 27);

  if (state.toast) {
    ctx.font = 'bold 19px Georgia, serif';
    const width = ctx.measureText(state.toast).width + 44;
    panel(ctx, VIEW.width / 2 - width / 2, VIEW.height - 108, width, 44, 'rgba(24,18,10,0.88)');
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast, VIEW.width / 2, VIEW.height - 80);
  }
}

export function drawTitleOverlay(ctx, state, time) {
  ctx.fillStyle = 'rgba(4,6,14,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 390, 118, 780, 470, 'rgba(10,14,24,0.92)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERWICK', VIEW.width / 2, 205);
  ctx.fillStyle = '#7fe7c4';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('The Sunken Labyrinth', VIEW.width / 2, 242);
  ctx.fillStyle = '#f3e9d2';
  ctx.font = '19px Georgia, serif';
  const lines = [
    'Three drowned depths. One lantern, always burning down.',
    'Find brass keys in dead ends, open the gates on your route,',
    'dodge the wraiths that drink your light, and reach the beacon',
    'before your oil — and your nerve — runs thin.',
    '',
    'Ember gems hide where wrong turns end. The map inks itself',
    'as you walk. Every run is timed, every step counted.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 292 + i * 28));
  const pulse = 0.75 + Math.sin(time * 3.2) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText('Press ENTER or click to descend', VIEW.width / 2, 532);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(243,233,210,0.7)';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('WASD / arrows / mouse · Shift to sprint', VIEW.width / 2, 562);
}

export function drawDepthClear(ctx, state) {
  panel(ctx, VIEW.width / 2 - 300, 210, 600, 270, 'rgba(10,14,24,0.92)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fe7c4';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('DEPTH CLEARED', VIEW.width / 2, 282);
  ctx.fillStyle = '#f3e9d2';
  ctx.font = '21px Georgia, serif';
  ctx.fillText(`${DEPTHS[state.depthIndex].name} — ${formatClock(state.timeDepth)}`, VIEW.width / 2, 326);
  ctx.fillText(`Score ${state.score} · Gems ${state.gemsTaken}/${state.gemsTotal} · Steps ${stepsCounted(state)}`,
    VIEW.width / 2, 362);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText(`Descending to ${DEPTHS[state.depthIndex + 1].name}…`, VIEW.width / 2, 412);
}

export function drawVictory(ctx, state, time) {
  ctx.fillStyle = 'rgba(4,6,14,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 360, 92, 720, 520, 'rgba(10,14,24,0.94)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('THE EMBER HEART', VIEW.width / 2, 168);
  ctx.fillStyle = '#7fe7c4';
  ctx.font = 'italic 23px Georgia, serif';
  ctx.fillText('You climbed out with the light still burning', VIEW.width / 2, 204);
  // The grade seal.
  ctx.save();
  ctx.translate(VIEW.width / 2, 292);
  ctx.rotate(Math.sin(time * 1.4) * 0.05);
  ctx.fillStyle = '#8a5a1e';
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(0, 0, 45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a2c08';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText(state.finalGrade ?? 'C', 0, 21);
  ctx.restore();
  ctx.fillStyle = '#f3e9d2';
  ctx.font = '22px Georgia, serif';
  const rows = [
    `Total time  ${formatClock(state.timeTotal)}`,
    `Steps counted  ${stepsCounted(state)}`,
    `Ember gems  ${state.gemsTaken} of ${state.gemsTotal}`,
    `Wraith touches  ${state.wraithHits}`,
    `Final score  ${state.score}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW.width / 2, 392 + i * 34));
  const pulse = 0.75 + Math.sin(time * 3.2) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Press ENTER to descend again', VIEW.width / 2, 578);
  ctx.globalAlpha = 1;
}
