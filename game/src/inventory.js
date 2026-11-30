// Backpack + hotbar. Counts live on state.inventory; the hotbar is eight slots the
// player flips with the number keys. A full pack stops gathering cold.
export const ITEM_CAP = 60; // total items the pack holds
export const HOTBAR_SLOTS = ['axe', 'berry', 'mushroom', 'meat', 'cooked', 'torch', 'wood', 'stone'];
export const SLOT_NAMES = {
  axe: '斧头',
  berry: '浆果',
  mushroom: '蘑菇',
  meat: '生肉',
  cooked: '烤肉',
  torch: '火把',
  wood: '木材',
  stone: '石料',
};
export const FOOD_SLOTS = ['berry', 'mushroom', 'meat', 'cooked'];

export function emptyInventory() {
  return { wood: 0, stone: 0, berry: 0, mushroom: 0, meat: 0, cooked: 0, pelt: 0, torch: 0 };
}

export function totalItems(inventory) {
  return Object.values(inventory).reduce((sum, n) => sum + n, 0);
}

export function isPackFull(inventory) {
  return totalItems(inventory) >= ITEM_CAP;
}

/** Add up to n of an item; returns how many actually went in (0 when full). */
export function addItem(inventory, item, n) {
  const room = ITEM_CAP - totalItems(inventory);
  const added = Math.max(0, Math.min(room, n));
  if (added > 0) inventory[item] = (inventory[item] || 0) + added;
  return added;
}

export function removeItem(inventory, item, n) {
  const have = inventory[item] || 0;
  const removed = Math.min(have, n);
  inventory[item] = have - removed;
  return removed;
}

export function hasItems(inventory, cost) {
  return Object.entries(cost).every(([item, n]) => (inventory[item] || 0) >= n);
}

export function payCost(inventory, cost) {
  if (!hasItems(inventory, cost)) return false;
  for (const [item, n] of Object.entries(cost)) removeItem(inventory, item, n);
  return true;
}
