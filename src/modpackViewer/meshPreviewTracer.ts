import * as THREE from 'three'
import { validateGraphicsDemoSettings, type GraphicsDemoSettings } from './graphicsDemoSettings'

export const MAX_PREVIEW_TRIANGLES = 8192
const MAX_MATERIALS = 64
const ATLAS_SIZE = 2048
const DATA_WIDTH = 1024
const TRIANGLE_TEXELS = 12
type PreviewMaterial = THREE.MeshBasicMaterial | THREE.MeshLambertMaterial | THREE.MeshStandardMaterial
export interface PreviewTriangle {
  positions: THREE.Vector3[]
  normals: THREE.Vector3[]
  uvs: THREE.Vector2[]
  colors: THREE.Color[]
  materialIndex: number
}

function supportedMaterial (material: THREE.Material): PreviewMaterial {
  if (!(material instanceof THREE.MeshBasicMaterial || material instanceof THREE.MeshLambertMaterial || material instanceof THREE.MeshStandardMaterial) || material instanceof THREE.MeshPhysicalMaterial) {
    throw new TypeError(`Tracing does not support ${material.type}`)
  }
  const effects = ['alphaMap', 'normalMap', 'bumpMap', 'displacementMap', 'lightMap', 'aoMap', 'emissiveMap', 'envMap', 'roughnessMap', 'metalnessMap']
  for (const effect of effects) if ((material as unknown as Record<string, unknown>)[effect]) throw new Error(`Tracing does not support material ${effect}`)
  if (material.clippingPlanes?.length || material.blending !== THREE.NormalBlending || material.wireframe) throw new Error('Tracing does not support clipping, custom blending or wireframe')
  if ('emissive' in material && material.emissive.getHex() !== 0) throw new Error('Tracing does not support emissive material color')
  if (material.transparent && material.opacity < 1) throw new Error('Tracing supports texture cutouts, but not fractional material opacity')
  return material
}

/** Samples the caller's already evaluated pose. No animation clocks or source resources are changed. */
export function snapshotMeshPreview (object: THREE.Object3D) {
  object.updateMatrixWorld(true)
  const triangles: PreviewTriangle[] = []
  const materials: PreviewMaterial[] = []
  object.traverseVisible(child => {
    if (child instanceof THREE.InstancedMesh) throw new Error('Tracing does not support InstancedMesh')
    if (child instanceof THREE.Line || child instanceof THREE.Points || child instanceof THREE.Sprite) throw new Error(`Tracing does not support ${child.type}`)
    if (!(child instanceof THREE.Mesh)) return
    const mesh = child
    if (mesh instanceof THREE.SkinnedMesh) {
      if (!mesh.geometry.attributes.skinIndex || !mesh.geometry.attributes.skinWeight) throw new Error('Skinned geometry is missing skin indices or weights')
      mesh.skeleton.update()
    }
    const { geometry } = mesh
    const position = geometry.getAttribute('position')
    if (!position || position.itemSize !== 3) throw new Error('Tracing needs a triangle position attribute')
    const count = geometry.index?.count ?? position.count
    const drawStart = geometry.drawRange.start
    const drawEnd = Math.min(count, drawStart + geometry.drawRange.count)
    const groups = Array.isArray(mesh.material) ? geometry.groups : [{ start: 0, count, materialIndex: 0 }]
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)
    for (const group of groups) {
      const start = Math.max(drawStart, group.start)
      const end = Math.min(drawEnd, group.start + group.count)
      if (end <= start) continue
      if (start % 3 || (end - start) % 3) throw new Error('Tracing needs complete triangles in drawRange and material groups')
      const source = Array.isArray(mesh.material) ? mesh.material[group.materialIndex ?? 0] : mesh.material
      if (!source) throw new Error('Tracing found a missing group material')
      if (!source.visible) continue
      const material = supportedMaterial(source)
      if (material.map && (material.map.channel !== 0 || material.map.mapping !== THREE.UVMapping)) throw new Error('Tracing supports UV channel 0 and UVMapping textures only')
      const uv = geometry.getAttribute('uv')
      if (material.map && !uv) throw new Error('Textured tracing needs authored UV coordinates')
      let materialIndex = materials.indexOf(material)
      if (materialIndex < 0) {
        materialIndex = materials.length
        if (materialIndex >= MAX_MATERIALS) throw new Error(`Tracing is limited to ${MAX_MATERIALS} materials`)
        materials.push(material)
      }
      for (let offset = start; offset < end; offset += 3) {
        if (triangles.length >= MAX_PREVIEW_TRIANGLES) throw new Error(`Tracing is limited to ${MAX_PREVIEW_TRIANGLES} triangles`)
        const indices = [0, 1, 2].map(i => (geometry.index ? geometry.index.getX(offset + i) : offset + i))
        if (indices.some(i => !Number.isInteger(i) || i < 0 || i >= position.count)) throw new Error('Tracing found an invalid vertex index')
        const positions = indices.map(i => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld))
        if (positions.some(p => !p.toArray().every(Number.isFinite))) throw new Error('Tracing found non-finite vertex positions')
        const faceNormal = new THREE.Triangle(...positions as [THREE.Vector3, THREE.Vector3, THREE.Vector3]).getNormal(new THREE.Vector3())
        const normal = geometry.getAttribute('normal')
        const normals = indices.map(i => {
          if (!normal || ('flatShading' in material && material.flatShading)) return faceNormal.clone()
          const value = new THREE.Vector3().fromBufferAttribute(normal, i)
          const base = value.clone()
          if (geometry.morphAttributes.normal) {
            for (const [morph, attribute] of geometry.morphAttributes.normal.entries()) {
              const target = new THREE.Vector3().fromBufferAttribute(attribute, i)
              if (!geometry.morphTargetsRelative) target.sub(base)
              value.addScaledVector(target, mesh.morphTargetInfluences?.[morph] ?? 0)
            }
          }
          if (mesh instanceof THREE.SkinnedMesh) {
            const skinned = mesh.applyBoneTransform(i, new THREE.Vector4(value.x, value.y, value.z, 0))
            value.set(skinned.x, skinned.y, skinned.z)
          }
          return value.applyMatrix3(normalMatrix).normalize()
        })
        const colors = indices.map(i => (material.vertexColors && geometry.getAttribute('color')
          ? new THREE.Color().fromBufferAttribute(geometry.getAttribute('color'), i) : new THREE.Color(1, 1, 1)))
        triangles.push({ positions, normals, colors, uvs: indices.map(i => (uv ? new THREE.Vector2().fromBufferAttribute(uv, i) : new THREE.Vector2())), materialIndex })
      }
    }
  })
  if (!triangles.length) throw new Error('No visible triangles are available for tracing')
  return { triangles, materials }
}

interface BvhNode { bounds: THREE.Box3, left: number, right: number, start: number, count: number }

export function buildMeshPreviewBvh (source: PreviewTriangle[]) {
  if (!source.length || source.length > MAX_PREVIEW_TRIANGLES) throw new Error(`BVH needs 1 to ${MAX_PREVIEW_TRIANGLES} triangles`)
  const triangles = [...source]
  const nodes: BvhNode[] = []
  let depth = 0
  const build = (start: number, count: number, level: number): number => {
    depth = Math.max(depth, level)
    const bounds = new THREE.Box3()
    const centers = new THREE.Box3()
    for (let i = start; i < start + count; i++) {
      const triangle = triangles[i]
      for (const point of triangle.positions) bounds.expandByPoint(point)
      centers.expandByPoint(triangle.positions[0].clone().add(triangle.positions[1]).add(triangle.positions[2]).multiplyScalar(1 / 3))
    }
    const index = nodes.length
    const node: BvhNode = { bounds, left: -1, right: -1, start, count }
    nodes.push(node)
    if (count > 4) {
      const size = centers.getSize(new THREE.Vector3())
      const axis = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z'
      const sorted = triangles.slice(start, start + count).sort((a, b) => a.positions.reduce((sum, p) => sum + p[axis], 0) - b.positions.reduce((sum, p) => sum + p[axis], 0))
      triangles.splice(start, count, ...sorted)
      const half = Math.floor(count / 2)
      node.count = 0
      node.left = build(start, half, level + 1)
      node.right = build(start + half, count - half, level + 1)
    }
    return index
  }
  build(0, triangles.length, 1)
  if (depth >= 32) throw new Error('Tracing BVH exceeds its 32-entry traversal stack')
  return { triangles, nodes, depth }
}

function dataTexture (texels: number) {
  const height = Math.max(1, Math.ceil(texels / DATA_WIDTH))
  const texture = new THREE.DataTexture(new Float32Array(DATA_WIDTH * height * 4), DATA_WIDTH, height, THREE.RGBAFormat, THREE.FloatType)
  texture.minFilter = texture.magFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

function texturePixels (texture: THREE.Texture): { data: ArrayLike<number>, width: number, height: number } {
  if (texture instanceof THREE.CompressedTexture || texture instanceof THREE.VideoTexture || texture instanceof THREE.CubeTexture || texture.isRenderTargetTexture) throw new Error('Tracing needs a loaded static uncompressed color texture')
  const image = texture.image as { width: number, height: number, data?: ArrayLike<number> } & CanvasImageSource
  const width = image?.width
  const height = image?.height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 || width > ATLAS_SIZE || height > ATLAS_SIZE) throw new Error(`Tracing texture dimensions must be 1 to ${ATLAS_SIZE}`)
  if (texture instanceof THREE.DataTexture) {
    if (texture.format !== THREE.RGBAFormat || texture.type !== THREE.UnsignedByteType || !image.data) throw new Error('Tracing DataTextures must use RGBA unsigned bytes')
    return { data: image.data, width, height }
  }
  if (typeof document === 'undefined') throw new Error('Tracing image textures require a browser canvas')
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Cannot read tracing texture pixels')
  try {
    context.drawImage(image, 0, 0)
    return { data: context.getImageData(0, 0, width, height).data, width, height }
  } catch {
    throw new Error('Tracing cannot read texture pixels; check image loading and same-origin access')
  }
}

export function traceAlphaPolicy (material: THREE.Material, pixels: ArrayLike<number>) {
  if (material.transparent) {
    for (let i = 3; i < pixels.length; i += 4) {
      const alpha = pixels[i]! / 255
      if (alpha > 0 && alpha < 1 && alpha >= material.alphaTest) throw new Error('Tracing does not support surviving fractional texture blending')
    }
  }
  return { cutoff: material.alphaTest, transparent: material.transparent }
}

function createMaterialData (materials: PreviewMaterial[]) {
  const uniqueMaps = [...new Set(materials.flatMap(material => (material.map ? [material.map] : [])))]
  const regions = new Map<THREE.Texture, { x: number, y: number, width: number, height: number }>()
  const images = uniqueMaps.map(texture => ({ texture, ...texturePixels(texture) }))
  let x = 0; let y = 0; let rowHeight = 0; let usedWidth = 1
  for (const image of images) {
    if (x + image.width > ATLAS_SIZE) { y += rowHeight; x = 0; rowHeight = 0 }
    if (y + image.height > ATLAS_SIZE) throw new Error(`Tracing textures exceed the ${ATLAS_SIZE} × ${ATLAS_SIZE} atlas`)
    regions.set(image.texture, { x, y, width: image.width, height: image.height })
    x += image.width
    usedWidth = Math.max(x, usedWidth)
    rowHeight = Math.max(rowHeight, image.height)
  }
  const usedHeight = Math.max(1, y + rowHeight)
  const atlas = new THREE.DataTexture(new Float32Array(usedWidth * usedHeight * 4), usedWidth, usedHeight, THREE.RGBAFormat, THREE.FloatType)
  const atlasData = atlas.image.data as Float32Array
  for (const image of images) {
    if (image.texture.colorSpace !== THREE.SRGBColorSpace && image.texture.colorSpace !== THREE.LinearSRGBColorSpace && image.texture.colorSpace !== THREE.NoColorSpace) throw new Error('Tracing supports sRGB or linear color textures')
    const region = regions.get(image.texture)!
    for (let py = 0; py < image.height; py++) {
      for (let px = 0; px < image.width; px++) {
        const input = (py * image.width + px) * 4
        const output = ((region.y + py) * usedWidth + region.x + px) * 4
        const color = new THREE.Color(image.data[input] / 255, image.data[input + 1] / 255, image.data[input + 2] / 255)
        if (image.texture.colorSpace === THREE.SRGBColorSpace) color.convertSRGBToLinear()
        atlasData.set([color.r, color.g, color.b, image.data[input + 3] / 255], output)
      }
    }
  }
  atlas.minFilter = atlas.magFilter = THREE.NearestFilter
  atlas.generateMipmaps = false
  atlas.needsUpdate = true
  const data = dataTexture(MAX_MATERIALS * 8)
  const pixels = data.image.data as Float32Array
  for (const [i, material] of materials.entries()) {
    const offset = i * 32
    pixels.set([material.color.r, material.color.g, material.color.b, material.opacity], offset)
    const { map } = material
    const alpha = traceAlphaPolicy(material, images.find(image => image.texture === map)?.data ?? [])
    const region = map && regions.get(map)
    pixels.set(region ? [region.x, region.y, region.width, region.height] : [0, 0, 0, 0], offset + 4)
    if (map) {
      if (map.matrixAutoUpdate) map.updateMatrix()
      const e = map.matrix.elements
      pixels.set([e[0], e[3], e[6], 0, e[1], e[4], e[7], 0], offset + 8)
      const wrap = (mode: THREE.Wrapping) => (mode === THREE.RepeatWrapping ? 1 : mode === THREE.MirroredRepeatWrapping ? 2 : 0)
      pixels.set([wrap(map.wrapS), wrap(map.wrapT), map.flipY ? 1 : 0, map.magFilter === THREE.NearestFilter ? 0 : 1], offset + 16)
    }
    pixels.set([alpha.cutoff, material.side, 'metalness' in material ? material.metalness : 0, material instanceof THREE.MeshBasicMaterial ? 1 : 0], offset + 20)
    pixels[offset + 24] = alpha.transparent ? 1 : 0
  }
  data.needsUpdate = true
  return { data, atlas }
}

const fragmentShader = /* glsl */ `
uniform sampler2D u_triangles, u_nodes, u_materials, u_atlas;
uniform vec2 u_resolution;
uniform mat4 u_inverseProjection, u_cameraWorld;
uniform vec3 u_eye, u_sky, u_sun, u_floorA, u_floorB;
uniform int u_bounces, u_shadows, u_nodeCount;
uniform bool u_transparentBackground;
uniform float u_reflectionStrength, u_ambientIntensity, u_sunIntensity, u_shadowStrength, u_roughness;
vec4 datum(sampler2D source, int i) { return texelFetch(source, ivec2(i % ${DATA_WIDTH}, i / ${DATA_WIDTH}), 0); }
vec4 tri(int i, int slot) { return datum(u_triangles, i * ${TRIANGLE_TEXELS} + slot); }
vec4 mat(int i, int slot) { return datum(u_materials, i * 8 + slot); }
float wrapped(float coordinate, float mode) {
  if (mode == 1.0) return fract(coordinate);
  if (mode == 2.0) return 1.0 - abs(mod(coordinate, 2.0) - 1.0);
  return clamp(coordinate, 0.0, 1.0);
}
vec4 atlasPixel(vec2 pixel, vec4 region) { return texelFetch(u_atlas, ivec2(region.xy + clamp(pixel, vec2(0.0), region.zw - 1.0)), 0); }
vec4 surface(int materialId, vec2 uv) {
  vec4 color = mat(materialId, 0);
  vec4 region = mat(materialId, 1);
  if (region.z == 0.0) return color;
  vec3 coord = vec3(uv, 1.0);
  uv = vec2(dot(mat(materialId, 2).xyz, coord), dot(mat(materialId, 3).xyz, coord));
  vec4 options = mat(materialId, 4);
  uv = vec2(wrapped(uv.x, options.x), wrapped(uv.y, options.y));
  if (options.z == 1.0) uv.y = 1.0 - uv.y;
  if (options.w == 0.0) return color * atlasPixel(floor(uv * region.zw), region);
  vec2 p = uv * region.zw - 0.5;
  vec2 f = fract(p);
  vec2 base = floor(p);
  return color * mix(mix(atlasPixel(base, region), atlasPixel(base + vec2(1, 0), region), f.x), mix(atlasPixel(base + vec2(0, 1), region), atlasPixel(base + 1.0, region), f.x), f.y);
}
bool boxHit(vec3 origin, vec3 direction, vec3 lo, vec3 hi, float closest) {
  float near = 0.0, far = closest;
  for (int axis = 0; axis < 3; axis++) {
    if (abs(direction[axis]) < 1e-8) { if (origin[axis] < lo[axis] || origin[axis] > hi[axis]) return false; }
    else {
      float a = (lo[axis] - origin[axis]) / direction[axis];
      float b = (hi[axis] - origin[axis]) / direction[axis];
      near = max(near, min(a, b)); far = min(far, max(a, b));
      if (far < near) return false;
    }
  }
  return far > 0.0001;
}
bool closestHit(vec3 origin, vec3 direction, out vec3 position, out vec3 normal, out vec3 color, out float metalness, out float basic) {
  float closest = 1e20;
  bool found = false;
  if (direction.y < -0.000001) {
    float distance = -origin.y / direction.y;
    vec3 p = origin + distance * direction;
    if (distance > 0.0001 && abs(p.x) <= 12.0 && abs(p.z) <= 12.0) {
      closest = distance; found = true; position = p; normal = vec3(0, 1, 0);
      color = mod(floor(p.x) + floor(p.z), 2.0) < 1.0 ? u_floorA : u_floorB;
      metalness = 0.0; basic = 0.0;
    }
  }
  int stack[32]; int top = 1; stack[0] = 0;
  for (int iteration = 0; iteration < ${MAX_PREVIEW_TRIANGLES}; iteration++) {
    if (top == 0) break;
    int node = stack[--top];
    vec4 lo = datum(u_nodes, node * 2), hi = datum(u_nodes, node * 2 + 1);
    if (!boxHit(origin, direction, lo.xyz, hi.xyz, closest)) continue;
    if (lo.w >= 0.0) { stack[top++] = int(lo.w); stack[top++] = int(hi.w); continue; }
    int start = int(-lo.w - 1.0), count = int(hi.w);
    for (int leaf = 0; leaf < 4; leaf++) {
      if (leaf >= count) break;
      int i = start + leaf;
      vec4 a = tri(i, 0); vec3 b = tri(i, 1).xyz, c = tri(i, 2).xyz;
      vec3 e1 = b - a.xyz, e2 = c - a.xyz;
      vec3 crossRay = cross(direction, e2);
      float determinant = dot(e1, crossRay);
      if (abs(determinant) < 1e-9) continue;
      int materialId = int(a.w);
      vec4 properties = mat(materialId, 5);
      if (properties.y == 0.0 && determinant < 0.0 || properties.y == 1.0 && determinant > 0.0) continue;
      vec3 offset = origin - a.xyz;
      float v = dot(offset, crossRay) / determinant;
      vec3 q = cross(offset, e1);
      float w = dot(direction, q) / determinant;
      if (v < 0.0 || w < 0.0 || v + w > 1.0) continue;
      float distance = dot(e2, q) / determinant;
      if (distance <= 0.0001 || distance >= closest) continue;
      float u = 1.0 - v - w;
      vec4 uv = tri(i, 6);
      vec4 texel = surface(materialId, u * uv.xy + v * uv.zw + w * tri(i, 7).xy);
      if (texel.a < properties.x || (mat(materialId, 6).x == 1.0 && texel.a <= 0.0)) continue;
      closest = distance; found = true; position = origin + direction * distance;
      normal = normalize(u * tri(i, 3).xyz + v * tri(i, 4).xyz + w * tri(i, 5).xyz);
      if (dot(normal, direction) > 0.0) normal = -normal;
      color = texel.rgb * (u * tri(i, 8).rgb + v * tri(i, 9).rgb + w * tri(i, 10).rgb);
      metalness = properties.z; basic = properties.w;
    }
  }
  return found;
}
float visibility(vec3 p, vec3 n, vec3 d) {
  vec3 position, normal, color; float metalness, basic;
  return closestHit(p + n * 0.001, d, position, normal, color, metalness, basic) ? 0.0 : 1.0;
}
float sunVisibility(vec3 p, vec3 n) {
  if (u_shadows == 0) return 1.0;
  if (u_shadows == 1) return visibility(p, n, u_sun);
  vec3 tangent = normalize(cross(u_sun, vec3(0, 1, 0))), bitangent = cross(u_sun, tangent);
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 offset = vec2(float(i % 2), float(i / 2)) * 2.0 - 1.0;
    sum += visibility(p, n, normalize(u_sun + 0.028 * (tangent * offset.x + bitangent * offset.y)));
  }
  return sum * 0.25;
}
vec4 traceRay(vec3 origin, vec3 direction, int sampleIndex) {
  vec3 result = vec3(0.0), throughput = vec3(1.0);
  float coverage = 0.0;
  for (int bounce = 0; bounce < 4; bounce++) {
    vec3 p, n, color; float metalness, basic;
    if (!closestHit(origin, direction, p, n, color, metalness, basic)) {
      if (bounce > 0) result += throughput * u_sky;
      break;
    }
    coverage = 1.0;
    float light = u_ambientIntensity + max(dot(n, u_sun), 0.0) * 0.95 * u_sunIntensity * mix(1.0, sunVisibility(p, n), u_shadowStrength);
    vec3 lit = color * mix(light, 1.0, basic);
    float base = mix(0.04, 0.8, metalness);
    float fresnel = u_reflectionStrength * (1.0 - 0.65 * u_roughness) * (base + (1.0 - base) * pow(1.0 - max(dot(-direction, n), 0.0), 5.0));
    if (bounce >= u_bounces || u_reflectionStrength == 0.0) { result += throughput * lit; break; }
    result += throughput * lit * (1.0 - fresnel);
    throughput *= fresnel * mix(vec3(1.0), color, metalness * 0.7);
    vec3 reflected = reflect(direction, n);
    vec3 axis = abs(reflected.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0);
    vec3 tangent = normalize(cross(reflected, axis)), bitangent = cross(reflected, tangent);
    float angle = float(sampleIndex) * 1.5707963 + float(bounce) * 0.7 + 0.35;
    vec3 scattered = normalize(reflected + u_roughness * u_roughness * 1.3 * (cos(angle) * tangent + sin(angle) * bitangent));
    direction = dot(scattered, n) > 0.001 ? scattered : reflected;
    origin = p + n * 0.001;
  }
  return vec4(result, coverage);
}
void main() {
  vec2 screen = gl_FragCoord.xy / u_resolution * 2.0 - 1.0;
  vec4 ray = u_inverseProjection * vec4(screen, 1.0, 1.0);
  vec3 direction = normalize((u_cameraWorld * vec4(ray.xyz / ray.w, 0.0)).xyz);
  vec4 result = vec4(0.0);
  int samples = u_roughness > 0.0 && u_reflectionStrength > 0.0 && u_bounces > 0 ? 4 : 1;
  for (int i = 0; i < 4; i++) { if (i >= samples) break; result += traceRay(u_eye, direction, i); }
  result /= float(samples);
  gl_FragColor = result;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  if (!u_transparentBackground) {
    gl_FragColor.rgb += linearToOutputTexel(vec4(u_sky, 1.0)).rgb * (1.0 - result.a);
    gl_FragColor.a = 1.0;
  }
}
`

/** Bounded WebGL2 triangle preview, with deterministic four-ray glossy approximation. */
export class MeshPreviewTracer {
  private readonly scene = new THREE.Scene()
  private readonly screenCamera = new THREE.Camera()
  private readonly screenGeometry = new THREE.PlaneGeometry(2, 2)
  private readonly triangles = dataTexture(MAX_PREVIEW_TRIANGLES * TRIANGLE_TEXELS)
  private readonly nodes = dataTexture(MAX_PREVIEW_TRIANGLES * 2)
  private readonly materialData: ReturnType<typeof createMaterialData>
  private readonly material: THREE.ShaderMaterial
  private readonly sourceMaterials: PreviewMaterial[]
  private count = 0
  get triangleCount () { return this.count }

  constructor (private readonly object: THREE.Object3D) {
    const snapshot = snapshotMeshPreview(object)
    this.sourceMaterials = snapshot.materials
    this.materialData = createMaterialData(snapshot.materials)
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        u_triangles: { value: this.triangles }, u_nodes: { value: this.nodes }, u_materials: { value: this.materialData.data }, u_atlas: { value: this.materialData.atlas },
        u_resolution: { value: new THREE.Vector2() }, u_inverseProjection: { value: new THREE.Matrix4() }, u_cameraWorld: { value: new THREE.Matrix4() }, u_eye: { value: new THREE.Vector3() },
        u_sky: { value: new THREE.Color(0xae_c9_df) }, u_sun: { value: new THREE.Vector3(-3, 7, 5).normalize() },
        u_floorA: { value: new THREE.Color(0x90_9d_a9) }, u_floorB: { value: new THREE.Color(0xe1_e6_e9) },
        u_bounces: { value: 3 }, u_shadows: { value: 1 }, u_nodeCount: { value: 0 }, u_transparentBackground: { value: false },
        u_reflectionStrength: { value: 0.45 }, u_ambientIntensity: { value: 0.08 }, u_sunIntensity: { value: 1 }, u_shadowStrength: { value: 1 }, u_roughness: { value: 0.6 },
      },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, depthTest: false, depthWrite: false,
    })
    const screen = new THREE.Mesh(this.screenGeometry, this.material)
    screen.frustumCulled = false
    this.scene.add(screen)
    this.upload(snapshot.triangles)
  }

  private upload (source: PreviewTriangle[]) {
    const bvh = buildMeshPreviewBvh(source)
    const triangleData = this.triangles.image.data as Float32Array
    for (const [i, triangle] of bvh.triangles.entries()) {
      const offset = i * TRIANGLE_TEXELS * 4
      for (const [vertex, p] of triangle.positions.entries()) triangleData.set([p.x, p.y, p.z, vertex === 0 ? triangle.materialIndex : 0], offset + vertex * 4)
      for (const [vertex, n] of triangle.normals.entries()) triangleData.set([n.x, n.y, n.z, 0], offset + 12 + vertex * 4)
      triangleData.set([...triangle.uvs[0].toArray(), ...triangle.uvs[1].toArray(), ...triangle.uvs[2].toArray(), 0, 0], offset + 24)
      for (const [vertex, c] of triangle.colors.entries()) triangleData.set([c.r, c.g, c.b, 1], offset + 32 + vertex * 4)
    }
    const nodeData = this.nodes.image.data as Float32Array
    for (const [i, node] of bvh.nodes.entries()) nodeData.set([...node.bounds.min.toArray(), node.count ? -node.start - 1 : node.left, ...node.bounds.max.toArray(), node.count || node.right], i * 8)
    this.count = source.length
    this.material.uniforms.u_nodeCount.value = bvh.nodes.length
    this.triangles.needsUpdate = this.nodes.needsUpdate = true
  }

  update () {
    const snapshot = snapshotMeshPreview(this.object)
    for (const triangle of snapshot.triangles) {
      const index = this.sourceMaterials.indexOf(snapshot.materials[triangle.materialIndex])
      if (index < 0) throw new Error('Tracing material identity changed; recreate the preview tracer')
      triangle.materialIndex = index
    }
    this.upload(snapshot.triangles)
  }

  applySettings (settings: GraphicsDemoSettings) {
    const valid = validateGraphicsDemoSettings(settings)
    const { uniforms } = this.material
    uniforms.u_bounces.value = valid.reflectionBounces
    uniforms.u_shadows.value = { off: 0, hard: 1, soft: 2 }[valid.shadows]
    uniforms.u_reflectionStrength.value = valid.reflectionStrength
    uniforms.u_ambientIntensity.value = valid.ambientIntensity
    uniforms.u_sunIntensity.value = valid.sunIntensity
    uniforms.u_shadowStrength.value = valid.shadowStrength
    uniforms.u_roughness.value = valid.roughness
    uniforms.u_transparentBackground.value = valid.transparentBackground
    uniforms.u_floorB.value.setHex(valid.texturePattern === 'checker' ? 0xe1_e6_e9 : 0x90_9d_a9)
  }

  render (renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, width: number, height: number) {
    camera.updateMatrixWorld()
    this.material.uniforms.u_resolution.value.set(width, height)
    this.material.uniforms.u_inverseProjection.value.copy(camera.projectionMatrixInverse)
    this.material.uniforms.u_cameraWorld.value.copy(camera.matrixWorld)
    this.material.uniforms.u_eye.value.setFromMatrixPosition(camera.matrixWorld)
    renderer.render(this.scene, this.screenCamera)
  }

  dispose () {
    this.screenGeometry.dispose()
    this.material.dispose()
    this.triangles.dispose()
    this.nodes.dispose()
    this.materialData.data.dispose()
    this.materialData.atlas.dispose()
  }
}
