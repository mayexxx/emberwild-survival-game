// Crafting and building: campfire, walls, spikes, tent, workbench, torches, plus
// cooking, the flint-axe upgrade, hide armour and sleeping through the night.
import {
  BUILDING_HP,
  BUILDING_RADIUS,
  BUILD_RADIUS_FROM_HOME,
  FOOD_VALUE,
  HOME,
  RAW_MEAT_SICK_CHANCE,
  RAW_MEAT_SICK_DAMAGE,
  RECIPES,
  UPGRADE_ARMOR_COST,
  UPGRADE_AXE_COST,
} from './config.js';
import { addFloater, burstParticles, dist, nearestBuilding, nearestCampfire, showMessage } from './fx.js';
import { hasItems, payCost, removeItem } from './inventory.js';

export const BUILD_ORDER = ['campfire', 'wall', 'spikes', 'tent', 'workbench', 'torch'];

export function recipeText(kind) {
  return Object.entries(RECIPES[kind])
    .map(([item, n]) => `${item === 'wood' ? '木材' : item === 'stone' ? '石料' : '皮毛'} ${n}`)
    .join(' + ');
}

export function canAfford(state, kind) {
  return hasItems(state.inventory, RECIPES[kind]);
}

/** Is this spot buildable: near camp, clear of other solids? */
export function buildSpotOk(state, kind, x, y) {
  if (dist(x, y, HOME.x, HOME.y) > BUILD_RADIUS_FROM_HOME) return '离营地太远了';
  for (const b of state.buildings) {
    if (dist(x, y, b.x, b.y) < (BUILDING_RADIUS[b.kind] || 30) + (BUILDING_RADIUS[kind] || 30) + 6) return '这里太挤了';
  }
  for (const n of state.nodes) {
    if (dist(x, y, n.x, n.y) < 60) return '这里有资源挡着';
  }
  const p = state.player;
  if (dist(x, y, p.x, p.y) < 60) return '离自己太近了';
  return null;
}

/** Pay the recipe and raise the building. Returns the building or null. */
export function buildAt(state, kind, x, y) {
  if (!canAfford(state, kind)) return null;
  const problem = buildSpotOk(state, kind, x, y);
  if (problem) return null;
  payCost(state.inventory, RECIPES[kind]);
  const building = { kind, x, y, hp: BUILDING_HP[kind], lit: kind === 'campfire' || kind === 'torch' };
  state.buildings.push(building);
  state.stats.built += 1;
  burstParticles(state, x, y, '#d8b98a', 10, 120);
  addFloater(state, x, y - 30, '建造完成!', '#ffd94d');
  if (state.audio) state.audio.build();
  return building;
}

/** Cook every raw meat in the pack at a lit campfire. */
export function cookAllMeat(state) {
  const { fire, distance } = nearestCampfire(state, state.player.x, state.player.y);
  if (!fire || distance > 150) return 0;
  const n = removeItem(state.inventory, 'meat', 99);
  if (n <= 0) return 0;
  state.inventory.cooked = (state.inventory.cooked || 0) + n;
  state.stats.cooked += n;
  addFloater(state, state.player.x, state.player.y - 30, `烤肉 +${n}`, '#ffb347');
  if (state.audio) state.audio.cook();
  return n;
}

/** Flint axe at the workbench: chops twice as hard. */
export function upgradeAxe(state) {
  const { building, distance } = nearestBuilding(state, 'workbench', state.player.x, state.player.y);
  if (!building || distance > 160) return '要站在工作台旁边';
  if (state.player.axeLevel >= 2) return '已经是燧石斧了';
  if (!hasItems(state.inventory, UPGRADE_AXE_COST)) return '材料不够：石料 4 + 木材 2';
  payCost(state.inventory, UPGRADE_AXE_COST);
  state.player.axeLevel = 2;
  addFloater(state, state.player.x, state.player.y - 30, '燧石斧!', '#ffd94d');
  if (state.audio) state.audio.build();
  return null;
}

/** Hide armour at the workbench: each level cuts incoming damage by 12%. */
export function upgradeArmor(state) {
  const { building, distance } = nearestBuilding(state, 'workbench', state.player.x, state.player.y);
  if (!building || distance > 160) return '要站在工作台旁边';
  if (state.player.armor >= 3) return '皮甲已经满级了';
  if (!hasItems(state.inventory, UPGRADE_ARMOR_COST)) return '材料不够：皮毛 4';
  payCost(state.inventory, UPGRADE_ARMOR_COST);
  state.player.armor += 1;
  addFloater(state, state.player.x, state.player.y - 30, `皮甲 +${state.player.armor}`, '#ffd94d');
  if (state.audio) state.audio.build();
  return null;
}

/** Eat one serving. Raw meat fills half as well and can make you sick. */
export function eatFood(state, item) {
  if ((state.inventory[item] || 0) <= 0) return '没有这个';
  removeItem(state.inventory, item, 1);
  const p = state.player;
  p.hunger = Math.min(p.maxHunger, p.hunger + FOOD_VALUE[item]);
  state.stats.eaten += 1;
  if (item === 'meat' && state.rng() < RAW_MEAT_SICK_CHANCE) {
    p.hp = Math.max(1, p.hp - RAW_MEAT_SICK_DAMAGE);
    addFloater(state, p.x, p.y - 30, '生肉吃坏了肚子 -5', '#ff6b6b');
  } else {
    addFloater(state, p.x, p.y - 30, `+${FOOD_VALUE[item]} 饱食`, '#8aff9a');
  }
  if (state.audio) state.audio.eat();
  return null;
}

/**
 * Sleep in the tent: skips the rest of the night, heals, costs hunger. The
 * trade-off is the moon mushrooms that only grow at night.
 */
export function sleepAtTent(state) {
  const { building, distance } = nearestBuilding(state, 'tent', state.player.x, state.player.y);
  if (!building || distance > 130) return '要站在帐篷旁边';
  if (state.time < 90) return '天还没黑，睡不着';
  state.time = 0;
  state.day += 1;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 30);
  state.player.hunger = Math.max(0, state.player.hunger - 20);
  showMessage(state, `一觉到天亮：第 ${state.day} 天`, 3);
  return null;
}
