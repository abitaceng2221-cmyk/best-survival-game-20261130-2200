// Emberwood — a 2D survival game in a pine clearing. Gather by day, build a
// campfire and a shelter, and survive the wolves that hunt at night.
// Entry point: owns the game state, the loop, and the wiring between modules.
import { createWorld, DAY_LENGTH, isNight, nearestGatherable } from './world.js';
import { createPlayer, movePlayer, tryAttack, tryGather, tryBuild, eatFood, cookMeat, tickNeeds, SLOTS } from './player.js';
import { spawnCreatures, updateCreatures } from './creatures.js';
import { tryShelter } from './crafting.js';
import { createRenderer, render } from './render.js';
import { createInput } from './input.js';
import { unlockAudio, toggleMute, startCrackle, stopCrackle } from './audio.js';
import { applyShot, shotFromUrl } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shotName = shotFromUrl();

const state = {
  seed,
  world: createWorld(seed),
  player: createPlayer(),
  wolves: [],
  deer: [],
  particles: [],
  messages: ['Welcome to Emberwood! Gather wood, stone and berries before dark.'],
  time: 0.24, // morning of day 1
  day: 1,
  animT: 0,
  spawnT: 6,
  cam: { x: 1300 - 640, y: 900 - 360 },
  gatherTarget: null,
  gameOver: false,
  paused: false,
  shot: false,
  rainT: 40,
};

if (shotName) {
  applyShot(state, shotName);
  render(renderer, state);
  document.title = 'Emberwood shot ready';
} else {
  let last = performance.now();
  let wasNight = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.paused || state.gameOver) {
      if (input.wasPressed('restart') && state.gameOver) restart();
      if (input.wasPressed('pause')) state.paused = false;
      input.endFrame();
      render(renderer, state);
      return;
    }
    state.animT += dt;
    tick(state, dt);
    // Day/night transitions get their own sound.
    const night = isNight(state.time);
    if (night && !wasNight) { sfx.night(); state.messages.push('Night falls — wolves are coming. Get to your fire!'); }
    if (!night && wasNight) { sfx.dawn(); state.messages.push(`Dawn of day ${state.day}. You survived the night!`); }
    wasNight = night;
    render(renderer, state);
    input.endFrame();
  }
  requestAnimationFrame(frame);
}

function tick(state, dt) {
  const p = state.player;
  // Advance the clock; a new day begins at dawn.
  const prevTime = state.time;
  state.time += dt / DAY_LENGTH;
  if (state.time >= 1) { state.time -= 1; state.day++; }
  // Occasional rain, never in the first minute.
  state.rainT -= dt;
  if (state.rainT <= 0) {
    state.rainT = 45 + Math.random() * 60;
    state.world.rain = state.world.rain > 0 ? 0 : (Math.random() < 0.5 ? 0.7 : 0);
    if (state.world.rain > 0) state.messages.push('Rain — the fire still burns, but the night feels colder.');
  }
  // Camera follows the player, clamped to the world.
  state.cam.x = Math.max(0, Math.min(2600 - 1280, p.x - 640));
  state.cam.y = Math.max(0, Math.min(1800 - 720, p.y - 360));
  // Mouse position in world coordinates, for chopping and building.
  input.mouse.worldX = input.mouse.x + state.cam.x;
  input.mouse.worldY = input.mouse.y + state.cam.y;

  movePlayer(state, dt, input);
  tickNeeds(state, dt);
  spawnCreatures(state, dt);
  updateCreatures(state, dt);

  // Particles drift and fade.
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  // Keep the toast log short.
  if (state.messages.length > 40) state.messages = state.messages.slice(-40);

  // The nearest thing worth gathering, highlighted for the player.
  state.gatherTarget = p.alive ? nearestGatherable(state.world, p.x, p.y, 95) : null;

  // Campfire crackle when the player stands in the warmth.
  const nearFire = state.world.structures.some(
    (s) => s.type === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < 210,
  );
  if (nearFire) startCrackle(); else stopCrackle();

  // Actions.
  if (input.wasPressed('gather')) tryGather(state);
  if (input.wasPressed('eat')) {
    const msg = eatFood(p);
    if (msg) state.messages.push(msg);
  }
  if (input.wasPressed('cook')) {
    const msg = cookMeat(state);
    if (msg) state.messages.push(msg);
  }
  if (input.wasPressed('shelter')) {
    const msg = tryShelter(state);
    if (msg) state.messages.push(msg);
  }
  if (input.wasPressed('mute')) {
    state.messages.push(toggleMute() ? 'Sound muted (M).' : 'Sound on (M).');
  }
  if (input.wasPressed('pause')) state.paused = true;
  if (input.wasPressed('slot1')) { p.selected = 0; sfx.click(); }
  if (input.wasPressed('slot2')) { p.selected = 1; sfx.click(); }
  if (input.wasPressed('slot3')) { p.selected = 2; sfx.click(); }
  if (input.wasPressed('slot4')) { p.selected = 3; sfx.click(); }
  if (input.mouse.clicked && p.alive) {
    unlockAudio();
    if (SLOTS[p.selected].id === 'axe') {
      tryAttack(state, input, input.mouse.worldX, input.mouse.worldY);
    } else {
      const msg = tryBuild(state, input.mouse.worldX, input.mouse.worldY);
      if (msg) state.messages.push(msg);
    }
  }
  if (input.wasPressed('attack')) {
    unlockAudio();
    tryAttack(state, input, p.x + p.facing * 50, p.y);
  }
  // Screen-reader status line.
  statusEl.textContent = `Day ${state.day}, health ${Math.round(p.hp)}, hunger ${Math.round(p.hunger)}. Wood ${p.inv.wood}, stone ${p.inv.stone}, berries ${p.inv.berry}.`;
}

function restart() {
  const fresh = {
    world: createWorld(seed),
    player: createPlayer(),
    wolves: [], deer: [], particles: [],
    messages: ['A new dawn in Emberwood. Gather before dark.'],
    time: 0.24, day: 1, animT: 0, spawnT: 6,
    cam: { x: 1300 - 640, y: 900 - 360 },
    gatherTarget: null, gameOver: false, paused: false,
  };
  Object.assign(state, fresh);
}
