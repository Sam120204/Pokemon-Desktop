# Security

## What we protect

The user's machine, and their code and prompts. The pet runs beside their editor.

## Who might attack it, and how

- Another local program or web page sending the pet fake input, once it listens for agent activity.
- A compromised npm package.

## Rules

- Keep `sandbox` and `contextIsolation` on and `nodeIntegration` off.
- The page loads no remote content.
- Agent activity is reduced to a state such as "working" or "done". Never store, log or send code, prompts or file paths.
- Any future local listener binds to localhost and validates what it receives.

## Risks we accept, and why

- End-to-end tests pass `--no-sandbox` on Linux, because CI runners can't use Chromium's sandbox. The app itself never does.

## Changes that need a human

Anything that listens for input, runs commands or edits the user's Claude Code settings. Also auto-update, signing, secrets, CI and agent rules.
