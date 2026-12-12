# makefun-best-maze-game-20261212-1200

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/0xPaasepp/makefun-best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/0xPaasepp/makefun-best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**EMBERWICK — The Sunken Labyrinth**, entered in make.fun's “Make the best maze game” bounty. Three procedurally generated drowned depths, one lantern whose oil is always burning down: brass keys hide in dead ends and open the gates on your route, ember gems reward wrong turns, wraiths drink your light and add seconds to the clock, spikes break your stride, and a parchment map inks itself cell by cell as you walk toward the green exit beacon. Every run is timed, every step counted, and the final grade (S/A/B/C) weighs speed, gems and wraith touches. Canvas 2D with beveled wet stone, lantern darkness with remembered corridors, particles, screen shake and fully synthesised WebAudio sound — no assets, no network, no libraries.

## Play it

```sh
node serve.ts
```

Then open the printed address in a desktop browser. WASD or arrow keys (or hold the mouse) to walk, Shift to sprint, Enter to descend, R to restart. Add `?seed=42` for a different labyrinth; `?shot=cover|map|deep|clear` renders the deterministic screenshot scenes.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library. Screenshots are real browser renders of the game's own staged states, retaken with `node shots.mjs`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ddn7bre1&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
