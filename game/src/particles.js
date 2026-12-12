// Particles in world-tile coordinates: lantern dust, pickup bursts, gate
// sparks, wraith smoke and the exit's confetti of embers. One pooled list,
// gravity per particle, additive glow when drawn.

export function createParticles() {
  const list = [];

  function spawn(x, y, options = {}) {
    const count = options.count ?? 10;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (options.speed ?? 1.2) * (0.3 + Math.random() * 0.9);
      list.push({
        x, y,
        vx: Math.cos(angle) * speed + (options.vx ?? 0),
        vy: Math.sin(angle) * speed + (options.vy ?? 0),
        life: 0,
        maxLife: (options.life ?? 0.7) * (0.6 + Math.random() * 0.8),
        size: (options.size ?? 0.05) * (0.6 + Math.random() * 0.9),
        color: options.color ?? '#ffd98a',
        gravity: options.gravity ?? 0,
        drag: options.drag ?? 2.2,
      });
    }
    if (list.length > 900) list.splice(0, list.length - 900);
  }

  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        list.splice(i, 1);
        continue;
      }
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function draw(ctx, camera, tile) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of list) {
      const fade = 1 - p.life / p.maxLife;
      ctx.globalAlpha = fade * 0.9;
      ctx.fillStyle = p.color;
      const sx = (p.x - camera.x) * tile;
      const sy = (p.y - camera.y) * tile;
      const r = Math.max(1, p.size * tile * (0.5 + fade * 0.7));
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  return { spawn, update, draw, count: () => list.length };
}
