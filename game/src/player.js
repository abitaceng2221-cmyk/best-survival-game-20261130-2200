// The survivor of Emberwood: movement, hunger and health, the hotbar, and the
// actions that spend resources — eating, cooking, attacking, gathering, building.
import { clamp, dist } from './random.js';
import { WORLD_W, WORLD_H, inPond, blockedByStructure, lightAt, gatherHit, nearestGatherable } from './world.js';
import { sfx } from './audio.js';

export const SLOTS = [
  { id: 'axe', name: 'Wood Axe', hint: 'Chop & fight' },
  { id: 'torch', name: 'Torch', hint: '2 wood + 1 fibre' },
  { id: 'campfire', name: 'Campfire', hint: '5 wood + 3 stone' },
  { id: 'wall', name: 'Log Wall', hint: '4 wood' },
];

export function createPlayer() {
  return {
    x: 1300, y: 900,
    hp: 100, hunger: 100,
    facing: 1, moving: false, walkPhase: 0,
    speed: 210,
    selected: 0,
    inv: { wood: 0, stone: 0, berry: 2, fibre: 0, mushroom: 0, meat: 0, cooked: 0 },
    attackCd: 0, attackAnim: 0, gatherCd: 0, hurtCd: 0, eatCd: 0,
    swingX: 0, swingY: 0,
    alive: true,
  };
}

// Eat the best food on hand: cooked meat first, then berries, then mushrooms,
// then raw meat. Returns a message for the toast log.
export function eatFood(player) {
  const inv = player.inv;
  if (player.eatCd > 0) return null;
  if (inv.cooked > 0) {
    inv.cooked--; player.hunger = clamp(player.hunger + 45, 0, 100); player.hp = clamp(player.hp + 10, 0, 100);
    player.eatCd = 0.6; sfx.eat(); return 'Ate roasted meat. +45 hunger, +10 health.';
  }
  if (inv.berry > 0) {
    inv.berry--; player.hunger = clamp(player.hunger + 22, 0, 100);
    player.eatCd = 0.6; sfx.eat(); return 'Ate berries. +22 hunger.';
  }
  if (inv.mushroom > 0) {
    inv.mushroom--; player.hunger = clamp(player.hunger + 12, 0, 100);
    player.eatCd = 0.6; sfx.eat(); return 'Ate a mushroom. +12 hunger.';
  }
  if (inv.meat > 0) {
    inv.meat--; player.hunger = clamp(player.hunger + 10, 0, 100); player.hp = clamp(player.hp - 4, 0, 100);
    player.eatCd = 0.6; sfx.eat(); return 'Ate raw meat. +10 hunger, -4 health. Cook it next time!';
  }
  return 'Nothing to eat — gather berries or hunt a wolf.';
}

// Cook raw meat at a campfire the player stands near.
export function cookMeat(state) {
  const player = state.player;
  if (player.inv.meat <= 0) return 'No raw meat to cook.';
  if (lightAt(state.world, player.x, player.y) < 0.25) return 'Stand by a campfire to cook (Q).';
  player.inv.meat--;
  player.inv.cooked++;
  sfx.fire();
  return 'Roasted meat over the fire. Press F to eat it.';
}

// Move the player with WASD, wading slower through the pond.
export function movePlayer(state, dt, input) {
  const p = state.player;
  if (!p.alive) return;
  let dx = 0, dy = 0;
  if (input.isDown('left')) dx -= 1;
  if (input.isDown('right')) dx += 1;
  if (input.isDown('up')) dy -= 1;
  if (input.isDown('down')) dy += 1;
  const len = Math.hypot(dx, dy);
  p.moving = len > 0;
  if (len > 0) {
    dx /= len; dy /= len;
    if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
    const speed = p.speed * (inPond(state.world, p.x, p.y) ? 0.55 : 1);
    const nx = clamp(p.x + dx * speed * dt, 40, WORLD_W - 40);
    const ny = clamp(p.y + dy * speed * dt, 40, WORLD_H - 40);
    if (!blockedByStructure(state.world, nx, p.y)) p.x = nx;
    if (!blockedByStructure(state.world, p.x, ny)) p.y = ny;
    p.walkPhase += dt * 10;
  }
}

// The axe swing: hits a wolf in front of the player, or chops what is aimed at.
export function tryAttack(state, input, wx, wy) {
  const p = state.player;
  if (!p.alive || p.attackCd > 0) return;
  p.attackCd = 0.42;
  p.attackAnim = 0.25;
  p.swingX = wx; p.swingY = wy;
  sfx.swing();
  let hitWolf = false;
  for (const w of state.wolves) {
    if (w.hp <= 0) continue;
    if (dist(wx, wy, w.x, w.y) < 70 || dist(p.x, p.y, w.x, w.y) < 64) {
      w.hp -= 34;
      w.flash = 0.2;
      w.x += (w.x - p.x) / Math.max(1, dist(p.x, p.y, w.x, w.y)) * 26;
      w.y += (w.y - p.y) / Math.max(1, dist(p.x, p.y, w.x, w.y)) * 26;
      hitWolf = true;
      sfx.wolfHit();
      state.particles.push({ x: w.x, y: w.y - 14, vx: 0, vy: -40, life: 0.4, max: 0.4, color: '#e5484d', size: 5 });
      if (w.hp <= 0) {
        p.inv.meat += 2;
        state.messages.push('Wolf down! +2 raw meat — cook it at a campfire (Q).');
        sfx.wolfDie();
      }
    }
  }
  if (!hitWolf) {
    const target = nearestGatherable(state.world, wx, wy, 90);
    if (target && (target.kind === 'tree' || target.kind === 'rock')) {
      const got = gatherHit(state.world, target);
      p.inv[got.resource] += got.amount;
      sfx.chop();
      state.particles.push({ x: target.item.x, y: target.item.y - 20, vx: (Math.random() - 0.5) * 60, vy: -70, life: 0.5, max: 0.5, color: '#c98f4e', size: 4 });
      state.messages.push(got.done ? `Finished the ${target.kind}! +${got.amount} ${got.resource}.` : `+${got.amount} ${got.resource}.`);
    }
  }
}

// Gather with E (or a click on something close): trees, rocks, bushes, grass, mushrooms.
export function tryGather(state) {
  const p = state.player;
  if (!p.alive || p.gatherCd > 0) return;
  const target = nearestGatherable(state.world, p.x, p.y, 95);
  if (!target) return;
  p.gatherCd = 0.35;
  const got = gatherHit(state.world, target);
  p.inv[got.resource] += got.amount;
  sfx.pickup();
  state.particles.push({ x: target.item.x, y: target.item.y - 24, vx: 0, vy: -50, life: 0.5, max: 0.5, color: '#7dd069', size: 4 });
  state.messages.push(got.done ? `Finished the ${target.kind}! +${got.amount} ${got.resource}.` : `+${got.amount} ${got.resource}.`);
}

// Place the selected building at the mouse position, if the player can afford it.
export function tryBuild(state, wx, wy) {
  const p = state.player;
  const slot = SLOTS[p.selected];
  if (!p.alive || slot.id === 'axe') return null;
  if (dist(p.x, p.y, wx, wy) > 170) return 'Too far — stand closer to build.';
  if (inPond(state.world, wx, wy)) return 'Too wet to build here.';
  const inv = p.inv;
  const cost = { torch: { wood: 2, fibre: 1 }, campfire: { wood: 5, stone: 3 }, wall: { wood: 4 } }[slot.id];
  for (const [res, n] of Object.entries(cost)) {
    if (inv[res] < n) return `Need ${n} ${res} for a ${slot.name} — you have ${inv[res]}.`;
  }
  for (const [res, n] of Object.entries(cost)) inv[res] -= n;
  const built = { type: slot.id, x: wx, y: wy, born: state.time };
  if (slot.id === 'campfire') built.fuel = 1;
  if (slot.id === 'wall') built.hp = 60;
  if (slot.id === 'shelter') built.hp = 80;
  state.world.structures.push(built);
  sfx.craft();
  state.particles.push({ x: wx, y: wy - 20, vx: 0, vy: -60, life: 0.6, max: 0.6, color: '#f2b04e', size: 6 });
  return `Built a ${slot.name}! ${slot.id === 'campfire' ? 'Wolves fear its light — stand close at night.' : ''}`;
}

// Hunger drains over time; starving drains health; a warm fire slowly heals.
export function tickNeeds(state, dt) {
  const p = state.player;
  if (!p.alive) return;
  p.hunger = clamp(p.hunger - dt * 0.55, 0, 100);
  if (p.hunger <= 0) p.hp = clamp(p.hp - dt * 2.2, 0, 100);
  else if (lightAt(state.world, p.x, p.y) > 0.3) p.hp = clamp(p.hp + dt * 2.5, 0, 100);
  else if (p.hunger > 70) p.hp = clamp(p.hp + dt * 0.6, 0, 100);
  if (p.hp <= 0) {
    p.alive = false;
    state.gameOver = true;
    sfx.gameOver();
  }
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.attackAnim = Math.max(0, p.attackAnim - dt);
  p.gatherCd = Math.max(0, p.gatherCd - dt);
  p.hurtCd = Math.max(0, p.hurtCd - dt);
  p.eatCd = Math.max(0, p.eatCd - dt);
}
