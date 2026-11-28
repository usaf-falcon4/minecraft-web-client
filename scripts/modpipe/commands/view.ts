import childProcess from 'child_process'

export const viewerUrl = ({ packageRef, objectId, port = 3000 }: { packageRef?: string, objectId?: string, port?: number }) => {
  const params = new URLSearchParams()
  if (packageRef) params.set('package', packageRef)
  if (objectId) params.set('object', objectId)
  const query = params.toString()
  return `http://localhost:${port}/asset-viewer.html${query ? `?${query}` : ''}`
}

export const openUrl = (url: string) => {
  const command = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`
  childProcess.exec(command)
}
