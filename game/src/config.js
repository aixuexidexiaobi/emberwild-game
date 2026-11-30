// Emberwild configuration: every tunable number lives here so the rest of the
// game can stay small and readable.

export const TILE = 20; // pixels per tile
export const WORLD_W = 48; // tiles across
export const WORLD_H = 36; // tiles down
export const VIEW_W = WORLD_W * TILE; // 960
export const VIEW_H = WORLD_H * TILE; // 720

// A full day lasts this long in real seconds.
export const DAY_SECONDS = 90;

// Phases of a day, as fractions of the day [0, 1).
export const PHASES = {
  day: [0, 0.55],
  dusk: [0.55, 0.7],
  night: [0.7, 0.95],
  dawn: [0.95, 1],
};

// Tile kinds.
export const T = { GRASS: 0, DIRT: 1, WATER: 2 };

// Player numbers.
export const PLAYER = {
  radius: 8,
  speed: 150, // px per second
  maxHp: 100,
  maxHunger: 100,
  interactRange: 30,
  attackRange: 34,
  attackCooldown: 0.45,
  attackDamage: 12, // with the stone axe this doubles
};

// Hunger drains completely over this many seconds; at zero hunger the
// player loses health.
export const HUNGER_SECONDS = 180;
export const STARVE_DPS = 2;

// Harvesting.
export const TREE_HP = 3;
export const ROCK_HP = 3;
export const AXE_HITS = 2; // hits with a stone axe
export const WOOD_PER_TREE = 3;
export const STONE_PER_ROCK = 3;
export const BERRIES_PER_BUSH = 3;

// Building and crafting costs.
export const COST = {
  fireWood: 5,
  wallWood: 3,
  axeWood: 2,
  axeStone: 2,
};
export const WALL_HP = 20;
export const FIRE_FUEL_SECONDS = 120;
export const FIRE_LIGHT_RADIUS = 110; // px wolves keep clear of (day 4+ wolves: 70)
export const FIRE_LIGHT_RADIUS_BOLD = 70;
export const FUEL_PER_WOOD = 30;

// Food.
export const BERRY_HUNGER = 12;
export const COOKED_HUNGER = 35;
export const COOKED_HEAL = 8;

// Creatures.
export const RABBIT = { radius: 6, speed: 90, fleeRadius: 90 };
export const WOLF = {
  radius: 9,
  speed: 62, // + 6 per day, capped
  maxSpeed: 110,
  biteDamage: 8,
  biteCooldown: 1.0,
  chewDps: 2,
  // Wolves spawn at night: this many on night one, plus one per later day.
  basePack: 2,
  maxPack: 8,
};

// How far the camera... the whole valley fits on screen, so there is no camera.
export const SEED_DEFAULT = 20261130;
