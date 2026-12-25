# combat: the builder's own report (not reviewed)

Base 21800fe, last commit a7ad781.

## Done
- FIGHTING HINTS (src/game/lesson.ts, commit e3197e2). In-fight tips stay up 6 s at most (was 8) and come down as soon as a foe in reach starts a blow. A tip cut short before it could be read is said once more later. The shield tip now appears only after a blow of yours has gone into the boards, and it names the boot first. In the first story fight the coach's words fold to a one-line heading after 6 s and return after about 9 s without progress, if nobody is swinging.
- BATTLES EASE OFF A HURT PLAYER (src/sim/battle.ts, e3197e2). At the usual limit of 9 bodies, up to 4 real enemies may be on the captain at full blood, 3 below 80% and 2 below 62%. Where the task is to bring down an elephant, his own soldiers stab it about 1.7 times as often. New test file test/fair.test.ts covers the enemy limit.
- FLAILING IS ANSWERED, FENCING IS NOT (src/sim/ai.ts, fdc7b60). Foes read a man who swings again and again without ever guarding better, place the guard better and answer faster. Anyone who has guarded in the last 3 s no longer counts as flailing; before, quick skilled fencing was punished the same way.
- GROUPS (src/sim/ai.ts, fdc7b60). Bowmen hold their arrow while a friend is in the line of the shot. Foes in a group no longer open with a thrown spear in the first 4.5 s; in one trace that had disarmed the player at 1.8 s.
- END_HILLS (src/game/duelists.ts, a7ad781). The leader is weaker (might 1.04 to 0.86, breath 1.2 to 0.8) and has lost his second wind. Committed UNMEASURED, because the milder version tried first still lost every play.

## Measured
Duels used the middle difficulty and the real scene set-up. "Base" is 21800fe; "final" is the committed ai.ts.

- gate (first levy), masher: base 14/14 won. The last build measured with this logic, which also had shield changes later removed, 20/20 won. NOT FIXED: a masher still beats the levy every time. It only costs him more: 1.9 hits taken per fight against 0.8, and 9.6 blows stopped against 5.6.
- gate, swordsman bot: base 11/12, final 31/32.
- gate, novice bot (stands in for a careful beginner): base 12/13, 9/10 in that same last build.
- lastrebel (shield), master bot: base 5/14, final 3/9.
- lastrebel, masher: base 1/11, 0/11 in an earlier build.
- nakharar (shield), swordsman bot: base 6/12, final 6/12 with 4 timeouts.
- SHIELDS ARE NO EASIER. I tried a boot after two blocked blows, aiming low, worse reading behind boards and worse sight of low cuts. None helped; nakharar fell to 2/19 and 0/9 in the builds that had them, so I removed them. In these fights about 25 blows per bout are stopped by the blade and only 3 to 4 by the boards.

Battles, master bot, final or near-final code:
- end_hills: the first build scored 0/6 with tools/story.ts, but that tool wrongly gives the hero part-one gear. With part-four gear: 2/4 before the group and leader changes, 0/4 after the first mild softening (one of those ran out of time). The final softening has not been played.
- madbeast: 1/1 finished and won. Three more were cut off by the time limit, all still going with the hero at full blood.
- goldenhorn 1/1, thorns 1/1, boarguard 0/1. Far too few to judge.

Tests: type check clean. duel, war, arms, mercy and fair all pass (35 of 35) on the committed ai.ts and battle.ts. That run came before the last end_hills number change; only the type check was repeated after it.

## Not seen or still weak
- Nothing was looked at on a screen. The new tip and coach timing is only type-checked: no test and no picture.
- The final end_hills numbers were never played.
- madbeast, goldenhorn, thorns and boarguard have too few plays to say whether they reach 3 to 4 of 5.
- The effect of varied soldier outfits on the other scenes was not measured.
- saga, campaign, cloth, deeds and dreams tests were not run. saga matters most, since ai.ts and end_hills changed.
- The archer and thrown-spear changes were not measured apart from the rest; end_hills did not improve with them (2/4 to 0/4, small numbers).
- The "flailing" rule also applies to a real player who never guards for 3 s and swings fast.

NOT DONE:
- Mashing against the first levy still wins every time. The levy's hits barely hurt the hero (his blood stays at 1.00), so better defence alone will not change it.
- Shields are as strong as before. The next thing to try is how well a shield man parries with his blade, not the boards.
- Leaving a losing fight still costs too little.
- lastrebel at about 1 in 3 for the master bot is probably too hard.

## Needed elsewhere
- tools/story.ts, function alone(): scenes missing from ACTS (all end_*, and boarguard) fall back to part one, so the hero gets part-one armour and almost no dreams. The judges' 1 of 5 for end_hills and 2 of 5 for boarguard probably come partly from this. Fix: use the last part for end_* and G.fought(q) for the rest, as single() in src/game/campaign.ts does. A working copy is /tmp/claude-0/s/507616518355/scratchpad/wf/fairness/story2.ts.
- src/game/saga.ts, flee(): leaving a fight costs only 4 fame plus the wounds. It should also cost the scene's pay or men, or bring the foe back as a rival.
- src/sim/world.ts, block(): for shields, let heavy and low blows tire the arm more and break the boards sooner. Boards almost never split now (0.1 to 0.2 per fight).
- src/game/campaign.ts, seasoned(), or the hero's starting gifts: the first levy cannot hurt a hero on the middle setting. Making his hits count when the hero never guards needs a change there or in the levy's weapon.
- src/game/days.ts: if end_hills is still too hard once replayed, drop one of its three foes or guarantee the player a companion.
- For re-measuring: /tmp/claude-0/s/507616518355/scratchpad/wf/fairness/duel.mts plays many bouts per run (settings SECS, VARS, JOBS) and sum.py in the same folder adds them up.
