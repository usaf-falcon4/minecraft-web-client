/** Shared types for the reference-instance lifecycle CLI. */

export type PackId = 'create' | 'voltz' | 'vanilla-1.21.4'

export type McRefExitCode = 0 | 1 | 2 | 3

export interface PackPaths {
  packId: PackId
  /** Read-only CurseForge (or vanilla) instance root. Never written. */
  packRoot: string
  /** CurseForge / launcher install root (runtimes, libraries, versions). */
  installRoot: string
  javaExe: string
}

export interface RunManifest {
  schema: 'mcref-manifest-v1'
  packId: PackId
  createdAt: string
  runDir: string
  gameDir: string
  javaExe: string
  width: number
  height: number
  /** Relative path -> sha256 for copied mods when available. */
  modDigests: Record<string, string>
  sourceNote: string
}

export interface RunResult {
  ok: boolean
  exitCode: McRefExitCode
  reason: string
  runDir?: string
  outDir?: string
  pid?: number
  donePath?: string
  errorPath?: string
  errorText?: string
  crashReports?: string[]
}

export interface CollectResult {
  outDir: string
  copied: string[]
}
