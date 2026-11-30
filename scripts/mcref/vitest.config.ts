import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['scripts/mcref/**/*.test.ts'],
    threads: false,
    cache: false,
  },
})
