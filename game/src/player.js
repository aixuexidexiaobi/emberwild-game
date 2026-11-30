// The player: walking, harvesting, fighting, cooking, eating and building.
// Every action is a small function main.js can call from a key press or from
// a scripted demo run.

import {
  TILE,
  PLAYER,
  COST,
  WALL_HP,
  FIRE_FUEL_SECONDS,
  FUEL_PER_WOOD,
  BERRY_HUNGER,
  COOKED_HUNGER,
  COOKED_HEAL,
  WOOD_PER_TREE,
  STONE_PER_ROCK,
  BERRIES_PER_BUSH,
  AXE_HITS,
  TREE_HP,
  ROCK_HP,
} from './config.js';
import { blockedAt, nearestTree, nearestRock, nearestBush, nearestFire, freeTileAhead } from './world.js';

export function say(state, text) {
  state.message = text;
  state.messageAt = state.time;
}

export function movePlayer(state, dt, keys) {
  const p = state.player;
  let dx = 0;
  let dy = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
  p.moving = dx !== 0 || dy !== 0;
  if (!p.moving) return;
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  p.face = { x: dx, y: dy };
  const nx = p.x + dx * PLAYER.speed * dt;
  const ny = p.y + dy * PLAYER.speed * dt;
  if (!blockedAt(state, nx, p.y, PLAYER.radius)) p.x = nx;
  if (!blockedAt(state, p.x, ny, PLAYER.radius)) p.y = ny;
  p.x = Math.max(PLAYER.radius, Math.min(960 - PLAYER.radius, p.x));
  p.y = Math.max(PLAYER.radius, Math.min(720 - PLAYER.radius, p.y));
}

function hitsToFell(state) {
  return state.player.axe ? AXE_HITS : 3;
}

// The E key: harvest, hunt, fight, cook, or feed a fire — whichever target
// is nearest and in reach.
export function interact(state) {
  const p = state.player;
  const now = state.elapsed;
  if (now - p.attackAt < PLAYER.attackCooldown) return;
  p.attackAt = now;

  // Wolves first: self-defence beats chores.
  let best = null;
  let bestD = PLAYER.attackRange;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < bestD) {
      best = w;
      bestD = d;
    }
  }
  if (best) {
    const dmg = p.axe ? PLAYER.attackDamage * 2 : PLAYER.attackDamage;
    best.hp -= dmg;
    best.flee = 1.2;
    if (best.hp <= 0) {
      state.wolves = state.wolves.filter((w) => w !== best);
      state.kills += 1;
      say(state, 'Wolf driven off!');
    } else {
      say(state, 'You strike the wolf!');
    }
    return;
  }

  // Rabbits: a caught rabbit is raw meat.
  best = null;
  bestD = PLAYER.attackRange;
  for (const r of state.rabbits) {
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    if (d < bestD) {
      best = r;
      bestD = d;
    }
  }
  if (best) {
    state.rabbits = state.rabbits.filter((r) => r !== best);
    p.raw += 1;
    state.gathered.meat += 1;
    say(state, 'Caught a rabbit! +1 raw meat');
    return;
  }

  const tree = nearestTree(state, p.x, p.y, PLAYER.interactRange);
  if (tree) {
    // A stone axe bites twice as deep: two hits fell a three-hit pine.
    tree.hp -= Math.ceil(TREE_HP / hitsToFell(state));
    if (tree.hp <= 0) {
      state.trees = state.trees.filter((t) => t !== tree);
      p.wood += WOOD_PER_TREE;
      state.gathered.wood += WOOD_PER_TREE;
      say(state, `Chopped a pine! +${WOOD_PER_TREE} wood`);
    }
    return;
  }

  const rock = nearestRock(state, p.x, p.y, PLAYER.interactRange);
  if (rock) {
    rock.hp -= Math.ceil(ROCK_HP / hitsToFell(state));
    if (rock.hp <= 0) {
      state.rocks = state.rocks.filter((r) => r !== rock);
      p.stone += STONE_PER_ROCK;
      state.gathered.stone += STONE_PER_ROCK;
      say(state, `Mined a boulder! +${STONE_PER_ROCK} stone`);
    }
    return;
  }

  const bush = nearestBush(state, p.x, p.y, PLAYER.interactRange);
  if (bush) {
    p.berries += BERRIES_PER_BUSH;
    state.gathered.berries += BERRIES_PER_BUSH;
    bush.berries = 0;
    say(state, `Picked emberberries! +${BERRIES_PER_BUSH}`);
    return;
  }

  const fire = nearestFire(state, p.x, p.y, PLAYER.interactRange + 14);
  if (fire) {
    if (p.raw > 0) {
      p.raw -= 1;
      p.cooked += 1;
      say(state, 'Cooked rabbit meat over the fire!');
      return;
    }
    if (p.wood > 0) {
      p.wood -= 1;
      fire.fuel += FUEL_PER_WOOD;
      say(state, 'Fed the fire. It burns brighter.');
      return;
    }
    say(state, 'The fire crackles. Bring raw meat to cook, or wood to feed it.');
    return;
  }

  say(state, 'Nothing in reach. Find a pine, a boulder, a berry bush or a rabbit.');
}

export function eatFood(state) {
  const p = state.player;
  if (p.cooked > 0) {
    p.cooked -= 1;
    p.hunger = Math.min(100, p.hunger + COOKED_HUNGER);
    p.hp = Math.min(100, p.hp + COOKED_HEAL);
    say(state, 'Ate cooked meat. Warm and filling.');
    return;
  }
  if (p.berries > 0) {
    p.berries -= 1;
    p.hunger = Math.min(100, p.hunger + BERRY_HUNGER);
    say(state, 'Ate emberberries. Tart, but food.');
    return;
  }
  say(state, 'Nothing to eat. Hunt or forage first.');
}

export function buildFire(state) {
  const p = state.player;
  if (p.wood < COST.fireWood) {
    say(state, `A campfire needs ${COST.fireWood} wood.`);
    return false;
  }
  const spot = freeTileAhead(state, p.x, p.y, p.face.x, p.face.y);
  if (!spot) {
    say(state, 'No room for a fire there.');
    return false;
  }
  p.wood -= COST.fireWood;
  state.fires.push({ tx: spot.tx, ty: spot.ty, x: spot.x, y: spot.y, fuel: FIRE_FUEL_SECONDS });
  say(state, 'Campfire lit! Wolves fear its light.');
  return true;
}

export function buildWall(state) {
  const p = state.player;
  if (p.wood < COST.wallWood) {
    say(state, `A log wall needs ${COST.wallWood} wood.`);
    return false;
  }
  const spot = freeTileAhead(state, p.x, p.y, p.face.x, p.face.y);
  if (!spot) {
    say(state, 'No room for a wall there.');
    return false;
  }
  p.wood -= COST.wallWood;
  state.walls.push({ tx: spot.tx, ty: spot.ty, x: spot.x, y: spot.y, hp: WALL_HP });
  say(state, 'Log wall raised.');
  return true;
}

export function craftAxe(state) {
  const p = state.player;
  if (p.axe) {
    say(state, 'You already carry a stone axe.');
    return false;
  }
  if (p.wood < COST.axeWood || p.stone < COST.axeStone) {
    say(state, `A stone axe needs ${COST.axeWood} wood and ${COST.axeStone} stone.`);
    return false;
  }
  p.wood -= COST.axeWood;
  p.stone -= COST.axeStone;
  p.axe = true;
  say(state, 'Stone axe crafted! Trees and boulders fall in two hits.');
  return true;
}

// Hunger and fire fuel drain every tick.
export function tickNeeds(state, dt) {
  const p = state.player;
  p.hunger = Math.max(0, p.hunger - (dt / 180) * 100);
  if (p.hunger <= 0) {
    p.hp -= 2 * dt;
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
    }
  }
  for (const f of state.fires) f.fuel = Math.max(0, f.fuel - dt);
}
