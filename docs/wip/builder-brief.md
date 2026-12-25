# Building "Sasan" with me: read this first
Third-person physics melee in a browser (three.js, TypeScript), Sasanian Persia 590-651. Judges give it about 5.6/10 on looks; the owner calls it crude, bland, empty, "a cheap Blender demo", and wants dense, detailed, handmade AAA-looking scenes and people. He has just rejected a painterly filter ("much worse and less detailed"): never soften or simplify; add real detail.

Hard rules
- Everything is made by us with code (numpy, Blender's bpy, our own tools in tools/forge). No outside models, textures, scans, fonts, sounds or pictures.
- Historical care: Sasanian/Late Antique forms only. Say in docs/SOURCES.md, one line each, what is guesswork.
- Work ONLY in your own git worktree (your current folder). Check `git log -1 --format=%H`: it must be 2ee2c0e74e645d67fe1a31e420288ff8ce75a2dc; if it is not, `git reset --hard 2ee2c0e74e645d67fe1a31e420288ff8ce75a2dc`. Never touch /home/user/Sasan itself, other branches, or processes you did not start. Do not push, open pull requests or start other agents.
- node_modules is not in the worktree: `ln -s /home/user/Sasan/node_modules node_modules` (never commit the link).
- Edit only the files your brief says are yours; the others are being changed at the same time by me and another builder. If you truly need a change elsewhere, put it in your report.
- The machine has 4 cores and no graphics card, shared by three of us. One heavy job at a time, prefix with `nice -n 5`. Each command under about 110 seconds; longer ones in the background with setsid/nohup and a log file. Never sleep more than ~100 s in one command.
- Source lines are long. Edit with exact replacement (python script that asserts the old text occurs once), and `/* */` comments, not `//` in the middle of a line. Avoid greps that print story text (src/game/scenes.ts, tales.ts, cast.ts): pipe through `cut -c1-200`.

Tools (S=/tmp/claude-0/s/507616518355/scratchpad)
- Python: `$S/venv/bin/python -W ignore` (bpy, numpy, scipy, numba, skimage, Pillow). Forge scripts run from tools/forge.
- tools/forge/matter.py (new): noise, broken cells, stones, blades, open-sky shade; ground.py, masonry.py, cloth.py use it; swatch.py out.png name name@3 looks at surfaces under a low sun.
- Your own dev server: `setsid nohup npx vite --port PORT --strictPort > $S/build/NAME/vite.log 2>&1 < /dev/null &` from your worktree (PORT is in your brief).
- Pictures of the real game: `cd /tmp; SRV=PORT W=1600 H=900 STILL=8 RUN=3 timeout 230 node $S/look.cjs OUTDIR scene:seconds` in the background, then read OUTDIR/scene.jpg. One picture takes 1-2 minutes. `scene:seconds:swordsman:storm` forces weather (clear, storm, mist, dusk, night where they exist). CLOSE=fighter,distance,turn,rise puts the lens at a man's face (CLOSE=0,0.75,0.6,0.1). EVAL='js' runs in the page before the scene plays; `duel.view.camera` is the camera. Scene ids and places: src/game/scenes.ts, days.ts.
- `$S/sheet.py out.png columns width pictures...` makes contact sheets. Write pictures only under $S/build/NAME/.
- `npx tsc --noEmit -p .` and `npx vitest run` must pass before you finish.

How to work
- Look at your own pictures at full size after every change and be your own harshest judge; compare with Kingdom Come: Deliverance 2 and Ghost of Tsushima, not with what was there before. Go round at least four or five times. Do not report something as better unless you saw it in the running game.
- Commit in your worktree as you go (`git add` only your own files), messages ending with the two lines
Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01UwtkCJKbD1ytSNvvFQA5Er
- Report at the end, under 400 words: last commit hash, worktree path, what changed (with the paths of 3 to 6 before/after pictures), what is still weak, what it costs (triangles, draw calls, file sizes), and any change you need in files that are not yours.
