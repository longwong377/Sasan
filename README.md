# Mard ō Mard

*Mard ō mard* is Middle Persian for "man against man", the call to single combat. Pronounced "mard oh mard". The game was called Sasan until December 2026, so the repository, some file names and the browser's saved games still are.

A third-person melee game in the browser, set in the last sixty years of Sasanian Persia. Weapons are physical objects: how fast, how heavy and at what angle they land decides what happens.

## Play

```bash
npm install
```

```bash
npm run dev
```

- **The story**: one house, from the revolt of 591 to 651, the year the empire fell. It need not: win enough of its great days and history turns, into a fifth part and an ending where it stands. Pick your road across a painted map: duels, battles with your own men, meetings, markets, home. Wounds come with you. If you die, someone of your house goes after you.
- **Learn to fight**: eleven short steps, then a gentle fight.
- **A single fight**, **A battle**, **Practise on a dummy**: no story, nothing kept.

| Control | Does |
|---|---|
| Hold left mouse, move, let go | Cut the way the mouse moved. Push up to thrust |
| Hold right mouse, move | Guard the side the blow is coming from |
| Mouse | Turn. Turning into a swing makes it hit harder |
| W A S D, Shift | Step; run, or spring to a side |
| Space, C | Jump, crouch |
| X or Alt with a step | Lean with your feet planted |
| Q, F | Call off a swing, kick |
| E | Shove, finish a beaten man, take up or draw a weapon |
| G, R | Seize him, throw your weapon |
| Tab, V, H, Esc | Next foe, free camera, look through the helmet, pause |

Keys can be changed, and gamepads work, from the title screen. Settings hold difficulty, guard help, slow motion, blood, text size, brightness and picture quality.

The picture uses WebGL 2. WebGPU can be tried with `?webgpu`, but has not been checked.

## How it is built

- `src/sim`: the fight itself, 240 steps a second, no graphics or browser code. The same seed gives the same fight. Player and computer both act through one small `Intent`.
- `src/game`: picture, sound, music, input, the book, and the story (`saga.ts`, `scenes.ts`, `people.ts`, `legends.ts`).
- `src/vendor`: the Jolt physics engine, rebuilt with SIMD so a fight runs about three times faster. `docs/DESIGN.md` says how.
- `tools/forge`: the Python scripts that sculpt, paint and light everything in `public/assets`.
- `tools/arena.ts`, `tools/story.ts`: the computer plays itself, one bout or whole campaigns, and prints who wins and why.
- `test`: `npm test`.
- `docs/SOURCES.md`: what is evidence and what is guesswork. `docs/DESIGN.md`: the plan.
- `desktop`: a downloadable build. `npm run build`, then `npm install` and `npm run pack:win` (or `pack:linux`, `pack:mac`) in that folder.
