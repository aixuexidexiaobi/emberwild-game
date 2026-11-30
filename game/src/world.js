// The valley: seeded terrain, resources and structures. Everything the game
// simulates lives in the plain state object built here.

import { TILE, WORLD_W, WORLD_H, T, TREE_HP, ROCK_HP, SEED_DEFAULT } from './config.js';
import { makeRng } from './random.js';

export function tileAt(state, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return T.WATER;
  return state.tiles[ty * WORLD_W + tx];
}

export function isWaterTile(state, tx, ty) {
  return tileAt(state, tx, ty) === T.WATER;
}

// True when a circle at pixel (x, y) with radius r overlaps a solid tile or
// a solid structure. Water blocks movement; trees and rocks block too until
// harvested; walls block everything.
export function blockedAt(state, x, y, r) {
  const x0 = Math.floor((x - r) / TILE);
  const x1 = Math.floor((x + r) / TILE);
  const y0 = Math.floor((y - r) / TILE);
  const y1 = Math.floor((y + r) / TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (isWaterTile(state, tx, ty)) return true;
    }
  }
  for (const t of state.trees) {
    if (Math.abs(t.x - x) < TILE * 0.6 && Math.abs(t.y - y) < TILE * 0.6) return true;
  }
  for (const rock of state.rocks) {
    if (Math.abs(rock.x - x) < TILE * 0.6 && Math.abs(rock.y - y) < TILE * 0.6) return true;
  }
  for (const w of state.walls) {
    if (Math.abs(w.x - x) < TILE * 0.7 && Math.abs(w.y - y) < TILE * 0.7) return true;
  }
  return false;
}

export function nearestTree(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const t of state.trees) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

export function nearestRock(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const rock of state.rocks) {
    const d = Math.hypot(rock.x - x, rock.y - y);
    if (d < bestD) {
      best = rock;
      bestD = d;
    }
  }
  return best;
}

export function nearestBush(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const b of state.bushes) {
    if (b.berries <= 0) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

export function nearestFire(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const f of state.fires) {
    if (f.fuel <= 0) continue;
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) {
      best = f;
      bestD = d;
    }
  }
  return best;
}

// A free tile centre next to (px, py) in the facing direction, or null.
export function freeTileAhead(state, px, py, fx, fy) {
  const tx = Math.floor(px / TILE) + Math.sign(fx);
  const ty = Math.floor(py / TILE) + Math.sign(fy);
  if (tx < 1 || ty < 1 || tx >= WORLD_W - 1 || ty >= WORLD_H - 1) return null;
  if (isWaterTile(state, tx, ty)) return null;
  const cx = tx * TILE + TILE / 2;
  const cy = ty * TILE + TILE / 2;
  for (const t of state.trees) if (Math.hypot(t.x - cx, t.y - cy) < TILE) return null;
  for (const rock of state.rocks) if (Math.hypot(rock.x - cx, rock.y - cy) < TILE) return null;
  for (const w of state.walls) if (w.tx === tx && w.ty === ty) return null;
  for (const f of state.fires) if (f.tx === tx && f.ty === ty) return null;
  if (Math.hypot(state.player.x - cx, state.player.y - cy) < TILE) return null;
  return { tx, ty, x: cx, y: cy };
}

function scatter(rng, count, place) {
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 40) {
    guard++;
    const tx = rng.int(2, WORLD_W - 2);
    const ty = rng.int(2, WORLD_H - 2);
    if (place(tx, ty)) placed++;
  }
}

// Build a fresh valley. `seed` decides everything, so replays agree.
export function createWorld(seed = SEED_DEFAULT) {
  const rng = makeRng(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  // Start all grass, then carve dirt clearings and ponds.
  for (let i = 0; i < tiles.length; i++) tiles[i] = T.GRASS;
  const blobs = rng.int(5, 8);
  for (let b = 0; b < blobs; b++) {
    const cx = rng.int(6, WORLD_W - 6);
    const cy = rng.int(6, WORLD_H - 6);
    const r = rng.int(3, 6);
    const kind = rng.chance(0.55) ? T.DIRT : T.WATER;
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 1 || y < 1 || x >= WORLD_W - 1 || y >= WORLD_H - 1) continue;
        if (Math.hypot(x - cx, y - cy) <= r + rng.next() * 0.8) tiles[y * WORLD_W + x] = kind;
      }
    }
  }

  const state = {
    seed,
    tiles,
    time: 0.12, // mid-morning of day one
    day: 1,
    trees: [],
    rocks: [],
    bushes: [],
    rabbits: [],
    wolves: [],
    walls: [],
    fires: [],
    gathered: { wood: 0, stone: 0, berries: 0, meat: 0 },
    kills: 0,
    nightsSurvived: 0,
    over: false,
    message: '',
    messageAt: 0,
    player: {
      x: (WORLD_W / 2) * TILE,
      y: (WORLD_H / 2) * TILE,
      hp: 100,
      hunger: 100,
      wood: 0,
      stone: 0,
      berries: 0,
      raw: 0,
      cooked: 0,
      axe: false,
      face: { x: 0, y: -1 },
      attackAt: 0,
      moving: false,
    },
  };

  const onLand = (tx, ty) => tileAt(state, tx, ty) !== T.WATER;
  const farFromSpawn = (tx, ty) =>
    Math.hypot(tx - WORLD_W / 2, ty - WORLD_H / 2) > 4;

  scatter(rng, 26, (tx, ty) => {
    if (!onLand(tx, ty) || !farFromSpawn(tx, ty)) return false;
    if (state.trees.some((t) => t.tx === tx && t.ty === ty)) return false;
    state.trees.push({ tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, hp: TREE_HP });
    return true;
  });
  scatter(rng, 12, (tx, ty) => {
    if (!onLand(tx, ty) || !farFromSpawn(tx, ty)) return false;
    if (state.rocks.some((r) => r.tx === tx && r.ty === ty)) return false;
    if (state.trees.some((t) => t.tx === tx && t.ty === ty)) return false;
    state.rocks.push({ tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, hp: ROCK_HP });
    return true;
  });
  scatter(rng, 10, (tx, ty) => {
    if (!onLand(tx, ty) || !farFromSpawn(tx, ty)) return false;
    if (state.bushes.some((b) => b.tx === tx && b.ty === ty)) return false;
    state.bushes.push({ tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, berries: 3 });
    return true;
  });
  scatter(rng, 6, (tx, ty) => {
    if (!onLand(tx, ty)) return false;
    state.rabbits.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, hp: 1, dir: rng.next() * Math.PI * 2, pause: 0 });
    return true;
  });

  return state;
}

// Move the spawn point onto dry land if the centre happens to be a pond.
export function settleSpawn(state) {
  const p = state.player;
  if (!isWaterTile(state, Math.floor(p.x / TILE), Math.floor(p.y / TILE))) return;
  for (let r = 1; r < 8; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const tx = Math.floor(p.x / TILE) + dx;
        const ty = Math.floor(p.y / TILE) + dy;
        if (!isWaterTile(state, tx, ty) && !blockedAt(state, tx * TILE + 10, ty * TILE + 10, 8)) {
          p.x = tx * TILE + TILE / 2;
          p.y = ty * TILE + TILE / 2;
          return;
        }
      }
    }
  }
}
