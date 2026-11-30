// Emberwild: every tuning number and colour in one place.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 3840, height: 2160 };
export const STEP = 1 / 60;
export const DAY_LENGTH = 135; // one full day-night cycle, seconds
export const DAY_SECONDS = 90; // daylight within the cycle
export const NIGHT_SECONDS = 45;
export const DAYS_TO_WIN = 5;
export const HOME = { x: 1920, y: 1080 }; // camp centre

export const PLAYER = {
  speed: 250,
  radius: 20,
  maxHp: 100,
  maxHunger: 100,
  reach: 100, // axe reach in pixels
  swingSeconds: 0.42,
  axeDamage: 1,
  flintAxeDamage: 2,
  walkCycle: 0,
};

export const HUNGER = {
  dayPerSecond: 100 / 300, // about 5 minutes of daylight per full belly
  nightMultiplier: 1.6,
  starveHpPerSecond: 1.6,
  campfireHealPerSecond: 2,
  sleepHeal: 30,
  sleepHungerCost: 20,
};

export const WOLF = {
  hp: 6,
  speedDay: 150,
  speedNight: 185,
  damage: 8,
  sight: 430,
  attackRange: 36,
  attackCooldown: 1.1,
  fleeBelowHp: 2,
};

export const BOAR = {
  hp: 16,
  speed: 165,
  chargeSpeed: 265,
  damage: 14,
  sight: 390,
  attackRange: 42,
  attackCooldown: 1.6,
};

export const NODE_HP = { tree: 3, rock: 4, bush: 1, shroom: 1 };
export const NODE_RADIUS = { tree: 24, rock: 28, bush: 20, shroom: 14 };
// What one depleted node drops.
export const NODE_DROP = {
  tree: { wood: 3 },
  rock: { stone: 3 },
  bush: { berry: 3 },
  shroom: { mushroom: 2 },
};
export const NODE_COUNTS = { tree: 26, rock: 16, bush: 12, shroom: 8 };

export const RECIPES = {
  campfire: { wood: 5, stone: 3 },
  wall: { wood: 4 },
  spikes: { wood: 3, stone: 2 },
  tent: { wood: 8, pelt: 4 },
  workbench: { wood: 6, stone: 4 },
  torch: { wood: 2 },
};
export const BUILDING_HP = { campfire: 60, wall: 40, spikes: 30, tent: 50, workbench: 50, torch: 20 };
export const BUILDING_RADIUS = { campfire: 30, wall: 34, spikes: 28, tent: 42, workbench: 32, torch: 12 };
export const BUILDING_NAMES = {
  campfire: '篝火',
  wall: '木墙',
  spikes: '尖刺陷阱',
  tent: '帐篷',
  workbench: '工作台',
  torch: '火把',
};
export const BUILD_RADIUS_FROM_HOME = 1300; // buildings stay near camp
export const UPGRADE_AXE_COST = { stone: 4, wood: 2 };
export const UPGRADE_ARMOR_COST = { pelt: 4 };
export const ARMOR_REDUCTION = 0.12; // per armor level, max 3

// Hunger restored by one serving. Raw meat is a gamble: half the food, small chance of sickness.
export const FOOD_VALUE = { berry: 15, mushroom: 12, meat: 10, cooked: 42 };
export const FOOD_NAMES = { berry: '浆果', mushroom: '蘑菇', meat: '生肉', cooked: '烤肉' };
export const RAW_MEAT_SICK_CHANCE = 0.2;
export const RAW_MEAT_SICK_DAMAGE = 5;

export const WOLF_DROP = { pelt: 1, meat: 2 };
export const BOAR_DROP = { meat: 4, pelt: 1 };
export const SPIKE_DAMAGE_PER_SECOND = 6;

export const COLORS = {
  grass: '#79a854',
  grassDark: '#6a9a48',
  grassLight: '#8abd63',
  dirt: '#a08050',
  dirtDark: '#8a6c42',
  wood: '#8a5a33',
  woodDark: '#6e4525',
  stone: '#9aa0a8',
  stoneDark: '#7c828a',
  leaf: '#4e8a3f',
  leafLight: '#67a854',
  berryRed: '#d43d4f',
  panel: 'rgba(43, 28, 16, 0.88)',
  panelBorder: '#d8b98a',
  text: '#ffe9c4',
  textDim: '#cbb287',
  hp: '#d43d4f',
  hpBack: '#4a1f24',
  hunger: '#e8912d',
  hungerBack: '#4a2f16',
  night: 'rgba(8, 12, 38, 0.78)',
  dusk: 'rgba(214, 110, 44, 0.16)',
  dawn: 'rgba(255, 190, 110, 0.12)',
  wolf: '#7a7f8c',
  wolfDark: '#5b606b',
  boar: '#6b4a2f',
  boarDark: '#54371f',
  flame: '#ff9a2d',
  flameCore: '#ffd94d',
  playerCloak: '#2f6f6a',
  playerSkin: '#e8b98a',
  playerHair: '#3a2a1e',
};
