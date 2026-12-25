# Where the work stands, and what comes next

Written so that the work can be picked up from this repository alone.

## Done lately
- Real cloth: coats, cloaks, sashes, ribbons, banners, horse tassels and flaps are simulated (`src/game/drape.ts`, `trappings.ts`). Garments are cut from a sewing simulation (`tools/forge/sew.py`) and hang in pleats (`build_gear.py`). `test/cloth.test.ts` keeps skirts down.
- New heads, beards, hands and skin (`faces.ts`, `skinlight.ts`, `tools/forge/face.py`, `locks.py`, `skinpaint.py`). Named men have their own faces.
- The yard, Dara and the burning town are furnished and rebuilt (`dressing.ts furnish`, `tools/forge/kit.py`, `dress.py`).
- Boots with soles, welts, seams and straps. Two or three outfits for every kind of soldier.
- Surfaces travel in four bundles (`vite.config.ts`, `assets.ts`), because one file may not pass 32 MB on the page's host.

## Next, in order
1. Work saved in `docs/wip/` (see its README): combat and motion. Neither has been reviewed.
2. Eleven places have layouts written in `tools/forge/dress.py` but are not baked: mill, bridge, vault, garden, temple, plain, valley, desert, shore, strait, passage. Bake with `build_place.py NAME` from `tools/forge`, then look at each in the game. Look at the garden's trees first: the leaves changed everywhere.
3. Look closely at a shaved and a bearded man, cut-off heads and hands, helmets, and hair far away: not yet seen in the game since the new heads.
4. Shoot the eleven judging scenes again and run the judges (round 7). Scenes: captain:5, shushtar:8, burning:5, dara:6:swordsman:storm, steppe:5:swordsman:mist, gate:5:swordsman:clear, whitehun:5, horsemen:7:swordsman:clear, lowerfield:11, night:4, end_stand:5.
5. Measure the battles again: soldiers' armour now varies.
6. Portraits and market pictures still show the old armour and faces.
7. Desktop packages and store pictures are older than the game.

## Known faults
- Dara: smooth bare hills, block-like men by the far camp. Yard: faint litter, one odd broken jar.
- Moustaches read as one dark mass; hair tufts look like dabs up close; necks and feet were not resculpted.
- Riders' cloaks at speed and cloth on the dead are not simulated.
- Rain can fall in full sunshine at the gate when the sky is forced clear.

## Tools
`tools/bench/` holds the scripts used to look at and measure the game. They were written for one machine: change the scratch folder (`S=`) at the top. `look.cjs` takes pictures of real scenes from the development server, `st.sh` makes a studio sheet of men, `vt.sh` runs each test file by itself, `gear.sh` and `crowdrun.sh` rebuild garments and soldiers, `prod2.cjs` plays the finished build, `cmp.py` lists what changed since the page was last updated.
Changing `sew.py`, `wardrobe.py`, `man.py` or `shell.py` in `tools/forge` makes the sewing simulation run again for every garment.
Judges' scores and briefs: `docs/wip/judge-scores.md`, `judge-brief.md`, `builder-brief.md`.
