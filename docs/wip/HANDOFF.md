# Handoff, 25 December 2026, later the same night

For whoever picks the work up in a fresh container. Where this file and `docs/NEXT.md` differ, this one is newer. Scores: `docs/wip/judge-scores.md`.

## State
- Branch `claude/keen-meitner-5hrgzn`. Everything is committed there, including the unfinished step below.
- Playable page: artifact `99cf51f5-0b38-43ed-95e4-057cd23c3d13`, last known version `1798237840-043d`. It was built from commit `5d6fccd`, so it lacks `34f178c` (staying away from a great day) and the walked scenes. When it is updated, replace `assets/index-CY-MmM2v.js`, `index-gtLuh4Vi.css`, `__vite-browser-external-CKeMHa3H.js` and `SOURCES-C44R0DM6.js` by the newly built files. Limits there: 256 files, 32 MiB each, 64 MiB a call, relative paths.
- Desktop packages and store pictures are stale; the store pictures still need the name "Mard ō Mard".

## Done since
- Six walked story scenes seen in pictures (khosrow, boar1-3, oath, rostam), with a conversation camera; ten new battle scenes in `src/game/orders.ts`; five new battle aims (`src/sim/aims.ts`: take, burn, free, escort, retire), also on the war map; enemy generals who react (`src/sim/general.ts`); a wrestler and a pair who strike together; the song of the week (`src/game/week.ts`); seven pairs of dreams that meet (`DUOS` in `legends.ts`); levies paint their own shields.
- The hero could ride off on the cart's own horse and the cart ran after him, so escort battles won themselves in 24 s. `Horse.harnessed` stops it. Escort balance measured before that commit is void.
- Checks: all 23 test files pass on that code.

## Finding about speed
There is no graphics card in the container. One low-quality frame at 640x360 of the shore took about 4.8 s, with 1.09 million triangles and 177 draw calls. Stepping `match.frame` in a loop queues a drawing for each step; that is the likely cause of a run reaching 10 GB, and two browsers at once did run out of memory. `stage.cjs` now silences `view.render` while stepping. That repair had not yet produced a picture when work stopped.

## After that
1. From the content critic and the awards jury: storming and night-raid aims; generals who react on the war map; new enemy behaviours (pike block, net man, dogs); three house campaigns with their own first part and ending; playable daughters; lessons that combine; sparing pays more than killing (3 lessons to 1); tournaments; more distinct voices, fewer closing quips, less "eleven"; a lasting Arab-side voice who believes; Iranian silhouettes.
2. Looks: banded brick at Dara, fog as an even strip, flat night battle, rubbery snow, altar base, flat puddles, flame cards and patches in the town, blood that falls as beads, a crowded battle display, stiff idle crowds.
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

## 26 December: cities abroad and ranks
- `src/game/conquest.ts`: cities, storm battles, fates, garrisons, tribute, ranks. Shown by `abroad()` and `spoils()` in book.ts; `invade()` in saga.ts. Saved on the story as `abroad`, `siege`, `rank`. Only in part 2 and only for the king's men.
- House `none` ("Nobody") in `HOUSES`. The story's texts still speak of a father and letters to him.
- Games (`games.ts`), lesson pairs (`schools.ts`), nine peoples and parley (`parley.ts`), house stories are all on the page, version 1798251554-3b79.
- Bench: `npx tsx tools/story.ts 5 swordsman storm:Dara:0`; `HOUSE=none npx tsx tools/story.ts 6 swordsman`.
- The plan from here: `docs/wip/GREAT-WAR.md`. The free campaign comes first.

## 26 December, later: the sack, the open country, the monuments
- `roam.ts`/`realms.ts`/`roads.ts`: the free campaign. `conquest.ts`: storm and sack; Constantinople on `polis`.
- `wonders.py` builds ctesiphon, tombs, grotto, lake, polis; `reliefs.py` presses the carvings from `data/poses.npz` (poses photographed by `tools/poses.cjs`); `visit.ts` is the walk (E looks, Esc leaves).
- `goodwife` in kits.ts, `townswoman` in ranks.ts, `gown` and `veil` in wardrobe.py. `Piece.cut` swaps the garment and leaves what it covers as it was. Words turn to "her" through `hers()` in words.ts for anybody named "a woman ...".
- After changing kinds or kits: `npx tsx tools/kinds.ts`, then `crowd.py <kind>`.
- Sieges: `atWall()`, `ladders()`, `ram()` in conquest.ts, `outside()`, `defend()`, `onWall()` in roam.ts; goals `ram` and `topple` in aims.ts; climbers and the bowmen on towers in battle.ts (`climb`, `perches`); places `gate` and `rampart` in tools/forge/walls.py, on the numbers in grounds.ts; what moves is `works()` in view.ts. Tests: test/walls.test.ts.
- Light: a sheet seen from behind is turned round by three itself. Never multiply by faceDirection again; wind the mesh the way its normals point instead.
- Command: `command(shout, arm, at)`, `obeys`, `arms`, `reserve` in battle.ts; `heldBack`, `LEADS`, `KEEPS` in saga.ts; `whom`, `order` in match.ts; keys 5 to 8. Armies by letter: `raiseHost`, `mayLead`, `send`, `station_` in roam.ts; shown in roads.ts. Tests: test/command.test.ts.
- Towns: src/game/rule.ts (cases, keepers, works, `days` once a day from roam `own()`); page parts `plea` and `court` in roads.ts. Desert: src/game/desert.ts (seven peoples; `forFolk` in roam.ts makes the fights; `loose` thins Arab armies). Tests: rule, desert.
