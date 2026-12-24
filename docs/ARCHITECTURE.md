# Architecture

## Main parts and how data flows between them

- **Main process** (`src/main`): owns the window, tray, menu and screen position. `position.ts` is pure math, so it is unit tested without Electron.
- **Preload** (`src/preload`): the only bridge. It exposes a few named functions as `window.pet`.
- **Page** (`src/renderer`): draws the pet and turns pointer events into those calls.

Dragging: the page only says that a drag started, moved or ended. The main process reads the real cursor position itself and keeps the pet inside the screen.

## External services

None.

## Key decisions

- 2026-12-24: Electron, for one codebase on Mac, Windows and Linux. The cost is a large download.
- 2026-12-24: a small window the size of the pet, not a full-screen click-through overlay. Electron can't forward mouse moves through a click-through window on Linux.
- 2026-12-24: no Codex review. CI and `/code-review` check changes instead.
