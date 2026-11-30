// The clock: what phase of the day it is, how dark it is, and the dawn
// bookkeeping that scores a run.

import { DAY_SECONDS, PHASES } from './config.js';

export function phaseOf(time) {
  if (time < PHASES.day[1]) return 'day';
  if (time < PHASES.dusk[1]) return 'dusk';
  if (time < PHASES.night[1]) return 'night';
  return 'dawn';
}

// 0 in full daylight, 1 at the blackest part of the night.
export function darknessOf(time) {
  const phase = phaseOf(time);
  if (phase === 'day') return 0;
  if (phase === 'dusk') return 0.35 * ((time - PHASES.dusk[0]) / (PHASES.dusk[1] - PHASES.dusk[0]));
  if (phase === 'night') {
    const mid = (PHASES.night[0] + PHASES.night[1]) / 2;
    return time < mid
      ? 0.35 + 0.6 * ((time - PHASES.night[0]) / (mid - PHASES.night[0]))
      : 0.95 - 0.6 * ((time - mid) / (PHASES.night[1] - mid));
  }
  return 0.35 * (1 - (time - PHASES.dawn[0]) / (PHASES.dawn[1] - PHASES.dawn[0]));
}

// Advance the clock by dt seconds. Returns 'dawn' once when a new day begins.
export function tickClock(state, dt) {
  const before = state.time;
  state.time += dt / DAY_SECONDS;
  if (state.time >= 1) {
    state.time -= 1;
    state.day += 1;
    state.nightsSurvived += 1;
    for (const b of state.bushes) b.berries = 3;
    return 'dawn';
  }
  // Crossing into dusk/night matters for the spawn logic in main.js.
  if (before < PHASES.night[0] && state.time >= PHASES.night[0]) return 'night';
  return null;
}
