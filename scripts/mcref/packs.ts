import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { PackId, PackPaths } from './types'

const home = () => process.env.USERPROFILE ?? process.env.HOME ?? os.homedir()

/** Default layout matching the inventoried CurseForge Create / Voltz installs on this machine. */
export const defaultPackPaths = (packId: PackId): PackPaths => {
  const overridePack = process.env.MCREF_PACK_ROOT
  const overrideInstall = process.env.MCREF_INSTALL_ROOT
  const overrideJava = process.env.MCREF_JAVA
  const installRoot = overrideInstall ?? path.join(home(), 'curseforge', 'minecraft', 'Install')

  if (packId === 'create') {
    return {
      packId,
      packRoot: overridePack ?? path.join(home(), 'curseforge', 'minecraft', 'Instances', 'Create Guns and Boats'),
      installRoot,
      javaExe: overrideJava ?? path.join(installRoot, 'runtime', 'java-runtime-gamma', 'windows-x64', 'java-runtime-gamma', 'bin', 'java.exe'),
    }
  }
  if (packId === 'voltz') {
    return {
      packId,
      packRoot: overridePack ?? path.join(home(), 'curseforge', 'minecraft', 'Instances', 'Voltz'),
      installRoot,
      javaExe: overrideJava ?? path.join(installRoot, 'runtime', 'jre-legacy', 'windows-x64', 'jre-legacy', 'bin', 'java.exe'),
    }
  }
  return {
    packId,
    packRoot: overridePack ?? path.join(home(), 'curseforge', 'minecraft', 'Instances', 'Vanilla-1.21.4'),
    installRoot,
    javaExe: overrideJava ?? path.join(installRoot, 'runtime', 'java-runtime-delta', 'windows-x64', 'java-runtime-delta', 'bin', 'java.exe'),
  }
}

export const assertReadablePack = (paths: PackPaths) => {
  if (!fs.existsSync(paths.packRoot)) {
    throw new Error(`pack root missing (read-only source): ${paths.packRoot}`)
  }
  if (!fs.existsSync(paths.javaExe)) {
    throw new Error(`java executable missing: ${paths.javaExe}`)
  }
}

export const parsePackId = (raw: string | undefined): PackId => {
  if (raw === 'create' || raw === 'voltz' || raw === 'vanilla-1.21.4') return raw
  throw new Error(`unknown pack "${raw}"; use create | voltz | vanilla-1.21.4`)
}
