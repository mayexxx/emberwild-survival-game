// Emberwild boot + main loop: fixed 1/60 s steps, title / play / pause / over /
// win screens, and the ?shot= staging hook that screenshots use.
import { STEP, VIEW } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { createInput } from './input.js';
import { renderFrame, SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';
import { buildAt, buildSpotOk, cookAllMeat, eatFood, sleepAtTent, upgradeArmor, upgradeAxe, BUILD_ORDER } from './craft.js';
import { BUILDING_NAMES } from './config.js';
import { HOTBAR_SLOTS, FOOD_SLOTS } from './inventory.js';
import { showMessage } from './fx.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;

const audio = createAudio();
const input = createInput(canvas);
input.attach();

let state = createWorld(seed);
state.audio = audio;
state.camera.x = Math.max(0, Math.min(3840 - VIEW.width, state.player.x - VIEW.width / 2));
state.camera.y = Math.max(0, Math.min(2160 - VIEW.height, state.player.y - VIEW.height / 2));

if (shotName) {
  const staged = stageShot(shotName, state);
  state.screen = staged.screen;
  state.audio = null; // screenshots stay silent
  renderFrame(ctx, state, input.mouse);
}

function restart() {
  const nextSeed = (Math.random() * 1e9) | 0;
  state = createWorld(nextSeed);
  state.audio = audio;
  state.screen = SCREEN_PLAY;
  audio.ensure();
}

function startGame() {
  audio.ensure();
  audio.startCrackle();
  state.screen = SCREEN_PLAY;
  showMessage(state, '第 1 天：白天采集，夜晚守营', 4);
}

function selectedFood() {
  const key = HOTBAR_SLOTS[state.selectedSlot];
  return FOOD_SLOTS.includes(key) ? key : null;
}

function eatSelected() {
  const food = selectedFood();
  if (!food) {
    showMessage(state, '选中的不是食物：先按数字键选浆果 / 蘑菇 / 肉', 2);
    return;
  }
  const err = eatFood(state, food);
  if (err) showMessage(state, err, 2);
}

function interact() {
  const cooked = cookAllMeat(state);
  if (cooked > 0) return;
  const err = sleepAtTent(state);
  if (err) showMessage(state, err, 2);
}

function tryPlaceBuilding(wx, wy) {
  const kind = state.buildSelected;
  const problem = buildSpotOk(state, kind, wx, wy);
  if (problem) {
    showMessage(state, problem, 2);
    return;
  }
  const built = buildAt(state, kind, wx, wy);
  if (!built) showMessage(state, '材料不够', 2);
}

function handleClick(click) {
  const { x, y } = click;
  if (state.screen === SCREEN_TITLE) {
    if (x >= 520 && x <= 760 && y >= 410 && y <= 468) startGame();
    return;
  }
  if (state.screen === SCREEN_OVER || state.screen === SCREEN_WIN) return;
  if (state.screen === SCREEN_PAUSE) return;
  if (state.buildMenu) {
    // Clicks on the build panel pick a recipe; clicks on the world place it.
    if (x >= VIEW.width - 314 && x <= VIEW.width - 14 && y >= 150 && y <= 150 + 34 + BUILD_ORDER.length * 34) {
      const row = Math.floor((y - 184) / 34);
      if (row >= 0 && row < BUILD_ORDER.length) state.buildSelected = BUILD_ORDER[row];
      return;
    }
    tryPlaceBuilding(x + state.camera.x, y + state.camera.y);
    return;
  }
}

function handleKeys() {
  const pressed = input.pressed;
  if (pressed.has('KeyM')) {
    audio.setMuted(!audio.isMuted());
    state.muted = audio.isMuted();
  }
  if (state.screen === SCREEN_TITLE) {
    if (pressed.has('Enter') || pressed.has('Space')) startGame();
  } else if (state.screen === SCREEN_PLAY) {
    if (pressed.has('KeyP') || pressed.has('Escape')) {
      if (state.buildMenu) state.buildMenu = false;
      else if (state.inventoryOpen) state.inventoryOpen = false;
      else state.screen = SCREEN_PAUSE;
    }
    if (pressed.has('KeyB')) state.buildMenu = !state.buildMenu;
    if (pressed.has('Tab')) state.inventoryOpen = !state.inventoryOpen;
    if (pressed.has('KeyF')) eatSelected();
    if (pressed.has('KeyE')) interact();
    if (pressed.has('KeyU')) {
      const err = upgradeAxe(state);
      if (err) showMessage(state, err, 2);
    }
    if (pressed.has('KeyI')) {
      const err = upgradeArmor(state);
      if (err) showMessage(state, err, 2);
    }
    for (let i = 0; i < 8; i += 1) {
      if (pressed.has(`Digit${i + 1}`)) {
        if (state.buildMenu && i < BUILD_ORDER.length) state.buildSelected = BUILD_ORDER[i];
        else state.selectedSlot = i;
      }
    }
  } else if (state.screen === SCREEN_PAUSE) {
    if (pressed.has('KeyP') || pressed.has('Escape')) state.screen = SCREEN_PLAY;
    if (pressed.has('KeyR')) restart();
  } else if (state.screen === SCREEN_OVER || state.screen === SCREEN_WIN) {
    if (pressed.has('KeyR')) restart();
  }
  pressed.clear();
}

function frameInput() {
  const move = input.moveVector();
  const attack = input.mouse.down && !state.buildMenu && state.screen === SCREEN_PLAY;
  return {
    moveX: move.x,
    moveY: move.y,
    attack,
    attackX: input.mouse.x + state.camera.x,
    attackY: input.mouse.y + state.camera.y,
  };
}

let last = performance.now();
let acc = 0;
let frames = 0;

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const click = input.takeClick();
  if (click) handleClick(click);
  handleKeys();
  if (shotName) {
    // Screenshot mode: the staged frame is frozen exactly as stageShot built
    // it, so particles, floaters and the swing pose survive to the shutter.
  } else if (state.screen === SCREEN_PLAY) {
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      stepWorld(state, frameInput(), STEP);
      acc -= STEP;
      steps += 1;
      if (state.screen !== SCREEN_PLAY) break;
    }
    if (steps === 5) acc = 0;
    if (state.screen === SCREEN_WIN) audio.win();
  } else if (state.screen === SCREEN_TITLE) {
    state.elapsed += dt;
  }
  renderFrame(ctx, state, input.mouse);
  frames += 1;
  if (shotName && frames === 2) window.__shotReady = true;
}

requestAnimationFrame(loop);
