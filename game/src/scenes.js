// Staged scenes for screenshots and demos. Each one takes a fresh world and
// arranges a single telling moment: a fixed time of day, a camp already
// built, creatures already in frame. The game itself never depends on them.

import { TILE, FIRE_FUEL_SECONDS } from './config.js';

function placeFire(state, tx, ty) {
  const x = tx * TILE + TILE / 2;
  const y = ty * TILE + TILE / 2;
  state.fires.push({ tx, ty, x, y, fuel: FIRE_FUEL_SECONDS });
  return { x, y };
}

function placeWall(state, tx, ty) {
  state.walls.push({ tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, hp: 20 });
}

function addWolf(state, tx, ty) {
  state.wolves.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, hp: 30, biteAt: 0, flee: 0, chewAt: 0 });
}

function addRabbit(state, tx, ty) {
  state.rabbits.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, hp: 1, dir: 0.5, pause: 0 });
}

export const SCENES = ['day-gather', 'dusk-camp', 'night-wolves', 'dawn-feast'];

// Mutates `state` in place and returns it. Times are fractions of a day.
export function applyScene(state, name) {
  const p = state.player;
  const cx = 24 * TILE;
  const cy = 18 * TILE;
  if (name === 'day-gather') {
    state.time = 0.25;
    p.x = cx;
    p.y = cy;
    p.wood = 6;
    p.axe = true;
    addRabbit(state, 28, 16);
    addRabbit(state, 21, 21);
    state.message = 'Chop pines, mine boulders, pick emberberries.';
  } else if (name === 'dusk-camp') {
    state.time = 0.6;
    p.x = cx;
    p.y = cy;
    p.wood = 9;
    p.stone = 4;
    p.axe = true;
    placeFire(state, 24, 18);
    p.x = cx + TILE;
    p.y = cy;
    placeWall(state, 22, 17);
    placeWall(state, 22, 18);
    placeWall(state, 22, 19);
    placeWall(state, 23, 16);
    placeWall(state, 25, 16);
    state.message = 'Dusk: raise walls and light the fire before dark.';
  } else if (name === 'night-wolves') {
    state.time = 0.8;
    state.day = 2;
    p.x = cx;
    p.y = cy;
    p.wood = 4;
    p.raw = 2;
    p.axe = true;
    placeFire(state, 24, 18);
    p.x = cx + TILE;
    p.y = cy + TILE;
    placeWall(state, 22, 17);
    placeWall(state, 22, 18);
    placeWall(state, 22, 19);
    addWolf(state, 19, 16);
    addWolf(state, 18, 19);
    addWolf(state, 20, 21);
    state.message = 'Night: the pack circles the firelight.';
  } else if (name === 'dawn-feast') {
    state.time = 0.97;
    state.day = 2;
    state.nightsSurvived = 1;
    p.x = cx;
    p.y = cy;
    p.cooked = 3;
    p.berries = 5;
    p.axe = true;
    placeFire(state, 24, 18);
    p.x = cx + TILE;
    p.y = cy;
    placeWall(state, 22, 17);
    placeWall(state, 22, 18);
    placeWall(state, 22, 19);
    addRabbit(state, 28, 15);
    state.message = 'Dawn: you survived the night. Eat, then gather again.';
  } else {
    return state;
  }
  return state;
}
