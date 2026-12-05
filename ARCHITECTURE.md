# Architecture

- `src/sim/`: pure game logic, runs in Node (tests) and the browser. `game.ts` is the player, enemies, projectiles and level state; `boss.ts` the boss state machine; `levelgen.ts` builds levels from seeded segment tokens; `levels.ts` is the 20 level definitions; `heroes.ts` is hero stats, specials (`kind`, `spT`, `spS`, `spCd`) and partner perks (`perk`).
- `src/render/`: Three.js only, never imported by the sim. `renderer.ts` (scene, camera, post-processing, graphics modes), `models.ts`, `heroes2.ts` and `heroDetail.ts` (procedural hero models), `heroFine.ts` (instanced fur, felt and glitter), `themes.ts` (world scenery and the detail layer), `fx.ts` (particles).
- `src/engine/`: input (keyboard, gamepad, touch), audio (procedural Web Audio), save (localStorage, save codes).
- `src/ui/`: DOM menus and HUD (`ui.ts`) and the touch controller (`touch.ts`).
- `src/main.ts`: the app loop that ties input, sim, renderer, audio and UI together.

Graphics modes (Potato to Supercomputer) live in `QCFG` in `renderer.ts`. They set resolution, shadows, post-processing, particles, and the detail multiplier used by the scenery and hero fine detail. Hero detail has a budget test in `tests/sim.test.ts`.

To add a hero: add its id to `HeroId`, add a `HEROES` entry (stats and special), add a model case, and add a `SPECS` entry in `heroFine.ts`. The tests then cover it automatically.
