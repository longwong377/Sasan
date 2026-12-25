# Handoff, 25 December 2026, about 23:10 UTC

For whoever picks the work up in a fresh container. Where this file and `docs/NEXT.md` differ, this one is newer. Scores: `docs/wip/judge-scores.md`.

## State
- Branch `claude/keen-meitner-5hrgzn`. Everything is committed there, including the unfinished step below.
- Playable page: artifact `99cf51f5-0b38-43ed-95e4-057cd23c3d13`, last known version `1798237840-043d`. It was built from commit `5d6fccd`, so it lacks `34f178c` (staying away from a great day) and the walked scenes. When it is updated, replace `assets/index-CY-MmM2v.js`, `index-gtLuh4Vi.css`, `__vite-browser-external-CKeMHa3H.js` and `SOURCES-C44R0DM6.js` by the newly built files. Limits there: 256 files, 32 MiB each, 64 MiB a call, relative paths.
- Desktop packages and store pictures are stale; the store pictures still need the name "Mard ō Mard".

## The unfinished step: story scenes walked through in 3D
The awards jury's first request. `src/game/staged.ts` puts a written tale on its ground: people stand about, the text comes as captions, you walk up to somebody and answer with a digit key. The choices and results are the book's own. Six are staged: `oath`, `khosrow`, `boar1`, `boar2`, `boar3`, `rostam`. Poses are `Mien` in `src/sim/fighter.ts`; props and fires are `lay()` in `dressing.ts` and `Place.stand()`; `book.ts` offers "Go in" or "Read it instead".

Seen in a browser, without errors, **before** props existed: `oath` (approach, captions, markers) and the opening of `boar1`.
Never seen in a picture: any scene with props or fires; `khosrow`, `boar2`, `boar3`, `rostam`; the answer list; the result of an answer; the return to the book. `boar1` with props loads and draws a frame, and that is all that is known. The hero losing his helmet in these scenes (`atHome`) has been seen working.
In that `oath` run and the first `boar1` run the hero was told to walk up to somebody and never arrived, so no answers appeared. The arrival hold was probably still on; `stage.cjs` now releases it, but whether a player can walk up and answer is unproven.
Checks: types are clean; `staged`, `saga`, `release` and `page` tests pass (36). The full suite was last run before `34f178c`.

Next for it: photograph all six with `tools/bench/stage.cjs`, mend what is wrong, run the full suite and `tools/smoke.cjs`, build, update the page. Mark the invented faces of named people in `docs/SOURCES.md`.
Two small faults: the told page's button says "Go on without him" even after staying away (`book.ts`, near `LOST[`; flag `away:<id>`), and the war elephant has an empty portrait box on the battle page.

## Finding about speed
There is no graphics card in the container. One low-quality frame at 640x360 of the shore took about 4.8 s, with 1.09 million triangles and 177 draw calls. Stepping `match.frame` in a loop queues a drawing for each step; that is the likely cause of a run reaching 10 GB, and two browsers at once did run out of memory. `stage.cjs` now silences `view.render` while stepping. That repair had not yet produced a picture when work stopped.

## After that
1. From the content critic and the awards jury: battle aims (escort, storming, night raid, fighting retreat, rescue); generals who react; new enemy behaviours (pike block, paired fighters, net man, wrestler, rallying commander, dogs); three house campaigns with their own first part and ending; playable daughters; dreams and lessons that combine; sparing pays more than killing (3 lessons to 1); weekly campaigns and tournaments; more distinct voices, fewer closing quips, less "eleven"; a lasting Arab-side voice who believes; Iranian silhouettes.
2. Looks: banded brick at Dara, fog as an even strip, flat night battle, rubbery snow, altar base, flat puddles, flame cards and patches in the town, blood that falls as beads, one shield design per army, a crowded battle display, stiff idle crowds.
3. Round 10: eleven new stills for the art director and the buyer. The content critic and awards jury for round 10 are done.
4. `smoke.cjs all`, desktop packages, store art. Never measured: speed on real hardware, load time, memory, and how it sounds.

Round 9 stills: atmosphere 6.5, style 7, characters 5, environments 6, composition 6. Round 10 content critic: amount 5, variety 5.5, replayability 6, depth 6.5, progression 5.5, value 7 at $12 and 5 at $20; fair price $15; about 6-8 worthwhile hours for a typical player, 20-25 for a devoted one. Round 10 awards jury: idea 8.5, mechanics 7.5, design 7, writing 8.5, history 7, art 7, emotion 7.5, delivered 7.

## Tools
- Scratch things live in `$S` (any folder). Test scripts are in `tools/bench`; most read `S`, some older ones still expect a server on 5198 or 5199, or have old paths in them.
- Servers used: `npx vite --port 5199 --strictPort` on the tree; 5198 on a frozen copy in `$S/frozen` (`freeze.sh`, needs `node_modules` there) so that editing does not reload a page being photographed; `python3 -m http.server 4176` on `dist`.
- Run browser scripts from outside the repo with `NODE_PATH=$(npm root -g)`, one browser at a time, in the background.
- `S=... ID=boar1 SRV=5198 T=read,to0,shot,k1,shot node tools/bench/stage.cjs` writes `$S/st_<id>_<n>.jpg`.
- `S=... bash tools/bench/vt3.sh` runs every test file; make `$S/vt` first. The result is in `$S/vt/sum` and ends with `all`.
- The art forge needs Python 3.13 with bpy 5.3.1, numba 0.68.1, numpy 2.5.5, scipy 1.18.1, pillow 13.0.0. Raw bakes (1.9 GB) were not kept, so `build_place.py --again` needs a full bake first (4-5 minutes a place).
- Source lines are very long: edit with small scripts that assert one match. Wrong shader node names only fail in a browser.
