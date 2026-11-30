// Creatures: grey wolves that hunt in packs at night, and the bramble boar that
// charges by day. Patrol, chase, flee: the whole AI fits in this file.
import { BOAR, BOAR_DROP, BUILDING_RADIUS, WOLF, WOLF_DROP, WORLD } from './config.js';
import { addFloater, burstParticles, dist, hurtPlayer } from './fx.js';
import { isNight } from './daynight.js';
import { randomAngle, randomRange } from './random.js';
import { wolfSightMultiplier } from './weather.js';

function farSpawnPoint(state, nearX, nearY, minDist) {
  for (let tries = 0; tries < 20; tries += 1) {
    const a = randomAngle(state.rng);
    const d = minDist + state.rng() * 260;
    const x = nearX + Math.cos(a) * d;
    const y = nearY + Math.sin(a) * d;
    if (x > 60 && x < WORLD.width - 60 && y > 60 && y < WORLD.height - 60) return { x, y };
  }
  return { x: Math.max(60, nearX - minDist), y: Math.max(60, nearY - minDist) };
}

export function spawnWolf(state, x, y) {
  const wolf = {
    kind: 'wolf',
    x,
    y,
    hp: WOLF.hp,
    maxHp: WOLF.hp,
    state: 'patrol',
    tx: x,
    ty: y,
    retarget: 0,
    attackCd: 0,
    wander: 0,
  };
  state.creatures.push(wolf);
  return wolf;
}

export function spawnBoar(state, x, y) {
  const p = x === undefined ? farSpawnPoint(state, state.player.x, state.player.y, 500) : { x, y };
  const boar = {
    kind: 'boar',
    x: p.x,
    y: p.y,
    hp: BOAR.hp,
    maxHp: BOAR.hp,
    state: 'patrol',
    tx: p.x,
    ty: p.y,
    retarget: 0,
    attackCd: 0,
    chargeWindup: 0,
    chargeX: 0,
    chargeY: 0,
  };
  state.creatures.push(boar);
  return boar;
}

/** A night pack: 2-3 wolves closing in from the dark, off screen. */
export function spawnWolfPack(state, count) {
  const p = state.player;
  for (let i = 0; i < count; i += 1) {
    const spot = farSpawnPoint(state, p.x, p.y, 700);
    spawnWolf(state, spot.x, spot.y);
  }
  if (state.audio) state.audio.howl();
}

/** The axe (or a spike) lands on a creature. */
export function damageCreature(state, creature, damage, fromX, fromY) {
  creature.hp -= damage;
  creature.state = 'chase';
  addFloater(state, creature.x, creature.y - 28, `-${damage}`, '#ffd94d');
  burstParticles(state, creature.x, creature.y, '#d43d4f', 6, 110);
  const away = Math.atan2(creature.y - fromY, creature.x - fromX);
  creature.x += Math.cos(away) * 14;
  creature.y += Math.sin(away) * 14;
  if (creature.hp <= 0 && !creature.dead) {
    creature.dead = true;
    state.stats.kills += 1;
    addFloater(state, creature.x, creature.y - 40, creature.kind === 'boar' ? '野猪倒下了!' : '灰狼倒下了!', '#ffd94d');
    burstParticles(state, creature.x, creature.y, '#d43d4f', 14, 160);
    const loot = creature.kind === 'boar' ? BOAR_DROP : WOLF_DROP;
    for (const [item, n] of Object.entries(loot)) {
      state.drops.push({
        kind: item,
        x: creature.x + randomRange(state.rng, -16, 16),
        y: creature.y + randomRange(state.rng, -16, 16),
        amount: n,
        ttl: 90,
      });
    }
  }
}

function blockedByWall(state, x, y, r) {
  for (const b of state.buildings) {
    if (b.kind === 'spikes') continue;
    const rr = (BUILDING_RADIUS[b.kind] || 30) + r;
    if (dist(x, y, b.x, b.y) < rr) return true;
  }
  return false;
}

/** Move toward a target, sliding along walls instead of sticking to them. */
function moveCreature(state, c, tx, ty, speed, dt) {
  const dx = tx - c.x;
  const dy = ty - c.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  const stepX = (dx / d) * speed * dt;
  const stepY = (dy / d) * speed * dt;
  if (!blockedByWall(state, c.x + stepX, c.y, 16)) c.x += stepX;
  if (!blockedByWall(state, c.x, c.y + stepY, 16)) c.y += stepY;
  c.x = Math.max(30, Math.min(WORLD.width - 30, c.x));
  c.y = Math.max(30, Math.min(WORLD.height - 30, c.y));
}

function updateWolf(state, wolf, dt) {
  const p = state.player;
  const d = dist(wolf.x, wolf.y, p.x, p.y);
  const sight = WOLF.sight * wolfSightMultiplier(state) * (isNight(state.time) ? 1.15 : 1);
  if (wolf.attackCd > 0) wolf.attackCd -= dt;
  if (wolf.hp <= WOLF.fleeBelowHp) wolf.state = 'flee';
  else if (d < sight) wolf.state = 'chase';
  else if (wolf.state === 'chase' && d > sight * 1.4) wolf.state = 'patrol';

  if (wolf.state === 'flee') {
    const a = Math.atan2(wolf.y - p.y, wolf.x - p.x);
    moveCreature(state, wolf, wolf.x + Math.cos(a) * 100, wolf.y + Math.sin(a) * 100, WOLF.speedDay, dt);
    return;
  }
  if (wolf.state === 'chase') {
    const speed = isNight(state.time) ? WOLF.speedNight : WOLF.speedDay;
    moveCreature(state, wolf, p.x, p.y, speed, dt);
    if (d < WOLF.attackRange && wolf.attackCd <= 0) {
      wolf.attackCd = WOLF.attackCooldown;
      hurtPlayer(state, WOLF.damage);
    }
    return;
  }
  // Patrol: wander to a nearby point, then pick another.
  wolf.retarget -= dt;
  if (wolf.retarget <= 0) {
    wolf.retarget = 2 + state.rng() * 3;
    const a = randomAngle(state.rng);
    wolf.tx = wolf.x + Math.cos(a) * 180;
    wolf.ty = wolf.y + Math.sin(a) * 180;
  }
  moveCreature(state, wolf, wolf.tx, wolf.ty, WOLF.speedDay * 0.45, dt);
}

function updateBoar(state, boar, dt) {
  const p = state.player;
  const d = dist(boar.x, boar.y, p.x, p.y);
  if (boar.attackCd > 0) boar.attackCd -= dt;
  if (boar.state === 'charge') {
    moveCreature(state, boar, boar.chargeX, boar.chargeY, BOAR.chargeSpeed, dt);
    if (dist(boar.x, boar.y, boar.chargeX, boar.chargeY) < 30 || d < BOAR.attackRange) {
      boar.state = 'patrol';
      boar.retarget = 0;
      if (d < BOAR.attackRange && boar.attackCd <= 0) {
        boar.attackCd = BOAR.attackCooldown;
        hurtPlayer(state, BOAR.damage);
      }
    }
    return;
  }
  if (boar.chargeWindup > 0) {
    boar.chargeWindup -= dt;
    if (boar.chargeWindup <= 0) {
      boar.state = 'charge';
      boar.chargeX = p.x;
      boar.chargeY = p.y;
    }
    return;
  }
  if (d < BOAR.sight && !isNight(state.time)) {
    boar.chargeWindup = 0.55; // the pawing-the-ground telegraph before the charge
    return;
  }
  boar.retarget -= dt;
  if (boar.retarget <= 0) {
    boar.retarget = 3 + state.rng() * 4;
    const a = randomAngle(state.rng);
    boar.tx = boar.x + Math.cos(a) * 220;
    boar.ty = boar.y + Math.sin(a) * 220;
  }
  moveCreature(state, boar, boar.tx, boar.ty, BOAR.speed * 0.4, dt);
}

/** Step every creature's AI once. Dead ones are swept out here. */
export function updateCreatures(state, dt) {
  for (const c of state.creatures) {
    if (c.kind === 'wolf') updateWolf(state, c, dt);
    else updateBoar(state, c, dt);
  }
  state.creatures = state.creatures.filter((c) => !c.dead);
}
