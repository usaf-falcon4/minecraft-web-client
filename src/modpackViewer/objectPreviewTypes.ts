import type { Object3D } from 'three'

export interface PreviewAnimation { id: string, label: string, duration: number }

export interface ObjectPreview {
  object: Object3D
  representation: string
  animations: readonly PreviewAnimation[]
  /** Evaluate one absolute time before either renderer consumes the pose. */
  sampleAt: (clipId: string, seconds: number) => void
  dispose: () => void
}
