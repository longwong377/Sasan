# Mard ō Mard: what is being built

One rule above the rest: **the blade decides**. What a blow does follows from where it lands, how fast, at what angle and through what. Nothing is picked from a list of canned results.

## The body

- A human body made for this game from the inside out: bones, organs, muscle, then skin, all by the scripts in `tools/forge`. No outside models. It is skinned to the physics skeleton: the fight is still pure simulation and the body follows it.
- `src/sim/anatomy.ts` knows what is inside: skin, fat, muscle, bones, arteries, organs, all placed in each body part's own space. The fight and the picture read the same map, so the wound you see is the wound you made.
- A cut spends its energy layer by layer: armour, padding, skin, muscle, bone. If it runs out it stops there. If it gets all the way through, that part comes off, at that exact place and angle.
- What was hit decides what fails. Tendons and broken bones end a limb. A lung steals breath. An artery empties a man in seconds. The brain or upper spine ends it at once. A heart wound leaves a few last seconds.

## People

- One sculpted head and body, reshaped for every man: nose, jaw, brow, cheeks, age, weight, colouring, hair and beard (`src/game/faces.ts`). Anyone with a name keeps his face and dress, on the ground and in the book (`src/game/likeness.ts`).
- Faces live: eyes look, lids blink, and pain, effort, fear and death show.

## Armour

- Made of real pieces with real gaps. What covers you in the picture is what protects you in the fight: the coverage map is measured from the models.
- Each piece takes damage where it is struck: rings burst, plates tear from their laces, straps are cut, helmets come off.
- Mail stops cuts and passes bruises on. Lamellar stops both, until it is torn open. Maces and axes break what is underneath.

## Defence and mercy

- A guard on the right side turns nearly every cut; a guard held in the middle turns nearly every thrust. `tools/guardmap.ts` and `tools/thrusts.ts` measure both, and `test/duel.test.ts` holds them there.
- One swing has one purse of energy. What it spends on the first thing it meets it does not have for the second.
- A held blow is strongest after a moment, then the arm tires: the blow weakens, breath runs out, and in the end it falls by itself. Men who see you waiting kick, rush, or step away.
- A heavy blow that armour stops still breaks off what a man was doing, and costs him breath and balance.
- A lance driven home at full speed breaks. A galloping horse gets winded.
- On Gentle and Fair, a blow that would have ended you may only floor you, a counted number of times per fight, and the game says so when it happens. On Merciless it never does.
- A man on the ground can fight off the killing blow.
- In a battle, men near you fight harder and hold longer while you stand.

## Freedom

Crouch, jump, lean, run, dodge, kick, shove, grab, throw a man, throw a weapon, pick up anything, hit a man who is down.

## Horses, lines and beasts

- A horse is a body with legs, weight and wounds. The rider sits on it; both can be hurt, and either can fall.
- A battle is lines of men who hold, push, tire, lose heart and run. The few nearest you are full physical fighters; a man changes from one to the other without being seen to.
- You can order your own men: hold, forward, charge, follow me.
- Every battle has its own aim: break them, hold a place, reach a place, kill the captain, stop the beast, take their standards, burn their stores, cut prisoners loose, bring a cart through, or bring your own men back (`aims.ts`, `aimwords.ts`).
- Somebody commands the other side (`general.ts`): he sends men to stop what you are doing, spends his reserve when his line shakes, and steadies it while he stands.
- Some meetings are walked through instead of read (`staged.ts`): you go up to somebody and answer him.

## Places

Lit in advance with real bounced light, so an ordinary laptop can show them: the family yard, a fire temple in snow, the vault of Ctesiphon, a garden, a great house, a mountain pass, a burning town, a river bridge, open plain, a valley, a river shore at night, a mill.

### Weather and light

Weather is part of the place, not a filter over it. One wind blows through everything: a gust bends the grass, lifts the sand and drives the rain at the same moment (`src/game/weather.ts`).

- Skies: clear, dusk, night, river mist, dust, storm. A day whose sky the story gives keeps it; the others are dealt one that suits the place, by the house's own luck (`skyOf` in `src/game/campaign.ts`).
- A storm comes on during the fight. First wind and cloud shadow, then rain, wet ground and standing water, then lightning, with its thunder after it.
- Land is kept near one colour and the light low. Strong colour belongs to what men made: red cloth, lapis, gilt, blood, fire.
- Battlefields show that others were here first: arrows in the ground, broken gear, the dead of the first charge, smoke on the skyline (`src/game/dressing.ts`).
- Mist, reflections, contact shadows, glow and lightning can each be turned off. The quality levels decide otherwise.

## The campaign

A house, not a hero. Sixty years, four parts: the revolt of Bahram Chobin (591), the long war with Rome (to 627), four years of six rulers (628 to 632), and the end (633 to 651). Each part is a map with a road through it. You choose the stops: duels, small fights, battles, meetings, markets, nights at home. When you fall, an heir takes your name on, and the man who killed you is still out there with your weapon.

- What you decide stays decided: the side you take in part one decides which battle ends that part, and people you met remember how you treated them when they come back later.
- **What outlives a house** (`src/game/estate.ts`). Every story told to its end, well or badly, leaves harvests in the barn of that family. Thirty things can be built with them on six sides of the valley, one after another on each side. Some open a meeting, a master or a choice, some give a new house men, gear or supplies to begin with, and one makes armour a tenth stronger.
- **Six schools** (`src/sim/schools.ts`). Forty-eight lessons, eight each for sword, mace, axe, spear, hands and saddle. A lesson makes something happen in one situation and is worth nothing outside it. Twelve pairs of them (`PAIRS`) go together: a man who has had both can do a thing that neither taught him, such as a shove straight out of a hooked guard, or a step that ends at the other man's flank. A beaten man who is let live shows you three and you take one; a dead one leaves you what you saw. The family writes them down, and later houses may know up to three by heart. Swordsmen and masters on the other side know their own. `npx tsx tools/lessons.ts` measures how often each comes up between stand-ins and what knowing them is worth.
- **Rivals** (`src/game/rivals.ts`). They keep the wound you gave them, rise with every one of yours they kill, may be found leading a line on a great day, and wait for the next telling if nobody comes for them. Let the killer live and he pays with a child for your house. Let another man live three times and he stays.
- **The country** (`src/game/front.ts`). While you ride, armies cross the border, sit before towns and take them. Send men or silver, or leave the road and meet them: the battle is made from who they are, where they are, what they are doing and the weather. Towns pay for the next part, and come or do not come to the great days. A part that ends without a town lost counts towards saving the empire, twice at most.
- **The empire can be saved.** The last war has three great days (`src/game/held.ts`). Each one held changes the next: another army, another place, other people on the road. On the third it is settled, if it is won: either all three were held, or eight things in sixty years were (great days, and up to two wise things said, `turn.ts`). Then a fifth part follows. Nothing is skipped for winning, and a day that was won is told as won.
- Every year in it is a real year, and nothing is out of its order. Some days nobody can avoid: Constantinople in 626, the general who made himself king in 630, al-Qadisiyya, the fall of Ctesiphon, Nihavand. What lies between them is dealt fresh each time (`dates`, `fixed` and `hinge` in `src/game/scenes.ts`).
- What you have done changes who is waiting further on. People who never met your dead brother do not pretend to have (`link` and `as` in `src/game/cast.ts`).
- Three heirs. Seven endings: five if the empire falls (the stand at the mill, the terms, the road east, the hills, the sale) and two if it stands. Each is told differently by what the house did, and the stand can be won, which history does not say it was.
- A new house is dealt what the last one did not meet, first.
- Beaten men who were spared may come back as friends or worse.
- A finished house starts again, older and harder.

Waking world: Sasanian. Dreams, maps, meetings and menus: the painted book of later centuries. The two never mix in one picture.

## The pictures in the book

Figures in the book are the game's own men, posed and photographed in the game, then flattened to a few colours and inked (`tools/mini.cjs`, `tools/forge/ink.py`), and set on painted grounds (`tools/forge/plates.py`).

## Layout

- `src/sim`: the fight. No graphics. Same seed, same fight.
- `src/vendor`: the physics engine, our own faster build of it.
- `src/game`: picture, sound, input, words, menus, story.
- `tools/forge`: Python and Blender scripts that make everything in `public/assets`.
- `desktop`: the shell for a downloadable build.
- `docs/SOURCES.md`: evidence and guesswork.

## Not in the game

Playing with friends online. The fight is one deterministic simulation, which is the right start for it, but none of it is built.
