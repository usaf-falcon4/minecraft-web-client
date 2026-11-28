import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { renderBlockThree } from 'minecraft-renderer/src/mesher-shared/standaloneRenderer'
import type { ResolvedScene } from './modelResolver'

export const CAPTURE_SIZE = 512
/** Fixed orthographic poses; every capture uses one of these so captures are comparable across runs. */
export const CAPTURE_POSES = {
  iso: { position: [2, 1.6, 2] as const, target: [0, 0, 0] as const, zoom: 1, type: 'orthographic' },
  // zoom 1.5 maps one block to 384px (24px per texel of a 16px sprite), keeping texel edges on pixel boundaries.
  front: { position: [0, 0, 3] as const, target: [0, 0, 0] as const, zoom: 1.5, type: 'orthographic' },
}
export type CapturePose = keyof typeof CAPTURE_POSES

/** Vanilla-like directional face shading baked into vertex colors so shapes read without scene lights. */
const FACE_SHADE: Array<[THREE.Vector3, number]> = [
  [new THREE.Vector3(0, 1, 0), 1],
  [new THREE.Vector3(0, -1, 0), 0.5],
  [new THREE.Vector3(0, 0, 1), 0.8],
  [new THREE.Vector3(0, 0, -1), 0.8],
  [new THREE.Vector3(1, 0, 0), 0.6],
  [new THREE.Vector3(-1, 0, 0), 0.6],
]

const shadeByNormal = (geometry: THREE.BufferGeometry) => {
  const normals = geometry.getAttribute('normal')
  const colors = geometry.getAttribute('color')
  const normal = new THREE.Vector3()
  for (let i = 0; i < normals.count; i++) {
    normal.fromBufferAttribute(normals, i)
    let shade = 1
    let best = -Infinity
    for (const [dir, value] of FACE_SHADE) {
      const dot = normal.dot(dir)
      if (dot > best) {
        best = dot
        shade = value
      }
    }
    colors.setXYZ(i, colors.getX(i) * shade, colors.getY(i) * shade, colors.getZ(i) * shade)
  }
  colors.needsUpdate = true
}

export class ObjectScene {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera: THREE.OrthographicCamera
  private readonly controls: OrbitControls
  private group: THREE.Group | undefined
  private texture: THREE.CanvasTexture | undefined
  pose: CapturePose = 'iso'

  constructor (readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, alpha: true })
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(CAPTURE_SIZE, CAPTURE_SIZE, false)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.addEventListener('change', () => this.render())
    this.resetCamera()
  }

  resetCamera () {
    const pose = CAPTURE_POSES[this.pose]
    this.camera.position.fromArray([...pose.position])
    this.camera.zoom = pose.zoom
    this.camera.updateProjectionMatrix()
    this.controls.target.fromArray([...pose.target])
    this.controls.update()
    this.render()
  }

  show (resolved: ResolvedScene, variantIndexes: number[] = []) {
    this.clear()
    this.texture = new THREE.CanvasTexture(resolved.atlas)
    this.texture.magFilter = THREE.NearestFilter
    this.texture.minFilter = THREE.NearestFilter
    this.texture.flipY = false
    this.texture.colorSpace = THREE.SRGBColorSpace
    const material = new THREE.MeshBasicMaterial({ map: this.texture, vertexColors: true, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide })
    // renderBlockThree only reads models, variants and neighbors; block, biome and mcData are unused for standalone geometry.
    const geometry = renderBlockThree(resolved.parts as any, undefined as any, 'plains', undefined as any, variantIndexes as any)
    if (resolved.pose === 'iso') shadeByNormal(geometry)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(-0.5, -0.5, -0.5)
    this.group = new THREE.Group()
    this.group.add(mesh)
    this.scene.add(this.group)
    this.pose = resolved.pose
    this.resetCamera()
    return { vertices: geometry.getAttribute('position').count, triangles: (geometry.index?.count ?? 0) / 3 }
  }

  clear () {
    if (this.group) {
      this.scene.remove(this.group)
      this.group.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          for (const material of [obj.material].flat()) material.dispose()
        }
      })
    }
    this.texture?.dispose()
    this.group = undefined
    this.texture = undefined
  }

  /** For non-block geometry such as OBJ models; scaled to fit the unit capture frame. */
  showObject (object: THREE.Object3D) {
    this.clear()
    const box = new THREE.Box3().setFromObject(object)
    const size = box.getSize(new THREE.Vector3())
    const scale = 1 / Math.max(size.x, size.y, size.z, 1e-6)
    object.position.sub(box.getCenter(new THREE.Vector3()))
    this.group = new THREE.Group()
    this.group.add(object)
    this.group.scale.setScalar(scale)
    this.scene.add(this.group)
    this.pose = 'iso'
    this.resetCamera()
  }

  render () {
    this.renderer.render(this.scene, this.camera)
  }

  /** Re-renders at the frozen capture pose and returns a PNG data URL. */
  capture () {
    this.resetCamera()
    this.render()
    return this.canvas.toDataURL('image/png')
  }

  dispose () {
    this.clear()
    this.controls.dispose()
    this.renderer.dispose()
  }
}
