// Staged, deterministic screenshots for Emberwood: ?shot=day|gather|night|build
// sets up a fixed scene from the seeded world — no wall-clock time, no Math.random
// in the frame — so the same shot renders byte-identical on every run.
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createWolf, createDeer } from './creatures.js';

export const SHOTS = ['day', 'gather', 'night', 'build'];

// Put the player somewhere readable and point the camera at them.
function stage(state, x, y) {
  state.player.x = x;
  state.player.y = y;
  state.cam.x = x - 640;
  state.cam.y = y - 360;
  state.cam.x = Math.max(0, Math.min(2600 - 1280, state.cam.x));
  state.cam.y = Math.max(0, Math.min(1800 - 720, state.cam.y));
}

// Pin a creature's animation phase and speed so a staged frame is identical
// on every run (the creators use Math.random for live play).
function pin(creature) {
  creature.walkPhase = 1.0;
  creature.speed = 150;
  return creature;
}

export function applyShot(state, name) {
  const world = state.world;
  const p = state.player;
  p.inv = { wood: 6, stone: 4, berry: 3, fibre: 2, mushroom: 1, meat: 0, cooked: 1 };
  state.messages = [];
  state.wolves = [];
  state.deer = [];
  state.particles = [];

  if (name === 'day') {
    // A bright morning in the clearing: trees, pond and flowers around the survivor.
    state.time = 0.28; state.day = 1;
    p.hp = 100; p.hunger = 92;
    p.selected = 0;
    stage(state, 1180, 830);
    state.deer.push(pin(createDeer(1010, 720)));
    state.deer[0].state = 'graze';
    state.deer.push(pin(createDeer(1560, 1010)));
    state.deer[1].state = 'graze';
    state.messages.push('Day 1 — gather wood, stone and berries before dark.');
  } else if (name === 'gather') {
    // Mid-chop: the axe is mid-swing, wood chips fly, a berry bush waits nearby.
    state.time = 0.34; state.day = 1;
    p.hp = 96; p.hunger = 84;
    p.selected = 0;
    p.attackAnim = 0.12;
    const tree = world.trees.find((t) => t.hp === 3 && Math.hypot(t.x - 1300, t.y - 900) < 500);
    const tx = tree ? tree.x : 1300;
    const ty = tree ? tree.y : 900;
    if (tree) tree.hp = 2;
    stage(state, tx - 48, ty + 26);
    p.swingX = tx; p.swingY = ty;
    p.inv.wood = 9; p.inv.stone = 2;
    state.particles.push(
      { x: tx, y: ty - 30, vx: 0, vy: -40, life: 0.3, max: 0.5, color: '#c98f4e', size: 7 },
      { x: tx - 12, y: ty - 44, vx: 0, vy: -30, life: 0.25, max: 0.5, color: '#e8b878', size: 6 },
      { x: tx + 10, y: ty - 36, vx: 0, vy: -35, life: 0.28, max: 0.5, color: '#c98f4e', size: 6 },
    );
    state.messages.push('+2 wood from the pine. Berries grow on the bushes nearby.');
  } else if (name === 'night') {
    // Deep night at the campfire: torches lit, three wolves circling the light.
    state.time = 0.78; state.day = 1;
    p.hp = 78; p.hunger = 61;
    p.selected = 0;
    world.structures.push(
      { type: 'campfire', x: 1300, y: 900, fuel: 1 },
      { type: 'torch', x: 1150, y: 830 },
      { type: 'torch', x: 1450, y: 830 },
    );
    stage(state, 1300, 960);
    const w1 = pin(createWolf(1080, 760)); w1.state = 'stalk'; w1.facing = 1;
    const w2 = pin(createWolf(1540, 780)); w2.state = 'stalk'; w2.facing = -1;
    const w3 = pin(createWolf(1400, 720)); w3.state = 'chase'; w3.facing = -1;
    state.wolves.push(w1, w2, w3);
    state.messages.push('Night! Wolves hunt — stay inside the firelight.');
  } else if (name === 'build') {
    // Golden dusk: campfire, shelter and log walls — a camp that can hold the night.
    state.time = 0.52; state.day = 1;
    p.hp = 100; p.hunger = 88;
    p.selected = 2;
    world.structures.push(
      { type: 'campfire', x: 1300, y: 900, fuel: 1 },
      { type: 'shelter', x: 1300, y: 892, hp: 80 },
      { type: 'wall', x: 1140, y: 990, hp: 60 },
      { type: 'wall', x: 1460, y: 990, hp: 60 },
      { type: 'wall', x: 1300, y: 1060, hp: 60 },
      { type: 'torch', x: 1180, y: 860 },
    );
    stage(state, 1300, 980);
    state.deer.push(pin(createDeer(1560, 760)));
    state.deer[0].state = 'graze';
    p.inv.wood = 4; p.inv.stone = 1;
    state.messages.push('Shelter raised! The camp is ready for the night.');
  } else {
    state.time = 0.28; state.day = 1;
    stage(state, 1300, 900);
  }
  state.animT = 1.6; // a fixed animation clock, so flicker and sway freeze
  state.shot = true;
}

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot || !SHOTS.includes(shot)) return null;
  return shot;
}
