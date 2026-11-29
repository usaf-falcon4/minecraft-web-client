import childProcess from 'child_process'

export const viewerUrl = ({ packageRef, objectId, port = 3000 }: { packageRef?: string, objectId?: string, port?: number }) => {
  const params = new URLSearchParams()
  if (packageRef) params.set('package', packageRef)
  if (objectId) params.set('object', objectId)
  // A page with neither `package` nor `library` opens the graphics demo.
  if (!packageRef) params.set('library', '1')
  return `http://localhost:${port}/asset-viewer.html?${params.toString()}`
}

export const openUrl = (url: string) => {
  const command = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`
  childProcess.exec(command)
}
