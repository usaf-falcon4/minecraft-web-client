import { ignoredVersionsRegex, versionToNumber } from '../supportedVersions.mjs'

/** the noise generator builds 1.18+ worlds only: the server library leaves an older one empty */
const NOISE_MIN_VERSION = '1.18'

// `versionToNumber` pads each part to two digits, so a longer part would make 1.17.100 compare higher than 1.18
const SHORT_PARTS = /^\d{1,2}(\.\d{1,2}){1,2}$/

/** false for anything but a plain release number (the version field takes typed text), so an unreadable version is never let through */
export const supportsNoiseWorld = (version: string) => {
  return SHORT_PARTS.test(version) && !ignoredVersionsRegex.test(version) && versionToNumber(version) >= versionToNumber(NOISE_MIN_VERSION)
}
