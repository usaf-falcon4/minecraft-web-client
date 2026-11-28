/**
 * Finds Java classes whose names say they build geometry, draw it or move it. Static extraction cannot see what these do
 * (Alex's Mobs, OpenBlocks and Create draw many models in code), so each one is listed as its own unknown-tier item
 * instead of hiding behind a single "container has Java classes" line. Names are only a hint: a listed class may be
 * unrelated, and a class that matches nothing may still animate something. Pure: no node imports.
 */

export type ClassCategory = 'animation' | 'renderer' | 'model'

export interface ClassHint {
  /** Outer class path without `$inner` parts, e.g. `com/x/ModelPiggy.class`. */
  path: string
  category: ClassCategory
}

/** Checked in order: motion first, because `RotorModel` is more useful as an animation lead than as a model. */
const CATEGORIES: Array<{ category: ClassCategory, pattern: RegExp }> = [
  { category: 'animation', pattern: /(Anim|Keyframe|Rotor|Pose|Bone|Skeleton)/ },
  { category: 'renderer', pattern: /Render/ },
  { category: 'model', pattern: /Model/ },
]

/** Plumbing that shares the words but never draws or moves anything. */
const NOISE = /(Mixin|Packet|Message|Config|Handler|Event|Registry|Recipe|Gui|Screen|Container|Capability)/

const outerPath = (classPath: string) => {
  const slash = classPath.lastIndexOf('/') + 1
  const dollar = classPath.indexOf('$', slash)
  return dollar === -1 ? classPath : `${classPath.slice(0, dollar)}.class`
}

export const classHints = (entryPaths: Iterable<string>): ClassHint[] => {
  const found = new Map<string, ClassCategory>()
  for (const entry of entryPaths) {
    if (!entry.endsWith('.class')) continue
    const outer = outerPath(entry)
    if (found.has(outer)) continue
    const name = outer.slice(outer.lastIndexOf('/') + 1)
    if (NOISE.test(name)) continue
    const match = CATEGORIES.find(({ pattern }) => pattern.test(name))
    if (match) found.set(outer, match.category)
  }
  return [...found].map(([path, category]) => ({ path, category })).sort((a, b) => (a.path < b.path ? -1 : 1))
}
