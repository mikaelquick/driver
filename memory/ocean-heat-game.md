---
name: ocean-heat-game
description: "Ocean Heat '99 — the PS1-style Three.js driving game in this folder; deploy target, file layout, design direction"
metadata:
  type: project
---

"Ocean Heat '99": PS1 Driver-style, Miami-inspired open-world game (Three.js r128 globals, no build step). Repo github.com/mikaelquick/driver (branch main), live on GitHub Pages https://mikaelquick.github.io/driver/ — pushing main deploys.

Script load order matters (shared globals): game.js, world.js, sea.js, life.js, fauna.js, air.js, spider.js, powerups.js, forms.js, waves.js, boss.js, nuke.js, map.js, rivals.js.

Added 2026-11-28: 25 vehicles in the menu (20 new car body types in bodyParts), every car has exhaust pipes + smoke, glossy Phong paint with live cube-camera reflections (ENV ping-pong), sun shadows following the player (setupShadows; off on mobile or ?noshadow). M = full map with click-waypoint + Dijkstra road route (map.js, also drives rival navigation); mute moved to K. rivals.js: 8 named AI rivals (different models) hunting beasts/police/animals with roof guns, tank & UFO morphs via prepForm; meet one → attack or ask; H near one → TEAM/FIENDER popup; team gets missions (wild beast pack, alien saucers with super lasers). Shipped in commit ce79cdc (pushed 2026-11-29). The planned 'space waves' aliens now partly exist as mission saucers (rivals.js buildSaucer); space dogs + space boss still not built.

Vehicles chosen in the menu: cars (tire/engine garage), heli + seaplane (air.js; no tire/engine rows). The spider is NOT a vehicle anymore (2026-11-28) — it is a transformation upgrade like UFO/tank (spider.js movement: Space = web swing, Shift = jump, climbs walls). Every round starts with a free crown ~35 m straight ahead (optional first pick).

Design direction as of 2026-11-28: turning into a light "survivor" game — king crowns spawn around the map (on radar, some underwater), pickup opens a 1–3 card picker; upgrades must be super simple and VISIBLE on the vehicle (roof machine gun that auto-shoots chasing police only with line of sight; transformations on F — UFO, tank, spider — morph the vehicle's own mesh keeping its colours; all transformations can be owned at once (no levels, max 1 each): F = UFO, C = tank, X = spider, camera moved to V, B = test hippo wave; UFO<->tank morph directly, spider goes via the vehicle; new forms = shape mapper + extras in forms.js). Police only chase after you kill someone (no red-light/speeding wanted), and no "POLISEN JAGAR DIG" banner — user wants it to feel real.

Waves (waves.js): game must stay chill — waves come rarely (first ~2–3 min, then 3–6 min gaps), with a 10 s warning + radar marker of where they come from. First wave: ~100 hippos from a sea-floor lair. Upgrades also include a shield bubble (very transparent). V key starts a wave (test helper).

Waves should feel OVERPOWERED/fun: hippos, crocs and mutants die in 1–2 shots; events (hippo wave, croc wave, nuclear-plant leak with mutants) every ~2–3 min. NO choice menus (user changed mind 2026-11-28): all transformations unlocked from start; round starts with two round weapon coins ahead (kpist / shotgun picture) — drive over one to get it; crowns and level-ups upgrade automatically (weapon, then shield). Test keys: B = sea wave, N = nuclear leak.

Game goal (planned 2026-11-28): beat bosses. Done: XP levels (level-up = a pick, not too often); sea boss "Kraken" (boss.js) in a carved abyss far out (cave triggers it, crocs+sharks guard, multiple movesets, follows you up to the beach, resets after 5 min without damage, everything unloads when far). Killing it stops hippo waves. NEXT (not built yet): space waves — grey big-eyed aliens in grey/black saucers that shoot and drop crates of monster-looking 'space dogs' (must look like monsters, behave like dogs); later a space boss you fly up to.

User rejected "hop out of vehicle as a spider on Enter"; later moved spider from vehicle list to transformation upgrade.

Related: [[user-swedish]], [[game-workflow]]
