# Store page text (draft)

**Short description** (Steam allows about 300 characters)

> A sword weighs what a sword weighs. Lead a minor Persian house through the last sixty years of the Sasanian Empire: duels, battles and hard choices, fought with physical weapons that cut, glance and bind exactly where they land. When you fall, your heir takes up the name.

**About this game**

**The blade decides.** Move the mouse and your knight makes that cut. How fast, how heavy and at what angle it lands decides what happens: rings burst, plates tear, bones break. There are no health bars. A man stops when something he needs has been taken from him.

**A house, not a hero.** Four parts, from the revolt of Bahram Chobin to the death of the last king in 651. Choose your road across a painted map: duels, ambushes, meetings, markets, nights at home. Wounds come with you. If you die, someone of your blood goes after you, and the man who killed you is still out there with your weapon.

**Stand in the line.** Bring your own spearmen, bowmen and riders. Give orders from inside the fight. Meet charging horsemen, siege fire and war elephants.

**Two worlds.** The waking world is built from Sasanian evidence. Dreams, maps and meetings are painted in the manner of the illustrated Books of Kings.

**Mature content:** realistic wounds, dismemberment, executions, blood. Blood and dismemberment can be turned off.

**Honest list:** single player. No online play. Keyboard and mouse, or gamepad.

## Things only the owner of the Steam account can do

1. Pay the fee and create the app in Steamworks. That gives an app number and a depot number.
2. Put those two numbers in `app_build.vdf`.
3. Upload with Valve's own tool: `steamcmd +login <account> +run_app_build <full path>/app_build.vdf +quit`.
4. In Steam Cloud settings, sync `saves.json` from `WinAppDataRoaming/Sasan` (Windows), `LinuxXdgConfigHome/Sasan` (Linux), `MacAppSupport/Sasan` (Mac).
5. Fill in the content survey: violence and gore, yes. Steam also asks whether AI was used to make the game: **yes**, code, art, sound and text.
6. Send the build and the page to Valve for review.
