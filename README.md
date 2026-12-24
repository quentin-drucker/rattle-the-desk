# Rattle the Desk

**[Play with it](https://quentin-drucker.github.io/rattle-the-desk/)** (turn your sound on)

[![Dominoes toppling past a tile mat, a big red button and a Newton's cradle](docs/hero.webp)](https://quentin-drucker.github.io/rattle-the-desk/)

A desk full of physical toys to poke, stack, spin and rattle. There is nothing to win. Built with three.js, with every model, texture and sound made in code.

| | |
|---|---|
| ![Every toy on the desk in midair, with paper scraps flying](docs/rattle.webp) | ![The desk at night, lit by the lamp, with glowing marbles and dominoes](docs/night.webp) |
| **Hold the red button**, then let go | **Turn the lights off** and some toys glow |

## What is on the desk

- **Letter blocks, drums, arches and roofs** that straighten themselves as you carry them, so they are easy to stack
- **Dominoes** that all go down from one poke
- **Marble stairs** that play a scale. The mint button sends a marble up the glass tube
- **A Newton's cradle**, a **turntable** that throws things off, and a **wobble bird** you can bend
- **Roly-poly birds** that always stand back up, and two squishy balls
- **Landscape tiles**: tap a square to lay one, tap it to turn it, tap a meeple to hop it aboard. Matching edges chime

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
| T, N, L, M | Tidy up, drop a toy, switch the lights, send a marble up |

It works on phones too: swipe the desk to see the rest of it.

<img src="docs/phone.webp" alt="The desk on a phone-sized screen" width="260">

## Run it

```
npm install
npm run dev
```

`npm test` checks the physics: that a tidy desk stays put, one poke topples every domino, a marble plays every stair, and so on. `npm run build` writes a static site to `dist`.

## How it works

- **Physics** (`src/sim.js`): loose toys are rigid bodies in [Rapier](https://rapier.rs), stepped 120 times a second. The cradle, turntable and wobble bird are small models of their own. It has no rendering in it, so the tests run it directly.
- **Looks** (`src/looks.js`): shapes are turned, extruded or rounded in code, and their paint, wood grain, linoleum and wallpaper are drawn on canvases.
- **Sound** (`src/sound.js`): no recordings. Wood, glass, metal and bells each ring at their own set of frequencies, louder the harder they are hit.
- **Hands, camera and light** (`src/main.js`): everything you do, and turning what the physics reports into sound and motion.
