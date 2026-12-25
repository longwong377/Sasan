# Store page text (draft)

**Name:** Mard ō Mard ("man against man"; files and folders are spelled "Mard o Mard")

**Short description** (Steam allows about 300 characters)

> A sword weighs what a sword weighs. The Sasanian Empire has sixty years left. Lead a minor Persian house and save it, or go down with it: duels, battles and hard choices, fought with physical weapons that cut, glance and bind exactly where they land. When you fall, your heir takes up the name.

**About this game**

**The blade decides.** Move the mouse and your knight makes that cut. How fast, how heavy and at what angle it lands decides what happens: rings burst, plates tear, bones break. Nobody has a number that runs down to nothing. A man stops when something he needs has been taken from him.

**A house, not a hero.** From the revolt of Bahram Chobin to 651, the year in which the empire fell. Whether it does this time depends on you: win its great days and history turns. Choose your road across a painted map: duels, ambushes, meetings, markets, nights at home. Wounds come with you. If you die, someone of your blood goes after you, and the man who killed you is still out there with your weapon.

**A country at war while you ride.** Enemy armies cross the border, sit down before towns and take them. Send help, or leave the road and ride against them: each battle is made from who they are, where you meet them, what they are doing and the weather.

**Forty-eight lessons.** Beat a master and let him live, and he shows you how he did it. Six schools, for sword, mace, axe, spear, hands and saddle. Your family writes them down.

**Stand in the line.** Bring your own spearmen, bowmen and riders. Give orders from inside the fight. Meet charging horsemen, siege fire and war elephants.

**Two worlds.** The waking world follows what is known of Sasanian arms, halls and dress, and a file in the game says plainly what is known and what is guessed. Dreams, maps and meetings are painted in the manner of the illustrated Books of Kings.

**Sixteen deeds.** Win without a wound, win five battles, reach an ending. Each deed you do leaves something behind, and every house you begin afterwards may take up one of them.

**Mature content:** realistic wounds, dismemberment, executions, blood. Blood and dismemberment can be turned off.

**Honest list:** single player. No online play. English only. Keyboard and mouse, or gamepad. The deeds are kept in the game; they are not Steam achievements.

**How AI was used** (Steam asks for this text and shows it on the page)

> The code, models, textures, pictures, words, music and sounds of this game were written or generated ahead of release by an AI system working under one person's direction, using scripts made for this game. No AI runs while you play. Some sounds and surfaces are worked out on your machine by ordinary code when the game starts. No outside art, recordings or animations were used.

**System requirements** (to be confirmed on real machines before the page goes up; so far the game has only been measured on a machine without a graphics card)

| | Minimum | Recommended |
|---|---|---|
| System | Windows 10 64-bit, or a current Linux | Windows 11 64-bit |
| Processor | Four cores, 2.5 GHz | Six cores, 3 GHz |
| Memory | 8 GB | 16 GB |
| Graphics | Laptop graphics with WebGL 2, about 2018 or later | A card with 4 GB of its own |
| Disk | 1 GB | 1 GB |

## Things only the owner of the Steam account can do

1. Pay the fee and create the app in Steamworks. That gives an app number. Make two depots, one for Windows and one for Linux, and set each depot's operating system.
2. Put the app number in `app_build.vdf`, and each depot number both there and in its own file, `depot_windows.vdf` or `depot_linux.vdf`. All of them hold marked placeholders (`PUT_...`) now, and Steam will refuse them as they are.
3. Set the launch options: `Mard o Mard.exe` for Windows, `Mard o Mard` for Linux.
4. Pack both systems, then upload from Linux, so that the Linux program stays marked as a program. Use Valve's own tool: `steamcmd +login <account> +run_app_build <full path>/app_build.vdf +quit`.
5. In Steam Cloud settings, sync `saves.json` from `WinAppDataRoaming/Mard o Mard` (Windows), `LinuxXdgConfigHome/Mard o Mard` (Linux), `MacAppSupport/Mard o Mard` (Mac).
6. Fill in the content survey: violence and gore, yes. Steam also asks whether AI was used to make the game: **yes**, code, art, sound and text.
7. Send the build and the page to Valve for review.
