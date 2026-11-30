// The creatures of Emberwood: grey wolves that hunt at night and shy away from
// firelight, and gentle deer that graze by day and flee when approached.
import { dist, clamp } from './random.js';
import { fireRadius, blockedByStructure, isNight } from './world.js';
import { sfx } from './audio.js';

export function createWolf(x, y) {
  return {
    kind: 'wolf', x, y, hp: 68, speed: 150 + Math.random() * 30,
    facing: -1, walkPhase: Math.random() * 6, attackCd: 0, flash: 0,
    state: 'stalk', // stalk, chase, flee
  };
}

export function createDeer(x, y) {
  return {
    kind: 'deer', x, y, hp: 40, speed: 90,
    facing: 1, walkPhase: Math.random() * 6, attackCd: 0, flash: 0,
    state: 'graze', grazeT: 2 + Math.random() * 3, tx: x, ty: y,
  };
}

// Wolves arrive after dusk, up to 2 + the day number; deer wander by day.
export function spawnCreatures(state, dt) {
  const night = isNight(state.time);
  state.spawnT -= dt;
  if (state.spawnT > 0) return;
  state.spawnT = 4;
  if (night) {
    const want = Math.min(2 + state.day, 6);
    const alive = state.wolves.filter((w) => w.hp > 0).length;
    if (alive < want) {
      const angle = Math.random() * Math.PI * 2;
      const d = 620 + Math.random() * 220;
      state.wolves.push(createWolf(
        clamp(state.player.x + Math.cos(angle) * d, 60, 2540),
        clamp(state.player.y + Math.sin(angle) * d, 60, 1740),
      ));
      if (Math.random() < 0.5) sfx.growl();
      state.messages.push('A wolf howls in the dark…');
    }
  } else {
    const alive = state.deer.filter((d) => d.hp > 0).length;
    if (alive < 3 && Math.random() < 0.6) {
      const angle = Math.random() * Math.PI * 2;
      state.deer.push(createDeer(
        clamp(state.player.x + Math.cos(angle) * 500, 80, 2520),
        clamp(state.player.y + Math.sin(angle) * 500, 80, 1720),
      ));
    }
  }
}

// One wolf's brain: circle the firelight, chase the player, bite, flee when hurt.
export function updateWolf(state, w, dt) {
  const p = state.player;
  if (w.hp <= 0) return;
  w.flash = Math.max(0, w.flash - dt);
  w.attackCd = Math.max(0, w.attackCd - dt);
  w.walkPhase += dt * 9;
  const d = dist(w.x, w.y, p.x, p.y);
  const nearFire = fireRadius(state.world, w.x, w.y);
  if (w.hp < 24) w.state = 'flee';
  else if (nearFire) w.state = 'stalk';
  else if (d < 520) w.state = 'chase';
  else w.state = 'stalk';

  let tx = p.x, ty = p.y;
  let speed = w.speed;
  if (w.state === 'flee') {
    tx = w.x + (w.x - p.x); ty = w.y + (w.y - p.y); speed = w.speed * 1.25;
  } else if (w.state === 'stalk') {
    // Circle at the edge of the firelight, looking for an opening.
    const a = Math.atan2(w.y - p.y, w.x - p.x) + dt * 0.35;
    tx = p.x + Math.cos(a) * 260; ty = p.y + Math.sin(a) * 260;
    speed = w.speed * 0.55;
  }
  const dx = tx - w.x, dy = ty - w.y;
  const len = Math.hypot(dx, dy) || 1;
  const step = speed * dt;
  const nx = w.x + (dx / len) * step;
  const ny = w.y + (dy / len) * step;
  if (!blockedByStructure(state.world, nx, w.y)) w.x = nx;
  if (!blockedByStructure(state.world, w.x, ny)) w.y = ny;
  w.x = clamp(w.x, 40, 2560);
  w.y = clamp(w.y, 40, 1760);
  if (dx !== 0) w.facing = dx > 0 ? 1 : -1;

  // A bite when close: walls and firelight keep the player safe.
  if (w.state === 'chase' && d < 52 && w.attackCd <= 0 && p.alive && p.hurtCd <= 0) {
    w.attackCd = 1.1;
    p.hp = clamp(p.hp - 9, 0, 100);
    p.hurtCd = 0.9;
    sfx.hurt();
    state.messages.push('A wolf bit you! -9 health. Get to the fire!');
    state.particles.push({ x: p.x, y: p.y - 16, vx: 0, vy: -30, life: 0.4, max: 0.4, color: '#e5484d', size: 5 });
  }
}

// Deer graze, wander, and bolt when the player or a wolf comes close.
export function updateDeer(state, d, dt) {
  const p = state.player;
  if (d.hp <= 0) return;
  d.walkPhase += dt * 7;
  d.grazeT -= dt;
  const pd = dist(d.x, d.y, p.x, p.y);
  const wd = state.wolves.reduce((m, w) => (w.hp > 0 ? Math.min(m, dist(d.x, d.y, w.x, w.y)) : m), 9999);
  if (pd < 110 || wd < 160) {
    d.state = 'flee';
    const fx = pd < wd ? p.x : state.wolves[0]?.x ?? p.x;
    const fy = pd < wd ? p.y : state.wolves[0]?.y ?? p.y;
    const dx = d.x - fx, dy = d.y - fy;
    const len = Math.hypot(dx, dy) || 1;
    d.x = clamp(d.x + (dx / len) * 170 * dt, 40, 2560);
    d.y = clamp(d.y + (dy / len) * 170 * dt, 40, 1760);
    if (dx !== 0) d.facing = dx > 0 ? 1 : -1;
    return;
  }
  if (d.state === 'flee' && pd > 260 && wd > 320) { d.state = 'graze'; d.grazeT = 2; }
  if (d.state === 'graze') {
    if (d.grazeT <= 0) {
      d.state = 'walk';
      d.tx = clamp(d.x + (Math.random() - 0.5) * 320, 60, 2540);
      d.ty = clamp(d.y + (Math.random() - 0.5) * 320, 60, 1740);
    }
    return;
  }
  const dx = d.tx - d.x, dy = d.ty - d.y;
  const len = Math.hypot(dx, dy);
  if (len < 12) { d.state = 'graze'; d.grazeT = 2 + Math.random() * 4; return; }
  d.x += (dx / len) * d.speed * dt;
  d.y += (dy / len) * d.speed * dt;
  if (dx !== 0) d.facing = dx > 0 ? 1 : -1;
}

export function updateCreatures(state, dt) {
  for (const w of state.wolves) updateWolf(state, w, dt);
  for (const d of state.deer) updateDeer(state, d, dt);
  // Clear the dead so the arrays stay short.
  state.wolves = state.wolves.filter((w) => w.hp > 0);
  state.deer = state.deer.filter((d) => d.hp > 0);
}
