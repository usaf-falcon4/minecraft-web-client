/**
 * Minimal Metasequoia (.mqo, text format) reader. MCHeli models are MQO files whose object names ("parts") are what the
 * vehicle definition files refer to when they animate rotors, landing gear, turrets and weapons, so the part list is
 * as useful as the geometry. Pure on purpose: no node or browser imports.
 */

export interface MqoObject {
  name: string
  /** Metasequoia `visible` flag; 0 means the editor hides the object. */
  visible: number
  vertices: Array<[number, number, number]>
  /** Faces as vertex-index lists (3 or more); points and lines are dropped. */
  faces: number[][]
}

export interface MqoModel {
  objects: MqoObject[]
}

const numbers = (text: string) => text.trim().split(/\s+/).map(Number)

export const parseMqo = (text: string): MqoModel => {
  const lines = text.split(/\r?\n/)
  const objects: MqoObject[] = []
  let current: MqoObject | undefined
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trim()
    const objectMatch = /^Object\s+"(.*)"\s*{/.exec(line)
    if (objectMatch) {
      current = { name: objectMatch[1]!, visible: 15, vertices: [], faces: [] }
      objects.push(current)
      continue
    }
    if (!current) continue
    const visible = /^visible\s+(\d+)/.exec(line)
    if (visible) current.visible = Number(visible[1])
    const vertexBlock = /^vertex\s+(\d+)\s*{/.exec(line)
    if (vertexBlock) {
      const count = Number(vertexBlock[1])
      for (let n = 0; n < count; n++) {
        const [x, y, z] = numbers(lines[++i] ?? '')
        current.vertices.push([x ?? 0, y ?? 0, z ?? 0])
      }
      continue
    }
    const faceBlock = /^face\s+(\d+)\s*{/.exec(line)
    if (faceBlock) {
      const count = Number(faceBlock[1])
      for (let n = 0; n < count; n++) {
        const face = lines[++i] ?? ''
        const verts = /V\(([^)]*)\)/.exec(face)
        if (!verts) continue
        const indices = numbers(verts[1]!)
        if (indices.length >= 3) current.faces.push(indices)
      }
    }
  }
  return { objects }
}

/** Fan-triangulates faces into a flat position array (x,y,z per vertex), the way a three.js BufferGeometry wants it. */
export const mqoPositions = (object: MqoObject) => {
  const positions: number[] = []
  for (const face of object.faces) {
    for (let k = 1; k < face.length - 1; k++) {
      for (const index of [face[0]!, face[k]!, face[k + 1]!]) {
        const vertex = object.vertices[index]
        if (vertex) positions.push(...vertex)
      }
    }
  }
  return positions
}
