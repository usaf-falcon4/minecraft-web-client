// Standalone development preview of the actual comparison modules; not a production game build.
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const esbuild = require('esbuild')
const root = path.resolve(__dirname, '../..')
const output = path.join(root, '.tmp/graphics-demo')
fs.mkdirSync(output, { recursive: true })
const portFlag = process.argv.indexOf('--port')
const port = portFlag >= 0 ? Number(process.argv[portFlag + 1]) : 3004
const workFlag = process.argv.indexOf('--modpack-work')
if (workFlag >= 0) {
  const workPath = process.argv[workFlag + 1]
  if (!workPath || !fs.statSync(path.resolve(workPath)).isDirectory()) throw new Error('Choose an existing modpack work directory')
  process.env.MODPIPE_WORK_DIR = path.resolve(workPath)
}
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Choose a port from 1024 to 65535')
esbuild.buildSync({
  stdin: { contents: "import './src/modpackViewer/index';", resolveDir: root, loader: 'ts' },
  bundle: true, platform: 'browser', format: 'iife', loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.obj': 'text' }, outfile: path.join(output, 'demo.js'),
})
esbuild.buildSync({ entryPoints: [path.join(root, 'scripts/graphics/viewerData.ts')], bundle: true, external: ['minecraft-data', 'prismarine-block', 'sharp'], platform: 'node', format: 'cjs', logOverride: { 'require-resolve-not-external': 'silent' }, outfile: path.join(output, 'viewerData.cjs') })
esbuild.buildSync({ entryPoints: [path.join(root, 'scripts/modpipe/viewerServer.ts')], bundle: true, external: ['sharp'], platform: 'node', format: 'cjs', outfile: path.join(output, 'modpackViewer.cjs') })
const dependencies = Object.fromEntries(['minecraft-renderer', 'mc-assets', 'minecraft-data', 'three', 'skinview3d', 'playwright'].map(name => {
  let entry
  try { entry = require.resolve(`${name}/package.json`) } catch { entry = require.resolve(name) }
  let dir = path.dirname(entry)
  while (!fs.existsSync(path.join(dir, 'package.json'))) {
    const parent = path.dirname(dir)
    if (parent === dir) throw new Error(`Cannot identify installed ${name}`)
    dir = parent
  }
  const file = path.join(dir, 'package.json')
  return [name, { version: JSON.parse(fs.readFileSync(file, 'utf8')).version, packageFile: file }]
}))
fs.writeFileSync(path.join(output, 'environment.json'), JSON.stringify({ node: process.version, dependencies }, null, 2))
fs.writeFileSync(path.join(output, 'asset-viewer.html'), fs.readFileSync(path.join(root, 'src/modpackViewer/index.html'), 'utf8').replace('</body>', '<script src="/demo.js"></script></body>'))
if (!process.argv.includes('--build-only')) {
  const middleware = require(path.join(output, 'viewerData.cjs')).graphicsViewerMiddleware()
  const modpackMiddleware = require(path.join(output, 'modpackViewer.cjs')).modpackViewerMiddleware()
  http.createServer((req, res) => {
    const page = () => {
      const pathname = new URL(req.url, 'http://localhost').pathname
      if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return }
      const file = pathname === '/demo.js' ? 'demo.js' : ['/', '/asset-viewer.html'].includes(pathname) ? 'asset-viewer.html' : undefined
      if (!file) { res.writeHead(404); res.end(); return }
      res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : 'text/html')
      res.setHeader('Cache-Control', 'no-store')
      res.end(fs.readFileSync(path.join(output, file)))
    }
    if (req.url?.startsWith('/__modpack/') && req.method !== 'GET') { res.writeHead(405); res.end('Read-only preview'); return }
    middleware(req, res, () => modpackMiddleware(req, res, page))
  }).listen(port, '127.0.0.1', () => process.stdout.write(`Graphics preview: http://127.0.0.1:${port}/asset-viewer.html?graphics-demo=1\n`))
}
