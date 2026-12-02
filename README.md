# Crossing Watch

[![Crossing Watch. The Ferry Guard approaches Mira’s camp in Amber Ford.](docs/lookdev/art/combat/camp.webp)](https://ndrewndrew.github.io/crossing-watch-rpg/)

**[Play in your browser](https://ndrewndrew.github.io/crossing-watch-rpg/)** · [One-page game brief](https://ndrewndrew.github.io/crossing-watch-rpg/onepage.html)

The ferry bell has gone quiet. Choose your weapon and follow the road to Mira's camp. Lighting the waybeacons will get you across the river. What happened to the ferryman takes a little longer to uncover.

Crossing Watch is a single-player, third-person RPG with MMO-style target selection. It runs in a WebGL 2 browser with keyboard and mouse or touch controls. Checkpoints save in the same browser.

## v0.2.0 — Amber Ford

Amber Ford is now the main crossing, with a rebuilt timber deck, a ferry bell, birch groves and shallow turquoise water. The release adds two combat kits, a training yard and level-up cards that show what your current kit gains.

## Choose your weapon

Start a new watch with the **Ferry Guard** or the **Reed Scout**. You can change weapons from the pause menu at Mira's camp when the area is safe.

- **Ferry Guard.** Fight with a sword and shield. Shield Bash interrupts a nearby cast. Brace cuts damage from a blow you are facing.
- **Reed Scout.** Shoot up to 14 m. A Seal Arrow interrupts on impact, so allow for flight time and keep the path clear. Snare slows a regular enemy.

Choose **Training yard** from the main menu to try either kit against a hound and an Ash Caster. Training leaves your campaign save untouched. The interrupt unlocks at level 2 in the campaign.

## Read the fight

![The Bell Thief lowers its horns. An orange lane marks its charge and the cast bar says to sidestep.](docs/screenshots/bell-thief.png)

The Bell Thief gives away its charge before it moves. Step sideways out of the marked lane and you can save your roll for the next attack. Casters need a different answer. When a violet thread connects a caster to a wounded ally, target the caster and use your interrupt to stop the heal.

Each basic weapon hit restores **4 Spirit**. The interrupt costs 26. A basic Heal costs 30. If you interrupt with only 30 Spirit left, you'll have to earn more before you can heal.

## Build your ranger

![At level two, Iron Ferrule, Deep Carving and Padded Cuirass offer staff damage, Seal damage or more health.](docs/screenshots/first-talent.png)

Pick one of three cards at each level from 2 through 10. **Iron Ferrule** adds 5 damage to each basic hit. Pair it with **Steady Rhythm** later to land those hits more often. For a caster-hunter, **Long Reach** extends your interrupt range and **Echoing Seal** pays back Spirit when you break a spell. Select a card, then confirm with **Accept upgrade**.

## Beyond the bridge

The first two chapters take you through the waybeacons, the Shoal Warden and the ash shrines. After the Ash Sentinel falls, return to the ferry for **nine field orders and 45 assignments**. Each order follows a local story across several encounters.

![A wounded scout lies beside the ranger at the ford. The Field Hospital order asks the player to cast Heal nearby.](docs/screenshots/field-hospital.png)

**The Field Hospital.** Heal the scout at the ford, then cover their retreat. Later in the same order you'll carry dressings across the river and hold the surgeon's tent.

**The Missing Ferryman.** The toll stone records its code in river lore. Read the inscription and touch the marks in order. The next leg sends you back to the landing to bring the brass bell home.

![The toll stone poses a three-part riddle. Its marks are Sun, Reed and Tide.](docs/screenshots/toll-stone.png)

## Controls

| Action | Keyboard and mouse |
| --- | --- |
| Move, orbit, zoom | WASD or arrow keys, right-drag, mouse wheel |
| Face the objective, interact | R, E |
| Select an enemy | Tab or click |
| Toggle auto-attack, strike once | 1, F |
| Interrupt / Heal / Roll / Kit technique | 2 / 3 / 4 / 5 (Space also rolls) |
| Choose a talent | Click a card or press 1–3, then click **Accept upgrade** |

On touchscreens, move with the joystick, drag the world to orbit, and tap an enemy to target it.

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

The game uses TypeScript, Three.js and Vite. Run `npm test` for the gameplay tests and `npm run build` to produce the static site in `dist/`.

## Credits

Models and skeletal animations by Quaternius (CC0). Camera, terrain, foliage, shadows and combat rendering use MIT-licensed code by Levy Street. [Asset credits](public/ART-CREDITS.txt) · [Levy Street license](public/LICENSE-LEVY-STREET.txt) · [Three.js license](public/LICENSE-THREE.txt)
