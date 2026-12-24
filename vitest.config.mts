import { defineConfig } from 'vitest/config';

// e2e/ also uses .spec.ts files, and those belong to Playwright.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } });
