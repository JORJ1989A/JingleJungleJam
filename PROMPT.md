# OneShotB: one-shot build prompt

Paste everything below the line into a fresh Claude Code session pointed at the OneShotB repo.

---

Build **"Jingle Jungle Jam"** (working title), an original 3D side-scrolling platformer in the spirit of the classic 2.5D "barrel-and-banana" platformers: lush, pre-rendered-looking 3D scenery, chunky characters, tight momentum-based platforming, and a camera that follows along a 2D track through a 3D world. Everything (characters, names, levels, music, art) must be original. Do not copy any existing game's characters, logos, level layouts or audio.

## Premise
A holiday-themed world where the North Pole's Gift Vault has been looted by the Grumble King and his Coal Crew. The player picks a hero and runs, rolls and bounces through five worlds to recover the Golden Sleigh Bell.

## Playable heroes (pick on a select screen, swap at checkpoints)
Each has the same core moves (run, jump, roll attack, ground pound) plus one signature trait:
1. **Frosty the Snowman**: wide and round. Rolls into a snowball for a long, fast roll. Melts a little in hot zones (health drains faster), refills at ice patches.
2. **Elf**: small and nimble. Double jump and a grappling candy-cane hook.
3. **Reindeer**: fast. Charge dash that breaks crates, with a short glide using antlers.
4. **Mall Santa**: tired, grumpy, tinsel-clad. Throws gift boxes as projectiles and bounces off enemies higher than anyone.
5. **Real Santa**: majestic and slightly floaty. Sack-swing spin attack and a brief sleigh-bell sprint.
6. **Fat Man** (a jolly big guy in a holiday sweater): heaviest. Belly bounce and ground pound that breaks floors, and he cannot be knocked back.

Support a second hero as a partner who can be tagged in, like a buddy mechanic (press a key to swap which hero leads; the other trails behind and grants a passive bonus).

## Core gameplay
- Side-scrolling 2.5D movement with depth lanes for scenery, plus occasional "barrel cannon" style gift-cannons that launch the player between sections.
- Collectibles: candy canes (like bananas, 100 = extra life), golden ornaments (hidden, 3 per level), and letter tiles spelling M-E-R-R-Y in each level.
- Enemies: coal lumps, angry nutcrackers, snow gremlins, grinch-style goblins, wind-up toy soldiers. Each with clear telegraphing. Stomp, roll or throw to defeat.
- Secrets: hidden bonus rooms, breakable walls, shortcut routes.
- Checkpoints (snowy lanterns), health as 3 hearts, lives system.
- Vehicles/set pieces: mine-cart style sled ride, a vine-and-ice-rope swing section, a rising-water-to-rising-hot-cocoa chase, a gift-conveyor-belt factory.

## Content for ~45 minutes of play
Five worlds with 3 levels each plus a boss per world, about 3 minutes per level and a bit over 2 minutes per boss, tuned to around 45 minutes for a first playthrough:
1. **Candy Cane Forest**: tutorial feel, gentle slopes, bounce mushrooms (gumdrops).
2. **Frozen Lake Ferry**: slippery ice physics, cracking floors, sled ride.
3. **Gingerbread Village**: tight vertical platforming, gift cannons, oven-fire hazards.
4. **Mall of Madness**: escalators, shopping-cart ride, fountain jumps, department store boss.
5. **North Pole Workshop**: conveyor belts, toy-robot enemies, final showdown with the Grumble King.

Every boss has 3 phases with readable patterns. Include a world map between worlds and a results screen (time, ornaments, letters, secrets).

## Visual and audio target
- Polished "AAA" 3D look: rich colour grading, soft global-illumination-style lighting (baked-look light and ambient occlusion), volumetric-style fog and god rays, snow and particle effects, parallax backgrounds, depth of field on far layers, squash-and-stretch animation on every character.
- Clean chunky silhouettes, readable at a glance, exaggerated expressive faces.
- Dynamic music that layers per world (jingle-bell motifs, brass, upright bass) and satisfying SFX. If real assets are not possible, synthesise audio procedurally with Web Audio.
- Smooth 60 fps target with a quality setting.

## Tech
- Browser game using **TypeScript + Three.js + Vite**, no external paid assets. Generate models procedurally or from primitives with good materials, shading and animation. Keep everything in the repo so `npm install && npm run dev` just works.
- Data-driven levels (JSON or TS files) so new levels are easy to add.
- Keyboard and gamepad support, with remappable keys.
- Save progress to localStorage.
- Include a README with controls, how to run, and how to add a level.

## Process
1. Plan the architecture briefly in the README (engine loop, physics, level format, character system).
2. Build in vertical slices: movement and camera, one hero, one level, then enemies, then the other heroes, then remaining levels and bosses.
3. Add basic tests for physics and level loading and run them.
4. Playtest by running the game headlessly where possible and fix issues found.
5. Commit in meaningful steps on a feature branch and open a pull request when done.

Be honest in the README about anything unfinished. Prefer a fully working, fun, polished smaller scope over broken ambitious scope.
