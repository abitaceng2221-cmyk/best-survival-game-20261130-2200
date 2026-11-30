# Emberwood — a survival game

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/abitaceng2221-cmyk/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/abitaceng2221-cmyk/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

**Emberwood** is a 2D survival game played in a desktop browser. You wake in a
pine clearing with an axe, an empty stomach, and one day of light. Gather wood,
stone, berries and fibre while the sun is up, build a campfire and raise a
shelter over it, and when night falls hold the firelight — grey wolves hunt in
the dark and fear the flames. Deer graze by day; rain comes and goes; every
dawn you survive is a small victory.

## How to play

- **Gather** — stand near a pine, rock, berry bush, tall grass or mushroom and
  press **E** (or click it with the axe). Trees give wood, rocks give stone,
  bushes give berries, grass gives fibre, mushrooms are a snack.
- **Eat** — press **F** to eat the best food you carry. Berries fill hunger;
  raw wolf meat is risky, but press **Q** by a campfire to roast it first.
- **Build** — pick a slot with **1–4** and click the ground: a **torch**
  (2 wood + 1 fibre), a **campfire** (5 wood + 3 stone), a **log wall**
  (4 wood). Press **B** near a campfire to raise a **shelter** over it
  (8 wood + 2 stone + 4 fibre). Wolves will not cross firelight or walls,
  and standing in the warmth slowly heals you.
- **Fight** — click or press **Space** to swing the axe. A wolf takes two
  solid hits and drops raw meat. Its bite costs 9 health.
- **Survive** — hunger drains all day; at zero, health follows. A full day
  lasts 150 seconds. Survive as many nights as you can.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| E | Gather what is near |
| Click | Chop / attack, or place the selected building |
| Space | Axe swing |
| 1–4 | Select axe / torch / campfire / wall |
| F | Eat |
| Q | Cook meat at a campfire |
| B | Raise a shelter over a nearby campfire |
| P | Pause · R restart after game over · M mute |

## Files

- `game/index.html` — the page; loads the game as ES modules, no network.
- `game/src/main.js` — entry point, game state and the loop.
- `game/src/world.js` — the seeded clearing: trees, rocks, bushes, pond, day/night.
- `game/src/player.js` — movement, hunger/health, eating, gathering, building.
- `game/src/creatures.js` — wolves that hunt at night, deer that graze by day.
- `game/src/crafting.js` — shelter costs and hotbar affordability.
- `game/src/render.js` — all canvas drawing: world, creatures, firelight, HUD.
- `game/src/audio.js` — synthesized WebAudio sounds (no audio files).
- `game/src/input.js` — keyboard and mouse.
- `game/src/shots.js` — deterministic staged scenes for the screenshots.
- `game/src/random.js` — seeded RNG and small math helpers.
- `screenshots/` — four real renders of the game (day, gathering, night, camp).
- `main.ts` — the hand-in program (Node 22 stdlib): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json`.
- `serve.ts` — a tiny static server: `node serve.ts`, then open
  http://localhost:8080.

All art and sound are original and generated in code; the game loads nothing
from the network and stores nothing.
