# Pokemon Desktop

A desktop pet that shows up on screen and keeps people company while they vibe code with an AI coding agent.

## Commands

- Install: `npm ci`
- Run the app: `npm run dev`
- Full check: `npm run lint && npm run typecheck && npm test && npm run build`
- One unit test: `npx vitest run tests/position.test.ts -t "pulls the pet back"`
- End-to-end: `npm run e2e` (on Linux without a display: `xvfb-run -a npm run e2e`)
- One end-to-end test: `npm run build && npx playwright test -g "hop"`

## Read when relevant

- Product decisions and open questions: docs/PRODUCT.md
- The pet's look, motion and behavior: docs/DESIGN.md
- IPC, local input, anything reading the user's coding activity: docs/SECURITY.md
- System structure: docs/ARCHITECTURE.md

## Gotchas

- The pet is an original character. The MIT license doesn't cover Pokémon characters, names, sprites or sounds, so none go in the repo.
- Playwright tests run the built app in `out/`, so build first or use `npm run e2e`.
- The preload runs sandboxed and must be CommonJS. Don't add `"type": "module"` to package.json.
- TypeScript stays below 6.1 until typescript-eslint supports newer versions.

## Working here

- Work on a branch, never on main. Merge only through `/feature`.
- When I correct something likely to happen again, suggest a test or lint rule. If neither fits, suggest one line for this file.

## Code Review Rules

### Staying out of the way

- The pet must never take keyboard focus or cover the screen with an invisible window that blocks clicks.

### Main process and page

- The page reaches the main process only through named functions in `src/preload`. Never expose `ipcRenderer` or a generic send.

### Art and audio

- Every added asset must have its source and license recorded in resources/CREDITS.md in the same change.

### Out of scope

- Don't report formatting, lint or type errors. CI checks those.
