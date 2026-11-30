import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: [
      'scripts/mcref/**/*.test.ts',
      'scripts/parity/**/*.test.ts',
      'scripts/worldResearch/**/*.test.ts',
      'scripts/workbench/**/*.test.ts',
    ],
    threads: false,
    cache: false,
  },
})
