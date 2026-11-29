import * as THREE from 'three'

type Point = readonly [number, number, number]
type DemoBox = { center: Point, size: Point, color: number, reflection: number }

// Authored here: no Minecraft assets or downloaded models are used in this scene.
const BOXES: DemoBox[] = [
  { center: [0, 0.18, 0], size: [5.8, 0.36, 4.8], color: 0xb7_be_c9, reflection: 0.35 },
  { center: [-1.8, 0.66, -1.25], size: [1, 0.6, 1], color: 0xe1_e7_ec, reflection: 0.06 },
  { center: [-1.8, 1.26, -1.25], size: [1, 0.6, 1], color: 0xe1_e7_ec, reflection: 0.06 },
  { center: [-1.8, 1.86, -1.25], size: [1, 0.6, 1], color: 0xe1_e7_ec, reflection: 0.06 },
  { center: [-1.8, 0.66, -0.25], size: [1, 0.6, 1], color: 0xd4_dd_e6, reflection: 0.06 },
  { center: [-1.8, 1.26, -0.25], size: [1, 0.6, 1], color: 0xd4_dd_e6, reflection: 0.06 },
  { center: [-1.8, 0.66, 0.75], size: [1, 0.6, 1], color: 0xc5_d0_db, reflection: 0.06 },
  { center: [0.05, 1.26, -0.55], size: [1.6, 1.8, 1.6], color: 0xed_bd_56, reflection: 0.8 },
  { center: [1.75, 0.91, 0.75], size: [1.05, 1.1, 1.05], color: 0xe7_4c_48, reflection: 0.12 },
  { center: [-0.15, 0.71, 1.6], size: [0.7, 0.7, 0.7], color: 0x42_89_e8, reflection: 0.12 },
  { center: [1.9, 0.71, -1.5], size: [0.7, 0.7, 0.7], color: 0x55_b8_97, reflection: 0.1 },
]

const FLOOR_HALF_SIZE = 12
const FLOOR_COLORS = [new THREE.Color(0x90_9d_a9), new THREE.Color(0xe1_e6_e9)]
const SKY_COLOR = new THREE.Color(0xae_c9_df)
const SUN_DIRECTION = new THREE.Vector3(-3, 7, 5).normalize()

/** Slab intersection also covers rays parallel to a face and origins inside a box. */
export function intersectDemoBox (origin: Point, direction: Point, min: Point, max: Point): number | null {
  let near = -Infinity
  let far = Infinity
  for (let axis = 0; axis < 3; axis++) {
    if (Math.abs(direction[axis]) < 1e-7) {
      if (origin[axis] < min[axis] || origin[axis] > max[axis]) return null
      continue
    }
    const a = (min[axis] - origin[axis]) / direction[axis]
    const b = (max[axis] - origin[axis]) / direction[axis]
    near = Math.max(near, Math.min(a, b))
    far = Math.min(far, Math.max(a, b))
    if (near > far) return null
  }
  const hit = near > 1e-4 ? near : far
  return Number.isFinite(hit) && hit > 1e-4 ? hit : null
}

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

bool closestHit(vec3 origin, vec3 direction, out vec3 position, out vec3 normal, out vec3 color, out float reflection) {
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
      reflection = 0.45;
      found = true;
    }
  }
  for (int i = 0; i < ${BOXES.length}; i++) {
    vec4 hit = boxHit(origin, direction, u_boxMin[i], u_boxMax[i]);
    if (hit.x > 0.0 && hit.x < distance) {
      distance = hit.x;
      position = origin + direction * distance;
      normal = hit.yzw;
      color = u_boxColor[i];
      reflection = u_reflection[i];
      found = true;
    }
  }
  return found;
}

float sunVisibility(vec3 position, vec3 normal) {
  for (int i = 0; i < ${BOXES.length}; i++) {
    if (boxHit(position + normal * 0.001, u_sun, u_boxMin[i], u_boxMax[i]).x > 0.0) return 0.0;
  }
  return 1.0;
}

void main() {
  vec2 screen = gl_FragCoord.xy / u_resolution * 2.0 - 1.0;
  vec4 cameraRay = u_inverseProjection * vec4(screen, 1.0, 1.0);
  vec3 direction = normalize((u_cameraWorld * vec4(cameraRay.xyz / cameraRay.w, 0.0)).xyz);
  vec3 origin = u_eye;
  vec3 radiance = vec3(0.0);
  vec3 throughput = vec3(1.0);
  for (int bounce = 0; bounce < 4; bounce++) {
    vec3 position, normal, color;
    float reflection;
    if (!closestHit(origin, direction, position, normal, color, reflection)) {
      radiance += throughput * u_sky;
      break;
    }
    float visibility = sunVisibility(position, normal);
    float diffuse = max(dot(normal, u_sun), 0.0) * visibility;
    vec3 lit = color * (0.22 + diffuse * 0.95);
    float fresnel = reflection + (1.0 - reflection) * pow(1.0 - max(dot(-direction, normal), 0.0), 5.0);
    if (bounce == u_bounces) {
      radiance += throughput * lit;
      break;
    }
    radiance += throughput * lit * (1.0 - fresnel);
    throughput *= fresnel * mix(vec3(1.0), color, reflection > 0.7 ? 0.7 : 0.0);
    origin = position + normal * 0.001;
    direction = reflect(direction, normal);
  }
  gl_FragColor = vec4(radiance, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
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
  private width = 960
  private height = 540

  constructor (readonly canvas: HTMLCanvasElement, width = 960, height = 540) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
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
    this.scene.add(new THREE.AmbientLight(0xff_ff_ff, 0.7))
    this.sun = new THREE.DirectionalLight(0xff_ff_ff, 3)
    this.sun.position.copy(SUN_DIRECTION).multiplyScalar(10)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
    Object.assign(this.sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.1, far: 30 })
    this.sun.shadow.bias = -0.0003
    this.scene.add(this.sun)

    const floorGeometry = createFloorGeometry()
    const floorMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.1 })
    const floor = new THREE.Mesh(floorGeometry, floorMaterial)
    floor.receiveShadow = true
    this.scene.add(floor)
    this.geometries.push(floorGeometry)
    this.materials.push(floorMaterial)
    const minima: THREE.Vector3[] = []
    const maxima: THREE.Vector3[] = []
    for (const box of BOXES) {
      const geometry = new THREE.BoxGeometry(...box.size)
      const material = new THREE.MeshStandardMaterial({ color: box.color, metalness: box.reflection > 0.7 ? 0.75 : 0.05, roughness: box.reflection > 0.7 ? 0.2 : 0.38 })
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.fromArray(box.center)
      mesh.castShadow = true
      mesh.receiveShadow = true
      this.scene.add(mesh)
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
    this.renderer.setScissorTest(false)
    this.renderer.setViewport(0, 0, this.width, this.height)
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
    if (tracedEnabled && fraction < 1) {
      const start = Math.floor(fraction * this.width)
      this.renderer.setScissor(start, 0, this.width - start, this.height)
      this.renderer.setScissorTest(true)
      this.renderer.clearDepth()
      this.renderer.render(this.rayScene, this.screenCamera)
      this.renderer.setScissorTest(false)
    }
  }

  dispose () {
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    this.sun.shadow.map?.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
