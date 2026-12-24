# Sasan: what is being built

One rule above the rest: **the blade decides**. What a blow does follows from where it lands, how fast, at what angle and through what. Nothing is picked from a list of canned results.

## The body

- A human body made for this game from the inside out: bones, organs, muscle, then skin, all by the scripts in `tools/forge`. No outside models. It is skinned to the physics skeleton: the fight is still pure simulation and the body follows it.
- `src/sim/anatomy.ts` knows what is inside: skin, fat, muscle, bones, arteries, organs, all placed in each body part's own space. The fight and the picture read the same map, so the wound you see is the wound you made.
- A cut spends its energy layer by layer: armour, padding, skin, muscle, bone. If it runs out it stops there. If it gets all the way through, that part comes off, at that exact place and angle.
- What was hit decides what fails. Tendons and broken bones end a limb. A lung steals breath. An artery empties a man in seconds. The brain or upper spine ends it at once. A heart wound leaves a few last seconds.

## Armour

- Made of real pieces with real gaps. What covers you in the picture is what protects you in the fight: the coverage map is measured from the models.
- Each piece takes damage where it is struck: rings burst, plates tear from their laces, straps are cut, helmets come off.
- Mail stops cuts and passes bruises on. Lamellar stops both, until it is torn open. Maces and axes break what is underneath.

## Freedom

Crouch, jump, lean, run, dodge, kick, shove, grab, throw a man, throw a weapon, pick up anything, hit a man who is down.

## Places

Lit in advance with real bounced light, so an ordinary laptop can show them.

1. The yard of your house
2. A fire temple in the snow, at night
3. The great vault of Ctesiphon, with the hanging crown

## The run

A house, not a hero. When you fall, your heir takes up the road, and the man who killed you is still on it.
Waking world: Sasanian. Dreams and menus: the painted book of later centuries. The two never mix.

## Layout

- `src/sim`: the fight. No graphics. Same seed, same fight.
- `src/game`: picture, sound, input, words, menus.
- `tools/forge`: Python and Blender scripts that make the bodies, armour and places in `public/assets`.
- `docs/SOURCES.md`: evidence and guesswork.

## Progress

- [x] Body, clothing, armour models
- [x] Anatomy, armour and wounds in the fight
- [x] Cutting, severing, spilling, blood
- [x] Crouch, jump, lean, grab, throw
- [x] Executions
- [x] More than one enemy
- [x] Places
- [x] The run, heirs, menus, music
- [ ] On horseback, elephants, bigger battles
- [ ] Friends, online
