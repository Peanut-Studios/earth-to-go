# Earth To Go

**One line:** You are a very small UFO with a very big appetite. Start on daisies, finish on skyscrapers, and be the biggest saucer in town when the kitchen closes.

z asked for: "a 3D ufo sucking things up and you grow as you consume more, think like a hole.io game". Name, world, art and rules below are ours.

## The frame
A cosmic takeaway sends saucers to Earth to fetch dinner. The look is a 1950s roadside diner crossed with a B movie about flying saucers: mint, cherry, cream and mustard, order tickets on a rail, a till receipt at the end. The world is a toy-like low-poly town (Kenney CC0 kits plus models made in code).

## Core verb
Fly. Your beam is always on. Anything light enough for your size that stays inside the beam goes up. Bigger things take longer, so rushing past a meal wastes it.

## Where skill and choice come in
- **Route:** eating without a pause builds a chain, and a chain multiplies growth (up to double). A broken chain is the cost of a bad route.
- **Focus (hold Space / left mouse / button):** the beam narrows and slows you down, but lifts things about a third too big for you. Greedy, and it leaves you exposed.
- **Boost (Shift / right mouse / button):** burns fizz. Eating refills it.
- **Order tickets:** two at a time, such as "4 cows". Filling one pays a burst of growth. An arrow points at the nearest one. A bar on the ticket shows how long the customer still waits: 45 seconds after each bite, 60 once it is half full. If the town runs out of something, a ticket that is at least half full still pays.
- **Specials:** at set sizes you pick one of three upgrades.
- **Too big or not:** a label at the beam says "Hold Space to lift it" when focus is enough, or "Too big! Come back at 7 m" when it is not.
- **Rivals:** up to five other saucers eat the same town. One starts in your meadow, two like to stay near you, and pointers show the ones just out of sight: green you can eat, red can eat you. A saucer clearly bigger than another can swallow it. The swallowed one comes back smaller.
- **The army:** shells the biggest saucer and nobody else, marked with a target in the ranking. Landing spots are drawn on the ground, so they can be dodged. Being first makes you the target. Tanks are food later on.

## Modes
- **Rush Hour:** 3 minutes against five rivals. Biggest saucer wins. The last 30 seconds are Last Orders: everything is worth half as much again.
- **All You Can Eat:** alone, no clock and no army. Eat the whole town (three quarters of everything by weight), then do it faster: each town has two times to beat. Ask for the bill from the pause sheet to stop early.

## Towns
Buttermilk Valley (farm), Port Pickle (harbour), Mistletoe Falls (snow), Chrome City (skyscrapers). Each has three stars: finish first, reach a size, fill enough tickets. The goals and where you stand are on screen all round. Stars open towns and saucers. Saucers only differ in looks.

## Controls
Mouse: the saucer flies towards the pointer. WASD or arrows also steer. Touch: drag anywhere, two buttons. Gamepad: stick, A focus, B boost. Esc pauses.

## Smoothness (a feature, not an afterthought)
- Rules run at a fixed 60 steps a second; drawing blends the last two steps.
- One instanced draw per model, one material, no textures, no shadow maps (shadows are the same models pressed flat), no full-screen effects.
- Pixel count is capped and drops by itself if frames are late. Nothing runs while the tab is hidden. The menu draws at a third of the rate.

## Out of scope
Online play, leaderboards, a story, saucers with different stats.
