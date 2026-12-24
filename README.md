# Sasan

A third-person melee game in the browser, set in Sasanian Persia during the civil war of 628 to 632. Weapons are physical objects: how fast, how heavy and at what angle they land decides what happens.

## Play

```bash
npm install
```

```bash
npm run dev
```

- **Take the road**: seven stops from the family yard to the empty throne. After each win you take one thing, then one gift in a dream. Wounds come with you. If you die, someone of your house goes after you, and whoever killed you has your weapon.
- **A single fight**: pick a weapon and one of eight men.
- **Practise on a dummy**: nobody can be hurt, and every swing is measured.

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

The picture uses WebGL 2. WebGPU can be tried in Settings or with `?webgpu`, but has not been checked. Blood can be turned off there too, and foes made gentler.

## How it is built

- `src/sim`: the fight itself, 240 steps a second, no graphics or browser code. The same seed gives the same fight. Player and computer both act through one small `Intent`.
- `src/game`: picture, sound, music, input, the book, and `run.ts`, the rules of the road.
- `tools/forge`: the Python scripts that sculpt, paint and light everything in `public/assets`.
- `tools/arena.ts`, `tools/story.ts`: the computer plays itself, one bout or whole campaigns, and prints who wins and why.
- `test`: `npm test`.
- `docs/SOURCES.md`: what is evidence and what is guesswork. `docs/DESIGN.md`: the plan.
