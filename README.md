# Sasan: the duel

A first test of the fighting, before any art. One Persian and one Roman, both plain mannequins, in a grey yard.

## Play

```bash
npm install
npm run dev
```

| Control | Does |
|---|---|
| Hold left mouse, move, let go | Cut. The blade travels the way the mouse moved. Push up to thrust |
| Hold right mouse, move | Guard the side the blow is coming from |
| Mouse | Turn. Turning into a swing makes it hit harder, turning away delays it |
| W A S D, Shift, Space | Step, run, dodge |
| Q | Feint: call off a swing. Raising your guard does too |
| F, E | Kick, shove. E also picks up a weapon |
| C, R, Esc | Free the camera, restart, pause |

**Practise on a dummy** (in the menu): nobody can be hurt. Keys 1 to 4 choose what the dummy does, T slows time, B turns tiredness on, R starts over. The panel on the right gives the last swing on each side in numbers.

If the picture is blank or broken, turn on "Compatibility graphics" in Settings, or add `?webgl` to the address.

## How it is built

- `src/sim`: the fight itself. No graphics or browser code, fixed 240 steps a second, same seed gives the same fight. Player and computer both act through one small `Intent`, so another human can be plugged in later.
- `src/game`: picture, sound, input and words.
- `tools`: measurements. `npm run arena` makes the computer fight itself and prints who wins and why.
- `test`: `npm test`.
- `docs/SOURCES.md`: what is evidence and what is guesswork.
