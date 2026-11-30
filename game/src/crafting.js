// Crafting and building for Emberwood: what each structure costs, what it does,
// and the shelter — the one big build that turns a camp into a home.
import { SLOTS } from './player.js';
import { dist } from './random.js';
import { inPond } from './world.js';
import { sfx } from './audio.js';

// The shelter costs more and is placed from the campfire slot's bigger sibling:
// hold the campfire slot and press B near your fire to raise a roof over it.
export const SHELTER_COST = { wood: 8, stone: 2, fibre: 4 };

export function shelterCostText() {
  return `${SHELTER_COST.wood} wood + ${SHELTER_COST.stone} stone + ${SHELTER_COST.fibre} fibre`;
}

// Raise a shelter over the nearest campfire, if the player can afford it.
export function tryShelter(state) {
  const p = state.player;
  if (!p.alive) return null;
  const fire = state.world.structures.find(
    (s) => s.type === 'campfire' && dist(s.x, s.y, p.x, p.y) < 220,
  );
  if (!fire) return 'Stand near a campfire and press B to raise a shelter over it.';
  if (state.world.structures.some((s) => s.type === 'shelter' && dist(s.x, s.y, fire.x, fire.y) < 120)) {
    return 'This campfire already has a shelter.';
  }
  for (const [res, n] of Object.entries(SHELTER_COST)) {
    if (p.inv[res] < n) return `A shelter needs ${shelterCostText()} — you have ${p.inv.wood} wood, ${p.inv.stone} stone, ${p.inv.fibre} fibre.`;
  }
  for (const [res, n] of Object.entries(SHELTER_COST)) p.inv[res] -= n;
  state.world.structures.push({ type: 'shelter', x: fire.x, y: fire.y - 8, hp: 80 });
  sfx.craft();
  state.messages.push('Shelter raised! Sleep the night safe — wolves will not cross it.');
  return 'Shelter raised over your campfire.';
}

// Hotbar slot descriptions for the HUD, with live affordability.
export function slotAffordable(player, slot) {
  const cost = { torch: { wood: 2, fibre: 1 }, campfire: { wood: 5, stone: 3 }, wall: { wood: 4 } }[slot.id];
  if (!cost) return true;
  return Object.entries(cost).every(([res, n]) => player.inv[res] >= n);
}

export { SLOTS };
