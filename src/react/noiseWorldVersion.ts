import { ignoredVersionsRegex, versionToNumber } from '../supportedVersions.mjs'

/** the noise generator builds 1.18+ worlds only: the server library leaves an older one empty */
const NOISE_MIN_VERSION = '1.18'

/** false for anything but a plain release number (the version field takes typed text), so an unreadable version is never let through */
export const supportsNoiseWorld = (version: string) => {
  return !ignoredVersionsRegex.test(version) && versionToNumber(version) >= versionToNumber(NOISE_MIN_VERSION)
}
