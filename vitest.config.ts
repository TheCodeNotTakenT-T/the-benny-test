import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['engine/test/**/*.test.ts', 'web/test/**/*.test.ts'],
    // Some tests search thousands of rules; a busy laptop needs the slack.
    testTimeout: 60_000,
  },
});
