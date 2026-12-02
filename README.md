# Crossing Watch

[![Crossing Watch. The Ferry Guard approaches Mira’s camp in Amber Ford.](docs/lookdev/art/combat/camp.webp)](https://ndrewndrew.github.io/crossing-watch-rpg/)

**[Play in your browser](https://ndrewndrew.github.io/crossing-watch-rpg/)** · [One-page game brief](https://ndrewndrew.github.io/crossing-watch-rpg/onepage.html)

The ferry bell has gone quiet. Choose a class and report to Mira at Amber Ford. Lighting the waybeacons will get you across the river. What happened to the ferryman takes a little longer to uncover.

Crossing Watch is a single-player, third-person RPG with MMO-style target selection. It runs in a WebGL 2 browser with keyboard and mouse or touch controls. Checkpoints save in the same browser.

## Choose a class

Start a new watch as a **Warrior**, **Hunter**, or **Mage**. You can switch classes from the pause menu in the safe area near Mira.

- **Warrior.** Interrupt a close-range cast with Shield Bash, or follow a parry with Countercut.
- **Hunter.** Interrupt from range with Seal Arrow. Mark a target before a Long Draw for extra damage.
- **Mage.** Interrupt with Rune Lock, pin enemies with Frost Ring, or charge Cinder Burst.

Open the skill book with **P** to see available abilities and their unlock levels. In the campaign, your interrupt unlocks at level 2. At the training yard, you can practise it early. **Class trial** opens a separate fight with the full class kit.

## Read the fight

![The Bell Thief lowers its horns. An orange lane marks its charge and the cast bar says to sidestep.](docs/screenshots/bell-thief.png)

The Bell Thief gives away its charge before it moves. Step sideways out of the marked lane and you can save your roll for the next attack. Casters need a different answer. When a violet thread connects a caster to a wounded ally, target the caster and use your interrupt to stop the heal.

Each basic weapon hit restores **4 Spirit**. The interrupt costs 26. A basic Heal costs 30. If you interrupt with only 30 Spirit left, you'll have to earn more before you can heal.

## Build your character

![At level two, Iron Ferrule, Deep Carving and Padded Cuirass offer staff damage, Seal damage or more health.](docs/screenshots/first-talent.png)

Pick one of three cards at each level from 2 through 10. **Iron Ferrule** adds 5 damage to each basic hit. Pair it with **Steady Rhythm** later to land those hits more often. For a caster-hunter, **Long Reach** extends your interrupt range and **Echoing Seal** pays back Spirit when you break a spell. Select a card, then confirm with **Accept upgrade**.

## Beyond the bridge

The first two chapters take you through the waybeacons, the Shoal Warden and the ash shrines. After the Ash Sentinel falls, return to the ferry for **nine field orders and 45 assignments**. Each order follows a local story across several encounters.

![A wounded scout lies beside the ranger at the ford. The Field Hospital order asks the player to cast Heal nearby.](docs/screenshots/field-hospital.png)

**The Field Hospital.** Heal the scout at the ford, then cover their retreat. Later in the same order you'll carry dressings across the river and hold the surgeon's tent.

**The Missing Ferryman.** The toll stone records its code in river lore. Read the inscription and touch the marks in order. The next leg sends you back to the landing to bring the brass bell home.

![The toll stone poses a three-part riddle. Its marks are Sun, Reed and Tide.](docs/screenshots/toll-stone.png)

## The training yard

Choose Warrior, Hunter, or Mage while the world loads. In a new campaign, land a basic hit on the straw target, then interrupt the rune target while it casts. Talk to Mira to take your first field order. The **Training yard** button replays the lesson in a separate session.

## Controls

| Action | Keyboard and mouse |
| --- | --- |
| Move, orbit, zoom | WASD or arrow keys, right-drag, mouse wheel |
| Face the objective, interact | R, E |
| Select an enemy | Tab or click |
| Toggle auto-attack, strike once | 1, F |
| Interrupt, Heal, Roll, class abilities | 2, 3, 4, 5–8 |
| Jump | Space |
| Open or close your skill book | P |
| Choose a talent | Click a card or press 1–3, then click **Accept upgrade** |

On touchscreens, move with the joystick, drag the world to orbit, and tap an enemy to target it. Tap **Jump** to hop, or hold a skill to read its tooltip.

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

The game uses TypeScript, Three.js and Vite. Run `npm test` for the gameplay tests and `npm run build` to produce the static site in `dist/`.

## Credits

Models and skeletal animations by Quaternius (CC0). Camera, terrain, foliage, shadows and combat rendering use MIT-licensed code by Levy Street. [Asset credits](public/ART-CREDITS.txt) · [Levy Street license](public/LICENSE-LEVY-STREET.txt) · [Three.js license](public/LICENSE-THREE.txt)
