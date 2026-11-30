// Seeded random numbers for Emberwood: every world is grown from one seed, so a
// staged screenshot renders the same bytes on every run. Mulberry32, tiny and fast.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [min, max] from a rng.
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one item from an array with a rng.
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

// Clamp a value into [min, max].
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// Linear interpolation between a and b.
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Distance between two points.
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
