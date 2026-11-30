// The world of Emberwood: a pine clearing grown from one seed — trees to chop,
// rocks to mine, berry bushes to pick, tall grass for fibre, a pond, and the
// structures the player builds. Everything is placed by the seeded rng.
import { makeRng, int, pick, clamp } from './random.js';

export const WORLD_W = 2600;
export const WORLD_H = 1800;

// A full day lasts this many seconds of play.
export const DAY_LENGTH = 150;

const TREE_KINDS = ['pine', 'pine', 'pine', 'oak'];

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    grass: [],
    flowers: [],
    mushrooms: [],
    pond: { x: 2050, y: 420, rx: 230, ry: 130 },
    structures: [], // campfires, torches, walls, shelters the player builds
    stumps: [],
    rain: 0, // 0..1, how hard it rains right now
  };

  // Keep the spawn clearing open so the player starts somewhere readable.
  const clear = (x, y) => Math.hypot(x - 1300, y - 900) < 260 || Math.hypot(x - world.pond.x, y - world.pond.y) < 300;

  for (let i = 0; i < 150; i++) {
    const x = 80 + rng() * (WORLD_W - 160);
    const y = 80 + rng() * (WORLD_H - 160);
    if (clear(x, y)) continue;
    world.trees.push({
      x, y, kind: pick(rng, TREE_KINDS),
      size: 0.85 + rng() * 0.5, hp: 3, sway: rng() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 42; i++) {
    const x = 80 + rng() * (WORLD_W - 160);
    const y = 80 + rng() * (WORLD_H - 160);
    if (clear(x, y)) continue;
    world.rocks.push({ x, y, size: 0.8 + rng() * 0.7, hp: 3 });
  }
  for (let i = 0; i < 34; i++) {
    const x = 120 + rng() * (WORLD_W - 240);
    const y = 120 + rng() * (WORLD_H - 240);
    if (clear(x, y)) continue;
    world.bushes.push({ x, y, berries: 3, size: 0.9 + rng() * 0.4 });
  }
  for (let i = 0; i < 260; i++) {
    const x = 40 + rng() * (WORLD_W - 80);
    const y = 40 + rng() * (WORLD_H - 80);
    world.grass.push({ x, y, h: 8 + rng() * 10, lean: rng() * 0.6 - 0.3, fibre: rng() < 0.22 });
  }
  for (let i = 0; i < 90; i++) {
    world.flowers.push({
      x: 40 + rng() * (WORLD_W - 80), y: 40 + rng() * (WORLD_H - 80),
      color: pick(rng, ['#e86a8a', '#f2d06b', '#ffffff', '#c58ae0']),
    });
  }
  for (let i = 0; i < 26; i++) {
    const x = 120 + rng() * (WORLD_W - 240);
    const y = 120 + rng() * (WORLD_H - 240);
    if (clear(x, y)) continue;
    world.mushrooms.push({ x, y, taken: false });
  }
  return world;
}

// Time of day: 0 = dawn, 0.25 = noon, 0.5 = dusk, 0.55..0.95 = night.
export function isNight(time) {
  return time > 0.55 && time < 0.97;
}

// 0 at noon, 1 in the deep night; drives the light level.
export function darkness(time) {
  if (time <= 0.5) return 0;
  if (time < 0.58) return (time - 0.5) / 0.08 * 0.6;
  if (time < 0.9) return 0.6 + (time - 0.58) / 0.32 * 0.4;
  if (time < 0.97) return 1 - (time - 0.9) / 0.07 * 0.7;
  return 0.3;
}

// A short clock label such as "Day 2 · 21:40".
export function clockLabel(day, time) {
  const hours = Math.floor(time * 24);
  const mins = Math.floor((time * 24 - hours) * 60);
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  return `Day ${day} · ${hh}:${mm}`;
}

// Find the nearest gatherable (tree, rock, bush, grass, mushroom) within reach.
export function nearestGatherable(world, x, y, reach) {
  let best = null;
  let bestD = reach;
  const consider = (item, kind) => {
    const d = Math.hypot(item.x - x, item.y - y);
    if (d < bestD) { bestD = d; best = { item, kind }; }
  };
  for (const t of world.trees) if (t.hp > 0) consider(t, 'tree');
  for (const r of world.rocks) if (r.hp > 0) consider(r, 'rock');
  for (const b of world.bushes) if (b.berries > 0) consider(b, 'bush');
  for (const g of world.grass) if (g.fibre) consider(g, 'grass');
  for (const m of world.mushrooms) if (!m.taken) consider(m, 'mushroom');
  return best;
}

// Chop/mine/pick one hit off a gatherable; returns what the player got.
export function gatherHit(world, target) {
  const { item, kind } = target;
  if (kind === 'tree') {
    item.hp--;
    const got = item.hp <= 0 ? 3 : 1;
    if (item.hp <= 0) world.stumps.push({ x: item.x, y: item.y });
    return { resource: 'wood', amount: got, done: item.hp <= 0 };
  }
  if (kind === 'rock') {
    item.hp--;
    const got = item.hp <= 0 ? 3 : 1;
    return { resource: 'stone', amount: got, done: item.hp <= 0 };
  }
  if (kind === 'bush') {
    const got = Math.min(2, item.berries);
    item.berries -= got;
    return { resource: 'berry', amount: got, done: item.berries <= 0 };
  }
  if (kind === 'grass') {
    item.fibre = false;
    return { resource: 'fibre', amount: 2, done: true };
  }
  item.taken = true;
  return { resource: 'mushroom', amount: 1, done: true };
}

// True when a point is inside the pond (no building, slower wading).
export function inPond(world, x, y) {
  const dx = (x - world.pond.x) / world.pond.rx;
  const dy = (y - world.pond.y) / world.pond.ry;
  return dx * dx + dy * dy < 1;
}

// True when a point is blocked by a wall or a shelter (wolves cannot pass).
export function blockedByStructure(world, x, y) {
  for (const s of world.structures) {
    if ((s.type === 'wall' || s.type === 'shelter') && Math.hypot(s.x - x, s.y - y) < 34) return true;
  }
  return false;
}

// Total light radius warming the player: campfires and torches.
export function lightAt(world, x, y) {
  let warm = 0;
  for (const s of world.structures) {
    if (s.type === 'campfire' || s.type === 'torch') {
      const d = Math.hypot(s.x - x, s.y - y);
      const r = s.type === 'campfire' ? 210 : 130;
      if (d < r) warm = Math.max(warm, 1 - d / r);
    }
  }
  return warm;
}

// A campfire's light radius, for wolves to keep out of.
export function fireRadius(world, x, y) {
  for (const s of world.structures) {
    if (s.type === 'campfire' && Math.hypot(s.x - x, s.y - y) < 190) return true;
  }
  return false;
}
