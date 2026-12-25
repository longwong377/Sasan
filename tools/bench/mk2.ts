import * as G from '/home/user/Sasan/src/game/saga'; import { writeFileSync } from 'node:fs';
const s = G.newSaga(7); s.oath = 'king'; s.act = 3; s.stage = 'act'; G.setOut(s); s.men.spearman = 12; s.scene = 'nihavand'; s.stage = 'ready'; console.log(G.sceneOf(s).title, G.sceneOf(s).place); writeFileSync('/tmp/claude-0/s/507616518355/scratchpad/ctl.json', G.save(s));
