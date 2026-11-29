import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { validateGraphicsDemoSettings, type GraphicsDemoSettings } from './graphicsDemoSettings'
import { MeshPreviewTracer } from './meshPreviewTracer'

type Point = readonly [number, number, number]
type DemoBox = { center: Point, size: Point, color: number, reflection: number }

// Authored here: no Minecraft assets or downloaded models are used in this scene.
const BOXES: DemoBox[] = [
  { center: [0, 0.18, 0], size: [5.8, 0.36, 4.8], color: 0xb7_be_c9, reflection: 0.04 },
  { center: [-1.8, 0.66, -1.25], size: [1, 0.6, 1], color: 0xe1_e7_ec, reflection: 0.04 },
  { center: [-1.8, 1.26, -1.25], size: [1, 0.6, 1], color: 0xe1_e7_ec, reflection: 0.04 },
  { center: [-1.8, 1.86, -1.25], size: [1, 0.6, 1], color: 0xe1_e7_ec, reflection: 0.04 },
  { center: [-1.8, 0.66, -0.25], size: [1, 0.6, 1], color: 0xd4_dd_e6, reflection: 0.04 },
  { center: [-1.8, 1.26, -0.25], size: [1, 0.6, 1], color: 0xd4_dd_e6, reflection: 0.04 },
  { center: [-1.8, 0.66, 0.75], size: [1, 0.6, 1], color: 0xc5_d0_db, reflection: 0.04 },
  { center: [0.05, 1.26, -0.55], size: [1.6, 1.8, 1.6], color: 0xed_bd_56, reflection: 0.8 },
  { center: [1.75, 0.91, 0.75], size: [1.05, 1.1, 1.05], color: 0xe7_4c_48, reflection: 0.04 },
  { center: [-0.15, 0.71, 1.6], size: [0.7, 0.7, 0.7], color: 0x42_89_e8, reflection: 0.04 },
  { center: [1.9, 0.71, -1.5], size: [0.7, 0.7, 0.7], color: 0x55_b8_97, reflection: 0.04 },
]

const FLOOR_HALF_SIZE = 12
const FLOOR_COLORS = [new THREE.Color(0x90_9d_a9), new THREE.Color(0xe1_e6_e9)]
const SKY_COLOR = new THREE.Color(0xae_c9_df)
const SUN_DIRECTION = new THREE.Vector3(-3, 7, 5).normalize()

const fragmentShader = /* glsl */ `
uniform vec2 u_resolution;
uniform mat4 u_inverseProjection;
uniform mat4 u_cameraWorld;
uniform vec3 u_eye;
uniform vec3 u_sky;
uniform vec3 u_sun;
uniform vec3 u_floorA;
uniform vec3 u_floorB;
uniform vec3 u_boxMin[${BOXES.length}];
uniform vec3 u_boxMax[${BOXES.length}];
uniform vec3 u_boxColor[${BOXES.length}];
uniform float u_reflection[${BOXES.length}];
uniform int u_bounces;
uniform float u_reflectionStrength;
uniform int u_shadows;
uniform bool u_transparentBackground;
uniform float u_ambientIntensity;
uniform float u_sunIntensity;
uniform float u_shadowStrength;
uniform float u_roughness;
uniform float u_objectOpacity;

vec4 boxHit(vec3 origin, vec3 direction, vec3 lo, vec3 hi) {
  float near = -1e20;
  float far = 1e20;
  vec3 nearNormal = vec3(0.0);
  vec3 farNormal = vec3(0.0);
  for (int axis = 0; axis < 3; axis++) {
    if (abs(direction[axis]) < 1e-7) {
      if (origin[axis] < lo[axis] || origin[axis] > hi[axis]) return vec4(-1.0);
    } else {
      float a = (lo[axis] - origin[axis]) / direction[axis];
      float b = (hi[axis] - origin[axis]) / direction[axis];
      vec3 entryNormal = vec3(0.0);
      entryNormal[axis] = -sign(direction[axis]);
      if (min(a, b) > near) { near = min(a, b); nearNormal = entryNormal; }
      if (max(a, b) < far) { far = max(a, b); farNormal = -entryNormal; }
      if (near > far) return vec4(-1.0);
    }
  }
  if (near > 0.0001) return vec4(near, nearNormal);
  if (far > 0.0001) return vec4(far, farNormal);
  return vec4(-1.0);
}

bool closestHit(vec3 origin, vec3 direction, out vec3 position, out vec3 normal, out vec3 color, out float reflection, out int objectId) {
  float distance = 1e20;
  bool found = false;
  if (direction.y < -0.000001) {
    float floorDistance = -origin.y / direction.y;
    vec3 floorPosition = origin + direction * floorDistance;
    if (floorDistance > 0.0001 && abs(floorPosition.x) <= ${FLOOR_HALF_SIZE}.0 && abs(floorPosition.z) <= ${FLOOR_HALF_SIZE}.0) {
      distance = floorDistance;
      position = floorPosition;
      normal = vec3(0.0, 1.0, 0.0);
      color = mod(floor(position.x) + floor(position.z), 2.0) < 1.0 ? u_floorA : u_floorB;
      reflection = 0.04;
      objectId = -1;
      found = true;
    }
  }
  for (int i = 0; i < ${BOXES.length}; i++) {
    if (i == 8 && u_objectOpacity == 0.0) continue;
    vec4 hit = boxHit(origin, direction, u_boxMin[i], u_boxMax[i]);
    if (hit.x > 0.0 && hit.x < distance) {
      distance = hit.x;
      position = origin + direction * distance;
      normal = hit.yzw;
      color = u_boxColor[i];
      reflection = u_reflection[i];
      objectId = i;
      found = true;
    }
  }
  return found;
}

float visibilityInDirection(vec3 position, vec3 normal, vec3 direction) {
  float visibility = 1.0;
  for (int i = 0; i < ${BOXES.length}; i++) {
    if (boxHit(position + normal * 0.001, direction, u_boxMin[i], u_boxMax[i]).x > 0.0) {
      if (i == 8) visibility *= 1.0 - u_objectOpacity;
      else return 0.0;
    }
  }
  return visibility;
}

float sunVisibility(vec3 position, vec3 normal) {
  if (u_shadows == 0) return 1.0;
  if (u_shadows == 1) return visibilityInDirection(position, normal, u_sun);
  vec3 tangent = normalize(cross(u_sun, vec3(0.0, 1.0, 0.0)));
  vec3 bitangent = cross(u_sun, tangent);
  float visibility = 0.0;
  for (int sampleIndex = 0; sampleIndex < 4; sampleIndex++) {
    vec2 offset = vec2(float(sampleIndex % 2), float(sampleIndex / 2)) * 2.0 - 1.0;
    vec3 direction = normalize(u_sun + 0.028 * (tangent * offset.x + bitangent * offset.y));
    visibility += visibilityInDirection(position, normal, direction);
  }
  return visibility * 0.25;
}

vec3 roughReflection(vec3 direction, vec3 normal, int sampleIndex, int bounce) {
  vec3 reflected = reflect(direction, normal);
  vec3 axis = abs(reflected.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 tangent = normalize(cross(reflected, axis));
  vec3 bitangent = cross(reflected, tangent);
  float angle = float(sampleIndex) * 1.5707963 + float(bounce) * 0.7 + 0.35;
  vec3 scattered = normalize(reflected + u_roughness * u_roughness * 1.3 * (cos(angle) * tangent + sin(angle) * bitangent));
  return dot(scattered, normal) > 0.001 ? scattered : reflected;
}

vec4 traceRay(vec3 origin, vec3 direction, int sampleIndex) {
  vec3 radiance = vec3(0.0);
  vec3 throughput = vec3(1.0);
  float coverage = 0.0;
  float primaryTransmission = 1.0;
  bool primary = true;
  int bounce = 0;
  // Four surface interactions plus at most one red-block continuation per segment.
  for (int interaction = 0; interaction < 8; interaction++) {
    vec3 position, normal, color;
    float reflection;
    int objectId;
    if (!closestHit(origin, direction, position, normal, color, reflection, objectId)) {
      if (primary) coverage = 1.0 - primaryTransmission;
      else radiance += throughput * u_sky;
      break;
    }
    float visibility = mix(1.0, sunVisibility(position, normal), u_shadowStrength);
    float diffuse = max(dot(normal, u_sun), 0.0) * visibility;
    vec3 lit = color * (u_ambientIntensity + diffuse * 0.95 * u_sunIntensity);
    if (objectId == 8 && u_objectOpacity < 1.0) {
      // shortcut: opacity blends a lit surface and straight-through ray, not refraction or a layered BSDF.
      radiance += throughput * lit * u_objectOpacity;
      throughput *= 1.0 - u_objectOpacity;
      if (primary) primaryTransmission *= 1.0 - u_objectOpacity;
      vec3 inside = position + direction * 0.001;
      float exitDistance = boxHit(inside, direction, u_boxMin[8], u_boxMax[8]).x;
      origin = inside + direction * (max(exitDistance, 0.0) + 0.001);
      continue;
    }
    if (primary) { coverage = 1.0; primary = false; }
    float fresnel = u_reflectionStrength * (1.0 - 0.65 * u_roughness) * (reflection + (1.0 - reflection) * pow(1.0 - max(dot(-direction, normal), 0.0), 5.0));
    if (bounce >= u_bounces || u_reflectionStrength == 0.0) {
      radiance += throughput * lit;
      break;
    }
    radiance += throughput * lit * (1.0 - fresnel);
    throughput *= fresnel * mix(vec3(1.0), color, reflection > 0.7 ? 0.7 : 0.0);
    origin = position + normal * 0.001;
    direction = roughReflection(direction, normal, sampleIndex, bounce);
    bounce++;
  }
  return vec4(radiance, coverage);
}

void main() {
  vec2 screen = gl_FragCoord.xy / u_resolution * 2.0 - 1.0;
  vec4 cameraRay = u_inverseProjection * vec4(screen, 1.0, 1.0);
  vec3 direction = normalize((u_cameraWorld * vec4(cameraRay.xyz / cameraRay.w, 0.0)).xyz);
  vec4 result = vec4(0.0);
  int sampleCount = u_roughness > 0.0 && u_reflectionStrength > 0.0 && u_bounces > 0 ? 4 : 1;
  for (int sampleIndex = 0; sampleIndex < 4; sampleIndex++) {
    if (sampleIndex >= sampleCount) break;
    result += traceRay(u_eye, direction, sampleIndex);
  }
  result /= float(sampleCount);
  gl_FragColor = vec4(result.rgb / max(result.a, 0.000001), result.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= result.a;
  // Primary sky stays identical to the raster clear color; reflected sky was lit above.
  if (!u_transparentBackground) {
    gl_FragColor.rgb += linearToOutputTexel(vec4(u_sky, 1.0)).rgb * (1.0 - result.a);
    gl_FragColor.a = 1.0;
  }
}
`

function createFloorGeometry () {
  const positions: number[] = []
  const colors: number[] = []
  const normals: number[] = []
  for (let x = -FLOOR_HALF_SIZE; x < FLOOR_HALF_SIZE; x++) {
    for (let z = -FLOOR_HALF_SIZE; z < FLOOR_HALF_SIZE; z++) {
      const color = FLOOR_COLORS[((x + z) % 2 + 2) % 2]
      for (const [dx, dz] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) {
        positions.push(x + dx, 0, z + dz)
        normals.push(0, 1, 0)
        colors.push(color.r, color.g, color.b)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}

/** Bounded raster versus analytic reflection demo; this is not a game backend. */
export class GraphicsDemoScene {
  readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(43, 16 / 9, 0.1, 100)
  private readonly rayScene = new THREE.Scene()
  private readonly screenCamera = new THREE.Camera()
  private readonly rayMaterial: THREE.ShaderMaterial
  private readonly geometries: THREE.BufferGeometry[] = []
  private readonly materials: THREE.Material[] = []
  private readonly sun: THREE.DirectionalLight
  private readonly ambient: THREE.AmbientLight
  private readonly floorMaterial: THREE.MeshStandardMaterial
  private readonly demoObjects = new THREE.Group()
  private previewObject?: THREE.Object3D
  private previewTracer?: MeshPreviewTracer
  private previewMaterials: Array<{ mesh: THREE.Mesh, original: THREE.Material | THREE.Material[], replacements: THREE.MeshStandardMaterial[] }> = []
  private settings?: GraphicsDemoSettings
  private readonly redBlock!: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>
  private readonly controls: OrbitControls
  private width = 960
  private height = 540
  private lastSplit = 0.5
  private lastTracedEnabled = true

  constructor (readonly canvas: HTMLCanvasElement, width = 960, height = 540) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: true })
    this.renderer.setPixelRatio(1)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.autoClear = false
    this.scene.background = SKY_COLOR
    this.camera.position.set(7.6, 5.7, 9.2)
    this.camera.lookAt(0, 0.8, 0)
    this.camera.updateMatrixWorld()
    this.ambient = new THREE.AmbientLight(0xff_ff_ff, 0.24)
    this.scene.add(this.ambient)
    this.sun = new THREE.DirectionalLight(0xff_ff_ff, 3)
    this.sun.position.copy(SUN_DIRECTION).multiplyScalar(10)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
    Object.assign(this.sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.1, far: 30 })
    this.sun.shadow.bias = -0.0003
    this.scene.add(this.sun)

    const floorGeometry = createFloorGeometry()
    const floorMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 })
    this.floorMaterial = floorMaterial
    const floor = new THREE.Mesh(floorGeometry, floorMaterial)
    floor.receiveShadow = true
    this.scene.add(floor)
    this.geometries.push(floorGeometry)
    this.materials.push(floorMaterial)
    this.scene.add(this.demoObjects)
    const minima: THREE.Vector3[] = []
    const maxima: THREE.Vector3[] = []
    for (const [index, box] of BOXES.entries()) {
      const geometry = new THREE.BoxGeometry(...box.size)
      const material = new THREE.MeshStandardMaterial({ color: box.color, metalness: box.reflection > 0.7 ? 0.75 : 0, roughness: 0.6 })
      const mesh = new THREE.Mesh(geometry, material)
      if (index === 8) this.redBlock = mesh
      mesh.position.fromArray(box.center)
      mesh.castShadow = true
      mesh.receiveShadow = true
      this.demoObjects.add(mesh)
      this.geometries.push(geometry)
      this.materials.push(material)
      minima.push(new THREE.Vector3(...box.center).addScaledVector(new THREE.Vector3(...box.size), -0.5))
      maxima.push(new THREE.Vector3(...box.center).addScaledVector(new THREE.Vector3(...box.size), 0.5))
    }

    this.rayMaterial = new THREE.ShaderMaterial({
      uniforms: {
        u_resolution: { value: new THREE.Vector2() },
        u_inverseProjection: { value: this.camera.projectionMatrixInverse },
        u_cameraWorld: { value: this.camera.matrixWorld },
        u_eye: { value: this.camera.position },
        u_sky: { value: SKY_COLOR },
        u_sun: { value: SUN_DIRECTION },
        u_floorA: { value: FLOOR_COLORS[0] },
        u_floorB: { value: FLOOR_COLORS[1] },
        u_boxMin: { value: minima },
        u_boxMax: { value: maxima },
        u_boxColor: { value: BOXES.map(box => new THREE.Color(box.color)) },
        u_reflection: { value: BOXES.map(box => box.reflection) },
        u_bounces: { value: 3 },
        u_reflectionStrength: { value: 0.45 },
        u_shadows: { value: 1 },
        u_transparentBackground: { value: false },
        u_ambientIntensity: { value: 0.08 },
        u_sunIntensity: { value: 1 },
        u_shadowStrength: { value: 1 },
        u_roughness: { value: 0.6 },
        u_objectOpacity: { value: 1 },
      },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    })
    const screenGeometry = new THREE.PlaneGeometry(2, 2)
    const screen = new THREE.Mesh(screenGeometry, this.rayMaterial)
    screen.frustumCulled = false
    this.rayScene.add(screen)
    this.geometries.push(screenGeometry)
    this.materials.push(this.rayMaterial)
    this.resize(width, height)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.target.set(0, 0.8, 0)
    this.controls.minDistance = 2
    this.controls.maxDistance = 35
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04
    this.controls.enablePan = false
    this.controls.update()
    this.controls.addEventListener('change', () => this.render(this.lastSplit, this.lastTracedEnabled))
  }

  applySettings (settings: GraphicsDemoSettings) {
    const valid = validateGraphicsDemoSettings(settings)
    this.settings = valid
    this.previewTracer?.applySettings(valid)
    this.rayMaterial.uniforms.u_bounces.value = valid.reflectionBounces
    this.rayMaterial.uniforms.u_reflectionStrength.value = valid.reflectionStrength
    this.rayMaterial.uniforms.u_shadows.value = { off: 0, hard: 1, soft: 2 }[valid.shadows]
    this.renderer.toneMappingExposure = valid.exposure
    this.ambient.intensity = valid.ambientIntensity * 3
    this.sun.intensity = valid.sunIntensity * 3
    this.sun.shadow.intensity = valid.shadowStrength
    this.rayMaterial.uniforms.u_ambientIntensity.value = valid.ambientIntensity
    this.rayMaterial.uniforms.u_sunIntensity.value = valid.sunIntensity
    this.rayMaterial.uniforms.u_shadowStrength.value = valid.shadowStrength
    this.rayMaterial.uniforms.u_roughness.value = valid.roughness
    this.rayMaterial.uniforms.u_objectOpacity.value = valid.objectOpacity
    for (const material of this.materials) {
      if (material instanceof THREE.MeshStandardMaterial) material.roughness = valid.roughness
    }
    for (const entry of this.previewMaterials) for (const material of entry.replacements) material.roughness = valid.roughness
    const transparent = valid.objectOpacity < 1
    if (this.redBlock.material.transparent !== transparent) {
      this.redBlock.material.transparent = transparent
      this.redBlock.material.needsUpdate = true
    }
    this.redBlock.material.opacity = valid.objectOpacity
    this.redBlock.material.depthWrite = !transparent
    this.redBlock.visible = valid.objectOpacity > 0
    // Depth shadow maps cannot represent fractional transmission; traced shadow rays can.
    this.redBlock.castShadow = !transparent
    const checker = valid.texturePattern === 'checker'
    if (this.floorMaterial.vertexColors !== checker) {
      this.floorMaterial.vertexColors = checker
      this.floorMaterial.needsUpdate = true
    }
    this.floorMaterial.color.copy(checker ? new THREE.Color(0xff_ff_ff) : FLOOR_COLORS[0])
    this.rayMaterial.uniforms.u_floorB.value = FLOOR_COLORS[checker ? 1 : 0]
    this.scene.background = valid.transparentBackground ? null : SKY_COLOR
    this.renderer.setClearColor(valid.transparentBackground ? 0 : SKY_COLOR, valid.transparentBackground ? 0 : 1)
    this.rayMaterial.uniforms.u_transparentBackground.value = valid.transparentBackground
    this.resize(960 * valid.renderScale, 540 * valid.renderScale)
  }

  resetView () {
    this.camera.position.set(...(this.previewObject ? [4.5, 3, 5] : [7.6, 5.7, 9.2]) as [number, number, number])
    this.controls.target.set(0, this.previewObject ? 1.1 : 0.8, 0)
    this.controls.update()
  }

  /** The caller owns the preview and disposes it only after detaching it here. */
  setPreviewObject (object?: THREE.Object3D): { tracing: boolean, reason?: string, triangles?: number } {
    this.previewTracer?.dispose()
    this.previewTracer = undefined
    this.previewObject?.removeFromParent()
    for (const entry of this.previewMaterials) {
      entry.mesh.material = entry.original
      for (const material of entry.replacements) material.dispose()
    }
    this.previewMaterials = []
    this.previewObject = object
    this.demoObjects.visible = !object
    if (!object) { this.resetView(); return { tracing: true } }
    object.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return
      const original = child.material
      const replacements = [original].flat().map(source => {
        const material = source as THREE.MeshStandardMaterial
        return new THREE.MeshStandardMaterial({
          color: material.color ?? 0xff_ff_ff, map: material.map ?? null,
          transparent: material.transparent, opacity: material.opacity,
          alphaTest: material.alphaTest, side: material.side,
          vertexColors: material.vertexColors, roughness: this.settings?.roughness ?? 0.6,
          metalness: material.metalness ?? 0,
        })
      })
      this.previewMaterials.push({ mesh: child, original, replacements })
      child.material = Array.isArray(original) ? replacements : replacements[0]!
      child.castShadow = true
      child.receiveShadow = true
    })
    this.scene.add(object)
    this.resetView()
    try {
      this.previewTracer = new MeshPreviewTracer(object)
      if (this.settings) this.previewTracer.applySettings(this.settings)
      return { tracing: true, triangles: this.previewTracer.triangleCount }
    } catch (error) {
      return { tracing: false, reason: error instanceof Error ? error.message : String(error) }
    }
  }

  updatePreviewPose () {
    this.previewTracer?.update()
  }

  get hasPreview () { return Boolean(this.previewObject) }

  setInteractionEnabled (enabled: boolean) {
    this.controls.enabled = enabled
  }

  getViewState (): { position: number[], target: number[] } {
    return { position: this.camera.position.toArray(), target: this.controls.target.toArray() }
  }

  resize (width: number, height: number) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw new RangeError('Demo dimensions must be positive finite numbers')
    // shortcut: cap this demonstrator at 960×540; calibrate a separate policy for a production backend.
    const scale = Math.min(1, 960 / width, 540 / height)
    this.width = Math.max(1, Math.floor(width * scale))
    this.height = Math.max(1, Math.floor(height * scale))
    this.renderer.setSize(this.width, this.height, false)
    this.camera.aspect = this.width / this.height
    this.camera.updateProjectionMatrix()
    this.rayMaterial.uniforms.u_resolution.value.set(this.width, this.height)
  }

  render (split: number, tracedEnabled: boolean) {
    const fraction = Number.isFinite(split) ? THREE.MathUtils.clamp(split, 0, 1) : 0.5
    this.lastSplit = fraction
    this.lastTracedEnabled = tracedEnabled
    this.renderer.setScissorTest(false)
    this.renderer.setViewport(0, 0, this.width, this.height)
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
    if (tracedEnabled && fraction < 1 && (!this.previewObject || this.previewTracer)) {
      const start = Math.floor(fraction * this.width)
      this.renderer.setScissor(start, 0, this.width - start, this.height)
      this.renderer.setScissorTest(true)
      this.renderer.clearDepth()
      if (this.previewTracer) this.previewTracer.render(this.renderer, this.camera, this.width, this.height)
      else this.renderer.render(this.rayScene, this.screenCamera)
      this.renderer.setScissorTest(false)
    }
  }

  dispose () {
    this.setPreviewObject()
    this.controls.dispose()
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    this.sun.shadow.map?.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
