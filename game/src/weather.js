// Weather: clear, rain or fog, rolled fresh each dawn. Rain and fog are mood and
// a little pressure (fog shortens wolf sight); the game never needs a forecast.
import { randomPick } from './random.js';

export const WEATHER_KINDS = ['clear', 'rain', 'fog'];
export const WEATHER_NAMES = { clear: '晴', rain: '雨', fog: '雾' };

export function rollWeather(rng) {
  return randomPick(rng, ['clear', 'clear', 'clear', 'rain', 'fog']);
}

/** Roll the next day's weather and store it on the state. */
export function startDayWeather(state) {
  state.weather.kind = rollWeather(state.rng);
  state.weather.intensity = state.weather.kind === 'clear' ? 0 : 0.55 + state.rng() * 0.45;
}

/** Fog trims how far a wolf can spot the player. */
export function wolfSightMultiplier(state) {
  return state.weather.kind === 'fog' ? 0.75 : 1;
}

/** Rain streaks / fog banks drift across the screen; positions live on state. */
export function updateWeather(state, dt) {
  if (state.weather.kind === 'clear') return;
  state.weather.t = (state.weather.t || 0) + dt;
  if (!state.weather.drops) {
    state.weather.drops = [];
    for (let i = 0; i < 90; i += 1) {
      state.weather.drops.push({
        x: state.rng() * 1280,
        y: state.rng() * 720,
        speed: 520 + state.rng() * 260,
        len: 12 + state.rng() * 10,
      });
    }
  }
  for (const drop of state.weather.drops) {
    drop.y += drop.speed * dt;
    drop.x -= drop.speed * 0.22 * dt;
    if (drop.y > 730) {
      drop.y = -20;
      drop.x = 200 + state.rng() * 1280;
    }
  }
}
