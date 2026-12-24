# Design

## The pets

All three are original characters, drawn as SVG in `src/renderer/src/pets`.

- **Wattle** (default): a hyper turquoise newt with light-bulb antennae and a plug for a tail. Mostly walks. Trick: sparks.
- **Mossnap**: a boulder-sized terracotta napper with moss and a mushroom on its head. Mostly sleeps. Trick: eats watermelon.
- **Cursling**: a plum bean with curly-brace horns and a cursor on its tail. Trick: types on a laptop.

New pets are original too: their own name, shape and colors, not a recolored or slightly changed version of an existing character.

## Sticker style

A white die-cut border and soft shadow (added in CSS, not drawn), warm brown `#4a3326` outlines 4 units wide, and soft top-to-bottom gradients. It matches the food stickers in sams-kitchen.

## Adding a pet

1. Draw a 200 by 200 SVG facing right with its feet near y=176. Use the shared class names listed at the top of `style.css`, and prefix gradient ids with the pet's name.
2. Add its id in `src/shared/pets.ts`. Type errors then point to the other places that need it.
3. Add its trick animation in `style.css`.

## Motion

- Idle motion is small and slow. Bigger motion only answers something the user or their agent did.
- Every animation has a `prefers-reduced-motion` fallback.

## Every change needs

- To read clearly on both light and dark desktops.
- To fit the 200 by 200 window without clipping, including at the top of a hop.
