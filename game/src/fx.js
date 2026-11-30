// Small shared state helpers: distance, toast messages, floating combat text and
// particle bursts. Every module that touches the world state uses these, so no
// two game modules need to import each other for them.
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function showMessage(state, text, seconds) {
  state.message = text;
  state.messageUntil = state.elapsed + (seconds || 3);
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color || '#ffe9c4', life: 1.1, maxLife: 1.1 });
}

export function burstParticles(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = state.rng() * Math.PI * 2;
    const s = (0.4 + state.rng() * 0.6) * speed;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 30,
      life: 0.35 + state.rng() * 0.35,
      maxLife: 0.7,
      color,
      size: 2 + state.rng() * 3,
      grav: 320,
    });
  }
}

/** Hurt the player and flash the screen. Death is picked up by the world's own needs step. */
export function hurtPlayer(state, damage) {
  const p = state.player;
  const reduced = Math.max(1, Math.round(damage * (1 - 0.12 * p.armor)));
  p.hp -= reduced;
  p.hurtFlash = 0.35;
  state.shake = 7;
  addFloater(state, p.x, p.y - 34, `-${reduced}`, '#ff6b6b');
  burstParticles(state, p.x, p.y, '#d43d4f', 8, 120);
  if (state.audio) state.audio.hurt();
  return reduced;
}

/** Nearest lit campfire to a point, with its distance. */
export function nearestCampfire(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.buildings) {
    if (b.kind !== 'campfire' || !b.lit) continue;
    const d = dist(x, y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return { fire: best, distance: bestD };
}

/** Nearest building of a kind to a point, with its distance. */
export function nearestBuilding(state, kind, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.buildings) {
    if (b.kind !== kind) continue;
    const d = dist(x, y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return { building: best, distance: bestD };
}
