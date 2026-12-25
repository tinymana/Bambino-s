# Progress and handoff notes

Read this first when picking the project up. Update it when something changes.

## Decisions from Ian
- Phone first. Every feature has to work with a thumb in portrait.
- Sam is hard to please, especially about pizza. Keep him funny. Never punish without a visible reason.
- Sam's look comes from the updated art (friendly smile, short dark curls, watermelon shirt, white towel). An older version of him with a mustache exists in one source image; it is cropped out of `rush.webp`.
- No emoji, no generic dashboard look. Colors: navy, watermelon pink, cream, mint, tomato red.

## How it fits together
| Folder | Job |
| --- | --- |
| `src/data` | All content: menu, crew, guests, shirts, dialogue, events, upgrades, modes |
| `src/sim` | The whole simulation. No DOM, no Three.js, so it runs headless at about 3,000x |
| `src/game` | Campaign (what persists between days) and saves (IndexedDB) |
| `src/view` | Three.js. Reads the sim, never writes to it |
| `src/ui` | HUD, screens, pizza mini-game, Sam's portrait |
| `src/audio` | Synthesized sound, music, Sam's mumble, optional voice clips |
| `src/site` | The website |

Things worth knowing:
- The task board (`sim/staff.ts`, `scanTasks`) is rebuilt from world state four times a second. Dropped work reappears by itself. Jobs are generators: `yield` a step, release things in `finally`.
- After every wait in a job, check the thing still exists. Guests leave while you walk.
- Every change to Sam's patience goes through `SamBrain.react` or `adj` with a reason the player can read.
- Events are data. Their `ops` are executed in `Director.op`.
- `sim/layout.ts` is the one floor plan for both pathfinding and rendering. Move things there.
- Saves are per day, not mid-shift. Quitting a shift restarts that morning.

## Built
First playable milestone, complete: 3D restaurant, controllable manager, autonomous Sam, crew, tables, ovens, full pizza production, seating to payment, delivery, cleaning, restocking, patience meter, emergencies, finances, dinner rush, review, saves.

Also in: career with 12 goals, hiring, morale, levels, relationships, suppliers, changing prices, 18 upgrades that show on the floor, 9 challenge shifts, endless, daily, nightmare, relaxed, sandbox, catering, inspections, regulars, seasons, extra locations, office meetings, inspection close-up, tutorial, achievements, charts, accessibility settings, save codes.

## Simpler than the brief, on purpose for now
- Extra locations are managed from the Career tab with a weekly result. You cannot walk around them.
- Two crew needs from the brief, energy and stress, are simulated; meals and personal schedules are not.
- Plates, boxes and trash are real counts. Individual glasses are not tracked.
- Sam and the crew speak in synthesized mumbles until clips are recorded.
- Large parties are capped at six, the biggest table.

## Next ideas
1. Play a full week on a real phone and tune from feel. The numbers so far come from a simulated player.
2. Record Sam's voice.
3. Walkable second location.
4. Mid-shift saves.

## Tuning
`npx tsx tests/probe.ts 0,.5,.9 7 6` plays 6 careers of 7 days for three skill levels and prints grades, money and what annoyed Sam. Target: doing nothing gets you fired within the week, a steady player gets mostly B and C with some A.
