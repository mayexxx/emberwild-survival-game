// The pure rules: stepping, collision, resource nodes, spawning, scoring, days.
// No drawing and no browser calls here, so Node can run it headless for tests.
import {
  BUILDING_RADIUS,
  DAY_LENGTH,
  DAYS_TO_WIN,
  HOME,
  HUNGER,
  NODE_RADIUS,
  PLAYER,
  SPIKE_DAMAGE_PER_SECOND,
  WORLD,
} from './config.js';
import { advanceDayNight, hungerRate, isNight } from './daynight.js';
import { mulberry32, randomRange } from './random.js';
import { emptyInventory, totalItems } from './inventory.js';
import { spawnBoar, spawnWolfPack, updateCreatures } from './creature.js';
import { collectDrops, playerAttack, respawnNodesAtDawn, scatterNodes } from './gather.js';
import { addFloater, burstParticles, dist, nearestCampfire, showMessage } from './fx.js';
import { startDayWeather, updateWeather } from './weather.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const state = {
    seed,
    rng,
    day: 1,
    time: 18, // morning of day one
    screen: 'title',
    player: {
      x: HOME.x,
      y: HOME.y + 90,
      hp: PLAYER.maxHp,
      maxHp: PLAYER.maxHp,
      hunger: 92,
      maxHunger: PLAYER.maxHunger,
      faceX: 1,
      faceY: 0,
      swing: 0,
      swingX: 0,
      swingY: 0,
      axeLevel: 1,
      armor: 0,
      hurtFlash: 0,
      moving: false,
      walkPhase: 0,
    },
    inventory: emptyInventory(),
    selectedSlot: 0,
    nodes: [],
    buildings: [],
    creatures: [],
    drops: [],
    particles: [],
    floaters: [],
    weather: { kind: 'clear', intensity: 0, t: 0, drops: null },
    stats: { gathered: 0, built: 0, kills: 0, eaten: 0, cooked: 0 },
    camera: { x: 0, y: 0 },
    shake: 0,
    message: '',
    messageUntil: 0,
    elapsed: 0,
    nightSpawnTimer: 8,
    boarTimer: 45,
    smokeTimer: 0,
    score: 0,
    overReason: '',
    buildMenu: false,
    buildSelected: 'campfire',
    inventoryOpen: false,
    muted: false,
    groundPatches: [],
  };
  state.inventory.wood = 6;
  state.inventory.stone = 4;
  state.inventory.berry = 4;
  state.inventory.mushroom = 2;
  state.inventory.torch = 1;
  // The home campfire is already lit: night one is survivable, the rest is earned.
  state.buildings.push({ kind: 'campfire', x: HOME.x, y: HOME.y - 10, hp: 60, lit: true });
  scatterNodes(state);
  for (let i = 0; i < 260; i += 1) {
    state.groundPatches.push({
      x: randomRange(rng, 0, WORLD.width),
      y: randomRange(rng, 0, WORLD.height),
      r: randomRange(rng, 18, 90),
      light: rng() < 0.5,
    });
  }
  startDayWeather(state);
  return state;
}

function solidBodies(state) {
  const solids = [];
  for (const b of state.buildings) {
    if (b.kind === 'spikes') continue;
    solids.push({ x: b.x, y: b.y, r: BUILDING_RADIUS[b.kind] || 30 });
  }
  for (const n of state.nodes) solids.push({ x: n.x, y: n.y, r: NODE_RADIUS[n.kind] });
  return solids;
}

/** Push a circle out of every solid body; returns true when it was pushed. */
function resolveSolids(state, body) {
  let pushed = false;
  for (const s of solidBodies(state)) {
    const d = dist(body.x, body.y, s.x, s.y);
    const min = body.r + s.r;
    if (d < min && d > 0.01) {
      const push = (min - d) / d;
      body.x += (body.x - s.x) * push;
      body.y += (body.y - s.y) * push;
      pushed = true;
    }
  }
  body.x = Math.max(30, Math.min(WORLD.width - 30, body.x));
  body.y = Math.max(30, Math.min(WORLD.height - 30, body.y));
  return pushed;
}

export function computeScore(state) {
  return (
    (state.day - 1) * 1000 +
    state.stats.gathered * 10 +
    state.stats.built * 25 +
    state.stats.kills * 30 +
    totalItems(state.inventory) * 2 +
    Math.round(state.player.hp)
  );
}

function stepPlayer(state, input, dt) {
  const p = state.player;
  const speed = PLAYER.speed;
  let mx = input.moveX || 0;
  let my = input.moveY || 0;
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  p.moving = len > 0.05;
  if (p.moving) {
    p.faceX = mx;
    p.faceY = my;
    p.walkPhase += dt * 11;
  }
  p.x += mx * speed * dt;
  p.y += my * speed * dt;
  const body = { x: p.x, y: p.y, r: PLAYER.radius };
  resolveSolids(state, body);
  p.x = body.x;
  p.y = body.y;

  if (p.swing > 0) p.swing -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  if (input.attack && p.swing <= 0) {
    p.swing = PLAYER.swingSeconds;
    p.swingX = input.attackX;
    p.swingY = input.attackY;
    playerAttack(state, input.attackX, input.attackY);
  }
}

function stepNeeds(state, dt) {
  const p = state.player;
  p.hunger -= HUNGER.dayPerSecond * hungerRate(state.time) * dt;
  if (p.hunger < 0) p.hunger = 0;
  if (p.hunger <= 0) {
    p.hp -= HUNGER.starveHpPerSecond * dt;
  }
  const { distance } = nearestCampfire(state, p.x, p.y);
  if (distance < 150 && p.hp > 0) {
    p.hp = Math.min(p.maxHp, p.hp + HUNGER.campfireHealPerSecond * dt);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    state.screen = 'over';
    state.overReason = `倒在了第 ${state.day} 天的${isNight(state.time) ? '夜里' : '白天'}`;
    state.score = computeScore(state);
  }
}

function stepSpawns(state, dt) {
  if (isNight(state.time)) {
    state.nightSpawnTimer -= dt;
    if (state.nightSpawnTimer <= 0) {
      state.nightSpawnTimer = 20;
      const wolves = state.creatures.filter((c) => c.kind === 'wolf').length;
      if (wolves < 5) spawnWolfPack(state, 2);
    }
  } else {
    state.boarTimer -= dt;
    if (state.boarTimer <= 0) {
      state.boarTimer = 50;
      const boars = state.creatures.filter((c) => c.kind === 'boar').length;
      if (boars < 2) spawnBoar(state);
    }
  }
}

function stepSpikes(state, dt) {
  for (const c of state.creatures) {
    if (c.kind !== 'wolf') continue;
    for (const b of state.buildings) {
      if (b.kind !== 'spikes') continue;
      if (dist(c.x, c.y, b.x, b.y) < BUILDING_RADIUS.spikes + 16) {
        c.hp -= SPIKE_DAMAGE_PER_SECOND * dt;
        if (Math.random() < dt * 6) burstParticles(state, c.x, c.y, '#d43d4f', 2, 60);
        if (c.hp <= 0) {
          c.hp = 0;
          c.dead = true;
          state.stats.kills += 1;
          addFloater(state, c.x, c.y - 20, '尖刺击杀!', '#ffd94d');
          const drops = { pelt: 1, meat: 1 };
          for (const [item, n] of Object.entries(drops)) {
            state.drops.push({ kind: item, x: c.x + randomRange(state.rng, -14, 14), y: c.y + randomRange(state.rng, -14, 14), amount: n, ttl: 60 });
          }
        }
      }
    }
  }
  state.creatures = state.creatures.filter((c) => !c.dead);
}

function stepCampfireSmoke(state, dt) {
  state.smokeTimer -= dt;
  if (state.smokeTimer > 0) return;
  state.smokeTimer = 0.22;
  for (const b of state.buildings) {
    if (b.kind !== 'campfire' || !b.lit) continue;
    state.particles.push({
      x: b.x + randomRange(state.rng, -8, 8),
      y: b.y - 26,
      vx: randomRange(state.rng, -6, 6),
      vy: -46,
      life: 1.6,
      maxLife: 1.6,
      color: 'rgba(200, 200, 200, 0.35)',
      size: randomRange(state.rng, 3, 6),
      grav: -14,
    });
  }
}

function stepParticles(state, dt) {
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += (pt.grav || 0) * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floaters) {
    f.y -= 34 * dt;
    f.life -= dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
}

/** One fixed 1/60 s step of the live game. Input is {moveX, moveY, attack, attackX, attackY}. */
export function stepWorld(state, input, dt) {
  if (state.screen !== 'play') return;
  state.elapsed += dt;
  const dawn = advanceDayNight(state, dt);
  if (dawn === 'dawn') {
    if (state.day > DAYS_TO_WIN) {
      state.screen = 'win';
      state.score = computeScore(state);
      return;
    }
    respawnNodesAtDawn(state);
    startDayWeather(state);
    showMessage(state, `第 ${state.day} 天`, 3);
  }
  stepPlayer(state, input, dt);
  stepNeeds(state, dt);
  if (state.screen !== 'play') return;
  updateCreatures(state, dt);
  stepSpawns(state, dt);
  stepSpikes(state, dt);
  collectDrops(state);
  updateWeather(state, dt);
  stepCampfireSmoke(state, dt);
  stepParticles(state, dt);
  // Camera follows the player, clamped to the world.
  state.camera.x = Math.max(0, Math.min(WORLD.width - 1280, state.player.x - 640));
  state.camera.y = Math.max(0, Math.min(WORLD.height - 720, state.player.y - 360));
}
