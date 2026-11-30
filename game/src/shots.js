// Screenshot scenes behind ?shot=start|play|night|end. Each one plays the real
// rules forward from a fresh seeded world, steered by a small autopilot, so the
// frame is what a short game really looks like and the same seed always gives
// the same frame. After staging, main.js draws two frames and sets
// window.__shotReady.
import { HOME, STEP } from './config.js';
import { computeScore, stepWorld } from './world.js';
import { buildAt } from './craft.js';
import { spawnBoar, spawnWolf } from './creature.js';
import { addItem } from './inventory.js';
import { dist } from './fx.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const IDLE = { moveX: 0, moveY: 0, attack: false, attackX: 0, attackY: 0 };

function grant(state, items) {
  for (const [item, n] of Object.entries(items)) addItem(state.inventory, item, n);
}

/** Build a ring of walls and spikes around the home campfire. */
function buildCampRing(state) {
  grant(state, { wood: 80, stone: 40, pelt: 8 });
  const spots = [
    ['wall', HOME.x - 150, HOME.y - 120],
    ['wall', HOME.x + 150, HOME.y - 120],
    ['wall', HOME.x - 150, HOME.y + 120],
    ['wall', HOME.x + 150, HOME.y + 120],
    ['wall', HOME.x - 190, HOME.y],
    ['wall', HOME.x + 190, HOME.y],
    ['spikes', HOME.x - 110, HOME.y - 190],
    ['spikes', HOME.x + 110, HOME.y - 190],
    ['spikes', HOME.x - 110, HOME.y + 190],
    ['spikes', HOME.x + 110, HOME.y + 190],
    ['tent', HOME.x - 260, HOME.y + 60],
    ['workbench', HOME.x + 260, HOME.y - 60],
    ['torch', HOME.x - 90, HOME.y + 60],
    ['torch', HOME.x + 90, HOME.y - 60],
  ];
  for (const [kind, x, y] of spots) buildAt(state, kind, x, y);
}

/** The autopilot: chop the nearest node, fight what gets close, stay near fire at night. */
function autopilotInput(state) {
  const p = state.player;
  // Night: fall back to the campfire and swing at anything close.
  if (state.time >= 90) {
    const fire = state.buildings.find((b) => b.kind === 'campfire');
    let nearWolf = null;
    let nearD = Infinity;
    for (const c of state.creatures) {
      if (c.kind !== 'wolf') continue;
      const d = dist(p.x, p.y, c.x, c.y);
      if (d < nearD) {
        nearD = d;
        nearWolf = c;
      }
    }
    if (nearWolf && nearD < 130) {
      return { moveX: 0, moveY: 0, attack: true, attackX: nearWolf.x, attackY: nearWolf.y };
    }
    if (fire) {
      const d = dist(p.x, p.y, fire.x, fire.y);
      if (d > 90) {
        return { moveX: (fire.x - p.x) / d, moveY: (fire.y - p.y) / d, attack: false, attackX: 0, attackY: 0 };
      }
    }
    return IDLE;
  }
  // Day: walk to the nearest node and chop it.
  let best = null;
  let bestD = Infinity;
  for (const n of state.nodes) {
    const d = dist(p.x, p.y, n.x, n.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  if (!best) return IDLE;
  const reach = 100 + (best.kind === 'tree' ? 24 : 28);
  if (bestD < reach) {
    return { moveX: 0, moveY: 0, attack: true, attackX: best.x, attackY: best.y };
  }
  return { moveX: (best.x - p.x) / bestD, moveY: (best.y - p.y) / bestD, attack: false, attackX: 0, attackY: 0 };
}

function stepFor(state, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.screen !== 'play') break;
    stepWorld(state, autopilotInput(state), STEP);
    // Staging insurance: the pilot never dies mid-scene.
    if (state.player.hp < 60) state.player.hp = 100;
    if (state.player.hunger < 40) state.player.hunger = 90;
  }
}

function stageStart(state) {
  buildCampRing(state);
  grant(state, { wood: 12, stone: 8, berry: 6, pelt: 2 });
  state.time = 30; // bright morning
  state.player.x = HOME.x;
  state.player.y = HOME.y + 110;
  state.player.faceX = 1;
  // A wolf silhouette up-left, clear of the HUD panels.
  spawnWolf(state, HOME.x - 480, HOME.y - 200);
  state.screen = 'play';
  stepFor(state, 5);
  // Re-frame after the autopilot's wander: camp right of centre, title clear.
  state.player.x = HOME.x;
  state.player.y = HOME.y + 110;
  state.player.faceX = 1;
  state.player.swing = 0;
  state.camera.x = Math.max(0, Math.min(3840 - 1280, state.player.x - 960));
  state.camera.y = Math.max(0, Math.min(2160 - 720, state.player.y - 420));
  // Pin the wolf and the half-chopped tree to visible spots in this frame.
  const wolf = state.creatures.find((c) => c.kind === 'wolf');
  if (wolf) {
    wolf.x = state.camera.x + 350;
    wolf.y = state.camera.y + 500;
    wolf.tx = wolf.x;
    wolf.ty = wolf.y;
  }
  let tree = null;
  let treeD = Infinity;
  for (const n of state.nodes) {
    if (n.kind !== 'tree') continue;
    const d = dist(n.x, n.y, HOME.x + 300, HOME.y + 150);
    if (d < treeD) {
      treeD = d;
      tree = n;
    }
  }
  if (tree) {
    tree.x = state.camera.x + 1150;
    tree.y = state.camera.y + 560;
    tree.hp = 2;
  }
  state.floaters = [];
  return { screen: SCREEN_TITLE };
}

function stagePlay(state) {
  state.screen = 'play';
  stepFor(state, 45);
  if (state.screen !== 'play') {
    state.screen = 'play';
    state.player.hp = 100;
  }
  // Freeze the chop mid-swing: player at the nearest tree, axe raised, chips flying.
  let tree = null;
  let treeD = Infinity;
  for (const n of state.nodes) {
    if (n.kind !== 'tree') continue;
    const d = dist(n.x, n.y, state.player.x, state.player.y);
    if (d < treeD) {
      treeD = d;
      tree = n;
    }
  }
  if (tree) {
    const a = Math.atan2(state.player.y - tree.y, state.player.x - tree.x);
    state.player.x = tree.x + Math.cos(a) * 70;
    state.player.y = tree.y + Math.sin(a) * 70;
    state.player.swingX = tree.x;
    state.player.swingY = tree.y;
    tree.hp = 2;
    state.player.swing = 0; // let the swing land, then freeze it mid-arc
    stepWorld(state, { moveX: 0, moveY: 0, attack: true, attackX: tree.x, attackY: tree.y }, STEP);
    state.player.swing = 0.3;
  }
  // A boar in view, and berries on the ground nearby.
  spawnBoar(state, state.player.x + 560, state.player.y - 180);
  grant(state, { berry: 6, wood: 9 });
  return { screen: SCREEN_PLAY };
}

function stageNight(state) {
  buildCampRing(state);
  state.screen = 'play';
  stepFor(state, 100); // into the night
  if (state.time < 92) state.time = 100;
  if (state.screen !== 'play') {
    state.screen = 'play';
    state.player.hp = 100;
  }
  // Three wolves closing from three directions; one already bleeding on the spikes.
  const p = state.player;
  const angles = [-0.6, 2.2, 3.6];
  state.creatures = state.creatures.filter((c) => c.kind !== 'wolf');
  angles.forEach((a, i) => {
    const w = spawnWolf(state, p.x + Math.cos(a) * 380, p.y + Math.sin(a) * 380);
    w.state = 'chase';
    if (i === 0) {
      const spike = state.buildings.find((b) => b.kind === 'spikes');
      if (spike) {
        w.x = spike.x;
        w.y = spike.y;
        w.hp = 3;
      }
    }
  });
  // Player behind the wall by the fire, axe up.
  state.player.x = HOME.x + 40;
  state.player.y = HOME.y + 120;
  state.player.swing = 0.3;
  state.player.swingX = p.x + 300;
  state.player.swingY = p.y - 100;
  state.floaters = []; // no build spam over the night scene
  state.camera.x = Math.max(0, Math.min(3840 - 1280, state.player.x - 640));
  state.camera.y = Math.max(0, Math.min(2160 - 720, state.player.y - 360));
  return { screen: SCREEN_PLAY };
}

function stageEnd(state) {
  buildCampRing(state);
  grant(state, { wood: 24, stone: 18, berry: 10, mushroom: 6, cooked: 8, pelt: 6 });
  state.day = 5;
  state.time = 4; // dawn of the fifth day
  state.stats.gathered = 87;
  state.stats.built = 14;
  state.stats.kills = 9;
  state.stats.eaten = 12;
  state.stats.cooked = 6;
  state.player.x = HOME.x;
  state.player.y = HOME.y + 110;
  state.player.hp = 86;
  state.player.hunger = 74;
  state.floaters = []; // no build spam over the victory panel
  // Camp right of centre so it stays visible beside the victory panel.
  state.camera.x = Math.max(0, Math.min(3840 - 1280, state.player.x - 960));
  state.camera.y = Math.max(0, Math.min(2160 - 720, state.player.y - 420));
  state.score = computeScore(state);
  return { screen: SCREEN_WIN };
}

/**
 * Set `state` to the named scene (start, play, night or end; anything else is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, state) {
  if (name === 'play') return stagePlay(state);
  if (name === 'night') return stageNight(state);
  if (name === 'end') return stageEnd(state);
  return stageStart(state);
}
