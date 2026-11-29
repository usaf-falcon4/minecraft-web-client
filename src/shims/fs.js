const BrowserFS = require('browserfs')
const { addRecursiveMkdir } = require('./recursiveMkdir')

globalThis.fs ??= BrowserFS.BFSRequire('fs')
// before anything takes a reference to fs.mkdir (the local server promisifies it when it is loaded)
addRecursiveMkdir(globalThis.fs)
globalThis.fs.promises = new Proxy({}, {
  get(target, p) {
    return (...args) => {
      return globalThis.promises[p](...args)
    }
  }
})

module.exports = globalThis.fs
