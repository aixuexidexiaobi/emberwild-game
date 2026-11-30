// Emberwild: the game loop. Wires input, the clock, creatures and drawing
// together, and exposes the live state for scripted runs and screenshots.

import { createWorld, settleSpawn } from './world.js';
import { tickClock, phaseOf } from './daynight.js';
import { movePlayer, interact, eatFood, buildFire, buildWall, craftAxe, tickNeeds } from './player.js';
import { tickRabbits, tickWolves, spawnWolves, clearWolves } from './creatures.js';
import { createInput } from './input.js';
import { drawWorld, drawDarkness, drawHud, drawTitle } from './render.js';
import { applyScene, SCENES } from './scenes.js';
import { sfx } from './audio.js';
import { SEED_DEFAULT } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || SEED_DEFAULT);
const sceneName = params.get('scene');
const frozen = params.get('freeze') === '1';

let state = createWorld(seed);
settleSpawn(state);
if (sceneName && SCENES.includes(sceneName)) applyScene(state, sceneName);

state.elapsed = 0;
let mode = sceneName ? 'play' : 'title';
let last = performance.now();
let nightSpawnedFor = 0;
const input = createInput();

// Scripted play for the headless entrypoint: keys the page pretends were
// pressed, so main.ts can drive a demo without a human.
const scripted = [];
window.__emberwild = {
  state,
  scene: sceneName || null,
  press(code) {
    scripted.push(code);
  },
  keys: input.keys,
  setTime(t) {
    state.time = t;
  },
};

function handlePress(code) {
  if (mode === 'title') {
    if (code === 'Enter' || code === 'Space') mode = 'play';
    return;
  }
  if (state.over) {
    if (code === 'KeyR') restart();
    return;
  }
  if (code === 'KeyE') {
    const before = state.player.hp;
    interact(state);
    if (state.player.hp < before) sfx.hurt();
    else sfx.chop();
  } else if (code === 'KeyF') {
    eatFood(state);
    sfx.pickup();
  } else if (code === 'Digit1') {
    if (buildFire(state)) sfx.build();
  } else if (code === 'Digit2') {
    if (buildWall(state)) sfx.build();
  } else if (code === 'Digit3') {
    if (craftAxe(state)) sfx.build();
  } else if (code === 'KeyR') {
    restart();
  }
}

function restart() {
  state = createWorld(seed);
  settleSpawn(state);
  state.elapsed = 0;
  if (sceneName && SCENES.includes(sceneName)) applyScene(state, sceneName);
  window.__emberwild.state = state;
  mode = 'play';
  nightSpawnedFor = 0;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) state.elapsed += dt;

  const presses = [...scripted.splice(0, scripted.length), ...input.takePressed()];
  for (const code of presses) handlePress(code);

  if (mode === 'play' && !state.over && !frozen) {
    movePlayer(state, dt, input.keys);
    const event = tickClock(state, dt);
    if (event === 'dawn') {
      clearWolves(state);
      nightSpawnedFor = 0;
      sfx.dawn();
      state.message = `Dawn of day ${state.day}. You survived the night!`;
    } else if (event === 'night' && nightSpawnedFor !== state.day) {
      nightSpawnedFor = state.day;
      spawnWolves(state);
      state.message = 'Night falls. The wolves are coming…';
    }
    tickNeeds(state, dt);
    tickRabbits(state, dt);
    tickWolves(state, dt);
  }

  drawWorld(ctx, state);
  drawDarkness(ctx, state);
  drawHud(ctx, state);
  if (mode === 'title') drawTitle(ctx, state);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
