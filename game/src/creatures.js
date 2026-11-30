// The valley's animals: rabbits that flee, wolves that hunt at night.
// Wolves fear firelight, chew through log walls, and grow bolder each day.

import { TILE, WORLD_W, WORLD_H, RABBIT, WOLF, FIRE_LIGHT_RADIUS, FIRE_LIGHT_RADIUS_BOLD } from './config.js';
import { blockedAt, nearestFire } from './world.js';

function fireRadius(state) {
  return state.day >= 4 ? FIRE_LIGHT_RADIUS_BOLD : FIRE_LIGHT_RADIUS;
}

export function insideFirelight(state, x, y) {
  const r = fireRadius(state);
  for (const f of state.fires) {
    if (f.fuel <= 0) continue;
    if (Math.hypot(f.x - x, f.y - y) < r) return true;
  }
  return false;
}

export function tickRabbits(state, dt) {
  const p = state.player;
  for (const r of state.rabbits) {
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    if (d < RABBIT.fleeRadius && !state.over) {
      // Flee from the player.
      const a = Math.atan2(r.y - p.y, r.x - p.x);
      r.dir = a;
      r.pause = 0;
    } else if (r.pause > 0) {
      r.pause -= dt;
      continue;
    } else if (Math.random() < dt * 0.25) {
      r.dir = Math.random() * Math.PI * 2;
      r.pause = 0.4 + Math.random() * 1.2;
      continue;
    }
    const nx = r.x + Math.cos(r.dir) * RABBIT.speed * dt;
    const ny = r.y + Math.sin(r.dir) * RABBIT.speed * dt;
    if (!blockedAt(state, nx, r.y, RABBIT.radius)) r.x = nx;
    if (!blockedAt(state, r.x, ny, RABBIT.radius)) r.y = ny;
    r.x = Math.max(RABBIT.radius, Math.min(WORLD_W * TILE - RABBIT.radius, r.x));
    r.y = Math.max(RABBIT.radius, Math.min(WORLD_H * TILE - RABBIT.radius, r.y));
  }
}

// Spawn the night's pack at the valley's edges.
export function spawnWolves(state) {
  const count = Math.min(WOLF.basePack + (state.day - 1), WOLF.maxPack);
  for (let i = 0; i < count; i++) {
    const edge = i % 4;
    let x;
    let y;
    if (edge === 0) {
      x = 30 + Math.random() * 60;
      y = 30 + Math.random() * (WORLD_H * TILE - 60);
    } else if (edge === 1) {
      x = WORLD_W * TILE - 30 - Math.random() * 60;
      y = 30 + Math.random() * (WORLD_H * TILE - 60);
    } else if (edge === 2) {
      x = 30 + Math.random() * (WORLD_W * TILE - 60);
      y = 30 + Math.random() * 60;
    } else {
      x = 30 + Math.random() * (WORLD_W * TILE - 60);
      y = WORLD_H * TILE - 30 - Math.random() * 60;
    }
    state.wolves.push({
      x,
      y,
      hp: 30,
      biteAt: 0,
      flee: 0,
      chewAt: 0,
    });
  }
}

export function tickWolves(state, dt) {
  const p = state.player;
  const speed = Math.min(WOLF.speed + (state.day - 1) * 6, WOLF.maxSpeed);
  for (const w of [...state.wolves]) {
    if (w.flee > 0) {
      w.flee -= dt;
      const a = Math.atan2(w.y - p.y, w.x - p.x);
      const nx = w.x + Math.cos(a) * speed * dt;
      const ny = w.y + Math.sin(a) * speed * dt;
      if (!blockedAt(state, nx, w.y, WOLF.radius)) w.x = nx;
      if (!blockedAt(state, w.x, ny, WOLF.radius)) w.y = ny;
      continue;
    }
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    // Firelight holds them off — unless the pack is bold and close.
    if (insideFirelight(state, w.x, w.y) && d > 70) {
      // Circle the firelight's edge, looking for a gap.
      const f = nearestFire(state, w.x, w.y, 400);
      if (f) {
        const a = Math.atan2(w.y - f.y, w.x - f.x) + 0.9 * dt;
        const r = fireRadius(state) + 8;
        w.x = f.x + Math.cos(a) * r;
        w.y = f.y + Math.sin(a) * r;
      }
      continue;
    }
    // Chew a wall that stands between wolf and prey.
    let wall = null;
    let wallD = 26;
    for (const wl of state.walls) {
      const dd = Math.hypot(wl.x - w.x, wl.y - w.y);
      if (dd < wallD) {
        wall = wl;
        wallD = dd;
      }
    }
    if (wall && state.elapsed - w.chewAt > 0.5) {
      w.chewAt = state.elapsed;
      wall.hp -= WOLF.chewDps * 0.5;
      if (wall.hp <= 0) state.walls = state.walls.filter((wl) => wl !== wall);
      continue;
    }
    // Chase the player.
    const a = Math.atan2(p.y - w.y, p.x - w.x);
    const nx = w.x + Math.cos(a) * speed * dt;
    const ny = w.y + Math.sin(a) * speed * dt;
    if (!blockedAt(state, nx, w.y, WOLF.radius)) w.x = nx;
    if (!blockedAt(state, w.x, ny, WOLF.radius)) w.y = ny;
    // Bite when close.
    if (d < WOLF.radius + 12 && state.elapsed - w.biteAt > WOLF.biteCooldown && !state.over) {
      w.biteAt = state.elapsed;
      p.hp -= WOLF.biteDamage;
      state.player.x += Math.cos(a) * 6;
      state.player.y += Math.sin(a) * 6;
      if (p.hp <= 0) {
        p.hp = 0;
        state.over = true;
      }
    }
  }
}

// At dawn the pack melts back into the trees.
export function clearWolves(state) {
  state.wolves = [];
}
