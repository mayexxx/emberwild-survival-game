// Gathering: chopping trees, mining rock, picking berries and mushrooms, and
// picking up what falls. A node has hit points; every hit shows a number and
// throws chips, and a depleted node pays out its drops.
import {
  BOAR_DROP,
  HOME,
  NODE_COUNTS,
  NODE_DROP,
  NODE_HP,
  NODE_RADIUS,
  PLAYER,
  WOLF_DROP,
  WORLD,
} from './config.js';
import { addFloater, burstParticles, dist, showMessage } from './fx.js';
import { addItem, isPackFull } from './inventory.js';
import { randomRange } from './random.js';
import { damageCreature } from './creature.js';

function farFromHome(state, x, y, minDist) {
  return dist(x, y, HOME.x, HOME.y) > minDist;
}

function scatterOne(state, kind) {
  for (let tries = 0; tries < 40; tries += 1) {
    const x = randomRange(state.rng, 80, WORLD.width - 80);
    const y = randomRange(state.rng, 80, WORLD.height - 80);
    if (!farFromHome(state, x, y, 220)) continue;
    let clash = false;
    for (const n of state.nodes) {
      if (dist(x, y, n.x, n.y) < 90) {
        clash = true;
        break;
      }
    }
    if (clash) continue;
    return { id: `${kind}-${state.nodes.length}-${tries}`, kind, x, y, hp: NODE_HP[kind], maxHp: NODE_HP[kind] };
  }
  return null;
}

export function scatterNodes(state) {
  for (const [kind, count] of Object.entries(NODE_COUNTS)) {
    for (let i = 0; i < count; i += 1) {
      const node = scatterOne(state, kind);
      if (node) state.nodes.push(node);
    }
  }
}

/** Each dawn, top the world back up toward its node counts. */
export function respawnNodesAtDawn(state) {
  for (const [kind, count] of Object.entries(NODE_COUNTS)) {
    const have = state.nodes.filter((n) => n.kind === kind).length;
    for (let i = have; i < count; i += 1) {
      const node = scatterOne(state, kind);
      if (node) state.nodes.push(node);
    }
  }
}

function dropLoot(state, x, y, loot) {
  for (const [item, n] of Object.entries(loot)) {
    state.drops.push({
      kind: item,
      x: x + randomRange(state.rng, -18, 18),
      y: y + randomRange(state.rng, -18, 18),
      amount: n,
      ttl: 90,
    });
  }
}

/** The axe swing: nearest node or creature within reach toward the clicked point. */
export function playerAttack(state, wx, wy) {
  const p = state.player;
  const damage = p.axeLevel >= 2 ? PLAYER.flintAxeDamage : PLAYER.axeDamage;
  // Creatures first: a wolf in range is more urgent than a tree.
  let bestCreature = null;
  let bestCreatureD = Infinity;
  for (const c of state.creatures) {
    const d = dist(p.x, p.y, c.x, c.y);
    if (d < PLAYER.reach + 26 && d < bestCreatureD) {
      bestCreature = c;
      bestCreatureD = d;
    }
  }
  if (bestCreature) {
    damageCreature(state, bestCreature, damage, p.x, p.y);
    if (state.audio) state.audio.wolfHit();
    return 'creature';
  }
  let bestNode = null;
  let bestNodeD = Infinity;
  for (const n of state.nodes) {
    const d = dist(p.x, p.y, n.x, n.y);
    if (d < PLAYER.reach + NODE_RADIUS[n.kind] && d < bestNodeD) {
      bestNode = n;
      bestNodeD = d;
    }
  }
  if (!bestNode) {
    // A whiff still swings: dust at the axe tip.
    const a = Math.atan2(wy - p.y, wx - p.x);
    burstParticles(state, p.x + Math.cos(a) * 46, p.y + Math.sin(a) * 46, '#c9b18a', 3, 50);
    return 'miss';
  }
  bestNode.hp -= damage;
  const chipColor = bestNode.kind === 'tree' ? '#8a5a33' : bestNode.kind === 'rock' ? '#9aa0a8' : bestNode.kind === 'bush' ? '#d43d4f' : '#e8e0d0';
  burstParticles(state, bestNode.x, bestNode.y, chipColor, 7, 130);
  addFloater(state, bestNode.x, bestNode.y - 30, `-${damage}`, '#ffe9c4');
  if (state.audio) {
    if (bestNode.kind === 'tree') state.audio.chopWood();
    else state.audio.chop();
  }
  if (bestNode.hp <= 0) {
    const kind = bestNode.kind;
    state.nodes = state.nodes.filter((n) => n !== bestNode);
    dropLoot(state, bestNode.x, bestNode.y, NODE_DROP[kind]);
    addFloater(state, bestNode.x, bestNode.y - 44, kind === 'tree' ? '木材 +3' : kind === 'rock' ? '石料 +3' : kind === 'bush' ? '浆果 +3' : '蘑菇 +2', '#ffd94d');
    burstParticles(state, bestNode.x, bestNode.y, chipColor, 12, 170);
  }
  return 'node';
}

/** Walk-over pickup: drops fly into the pack while there is room. */
export function collectDrops(state) {
  const p = state.player;
  for (const d of state.drops) {
    d.ttl -= 1 / 60;
    const d0 = dist(p.x, p.y, d.x, d.y);
    if (d0 < 30) {
      if (isPackFull(state.inventory)) {
        if (state.elapsed - (state.packFullWarnedAt || -99) > 5) {
          state.packFullWarnedAt = state.elapsed;
          showMessage(state, '背包满了！回营地造箱子或吃掉食物', 3);
        }
        continue;
      }
      const added = addItem(state.inventory, d.kind, d.amount);
      if (added > 0) {
        state.stats.gathered += added;
        addFloater(state, p.x, p.y - 30, `+${added} ${d.kind}`, '#8aff9a');
        if (state.audio) state.audio.pickup();
      }
      d.taken = true;
    }
  }
  state.drops = state.drops.filter((d) => !d.taken && d.ttl > 0);
}

/** Loot for a slain creature, by kind. */
export function creatureLoot(kind) {
  return kind === 'boar' ? BOAR_DROP : WOLF_DROP;
}
