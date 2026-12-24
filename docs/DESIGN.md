# Design

## The pet

Cursling: a plum, bean-shaped creature with coral horns shaped like curly braces and a mint text cursor blinking on its tail. It is drawn as SVG in `src/renderer/index.html`.

## Tokens

Colors are CSS variables at the top of `src/renderer/src/style.css`. Use them instead of new hex values.

## Motion

- Idle motion is small and slow. Bigger motion only answers something the user or their agent did.
- Every animation has a `prefers-reduced-motion` fallback.

## Every change needs

- To read clearly on both light and dark desktops.
- To fit the 160 by 160 window without clipping, including at the top of a hop.
