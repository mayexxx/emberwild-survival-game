// Day-night cycle: a 135-second day (90 s daylight, 45 s night). The dial, the
// light level and the night rules all read from the same clock.
import { DAY_LENGTH, DAY_SECONDS, NIGHT_SECONDS } from './config.js';

/** True once the sun is down. */
export function isNight(time) {
  return time >= DAY_SECONDS;
}

/** Human label for the current stretch of the day. */
export function timeLabel(time) {
  if (time < DAY_SECONDS - 12) return '白天';
  if (time < DAY_SECONDS) return '黄昏';
  if (time < DAY_SECONDS + 12) return '夜晚';
  return '深夜';
}

/**
 * Daylight factor 1 (full day) to 0 (full night), with 12-second dusk and dawn
 * ramps so the light never snaps.
 */
export function daylightFactor(time) {
  const duskStart = DAY_SECONDS - 12;
  if (time < duskStart) return 1;
  if (time < DAY_SECONDS) return 1 - (time - duskStart) / 12;
  if (time < DAY_LENGTH - 12) return 0;
  return (time - (DAY_LENGTH - 12)) / 12;
}

/** 0..1 position of the sun (day) or moon (night) across the dial. */
export function dialPosition(time) {
  if (time < DAY_SECONDS) return time / DAY_SECONDS;
  return (time - DAY_SECONDS) / NIGHT_SECONDS;
}

/**
 * Advance the clock by dt seconds. Returns 'dawn' when a new day begins so the
 * caller can respawn nodes and roll the weather.
 */
export function advanceDayNight(state, dt) {
  state.time += dt;
  if (state.time >= DAY_LENGTH) {
    state.time -= DAY_LENGTH;
    state.day += 1;
    return 'dawn';
  }
  return null;
}

/** Hunger drains faster once the sun is down. */
export function hungerRate(time) {
  return isNight(time) ? 1.6 : 1;
}
