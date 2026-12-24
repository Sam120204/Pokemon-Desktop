---
name: verify
description: 'Check a change by running the real desktop pet and trying to break it. Use before shipping any change to app behavior, but not for docs-only changes.'
---

1. Run `npm run lint && npm run typecheck && npm test && npm run build`.
2. Run `npm run e2e`. On Linux without a display, use `xvfb-run -a npm run e2e`.
3. Drive the real app with Playwright's `_electron`, as `e2e/pet.spec.ts` does. Use the changed feature as a user would.
4. Try to break it: drag past every screen edge, click fast and repeatedly, hide and show it, open the app twice, quit in the middle of a drag.
5. For visual changes, take screenshots on a light and a dark background and look at them. Check that nothing is clipped.
6. Look for new errors in the page console and the main process output.
7. Report what you ran and what happened. Name anything you couldn't check, such as focus or transparency on another operating system. Never report it as passing.
