# Round 1
story: writing 5, campaign structure 4, replayability/length 4, authenticity 6
art: characters 5, environments 5, blood/effects 5, painted/menu/store 5
 art faults: dead faces (no expressions/blink), one body mesh, tin skirts, crowd close-up (helmet banding, bosses spike), mail one weave moire, lamellar jagged edge; plain empty; vault wall stops -> grey void, carpet flat; town flames on clean walls, no char/smoke; blossom trees polygons, cypress smear; snow sparse, breath cloud hides fighters; river flat; near men dot-screen; joust kill camera inside horse H/0010; blood chips hard-edged pink/white; neck stump blood orange; red hatching on garments; spray black specks; red blob square edges E/0006; trail hard grey fan; mini pictures: filtered renders, ended page floating kneeler; portraits one pose; queen nesting doll; store art static; menus web-like, fight list w/o portraits
tech: SFX 4, music/voice 3, performance 5, stability/saves/load 5, steam readiness 3
 faults: steel = 6 fixed sines (chime); flesh hits 10-13 dB below steel, all <180Hz, severed limb/shield decay too fast; no battle bed (crowd roar, marching), bridge no river, 2 footsteps for 8 places; distance only volume (no dulling), no voice cap, near mono; voices = saw thru 3 filters; fight music one 10-step pattern, no themes by part/place/boss, bass heavy
 perf: textures uncompressed full size at all levels, never released (assets.ts:24, Place.dispose), auto = High if >4 threads (main.ts:161) no GPU check; crowd noise shader, no culling; no resolution/fps cap/vsync; allocs 0.7MB/frame
 stability: begin() queue main.ts:64 stuck after failed download, no message; no global error handler; old save silently dropped + overwritten, one slot; desktop reload loop main.cjs:23; loads 45MB base64
 steam: no screenshots/trailer/logo/sysreq; MIT notices missing in builds + no credits page; AI disclosure not drafted; no achievements/overlay/Deck; English only; capsules one scene, face hidden
motion: human movement/attacks 4, weight/impact/reactions/deaths 4, horses+elephant 5, camera 3
 faults: blows from arm not body (no coil/hip/step), one stance for all, get-up lifted by a string + hand stuck in air, cramped contact, stiff finisher; severe wounds barely register (world.ts:499 stun cap .6s) need head snap/fold/dropped arm/buckle by part+direction; death = soft sink no direction; faint contact; stand on corpses
 horse: barrel/neck/tail rigid, rider statue, horses pass through each other, elephant no weight/dust/shake (back spring 0), dead horse sausage
 camera: enters horse H/0010, loses player L/0028, E/0006; dissolve bodies look faulty; kill shot cuts heads; group fights hide threats; no drama
ux: first ten minutes 5, fight display/feedback 5, menus/map/market/readability 6, options/gamepad/accessibility 4
 faults: story never teaches (lesson inside first story fight!), 3v1 can be first node w/o danger mark, opening no drama (form, 2 of 3 houses locked), loading only dim button; dying unseen (no body/head state, killing blow should be named large), log small bottom-left, white on pale; SENTENCES BROKEN "Your cut cut the flesh" wound.ts:55 words.ts; victory cam; red arc on red shield, breath hairline; battles don't show who hit you
 nothing scales with screen (17px at 1080p), --size dead (style.css line 4 overrides), 'other hand' hidden behind fight bar, market no comparison (protection/weight/vs worn), map no legend/labels cover, half-empty pages; gamepad settings nav skips, B dead in book, no rebind for pad/mouse, texts name fixed keys, no separate effects volume, mouse/stick sens, dead zone
combat: depth/readability 5, enemy AI/variety 4, battles/riding/bows 4, balance/difficulty 3, skill vs mashing 2
 faults: run+tap E 44/44 (4s, bosses too); shove unblockable, running shove 1.05 of balance bar (world.ts:601); finisher on any downed man at full health (mercy world.ts:272); seize+finish 38/44; parry bot 36/66 31-103s, 13 timeouts; no input buffer (match.ts:72); weak tell; AI no answer to rush; one Swordsman class, bosses no phases/moves; tiers blur; rebel lancer can't kill still rider; walking to back wall wins 24/33 battles incl chief; reach goals sprinted 10-18s; bow 52/55; Dara burns bots 9/9; curve backwards (opponents +2%/part)
ROUND 1 COMPLETE: average ~4.5
# Round 2
story: writing 7, structure 5, replayability/length 5, authenticity 6

## Round 2 combat: depth 6, AI/variety 5, battles/riding/bows 5, balance 5, skill vs mashing 7 (held-cut exploit; signature moves unseen; lines passive; mace > sword; horse bow safe)

## Round 2, tech/sound/Steam
SFX 5, music+voices 4, performance 5, stability/saves/load 6, Steam readiness 4.
Faults: one steel voice for all blades; takes too alike, same bank every launch; kite loop; no occlusion; bare menus; fight themes 11-38 s; no spoken dialogue; flat dynamics; title silent until play pressed; no GPU measured; sim on draw thread, 22 ms worst; auto quality only goes down and is saved; few picture options; death undone by Alt+F4; failed saves silent; no pause on blur / pad unplug; old saves set aside; no log; no trailer/screenshots; no Steam features; weak capsules; settings look like a web form; no monitor choice.

## Round 2, interface
First ten minutes 5, fight display 5, menus/map/market/pages 6, options/pad/accessibility 6.
Faults: six pages before first sword; first fight winnable without guarding; coach teaches 3 things only, top left; first reward mismatched/unexplained; breath bar over the enemy; bars do not show closeness to collapse; one red arc for two meanings; prose log ambiguous (whose skull) and pale; dithered foe over the player in groups; battle display thin, no labels, order not kept; battle page a wall of text; market no pictures/comparison; Escape on map -> title, pad B nothing; map click commits at once; empty half pages; ultrawide menus left 60%; small text 720p; help text ignores rebinding; sticky does nothing on pad; pad orders cycle blind; lean/free camera/helmet not assignable; hit marker colour fixed; missing reset, window mode/resolution, captions, game speed, brightness reference, difficulty explanation; mouse buttons fixed.

## Round 2, visuals (seen by a fresh judge)
characters 5, environments 5, blood/wounds/effects 5.5, painted art + menus + store pictures 5.5
Worst: faces/beards/proportions/cloth (rebuild the human), floating battlements at strait/J (mill?), grey river plane + cypresses without trunks (valley), black holes above burnt houses, fires square-cut bottoms, wounds not matching text ("broke the skull" with clean face), petal blood, red glowing disc for spray, death camera inside dithered enemy, stiff gut; store pictures posed; plates blurred; floating men in "ended", horse on body in "spoils", nobody holds lute in "close".

### Round 2, motion judge
Human movement 5; weight/hit reactions/falls/finishers 4; horses/elephant/riders 4; camera and framing 4. (Constantinople film missing, elephant charge, horse deaths not judged.)
Faults: same squat for all; arm-only cuts; shuffling feet; frozen waiting men; grave wounds barely register; plank deaths; finishers merge; killer squats on body; rider's legs swing off saddle; horses pass through each other; neck snaps; no contact drama; cine camera aliasing bug; victory shot of wrong man; death view through shield; men block view in groups; mounted view loses foe; duel framing hides foe's sword arm.

## Round 3
Story: writing 8, structure 5.5, replayability 5.5, authenticity 7.5
Round 3 visuals: characters 5, environments 6, blood 5, painted art 4. Faults: black bands (shadow acne) on soldiers in daylight battles; red coat/skirt/cloth through armour; shrink-wrapped mail & lamellar; stiff hair, mask faces; crowd clones; Hazarmard black silhouette; empty flat battlefields; ragged foliage cards; fire teardrops; night river edge; colour washes (elephant orange, town red); screen-door elephant; reported wounds not visible; blood flat decals, violet in burning town; cloth stands like cardboard on dead; painted plates mix renders and flat shapes (queen, boy, scribe, fallen worst); store art one man, no clash; logo covers elephant; portraits posterised; map: Dara scene SW of Ctesiphon; linen/pots icons; pointed arches in painted buildings.
Round 3 sound/tech: SFX 5, music & voices 4, performance 5, stability 6, Steam 3. TODO: blow spectra too dull (5-10k -23 dB), mix (blows louder than music+voices; duck music), kill thud/dust timed in real ms not slow-mo; stereo narrow; battle wash; pausing restarts fight music; score has little dynamics; auto quality at 30/40/50 Hz; "26 soldiers" label is metres; damaged save -> boot failure; renamed scene; graphics settings in cloud save; leaving losing fight cheap; packages stale, licences.txt; vdf only Windows; screenshots.
Round 3 motion: people moving 5, hits/deaths 6, horses 4, camera 5. TODO: planted feet drift 14-20cm in 0.23 s (fighter.ts 842-900); mail coat flips up, hole at seat (A25, C8-9); torso block, no coil; two-handed blow swung one-handed (left fist idle); leap w/o push; heels up, feet cross; broken arm no lasting pain posture; finisher grip, killer idles; "begs for mercy" text stays after execution 3.5 s; trample -> "bruised arm" too mild; mounted lance hero's left arm passes inside chest (I 3-12); bodies overlap horses/elephant; riders upright, no rein hand, free leg juts; horses mill after contact; elephant camera (F32 top down, ghost with floating bits); men between lens; hero hides foe; finisher title over face; mounted passes lost.
Round 3 interface: first ten min 7, fight display 6.5, menus/map/story 7, options 7.5. TODO: title card over the first lesson, lesson near the foe; teach move/thrust/finish; second fight cliff (master tarkhan) -> middle step or retry; "Hephthalite" vs "Turks"; in groups every near foe should show name/health/side; danger colour vs red shields; stale "Press E" tip; log lines say whose body ("broke your jaw"); one bar two meanings (Dara strength / Constantinople time); "2 dressings" contrast; "Escape pauses" goes away; pages overflow at 1280x720/1440x810 (market,home,heir,muster,fight; Draw covers quote); ultrawide 2560x1080 (menus left 62%, battle list, map dead bands, 'Where now?'); map: untaken places nameless, Dara stop near Ctesiphon; market no before/after armour; largest text; pad: Controls opens on keys, "Escape pauses"; "Mouse wheel" for thrust vs wheel weapon; pad icons.
Round 3 combat: duel depth 6, opponents 6, battles/riding/elephants/bows 4, balance 5, skill vs mash 7. TODO: madbeast completes w/ elephant alive; idle wins madbeast 2/2 & Shushtar 3/3 (hold timer w/ line gone); duel often 1 wound (93/131, median 18 s; 47 <10 s; 18 <5 s); hero hides foe; shield 20/28 vs 23/59; named duelists share `karin` record; rhythm same 16-25 swings/min; signature 1-6/min; bosses w/o phases; difficulty order (Roman who stayed 2/12 hard, son of Karin 10/12 easy); levy & collector lose to mashing; line soldiers' hits on idle man do nothing; skill ceiling ~50%; hints stay whole exchange; cavalry charge unhorsed at first contact; jousts passes w/o hit.
ROUND 3 AVERAGE (26 areas) ~5.6  (round 2 ~5.2, round 1 ~4.5)

## Round 4 (stills only, visual)
Atmosphere 6, distinct style 6, characters 4, environments 5, composition + display 5. Buyer: garden 6, bridge/temple/dara/mill/night 5, burning/lowerfield 4, steppe/horsemen 3, yard 2; $15-20, would wishlist.
TODO: floating Rashnen (burning); boxy faceted skirts; dark faces; fog in 'mist' sky; teal shadows (dara); scabbard rigid pole; beards black slabs, plastic skin; HUD web boxes, name/health shown twice, dressings always on, markers over chest/face; crowd clones/facing; town facade flat, flames pasted; water blank, palms float; empty floors; temple not recognisably a chahar taq; sparks not at the crossing; bow hides face; sword trail hard-edged.

## Round 5 (stills, visual): UNCHANGED 6 / 6 / 4 / 5 / 5. Buyer: garden 6.5, dara 5.5, steppe 5, burning/yard/temple/lowerfield 4.5, bridge 4, horsemen 3.5, night/end_stand 3; $15-20.
Top: arms, shoulders, grips (08 broken arm FIXED after; 06 sword at elbow, empty fist; 07 sword arm stump; 08 rider's left arm across chest); planted stance, bent knees; see-through men look like a glitch; heads (eyes, beards, expressions); layered armour; rain in golden sun on dry ground; hills painterly; crusader-castle Dara; palms' trunks cut off; floating flames top right in town; mannequins; HUD text over bodies.

## Round 6 (stills): atmosphere 6, style 6, characters 5, environments 5, composition 6 (avg 5.6). Buyer: 6,5,5.5,5,2.5,4,4.5,4.5,3.5,4.5,4; $15-20; no wishlist from these ("not one picture of a convincing hit").
Top: 05 rider seems backwards; 08 horse neck a shiny tube, shaft out of belly, a horse/man hanging in the air at (435,328); 10 splayed hand; hems see-through (2,7,9,10); clones; heads/hair; 07 walls; empty floors; rain/puddles don't look wet; trees unrooted (01, 09); white dart trails (04); foreground men blocking (09); friend/foe unclear (09).

## Round 8 (stills, two fresh judges, four of eleven taken with the photo mode at the moment of a hit)
Art director: atmosphere 6, style 6, characters 4, environments 5, composition 5. "Ambitious indie at early access quality; 01, 07, 11 approach decent indie." Strongest 01, weakest 05.
Buyer, picture by picture: 6 5 4 5 3 5 6 4 4 4 6. $20-25, wishlist "yes, just".
Named by both: no pain or weight when hit; hands and grips; crowd faces, clones, men standing idle; cloak, head cloth and scabbard ("peg leg"); poplars on the valley slope stand on floating discs; attack marker over the face; hero blurred or in the dark.

## Round 9 (stills, after the storm pictures, whole-legged riders, new town ground)
Atmosphere 6.5, style 7, characters 5, environments 6, composition 6. "Decent indie with a strong costume and ornament identity, about 6/10." Strongest 02 (captain on the carpet), weakest 04 (lower field).
Buyer: 6 6.5 4.5 3.5 6 5 5 5 4 5 6.5; $20-25; wishlist "yes, narrowly".
First faults: cloak rolls into a tube at the neck in a swing and the ribbon stands up like a horn; doll rows of the far army; stiff men and one shield design per side; hands not closed on lance; see-through ally; battle markers; green mounds and drum forts; wax faces.

## Content and awards, first time asked (before the four new battles of the last war)

**Content and value** (read and measured from the rules): amount 4.5, variety 5.5, replayability 5.5, depth 6 (provisional), long-term progression 4, value 5.5 at $15 and 2 at $60. One campaign about 1 h 40 min, 35 minutes of it fighting. Half of everything seen after about 6 hours, 80% after 15 to 17. "50 hours is not honest today." Fair price for the content alone $12 to 15.

**Awards jury** (read, not played; sound and feel not scored): idea 8, mechanics 6.5, design 6.5, writing 8, history and care 7, art 6, emotion 6.5, ambition delivered 6. Would not shortlist it today; would argue for a longlist place in narrative or independent game.

Both found that winning hid content and was told as defeat. Mended in `held.ts`.

## Round 10, content judge and awards jury (after the lasting valley, rivals, schools and war map; before the fixes below)
**Content and value** (read, and simulated by the rules): amount 5, variety 5.5, replayability 6, depth 6.5 (provisional), long-term progression 5.5, value 7 at $12, 6 at $15, 5 at $20, 2 at $60. One campaign about 1 h 55 min. Typical player 6 to 8 worthwhile hours, devoted 20 to 25. "50 hours is not honest." Fair price $15.
**Awards jury**: idea 8.5, mechanics 7.5, game design 7, writing 8.5, history and living cultures 7, art direction 7, emotional impact 7.5, ambition delivered 7. Would shortlist for narrative, "lower half"; not for game of the year, art or design.

Mended since: the war map was missing from the whole first part; one scene had the name of another and hid it; armies arrived in the same step in which they set out; riding out cost nothing; generals did not react; only two kinds of rival could lead men; the map's links could not be read and its names lay on each other; the saved ending cost nothing; two enemy leaders resembled revered people; five weak lines.
Not mended: winning still hides the falling story, and nobody can choose it; sparing is nearly always better than killing; the best scenes are read and not staged; every playable heir is a man; no historian, Muslim or Zoroastrian reader has seen it; no Persian or Arabic.

## Round 10 (stills, two fresh judges; pictures at 1280x720)
Art director: atmosphere 6.5, style 6.5, characters 4.5, environments 5, composition 5.5. "Ambitious, art-directed early-access indie. Not bland Blender demos, not AAA." Strongest: the duel in the unfinished hall (tent2). Weakest: Khosrow's throne room.
Buyer, picture by picture: 5 4 7 4 3 5 4 5 2 6 4. $20-25 guessed, wishlist "yes, narrowly".
Content critic: amount 5, variety 5.5, replayability 6, depth 6.5 (provisional), progression 5.5, value 7/6/5/2 at $12/15/20/60. Jury: idea 8.5, mechanics 7.5, design 7, writing 8.5, history 7, art 7, emotion 7.5, delivered 7.
Named by both: soldiers beside the camera look smeared. Measured on one frozen frame: they ARE the detailed model (not a far one); the steadying step softens them while the camera moves, and their beards and hair are a flat painted band with too few strands. NOT FIXED. Also: throne room bare; tripod before the speaker (boar1); blades look like wood in warm light; free hands limp; ribbons stiff; dialogue lettering unlike battle lettering.
