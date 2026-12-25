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

## Next, in order
1. Judges, round 7: scenes captain:5, shushtar:8, burning:5, dara:6:swordsman:storm, steppe:5:swordsman:mist, gate:5:swordsman:clear, whitehun:5, horsemen:7:swordsman:clear, lowerfield:11, night:4, end_stand:5. Then fix what they name.
2. Measure the battles again: soldiers' armour now varies.
3. Portraits and market pictures still show the old armour and faces.
4. Desktop packages and store pictures are older than the game.

## Known faults
- Dara: block-like men by the far camp. Yard: faint litter, one odd broken jar.
- Moustaches read as one dark mass; hair tufts look like dabs up close; necks and feet were not resculpted.
- Riders' cloaks at speed and cloth on the dead are not simulated.

## Tools
`tools/bench/` holds the scripts used to look at and measure the game. They were written for one machine: change the scratch folder (`S=`) at the top. `look.cjs` takes pictures of real scenes from the development server, `st.sh` makes a studio sheet of men, `vt.sh` runs each test file by itself, `gear.sh` and `crowdrun.sh` rebuild garments and soldiers, `prod2.cjs` plays the finished build, `cmp.py` lists what changed since the page was last updated.
Changing `sew.py`, `wardrobe.py`, `man.py` or `shell.py` in `tools/forge` makes the sewing simulation run again for every garment.
Judges' scores and briefs: `docs/wip/judge-scores.md`, `judge-brief.md`, `builder-brief.md`.
