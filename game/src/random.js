// Seeded random: mulberry32. The same seed always grows the same world, so a
// screenshot scene can be replayed exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Float in [min, max). */
export function randomRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** Integer in [min, max]. */
export function randomInt(rng, min, max) {
  return Math.floor(randomRange(rng, min, max + 1));
}

/** One element of an array. */
export function randomPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** Angle in radians, uniform over the circle. */
export function randomAngle(rng) {
  return rng() * Math.PI * 2;
}
