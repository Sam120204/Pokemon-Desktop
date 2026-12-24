# Architecture

## Main parts and how data flows between them

- **Main process** (`src/main`): owns the window, tray, menu, screen position and what the pet is doing. `brain.ts` picks actions and `position.ts` does the screen math. Both are pure, so they are unit tested without Electron.
- **Preload** (`src/preload`): the only bridge. It exposes a few named functions as `window.pet`.
- **Page** (`src/renderer`): draws the pet for the state it is sent, and turns pointer events into those calls. It makes no decisions.

Actions: the main process picks one, sends `{ pet, action, facing }` to the page, and sets a timer for the next. The page puts them in data attributes and CSS does the animation. While walking, the main process moves the window itself.

Dragging: the page only says that a drag started, moved or ended. The main process reads the real cursor position itself and keeps the pet inside the screen.

## External services

None.

## Key decisions

- 2026-12-24: Electron, for one codebase on Mac, Windows and Linux. The cost is a large download.
- 2026-12-24: a small window the size of the pet, not a full-screen click-through overlay. Electron can't forward mouse moves through a click-through window on Linux.
- 2026-12-24: no Codex review. CI and `/code-review` check changes instead.
- 2026-12-24: layered SVG and CSS, not sprite sheets. One set of animations works for every pet and stays sharp at any size.
