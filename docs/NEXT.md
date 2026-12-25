# Where the work stands, and what comes next

Written so that the work can be picked up from this repository alone.

## Done lately
- Real cloth: coats, cloaks, sashes, ribbons, banners, horse tassels and flaps are simulated (`src/game/drape.ts`, `trappings.ts`). Garments are cut from a sewing simulation (`tools/forge/sew.py`) and hang in pleats (`build_gear.py`). `test/cloth.test.ts` keeps skirts down.
- New heads, beards, hands and skin (`faces.ts`, `skinlight.ts`, `tools/forge/face.py`, `locks.py`, `skinpaint.py`). Named men have their own faces.
- The yard, Dara and the burning town are furnished and rebuilt (`dressing.ts furnish`, `tools/forge/kit.py`, `dress.py`).
- Boots with soles, welts, seams and straps. Two or three outfits for every kind of soldier.
- Surfaces travel in four bundles (`vite.config.ts`, `assets.ts`), because one file may not pass 32 MB on the page's host.

- All fourteen places are furnished and lit. Dara and the valley have real mountains (`lands.py carve`).
- "Man against man" (`src/game/ladder.ts`, `tools/line.ts` measures it): an endless line of duels.
- Cloaks carry a woven senmurv medallion and a figured hem (`materials.ts`, `badge` in a cloak's look).
- Every fight can be opened in a real browser with `node tools/smoke.cjs all` (or `horses`, or scene names). **Run it before every release**: fights with horses, and battles with varied clothing, had stopped loading, and no other test saw it.

- Mail is drawn as linked, riveted rings (`tiles.py mail`) and turns to a cold glitter where a pixel holds several (`materials.ts`, `ringed`). Cloth and leather use `Matte` (`skinlight.ts`): it reflects little, so nothing looks like clay.
- Cloaks lie on the shoulders (`figure.ts stream`, the rods) and fall in folds (`materials.ts`, `hang`). A rider's cloak hangs in the lee of his back.
- Horses have manes, tails and forelocks of real strands (`tools/forge/mane.py`), a coat with depth, road dust, and keep their distance (`battle.ts rump`).
- Ruined walls break brick by brick (`lands.py crown`); old bridge piers (`oldpier`); boot tracks and drifts in snow (`ground.py snow`); water foams round piers.
- Eyes grow used to light and dark (`finish.ts`), fights open with a fade. Photo mode: P in a fight, or "Take a picture" in the pause menu (`photo.ts`).
- Battle lines sag and straggle instead of standing in a grid (`battle.ts place`).

## Next, in order
1. Judges, round 8, with pictures of real blows among them (`look.cjs`, `SIDE=`, `LATE=9`, third field `hit`). Then fix what they name.
2. Measure the battles again (`tools/story.ts`).
3. Desktop packages and store pictures are older than the game.
4. Measure speed, loading time and memory on a real laptop. Nobody has.

## Known faults
- Dara: the wall could be any medieval wall. The men of a line share too few faces.
- Cloth on the dead is not simulated.
- `tools/mini.cjs` needs the sky and weather switched off, or the painter cannot cut the figures out. Look at a sheet of the results before keeping them.

## Tools
`tools/bench/` holds the scripts used to look at and measure the game. They were written for one machine: change the scratch folder (`S=`) at the top. `look.cjs` takes pictures of real scenes from the development server, `st.sh` makes a studio sheet of men, `vt.sh` runs each test file by itself, `gear.sh` and `crowdrun.sh` rebuild garments and soldiers, `prod2.cjs` plays the finished build, `cmp.py` lists what changed since the page was last updated.
Changing `sew.py`, `wardrobe.py`, `man.py` or `shell.py` in `tools/forge` makes the sewing simulation run again for every garment.
Judges' scores and briefs: `docs/wip/judge-scores.md`, `judge-brief.md`, `builder-brief.md`.
