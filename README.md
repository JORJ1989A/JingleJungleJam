# Jingle Jungle Jam

An original, holiday-themed **3D side-scrolling platformer** that runs in the browser (TypeScript + Three.js + Vite). Pick one of six heroes, run, roll and bounce through five worlds, and take back the stolen **Golden Sleigh Bell** from the Grumble King.

> Built in one shot from [`PROMPT.md`](./PROMPT.md). All characters, levels, art and music are original and generated in code: there are **no asset files**. Models are built from primitives with procedural textures, music and sound effects are synthesised with Web Audio.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm test           # simulation, level-generation and bot playthrough tests
```

## Controls (all remappable in Settings)

| Action | Keyboard | Gamepad |
|---|---|---|
| Move | Arrows / WASD | Stick / D-pad |
| Jump (hold for higher) | Space / Z | A (south) |
| Roll (breaks crates, defeats foes) | Shift / X | X (west) / RB |
| Hero special | C / E | B (east) / RT |
| Ground pound (in the air) | Down / S | Stick down / D-pad down |
| Swap lead and partner | Tab / Q | Y (north) / LB |
| Pause | Esc / P | Start |

## Heroes

Everyone can run, jump, roll and ground-pound. Each hero adds a signature move, and your **partner** gives you a passive perk while they trail behind you (swap any time).

| Hero | Special | Trait | As partner |
|---|---|---|---|
| Frosty (snowman) | Snowball: a long, invincible, steerable roll | Round and heavy-hitting | Rolls last 35% longer |
| Pip the Elf | Candy Hook to a hook anchor, otherwise an air-dash | Double jump | Jump 8% higher |
| Rudy the Reindeer | Antler Charge, a smashing dash | Fastest runner, hold jump to glide | 10% faster |
| Mall Santa | Gift Toss, a thrown gift that breaks crates and foes | Bounces 25% higher off enemies | Candy magnet |
| Santa Claus | Bell Spin, a hovering spin attack | Floaty fall | 50% longer safety time after a hit |
| Big Jolly (the fat man) | Belly Quake, a huge shockwave | Cannot be knocked back, biggest ground pound | Bigger ground pound |

## The game

* **5 worlds, 15 stages and 5 bosses**: Candy Cane Forest, Frozen Lake Ferry, Gingerbread Village, Mall of Madness, North Pole Workshop.
* Special stages: two **sled / cart auto-runs**, two **chase** stages (a runaway oven and a crushing press), gift-cannon sections, crumbling bridges, moving platforms, conveyor belts, fire jets, ice.
* Collect candy (100 = extra life), three **golden ornaments** per stage (one is always in a secret room), and the five **M-E-R-R-Y** letters. Find the breakable floors with the ground pound.
* Bosses have three phases with readable telegraphs. They are only vulnerable when dizzy: stomp, roll or throw to hit.
* Progress, best results and settings are saved in `localStorage`.

**Playtime:** an automated bot that only runs forward and jumps clears a stage in about 70 to 240 seconds, and the bosses add roughly two minutes each. A human exploring for secrets and dying a few times should land around **45 minutes** for a first playthrough. That is an estimate, not a measurement.

## Project layout

```
src/
  sim/        pure game logic, no rendering (runs under Node for tests)
    physics.ts   AABB movement against platforms (one-way, moving, crumbling, bouncy, belts)
    game.ts      player, enemies, projectiles, pickups, cannons, hero abilities, chase wall
    boss.ts      boss state machine and attack patterns
    levelgen.ts  deterministic level builder from segment tokens
    levels.ts    the 20 level definitions (data)
    heroes.ts    hero stats and partner perks
  render/     Three.js: models, five themes, particles, post-processing (bloom, grade, vignette)
  engine/     input (keyboard + gamepad, remapping), procedural audio, save data
  ui/         DOM menus, HUD, results, settings
tests/        vitest: physics, every level, boss flow, bot playthrough, moving-platform crossing
```

### Add a level

Levels are data. Open `src/sim/levels.ts` and add a row:

```ts
{ n: 21, world: 0, index: 3, name: 'My Level', theme: 'forest', difficulty: 0.3, segments: 40, mode: 'normal', music: 0,
  pool: ['run', 'walker', 'gap', 'crates', 'hill'], blurb: 'Short description.' }
```

`pool` lists the segment tokens the generator may use (see `SEG` in `src/sim/levelgen.ts`: `run`, `walker`, `nut`, `hop`, `fly`, `hog`, `crates`, `hill`, `gap`, `plat`, `bounce`, `spikes`, `crumble`, `moving`, `ice`, `cannon`, `secret`, `belt`, `fire`, `check`). To hand-author a level, add a `recipe: ['run', 'gap', ...]` array instead. Every non-boss stage automatically gets three ornaments, five letters and a checkpoint every few segments. `mode` can be `normal`, `autorun`, `chase` or `boss`.

## Testing and known limits

* `npm test` runs 31 tests: physics, every level's structure and determinism, the full boss flow, game over, a deterministic crossing of every moving-platform pit, and a scripted bot that finishes most stages with the real physics.
* The bot is deliberately simple, so it does not finish every stage (it struggles with timing on moving platforms and some auto-run gaps). That says something about the bot, not proof that those stages are unfair, but **no human has played this build yet**, so difficulty tuning is untested.
* Rendering was checked in headless Chrome with a software GL driver, including menus, every theme and boss arenas. It has not been run on a real GPU, Safari, or with a physical gamepad.
* "AAA polish" is approximated with lighting, shadows, bloom, colour grading, particles, squash-and-stretch and parallax, but the art is procedural primitives, not authored assets.
* The Elf's Candy Hook only latches onto hook anchors that appear in some gaps. Elsewhere the special is an air-dash.

## Recent additions
See [CHANGELOG.md](CHANGELOG.md). Extras: drop through platforms with Down+Jump, stomp combos, pit rescue, S/A/B/C ranks, settings toggles (shake, reduce flashing, FPS, auto graphics), hotkeys M (mute), F (fullscreen), F3 (FPS), R (restart from pause). 37 tests.
