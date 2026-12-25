<div align="center">

# Rattle the Desk

**A desk full of toys to throw, topple, blow up and tidy away.**

[![A row of bombs blows the letter blocks to pieces in slow motion, then they fly back together to spell Rattle the Desk](docs/loop.webp)](https://quentin-drucker.github.io/rattle-the-desk/)

[<img src="docs/play.webp" alt="Play in your browser" width="330">](https://quentin-drucker.github.io/rattle-the-desk/)

Nothing to install, nothing to win. Turn your sound on.

</div>

## See it in 26 seconds

https://github.com/user-attachments/assets/7c15fb25-3b19-4cb1-9278-1175f23fa3b9

| | | |
|:---:|:---:|:---:|
| ![A marble bouncing down the xylophone stairs, lighting up each bar](docs/clip-stairs.webp)<br>**Play the marble stairs** | ![One poke topples a rainbow row of dominoes](docs/clip-dominoes.webp)<br>**Topple a row with one poke** | ![Cannonballs knock a block castle apart before a bomb bursts it](docs/clip-castle.webp)<br>**Bring down the castle** |

## Pick a table

Six come ready-made. Click one to play it.

| | | |
|:---:|:---:|:---:|
| [![Marble stairs, letter blocks, dominoes and a Newton's cradle](docs/table-toys.webp)](https://quentin-drucker.github.io/rattle-the-desk/#toys)<br>**Toy desk** | [![A cannon facing a block castle and two towers](docs/table-siege.webp)](https://quentin-drucker.github.io/rattle-the-desk/#siege)<br>**Castle siege** | [![Two sets of bowling pins and a trampoline](docs/table-alley.webp)](https://quentin-drucker.github.io/rattle-the-desk/#alley)<br>**Bowling night** |
| [![Vases, plates, piggy banks and balloons](docs/table-tea.webp)](https://quentin-drucker.github.io/rattle-the-desk/#tea)<br>**Tea party** | [![Dominoes in a spiral, a ring and two waves](docs/table-dominoes.webp)](https://quentin-drucker.github.io/rattle-the-desk/#dominoes)<br>**Domino day** | [![A lava lamp, disco ball and string lights over glowing toys](docs/table-lounge.webp)](https://quentin-drucker.github.io/rattle-the-desk/#lounge)<br>**Lava lounge** |

Then press **New table** for a random one. Each gets its own name and link, so you can send a friend [The Midnight Rampart](https://quentin-drucker.github.io/rattle-the-desk/#t-7) or [The Wobbly Derby](https://quentin-drucker.github.io/rattle-the-desk/#t-31).

## Open the toy box

![The toy box open beside a party table, showing times of day, lamps and wallpapers](docs/toybox.webp)

**Drop in any of 18 toys.** China shatters, bombs set each other off, and the magnet picks up coins. *Tidy up* mends everything.

![Portraits of all 18 toys, from letter blocks and dominoes to bombs, balloons and a magnet](docs/toys.webp)

**Redecorate.** 8 wallpapers in 8 colors, 8 desktops, 4 sets of toy paint, 4 times of day, and a desk lamp, lava lamp, string lights and disco ball.

![The eight wallpapers: fronds, scallops, gingham, clouds, stripes, night sky, zigzag and cutouts](docs/walls.webp)

**Bend the rules.** Set gravity anywhere from none to Jupiter, make everything breakable or super bouncy, or slow time down.

## Controls

| Do this | To |
|---|---|
| Drag a toy | Pick it up. Up on screen is up in the air, and a ring shows where it will land |
| Let go while moving | Throw it. A quick flick upward throws it into the desk |
| Scroll, or slide a second finger, while holding a toy | Push it back or pull it closer |
| Tap a toy | Poke it, light it or pop it |
| Hold the big red button, then let go | Rattle the desk |
| Drag the cannon, or tap it | Aim, or fire |
| Drag the desk, scroll or pinch | Look around and move closer |

<details>
<summary><b>Keyboard shortcuts</b></summary>

| Key | Does |
|---|---|
| Space | Rattle the desk |
| T, N | Tidy up, drop a toy |
| R, B | New random table, open the toy box |
| L, M, F | Switch the lights, send a marble up, fire the cannon |
| Q and E while holding a toy | Turn it |
| Shift while dragging | Slide it across the desk at the same height |

</details>

<div align="center">
<img src="docs/phone.webp" alt="The desk and the toy box on a phone-sized screen" width="440">

It fits phones too: swipe the desk to see the rest of it.
</div>

## How it is made

Everything you see and hear is made in code. There are no model, texture or sound files.

- **Physics** (`src/sim.js`): toys are rigid bodies in [Rapier](https://rapier.rs), stepped 120 times a second. The cradle, turntable and wobble bird are small models of their own.
- **Tables** (`src/tables.js`): a table is plain data, written by hand or grown from a seed number by placing groups of toys where they fit.
- **Breaking** (`src/fracture.js`): solid toys are cut into Voronoi chunks, smaller near the blow. China breaks into curved pieces of its wall.
- **Looks** (`src/looks.js`, `src/room.js`): shapes are turned, extruded or rounded in [three.js](https://threejs.org), and their paint, wood grain and wallpaper are drawn on canvases.
- **Sound** (`src/sound.js`): wood, glass, metal and bells each ring at their own set of frequencies, louder the harder they are hit.

```
npm install
npm run dev
```

`npm test` checks the physics: one poke topples every domino, a marble plays every stair, random tables never overlap or fall down by themselves, and so on. `npm run build` writes a static site to `dist`.
