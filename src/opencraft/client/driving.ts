// The screen side of vehicles: draws them, plays their sounds, follows them with the camera and reads the driver's hands.
// It reads the single-player server directly, because both live in the same page.
import { Vec3 } from 'vec3'
import { beforeRenderFrame } from '../../beforeRenderFrame'
import { isGameActive, miscUiState } from '../../globalState'
import { playerState } from '../../mineflayer/playerState'
import { options } from '../../optionsStorage'
import { Cell, raycastBlocks } from '../life/body'
import type { Life } from '../life/engine'
import { hearing, soundRange, type Signal } from '../signals'
import { angleBetween, engineTone, type Controls } from '../vehicles/drive'
import type { Garage, Pose, Unit } from '../vehicles/garage'
import { Effects } from './effects'
import { createHud } from './hud'
import { createVehicleModel, type VehicleModel } from './models'
import { Mixer, renderEngine, renderSound, SOUND_NAMES, type EngineVoice } from './sound'

const ENGINE_RANGE = 80
const MAX_ENGINE_VOICES = 4
const TICK_MS = 50

interface Shown {
  model: VehicleModel
  side: 'ally' | 'enemy' | 'wreck' | undefined
  travelled: number
  lastX: number
  lastZ: number
  voice?: EngineVoice
}

const mixer = new Mixer()
const effects = new Effects()
const shown = new Map<Unit, Shown>()
const held = { fire: false, gun: false }
/** A quick tap can be over before the game's next tick. A trigger stays pulled until this time, so every tap fires. */
const pulledUntil = { fire: 0, gun: 0 }
const press = (button: 'fire' | 'gun', down: boolean) => {
  held[button] = down
  if (down) pulledUntil[button] = performance.now() + 110
}
const hud = createHud({
  onRide () {
    toggleRide()
  },
  onHold: press,
})

let sceneWorld: any
let listeningTo: Life | undefined
let stopListening: (() => void) | undefined
let driving: Unit | undefined
let perspectiveBefore: string | undefined
let lastFrame = 0
let frames = 0
/** Where the camera really is while driving. Sounds are heard from here. */
const ears = { x: 0, y: 0, z: 0, yaw: 0 }

const server = () => (globalThis as any).localServer
const theBot = () => (globalThis as any).bot
const garageNow = (): Garage | undefined => server()?.openCraftGarage
const playerNow = () => {
  const players: any[] = server()?.players ?? []
  const name = theBot()?.username
  return players.find(player => player.username === name) ?? players[0]
}

const onSignal = (signal: Signal) => {
  if (signal.fx) effects.show(signal)
  if (!signal.sound) return
  const heard = hearing(ears, signal.x, signal.y, signal.z, soundRange(signal.sound))
  mixer.play(signal.sound, heard.gain * Math.min(1.6, signal.power ?? 1), heard.pan, heard.delay, signal.pitch)
}

function toggleRide () {
  const garage = garageNow()
  const player = playerNow()
  if (!garage || !player) return
  mixer.wake()
  if (garage.driven(player)) {
    garage.exit(player)
    return
  }
  const near = garage.nearest(player)
  if (near) garage.enter(player, near)
}

const mix = (from: number, to: number, share: number) => from + (to - from) * share
const mixAngle = (from: number, to: number, share: number) => from + angleBetween(from, to) * share

/** Where a vehicle is right now, between the last tick and the one before. */
const poseNow = (unit: Unit, share: number): Pose => {
  const { before, state } = unit
  return {
    x: mix(before.x, state.x, share),
    y: mix(before.y, state.lift, share),
    z: mix(before.z, state.z, share),
    heading: mixAngle(before.heading, state.heading, share),
    turretYaw: mixAngle(before.turretYaw, state.turretYaw, share),
    gunPitch: mix(before.gunPitch, state.gunPitch, share),
    pitch: mix(before.pitch, state.pitch, share),
    roll: mix(before.roll, state.roll, share),
  }
}

const forget = (unit: Unit, entry: Shown) => {
  entry.voice?.stop()
  sceneWorld?.sceneOrigin?.removeAndUntrack(entry.model.root)
  entry.model.dispose()
  shown.delete(unit)
}

const teardown = () => {
  for (const [unit, entry] of shown) forget(unit, entry)
  stopListening?.()
  stopListening = undefined
  listeningTo = undefined
  if (sceneWorld) {
    sceneWorld.sceneOrigin?.removeAndUntrack(effects.object)
    sceneWorld = undefined
  }
  if (driving) leave()
  driving = undefined
  hud.hide()
}

const arrive = () => {
  const bot = theBot()
  bot.physicsEnabled = false
  bot.clearControlStates?.()
  perspectiveBefore = playerState.reactive.perspective
  appViewer.inWorldRenderingConfig.showHand = false
  held.fire = false
  held.gun = false
}

function leave () {
  const bot = theBot()
  if (bot) {
    bot.physicsEnabled = true
    bot.entity?.velocity?.set(0, 0, 0)
  }
  appViewer.inWorldRenderingConfig.showHand = options.showHand
  if (perspectiveBefore) playerState.reactive.perspective = perspectiveBefore as typeof playerState.reactive.perspective
  held.fire = false
  held.gun = false
}

const drawVehicles = (garage: Garage, share: number) => {
  for (const [unit, entry] of shown) {
    if (!garage.units.includes(unit)) forget(unit, entry)
  }
  const poses = new Map<Unit, Pose>()
  for (const unit of garage.units) {
    let entry = shown.get(unit)
    if (!entry) {
      const model = createVehicleModel(unit.def)
      sceneWorld.sceneOrigin.addAndTrack(model.root)
      entry = { model, side: undefined, travelled: 0, lastX: unit.state.x, lastZ: unit.state.z }
      shown.set(unit, entry)
    }
    const pose = poseNow(unit, share)
    poses.set(unit, pose)
    const { model } = entry
    const side = unit.wreck > 0 ? 'wreck' : unit.team === 'enemy' ? 'enemy' : 'ally'
    if (side !== entry.side) {
      entry.side = side
      model.paint(side)
      // A wreck sits with its turret knocked askew.
      model.turret.rotation.z = side === 'wreck' ? 0.16 : 0
      model.turret.position.y = unit.def.turret.up - (side === 'wreck' ? 0.12 : 0)
    }
    model.root.position.set(pose.x, pose.y, pose.z)
    model.root.rotation.set(pose.pitch, pose.heading, pose.roll, 'YXZ')
    const swing = pose.turretYaw - pose.heading
    model.turret.rotation.y = swing
    model.gun.rotation.x = pose.gunPitch - pose.pitch * Math.cos(swing)
    model.barrel.position.z = unit.state.recoil * 0.45
    // How far it has rolled along its own nose, for the wheels and tracks.
    entry.travelled += -(pose.x - entry.lastX) * Math.sin(pose.heading) - (pose.z - entry.lastZ) * Math.cos(pose.heading)
    entry.lastX = pose.x
    entry.lastZ = pose.z
    model.roll(entry.travelled)
  }
  return poses
}

const tuneEngines = (garage: Garage) => {
  let voices = 0
  for (const unit of garage.units) {
    const entry = shown.get(unit)
    if (!entry) continue
    const { state } = unit
    const mine = unit === driving
    const heard = mine ? { gain: 1, pan: 0 } : hearing(ears, state.x, state.y + 1, state.z, ENGINE_RANGE)
    const running = unit.wreck === 0 && state.engine !== 'off' && heard.gain > 0.01 && voices < MAX_ENGINE_VOICES
    if (!running) {
      entry.voice?.stop()
      entry.voice = undefined
      continue
    }
    voices++
    entry.voice ??= mixer.engine(unit.def.engine, unit.def.drive === 'tracks' ? 'tracks' : 'wheels')
    entry.voice?.tune(engineTone(state), heard.gain, heard.pan)
  }
}

/** Sits the player in the hull, puts the camera behind it and passes on what their hands are doing. */
const drive = (garage: Garage, life: Life, unit: Unit, pose: Pose, player: any) => {
  const bot = theBot()
  const { def } = unit
  bot.entity.position.set(pose.x, pose.y + 0.6, pose.z)
  bot.entity.velocity.set(0, 0, 0)
  if (playerState.reactive.perspective !== 'first_person') playerState.reactive.perspective = 'first_person'

  const { pitch, yaw } = bot.entity
  const cos = Math.cos(pitch)
  const dx = -Math.sin(yaw) * cos
  const dy = Math.sin(pitch)
  const dz = -Math.cos(yaw) * cos
  // The camera swings round a point above the turret, and comes closer when a hill or wall is in the way.
  // Under a roof or a tree the point drops, so the view never starts inside a block.
  let pivotY = pose.y + def.camera.height
  const lowest = pose.y + def.height * 0.6
  while (pivotY > lowest && life.view.cell(Math.floor(pose.x), Math.floor(pivotY), Math.floor(pose.z)) === Cell.Solid) pivotY = Math.max(lowest, pivotY - 0.25)
  let back = def.camera.distance
  const wall = raycastBlocks(life.view, pose.x, pivotY, pose.z, -dx, -dy, -dz, back + 0.5)
  if (wall) back = Math.max(0.3, wall.t - 0.5)
  const camX = pose.x - dx * back
  const camY = pivotY - dy * back
  const camZ = pose.z - dz * back
  appViewer.backend?.updateCamera(new Vec3(camX, camY - (playerState.reactive.eyeHeight ?? 1.62), camZ), yaw, pitch, { instant: true })
  ears.x = camX
  ears.y = camY
  ears.z = camZ

  // The point above the turret lies on the line from the camera through the crosshair, so aiming from it is exact.
  const aim = garage.lookTarget(pose.x, pivotY, pose.z, dx, dy, dz, 160, unit)
  const keys = bot.controlState
  const controls: Controls = {
    throttle: (keys.forward ? 1 : 0) - (keys.back ? 1 : 0),
    steer: (keys.left ? 1 : 0) - (keys.right ? 1 : 0),
    brake: Boolean(keys.jump),
    aim,
    fire: held.fire || performance.now() < pulledUntil.fire,
    gun: held.gun || performance.now() < pulledUntil.gun,
  }
  garage.steer(player, controls)
}

const frame = () => {
  const now = performance.now()
  const dt = Math.min(0.1, (now - lastFrame) / 1000)
  lastFrame = now
  frames++
  const bot = theBot()
  const { world } = (window as any)
  const garage = garageNow()
  const life: Life | undefined = server()?.openCraftLife
  if (!bot?.entity || !garage || !life || !world?.sceneOrigin?.addAndTrack || !miscUiState.gameLoaded) {
    if (sceneWorld || listeningTo || shown.size > 0 || driving) teardown()
    return
  }
  if (world !== sceneWorld) {
    teardown()
    sceneWorld = world
    world.sceneOrigin.addAndTrack(effects.object)
  }
  if (life !== listeningTo) {
    stopListening?.()
    listeningTo = life
    stopListening = life.signals.on(onSignal)
  }
  mixer.setVolume(Math.max(0, Math.min(1, (options.volume ?? 50) / 100)))

  const share = Math.max(0, Math.min(1, (now - garage.tickAt) / TICK_MS))
  const poses = drawVehicles(garage, share)

  const player = playerNow()
  const unit = player ? garage.driven(player) : undefined
  if (unit !== driving) {
    if (driving) leave()
    driving = unit
    if (unit) arrive()
  }
  const { position } = bot.entity
  ears.x = position.x
  ears.y = position.y + 1.6
  ears.z = position.z
  ears.yaw = bot.entity.yaw
  const pose = unit ? poses.get(unit) : undefined
  if (unit && pose) drive(garage, life, unit, pose, player)

  tuneEngines(garage)
  effects.object.position.set(effects.anchor.x, effects.anchor.y, effects.anchor.z)
  effects.update(dt, window.innerHeight, world.camera?.fov ?? 75)

  if (unit) {
    hud.showDriving({
      label: unit.def.label,
      armour: unit.hp / unit.def.hp,
      speed: Math.abs(unit.state.speed),
      gear: unit.state.engine === 'running' ? unit.state.speed < -0.05 ? 'R' : Math.abs(unit.state.speed) < 0.05 ? 'N' : String(unit.state.gear + 1) : (unit.state.engine === 'starting' ? 'START' : 'OFF'),
      loaded: unit.def.cannon ? 1 - unit.state.reload / unit.def.cannon.reload : undefined,
      hasGun: unit.def.machineGun !== undefined && unit.def.cannon !== undefined,
      touch: Boolean(miscUiState.currentTouch),
    })
  } else if (frames % 10 === 0) {
    const near = player && isGameActive(true) ? garage.nearest(player) : undefined
    if (near) hud.showPrompt(`Drive the ${near.def.label}`, Boolean(miscUiState.currentTouch))
    else hud.hide()
  }
}

const install = () => {
  beforeRenderFrame.push(() => {
    try {
      frame()
    } catch (error) {
      // A drawing problem must never stop the game.
      if (frames % 600 === 1) console.error('[opencraft vehicles]', error)
    }
  })
  const wake = () => {
    mixer.wake()
  }
  window.addEventListener('pointerdown', wake, { capture: true })
  window.addEventListener('keydown', event => {
    wake()
    if (event.code !== 'KeyR' || event.repeat || event.ctrlKey || event.metaKey || event.altKey || !isGameActive(true)) return
    const garage = garageNow()
    const player = playerNow()
    if (!garage || !player || (!garage.driven(player) && !garage.nearest(player))) return
    event.preventDefault()
    toggleRide()
  }, { capture: true })
  // While driving, the mouse buttons are the triggers: they must not dig or place blocks.
  const trigger = (down: boolean) => (event: MouseEvent) => {
    if (!driving || !isGameActive(true)) return
    if (event.target instanceof Element && event.target.closest('[data-opencraft-hud]')) return
    // Taps turned into clicks by the touch controls are swallowed; the buttons on screen fire instead.
    if (event.isTrusted) {
      if (!document.pointerLockElement) return
      if (event.button === 0) press('fire', down)
      else if (event.button === 2) press('gun', down)
    }
    event.stopImmediatePropagation()
    event.preventDefault()
  }
  window.addEventListener('mousedown', trigger(true), { capture: true })
  window.addEventListener('mouseup', trigger(false), { capture: true })
  window.addEventListener('blur', () => {
    held.fire = false
    held.gun = false
  })
  // For checking the game from a test, and for curious players in the console.
  ;(window as any).openCraft = {
    mixer,
    effects,
    held,
    toggleRide,
    renderSound,
    renderEngine,
    engineTone,
    soundNames: SOUND_NAMES,
    get driving () {
      return driving
    },
    get garage () {
      return garageNow()
    },
    get life (): Life | undefined {
      return server()?.openCraftLife
    },
    get player () {
      return playerNow()
    },
    get vehiclesDrawn () {
      return shown.size
    },
  }
}

if (typeof window !== 'undefined') install()
