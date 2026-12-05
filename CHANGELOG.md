# Changelog: 100 improvements

Verified: typecheck, 37 sim tests, production build, headless-Chrome smoke test (no console errors). Not verified: real GPU, Safari, physical gamepad, human playtest, and the audio additions by ear.

## Gameplay and feel (1-30)
1. Coyote time 0.12 s. 2. Jump buffer 0.16 s. 3. Apex hang when jump is held. 4. Roll-jump momentum boost. 5. Down+jump drops through one-way platforms. 6. 0.6 s invulnerability after swapping heroes. 7. Hitstop on taking damage. 8. Hitstop on kills. 9. Hitstop on boss hits. 10. Boss-death slow motion. 11. 2.5 s respawn invulnerability. 12. Frosty takes double fire damage. 13. Pit rescue: first fall costs a heart and returns you to the last safe spot. 14. Stomp combos. 15. Combo candy bonus. 16. "Stomp combo" toast. 17. Checkpoints fully heal. 18. Larger ornament and letter pickup reach. 19. Assist magnet for ornaments and letters. 20. Drones swoop. 21. Mall Santa gifts ricochet once. 22. Boss minion cap of 4. 23. Boss heart pickup on each phase change. 24. Slam telegraph tracks the player. 25. Tutorial hints in the first level. 26. Toast queue so messages don't overwrite. 27. Level par times. 28. S/A/B/C ranks. 29. Rescue count tracked. 30. Best combo tracked.

## Visuals (31-60)
31-33. Contact-shadow blobs under hero, partner and enemies. 34. Run dust. 35. Roll afterimages. 36. Dash afterimages. 37. Frosty steam near fire. 38. FOV kick at speed. 39. Look-down camera when falling fast. 40. Win-camera zoom. 41. Red hurt tint. 42. Abyss shimmer. 43. Hero rim light. 44. Boss aura. 45. Slam target ring. 46. Projectile trails. 47. Elf hook-anchor highlight. 48. Pulsing ornaments. 49. Flickering checkpoint lamps. 50. Exit gate sparkles. 51. Minion pop-in scale. 52. Roll-jump effect. 53. Drop-through effect. 54. Rescue effect. 55. Swoop effect. 56. Boss ring burst. 57. Win pose. 58. Brighter candy glow. 59. Clouds, stars and sun in themes. 60. Title screen cycles heroes and animations.

## Audio (61-72)
61. Footsteps. 62. Heartbeat at 1 HP. 63. Chase rumble. 64. Level start jingle. 65. Stereo panning of effects. 66. Per-theme ambient loops. 67. Music ducks while paused. 68. Boss music ramps by phase. 69. Candy pickup pitch streak. 70. Combo pitch rise. 71. Swoop, roll-jump, rescue and drop sounds. 72. M toggles mute.

## UI and settings (73-99)
73. Hover sounds. 74. Continue button on the title. 75. Hero stat bars. 76. Map totals header. 77. Rank letters on map nodes. 78. Ornament dots on map nodes. 79. Goal line on level banner. 80. Low-HP heart pulse. 81. MERRY letter pop. 82. Chase distance text. 83. Pause controls list. 84. Results: par time. 85. Results: best combo. 86. Results: rescues. 87. Results: rank medal. 88. Best rank saved. 89. Screen shake toggle. 90. Reduce flashing toggle. 91. FPS counter toggle. 92. Auto-lower graphics. 93. Camera distance slider. 94. Fullscreen button. 95. Pause on window blur. 96. F fullscreen hotkey. 97. F3 FPS hotkey. 98. R restarts from pause. 99. Enter/Space continues from results.

## Infrastructure (100)
100. Three.js split into its own chunk, plus new tests (pit rescue, drop-through, combos, ranks, Frosty fire, boss hitstop).

# Hero visual upgrade (100) and iOS UI

Heroes (details live in `src/render/heroDetail.ts`):
- 1-3 (all heroes): eye sparkles, eyebrows, cheek blush. 4 (all heroes): smoother, higher-poly spheres.
- Frosty 5-20: twig fingers (two hands), carrot ridges, hat buckle, holly, second scarf tail, scarf stripes, fringe, snow lumps, button shine, snow feet, frost halo, sparkles.
- Pip the Elf 21-36: hat band, hat badge, second bell, curled toes, belt buckle, zigzag collar, scalloped hem, buttons, cuffs, freckles, earrings, hair tufts, bell glow.
- Rudy 37-52: inner ears, extra tines, velvet tips, nostrils, chest fur, hooves, fetlocks, harness, bells, saddle blanket, back spots, fluffy tail, glowing nose.
- Mall Santa 53-68: glasses, bridge, elastic strap, badge, mismatched buttons, price tag, sequin belt, fur cuffs, boot buckles, lanyard, mustache, bushy brows, bow-tie knot.
- Santa Claus 69-84: buckle ring, gold buttons, hem embroidery, fur cuffs, boot fur, boot buckles, mustache, spectacles, hat star, pompom glow, sack rope, toys, golden aura.
- Big Jolly 85-100: collar, cuffs, hem rib, buckle, suspenders, double chin, stubble, side tufts, glasses, sneaker soles, laces, knee patches, jingle pin.

Some of these are very small details, and a few overlap with the shared face items. Tuning of positions was checked on one screenshot per hero only.

UI: every corner is square (global rule), iOS system font stack, system blue/green/red/yellow, translucent blurred materials, hairline borders, flat buttons, iOS-style switches and sliders.
Grade: tone curve softened so snow no longer blows out.

# Map detail and graphics modes
- Six graphics modes: Potato, Low, Medium, High (3x map detail), Ultra (10x, the default), Supercomputer (20x). Each sets resolution scale, shadow size, post-processing, anti-aliasing, particles and map detail.
- Map detail: scenery density now scales with the mode, plus a new detail layer (ground sheet, thousands of instanced pebbles, crystals, sprinkles and candles, twinkling fairy lights, layered mountain ridges). Sparse foreground framing is not multiplied so it can't block the camera.
- World map screen: per-world icon, colour and cleared progress bar; panels fit their content so the scene shows through.
- Auto-lower graphics now steps down one mode at a time. Existing saves move to Ultra once.
- Not verified: frame rate on real hardware (headless Chrome uses a software renderer), so Ultra and Supercomputer may be heavy on weaker machines.

# Mobile mode
- On-screen controller (sliding D-pad, Jump, Roll, Special, Swap, Pause) shown automatically on phones and tablets; Settings has Touch controls: Auto / Always on / Off.
- Multi-touch safe (move and jump together), light haptic tap where supported, no page scroll, bounce or zoom under the controls.
- iPhone details: viewport-fit cover with notch safe areas, add-to-home-screen fullscreen meta tags, audio unlocks on first touch, "rotate your phone" screen in portrait.
- Phone layout: world map scrolls sideways with snap, compact HUD and buttons on short screens, 44px+ tap targets, touch-friendly hints. First run on a touch device starts on Medium graphics.
- Tested in an emulated iPhone 14 (landscape, touch events) in headless Chrome: move, jump, pause and rotate screen. Not tested on a physical iPhone, Safari audio, or real-device frame rate.

# Ten new heroes (16 total)
Crumb (gingerbread runner, Sugar Sprint dash), Colonel Crack (nutcracker, Crack Shot shockwave), Waddles (penguin, belly slide, flap glide), Bruno (polar bear, Paw Slam), Halo (angel, double jump, floaty, Halo Spin), Cinder (imp, double jump, Ember Dash), Private Tin (toy soldier, rapid Drum Roll throw), Flurry (snow fairy, glide, Snow Blink), Shelfie (elf on the shelf, double jump, hook), Yule (straw goat, Horn Charge).
- Each has its own procedural model, stats, special and partner perk. Specials are now data driven (`kind`, `spT`, `spS`, `spCd`), and partner perks come from each hero's `perk`.
- Hero select screen: four-column grid, info panel beside it with Make lead and Make partner buttons (works on touch).
- 17 new tests cover all 16 heroes. Balance is untested by hand: stats and specials are my estimates.

# Fine hero detail (about 100x)
- Every hero now grows thousands of instanced surface details: fur and felt tufts, knit bumps, feathers, straw blades, sugar crystals, scales, snowflakes, brass studs and glitter, placed over the body and head (`src/render/heroFine.ts`). Faces are kept clear.
- Counts scale with the graphics mode. Average per hero: Potato 105, Medium 423, High about 1,270, Ultra 4,225, Supercomputer 8,450, on top of about 42 hand-built parts. At Ultra that is about 100x the previous detail. Heroes rebuild automatically when you change the mode.
- Measured in headless Chrome only. Frame cost on real hardware is unmeasured (the extra detail is instanced and only the lead and partner are drawn).

## Toyland heroes (16 original look-alikes) + fixes
- 16 new heroes (32 total), original designs with new names: lumi, fiddle, molar, nugget, daisy, pounce, jester, dotty, blizzo, choo, dusty, finch, dolly, sinker, tinsel, stag. New `leap` special.
- Fix: rolling/snowball hero pivot now centred on the body so it no longer sinks into the platform.
- Fix: white bands under pine tiers; snow only caps the top tier.

## Show-inspired batch 2 (16 more original heroes, 48 total)
- cogsby, twirl, cymbo, patch (toy-shelf), tubby, ripple, jugsy, croak, riffraff (river jug-band), chainsy, scrimp, quill, bowler (carol-style), goggles, puff, glim (suburban-holiday). All original designs with new names.
- These share one body template with per-hero props and colours, so they are less hand-detailed than the first 32.

## iOS UI pass 2 (100 changes)
- 91 numbered CSS items (see "iOS pass 2" in src/style.css): safe-area insets, 44px tap targets, focus rings, press states, grouped inset lists, section headers, sheet/toast animations, select chevrons, reduced-motion and high-contrast support, small-screen and landscape fixes. Corners stay square (global radius 0).
- 9 behaviour changes in src/ui/ui.ts: settings grouped under Graphics/Gameplay/Audio/Data/Controls, sticky nav bar with Done, destructive Erase styling, hero search with empty state, keyboard-activatable hero cards, dialog roles for overlays, auto-focus on menu actions, light tap haptic on buttons.

## Hero detail x10 on High and above
- Instanced fur/studs/sparkles per hero multiplied by 10 on High, Ultra and Super (~10k, ~35k, ~70k per hero). Medium and below unchanged so phones stay fast. Rebuild takes ~0.2 s at Ultra in headless Chrome; real GPU cost is not measured.

## Release polish (tutorial, assist, goal, feedback, help)
- Teaching tips: each shows once ever (saved), the first time you meet ice, crumbling floors, bounce pads, belts, thin platforms, moving platforms, cracked floors, hook anchors and checkpoints, plus the level-1 move tips.
- Stuck help: after 3 deaths in the same spot a tip suggests roll, swap and a higher jump.
- First-timer assist: +1 heart and +2 lives in worlds 1-2 until a level is cleared; +1 heart on any level after 6 deaths there.
- Death log per level, shown as "Hardest levels for you" in Settings (data to tune difficulty from real play).
- Goal pill in the HUD shows distance and direction to the exit.
- "Special is recharging" message when the special is pressed too early.
- "How to play" card (device-aware controls) on first Play, on the title and in the pause menu.
- Fixed key names in menus (was "↔L / A").

## Attention fixes (five)
1. Hero unlocks: the first 8 heroes are open, the rest unlock with points (2 per cleared level, +1 per ornament, +1 per full MERRY). Heroes screen is grouped by playstyle and shows locked heroes with points needed. Results screen announces new heroes.
2. World mechanics: wind gusts (ice world), sticky honey (ginger), steam vents that lift you (workshop; also some mixed levels). Each has a first-time tip and unit tests.
3. Collectibles matter: ornaments and MERRY now unlock heroes. Candy arcs are about 35% thinner and 65 candy gives a life (was 100).
4. Less friction: Play/Continue starts the next level directly (Levels button opens the map), results appear sooner and can be skipped with jump/special.
5. Enemy variety and boss teaching: enemies are tinted per world and walk faster in later worlds; boss tips explain each attack and that the boss can only be hurt when dizzy.

## Cozy look
- Warm sun and sky light, warm shadows instead of cold blue, lifted blacks, slightly calmer colour, softer PCF shadows.
- Film/paper look: coarse grain that flickers at 12 fps (stop-motion feel), paper-fibre mottling, stronger vignette, far less colour fringing.
- Felt/paper grain bump map on every material and a matte floor on roughness, so surfaces read less like smooth plastic.
- Scenery (trees and props) gets a small deterministic lean and squash so nothing is perfectly regular.

## Default graphics: High
- New and existing saves move once to High (phones that already auto-picked Medium keep it). Ultra and Super stay one tap away in Settings.

## Claymation mode (Settings > Claymation mode)
- Clay materials (very matte, thumbprint bump), warmer and grainier grade, 12 fps stop-motion posing for heroes and enemies with small frame-to-frame jitter, and wobblier scenery.
- Real-time effect in the existing renderer. It is NOT pre-rendered Blender sprites or maps.

## Unlock everything
- The Settings toggle now opens all 48 heroes and all 20 levels (including boss and auto-run stages). Difficulty, practice mode and every other setting were never locked.

## Claymation button
- 🧱 Claymation On/Off button on the title screen, level map and pause menu, plus a K hotkey (title, map, pause and in-level).

## Claymation on by default
- New saves, and old saves that never touched the toggle, start with Claymation on. Switch it off from the title, map, pause menu, Settings or with K.
