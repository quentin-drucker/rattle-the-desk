# Rattle the Desk

**[Play with it](https://quentin-drucker.github.io/rattle-the-desk/)** (turn your sound on)

[![The toy desk: marble stairs, letter blocks, dominoes, a turntable, a Newton's cradle and a wobble bird](docs/hero.webp)](https://quentin-drucker.github.io/rattle-the-desk/)

A desk full of physical toys to poke, stack, spin and rattle. There is nothing to win. Built with three.js, with every model, texture and sound made in code.

| | |
|---|---|
| ![Every toy on the desk in midair, with paper scraps flying](docs/rattle.webp) | ![The desk at night, lit by the lamp, with glowing marbles and dominoes](docs/night.webp) |
| **Hold the red button**, then let go | **Turn the lights off** and some toys glow |
| ![Bombs going off in front of a block castle](docs/bang.webp) | ![A party table with a lava lamp, string lights and a disco ball](docs/lounge.webp) |
| **Light a bomb**. It sets off the others | **Six ready-made tables**, plus endless random ones |

![The toy box open on its Room page, with wallpapers, lamps and times of day](docs/toybox.webp)

## What is on the desk

- **Letter blocks, drums, arches and roofs** that straighten themselves as you carry them, so they are easy to stack
- **Dominoes** that all go down from one poke
- **Marble stairs** that play a scale. The mint button sends a marble up the glass tube
- **A Newton's cradle**, a **turntable** that throws things off, and a **wobble bird** you can bend
- **Roly-poly birds** that always stand back up, and two squishy balls
- **Landscape tiles**: tap a square to lay one, tap it to turn it, tap a meeple to hop it aboard. Matching edges chime

- **Bombs, a cannon, bowling pins, a trampoline, balloons and a magnet** that picks up coins
- **Vases, plates and piggy banks** that shatter. Tidying mends them

## The toy box

- **Tables**: six ready-made ones, or *New table* for a random one. Every random table has its own link, so you can share it
- **Toys**: drop in any of 18
- **Room**: 8 wallpapers in 8 colors, 8 desktops, 4 sets of toy paint, 4 times of day, and a desk lamp, lava lamp, string lights and disco ball
- **Physics**: gravity from none to Jupiter, what breaks (nothing, china, or everything), slow motion, super bouncy, and screen shake

Your choices are remembered in your browser.

## Controls

| Do this | To |
|---|---|
| Drag a toy | Pick it up: up on screen is up in the air. A ring shows where it will land |
| Let go while moving | Throw it. A quick flick upward throws it into the desk |
| Scroll, or slide a second finger, while holding a toy | Push it back or pull it closer |
| Shift while dragging | Slide it across the desk at the same height |
| Tap a toy | Poke it |
| Q and E while holding a toy | Turn it |
| Drag the desk, scroll or pinch | Look around and move closer |
| Space | Rattle the desk |
| Drag the cannon, or tap it | Aim, or fire |
| T, N, R, B | Tidy up, drop a toy, new random table, open the toy box |
| L, M, F | Switch the lights, send a marble up, fire the cannon |

It works on phones too: swipe the desk to see the rest of it.

<img src="docs/phone.webp" alt="The desk on a phone-sized screen" width="260">

## Run it

```
npm install
npm run dev
```

`npm test` checks the physics: that a tidy desk stays put, one poke topples every domino, a marble plays every stair, random tables never overlap or fall down by themselves, and so on. `npm run build` writes a static site to `dist`.

## How it works

- **Physics** (`src/sim.js`): loose toys are rigid bodies in [Rapier](https://rapier.rs), stepped 120 times a second. The cradle, turntable and wobble bird are small models of their own. It has no rendering in it, so the tests run it directly.
- **Tables** (`src/tables.js`): a table is plain data, either written by hand or grown from a seed number by placing groups of toys where they fit.
- **Breaking** (`src/fracture.js`): solid toys are cut into Voronoi chunks, smaller near the blow. China breaks into curved pieces of its wall.
- **Looks** (`src/looks.js`, `src/room.js`): shapes are turned, extruded or rounded in code, and their paint, wood grain, linoleum and wallpaper are drawn on canvases.
- **Sound** (`src/sound.js`): no recordings. Wood, glass, metal and bells each ring at their own set of frequencies, louder the harder they are hit.
- **Hands, camera and light** (`src/main.js`): everything you do, and turning what the physics reports into sound and motion.
