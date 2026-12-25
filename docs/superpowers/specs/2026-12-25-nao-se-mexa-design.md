# João Vitão: Não se Mexa — redesign

## Why
The first game works but looks and plays like a maze demo. The owner asked for everything to be
remade (story, map, HUD, textures, lighting), very realistic and polished. Only João Vitão and his
photo stay.

## Decided with the owner
- Completely new story and setting. João Vitão stays, and his photo is used unaltered.
- A hand-designed, furnished school instead of a random maze. Keys and pages move each run.
- Online is at my discretion. Voices and effects may use the free ElevenLabs credits only.

## The idea
The PNG is a photograph, so the game is about photographs. In the closed Colégio Santa Otília
(patron saint of eyesight), anyone who is photographed is slowly forgotten by the world and kept
in the picture. João Vitão is *literally* a photo that got loose: he was photographed moving.

| Rule of the world | How it plays |
|---|---|
| Who stands still gets fixed in the plate | When O Lambe-Lambe fires, run. Standing still is what loses. |
| Old plates are blind to red | Red light hides you from O Lambe-Lambe |
| João carries the darkroom's red lamp | He looks like the threat; he is the shelter |
| You were photographed as you walked in | The phone clock never moves; mirrors do not show you |

**O Lambe-Lambe** (Brazil's street photographers with a tripod and a black cloth) is the second
hunter: a box camera on three wooden legs. A mechanical bird sings before he shoots.
**João Vitão** chases you too. If he catches you, you wake at the entrance with a charged phone.

**Os Parados** are the class that stayed in the 1998 photo. They walk only while nobody watches them,
and three touches put you in the picture. The photo floor turns the main rule around: elsewhere
standing still loses, and here looking away does.

Five chapters: Térreo, Primeiro Andar, Ala Antiga (library, auditorium), A fotografia, Subsolo
(darkroom, studio). Each has its own task (fuses, lab code, slides, joining a torn photo, developing
the plate). Four endings.

**A fotografia** (added after the first polish pass) is the ground floor mirrored, in daylight, frozen
at 10h15 on 12 November 1998. Rooms the lens never reached are blank paper. Each piece of the photo
wakes more students and lowers the sun. Once the frame is complete it is dark, and only the
flashlight holds them. The way out is the cut-out on the bleachers. It has no João and no Lambe-Lambe.

## Approaches considered
1. **Rework the current files.** Quickest, but the tile maze and the 3,300-line page block a real school.
2. **WebGPU renderer.** Newer, but still slower and patchier on phones than WebGL in 2026.
3. **New modules on Three.js/WebGL 2, light baked offline (chosen).** Baked bounce light gives most of
   the realism at almost no cost per frame, so phones can run it. One shadowed flashlight is live.

## Shape
- Static site, no build step for players, works on GitHub Pages. Three.js is vendored (no CDN).
- Floors are lists of room rectangles, doors and furniture (`js/floors.js`, `js/furnish.js`).
  `js/plan.js` turns them into walls, colliders and nav.
- `tools/bake` (C++ path tracer) writes one lightmap and one probe grid per floor. Five light groups
  (moon, always-on, mains, and a flickering set of each lamp group) plus ambient occlusion fit in two
  stacked halves, so lightning, blackouts and restored power need no extra textures.
- The photo floor reuses the ground floor's plan. The baker has a daylight mode for it, and the sun fades live.
- Mains power is off on the ground floor until the fuses are in. It stays on for every later floor.
- Anything resting on furniture uses measured surface heights. `tools/conferir.mjs` checks them.
- Logic modules do not import the renderer, so they are tested in Node.
- Online keeps the host-authoritative MQTT model. Co-op plays the story. Versus and infection become
  rounds on one chosen floor.
- Quality adapts to the frame rate.

## Not goals
Gore. Changing João Vitão's face or photo. Accounts or servers.

## Must hold
Every key placement is solvable on every seed. A lost WebGL feature degrades instead of failing.
The photographed person is the sympathetic one.
