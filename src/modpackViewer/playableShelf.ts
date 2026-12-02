import * as THREE from 'three'
import type { LedgerCard, Kind } from '../../scripts/ingame/slice'
import { runLadder } from '../../scripts/ingame/slice'
import type { ObjectEntry } from './objectCatalog'
import type { ObjectPreview } from './objectPreviewTypes'

export interface PlayableEntry extends ObjectEntry {
  playableKind: Kind
  playableStatus: LedgerCard['status']
  detail: string
}

const KIND_LABEL: Record<Kind, string> = {
  cube: 'Cube',
  sound: 'Sound',
  skin: 'Skin',
  effect: 'Effect',
  logic: 'Logic',
}

export function playableEntries (cards: readonly LedgerCard[]): PlayableEntry[] {
  return cards.map(card => ({
    kind: 'block',
    name: card.id,
    displayName: `${KIND_LABEL[card.kind]} · ${card.status === 'in-game' ? 'in game' : 'needs trace'} · ${card.id}`,
    playableKind: card.kind,
    playableStatus: card.status,
    detail: card.detail,
  }))
}

export function demoPlayableEntries (): PlayableEntry[] {
  return playableEntries(runLadder().cards)
}

function solid (color: number, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), new THREE.MeshStandardMaterial({ color }))
  return mesh
}

export function loadPlayablePreview (entry: PlayableEntry): ObjectPreview {
  if (entry.playableStatus === 'needs-trace') throw new Error(`${entry.detail} ${entry.name}`)
  const root = new THREE.Group()
  const kind = entry.playableKind
  if (kind === 'cube') root.add(solid(0xb87333, 1, 1, 1))
  else if (kind === 'sound') root.add(solid(0x3d7ea6, 0.4, 0.6, 0.3))
  else if (kind === 'skin') root.add(solid(0xc4a574, 0.6, 1.8, 0.3))
  else if (kind === 'effect') {
    for (let index = 0; index < 4; index++) {
      const spark = solid(0xffcc33, 0.12, 0.12, 0.12)
      spark.position.set(Math.cos(index) * 0.4, index * 0.15, Math.sin(index) * 0.4)
      root.add(spark)
    }
  } else if (kind === 'logic') root.add(solid(0x8d6e63, 1, 0.8, 0.6))
  else {
    const unexpected: never = kind
    throw new Error(`unknown playable kind ${String(unexpected)}`)
  }
  return {
    object: root,
    representation: entry.detail,
    animations: kind === 'effect' ? [{ id: 'spark', label: 'Spark', duration: 2 }] : [],
    sampleAt (clipId, seconds) {
      if (!Number.isFinite(seconds) || seconds < 0) throw new Error('Animation time must be a finite, nonnegative number')
      if (clipId && clipId !== 'spark') throw new Error(`Unsupported effect animation: ${clipId}`)
      root.rotation.y = seconds
    },
    dispose () {
      root.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return
        node.geometry.dispose()
        const material = node.material
        if (Array.isArray(material)) for (const item of material) item.dispose()
        else material.dispose()
      })
    },
  }
}
