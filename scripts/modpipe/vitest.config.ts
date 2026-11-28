import { defineConfig } from 'vitest/config'

export default defineConfig({
  root: __dirname,
  test: {
    include: ['__tests__/**/*.test.ts'],
    // tests share process env (MODPIPE_* paths); keep files sequential
    threads: false,
    testTimeout: 30_000,
  },
})
