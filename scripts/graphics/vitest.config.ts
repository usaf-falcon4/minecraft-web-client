import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  root: path.resolve(__dirname, '../..'),
  test: { include: ['scripts/graphics/*.test.ts', 'src/modpackViewer/objectCatalog.test.ts', 'src/modpackViewer/blockItemPreview.test.ts'], threads: false, cache: false, testTimeout: 30_000 },
})
