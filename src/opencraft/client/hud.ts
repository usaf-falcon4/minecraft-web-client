// The driver's panel: armour, speed, gear and the gun, plus on-screen buttons for touch screens.
// Plain page elements, made once and updated by hand, so it costs nothing while nobody is near a vehicle.

interface DrivingView {
  label: string
  /** 0 to 1. */
  armour: number
  /** Blocks per second. */
  speed: number
  gear: string
  /** 0 to 1 while the main gun reloads; undefined when there is none. */
  loaded: number | undefined
  hasGun: boolean
  touch: boolean
}

interface HudHandlers {
  onRide (): void
  onHold (button: 'fire' | 'gun', down: boolean): void
}

const STYLE = `
[data-opencraft-hud] { position: fixed; inset: 0; pointer-events: none; z-index: 12; font-family: minecraft, mojangles, monospace; color: #fff; text-shadow: 2px 2px 0 #000a; user-select: none; -webkit-user-select: none; }
[data-opencraft-hud] button { pointer-events: auto; font: inherit; color: #fff; text-shadow: inherit; background: #1c2416cc; border: 2px solid #c8d6a0; border-radius: 6px; padding: 10px 14px; touch-action: none; cursor: pointer; }
[data-opencraft-hud] button:active { background: #55683acc; }
.och-prompt { position: absolute; left: 50%; bottom: calc(96px + env(safe-area-inset-bottom)); transform: translateX(-50%); font-size: 16px; white-space: nowrap; }
.och-panel { position: absolute; left: 50%; top: calc(8px + env(safe-area-inset-top)); transform: translateX(-50%); min-width: 230px; background: #10140ccc; border: 2px solid #c8d6a0; border-radius: 6px; padding: 6px 10px 8px; font-size: 13px; }
.och-row { display: flex; justify-content: space-between; gap: 14px; align-items: baseline; }
.och-title { font-size: 14px; color: #e4efbe; }
.och-bar { height: 8px; background: #000a; border: 1px solid #0008; margin-top: 4px; }
.och-bar > i { display: block; height: 100%; width: 100%; background: #7fd14a; transform-origin: left; }
.och-bar.och-gun > i { background: #f0c040; }
.och-hint { position: absolute; left: 50%; top: calc(92px + env(safe-area-inset-top)); transform: translateX(-50%); font-size: 12px; background: #10140c99; padding: 4px 8px; border-radius: 4px; white-space: nowrap; }
.och-pad { position: absolute; right: calc(12px + env(safe-area-inset-right)); top: 27%; display: flex; flex-direction: column; gap: 8px; align-items: stretch; }
.och-pad button { min-width: 84px; min-height: 48px; font-size: 15px; }
.och-pad .och-fire { background: #7a1f16cc; border-color: #ffb09a; min-height: 64px; }
.och-pad .och-exit { min-height: 40px; font-size: 12px; padding: 6px 8px; }
/* On touch screens the game keeps its own row of buttons along the top, so the panel sits under it. */
.och-touch .och-panel { top: calc(84px + env(safe-area-inset-top)); }
.och-touch .och-hint { top: calc(166px + env(safe-area-inset-top)); left: calc(12px + env(safe-area-inset-left)); transform: none; white-space: normal; max-width: calc(100vw - 132px); text-align: left; }
@media (orientation: landscape) and (max-height: 480px) {
  .och-touch .och-panel { top: calc(52px + env(safe-area-inset-top)); }
  .och-touch .och-hint { display: none; }
  .och-pad { top: 22%; }
}
`

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement, text = '') => {
  const element = document.createElement(tag)
  element.className = className
  if (text) element.textContent = text
  parent.append(element)
  return element
}

export const createHud = (handlers: HudHandlers) => {
  let root: HTMLDivElement | undefined
  let parts: ReturnType<typeof build> | undefined
  let mode: 'hidden' | 'prompt' | 'driving' = 'hidden'
  let hintUntil = 0
  let last = ''

  const build = () => {
    const style = document.createElement('style')
    style.textContent = STYLE
    document.head.append(style)
    root = document.createElement('div')
    root.dataset.opencraftHud = ''
    document.body.append(root)
    const prompt = make('button', 'och-prompt', root)
    prompt.addEventListener('click', handlers.onRide)
    const panel = make('div', 'och-panel', root)
    const top = make('div', 'och-row', panel)
    const title = make('span', 'och-title', top)
    const gear = make('span', '', top)
    const armourRow = make('div', 'och-row', panel)
    make('span', '', armourRow, 'Armour')
    const speed = make('span', '', armourRow)
    const armour = make('i', '', make('div', 'och-bar', panel))
    const gunBar = make('div', 'och-bar och-gun', panel)
    const gun = make('i', '', gunBar)
    const hint = make('div', 'och-hint', root)
    const pad = make('div', 'och-pad', root)
    const fire = make('button', 'och-fire', pad, 'FIRE')
    const machineGun = make('button', '', pad, 'MG')
    const exit = make('button', 'och-exit', pad, 'Get out')
    exit.addEventListener('click', handlers.onRide)
    const hold = (button: HTMLButtonElement, which: 'fire' | 'gun') => {
      const set = (down: boolean) => (event: Event) => {
        event.preventDefault()
        event.stopPropagation()
        handlers.onHold(which, down)
      }
      button.addEventListener('pointerdown', set(true))
      for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, set(false))
    }
    hold(fire, 'fire')
    hold(machineGun, 'gun')
    // Presses on the panel's buttons are for the vehicle, not for the game underneath.
    for (const type of ['mousedown', 'mouseup', 'touchstart', 'touchend']) {
      root.addEventListener(type, event => {
        if (event.target instanceof HTMLButtonElement) event.stopPropagation()
      })
    }
    return { prompt, panel, title, gear, speed, armour, gunBar, gun, hint, pad, machineGun }
  }

  const show = (next: typeof mode) => {
    parts ??= build()
    if (mode === next) return
    const entered = next === 'driving' && mode !== 'driving'
    mode = next
    last = ''
    root!.style.display = next === 'hidden' ? 'none' : ''
    parts.prompt.style.display = next === 'prompt' ? '' : 'none'
    for (const element of [parts.panel, parts.hint, parts.pad]) element.style.display = next === 'driving' ? '' : 'none'
    if (entered) hintUntil = performance.now() + 9000
  }

  return {
    hide () {
      if (mode !== 'hidden') show('hidden')
    },
    showPrompt (text: string, touch: boolean) {
      show('prompt')
      const label = touch ? text : `${text}  [R]`
      if (label === last) return
      last = label
      parts!.prompt.textContent = label
    },
    showDriving (view: DrivingView) {
      show('driving')
      const { armour, gear, gun, gunBar, hint, machineGun, pad, speed, title } = parts!
      armour.style.transform = `scaleX(${Math.max(0, Math.min(1, view.armour)).toFixed(3)})`
      armour.style.background = view.armour > 0.5 ? '#7fd14a' : view.armour > 0.25 ? '#f0c040' : '#e0482e'
      if (view.loaded !== undefined) gun.style.transform = `scaleX(${Math.max(0, Math.min(1, view.loaded)).toFixed(3)})`
      const showHint = performance.now() < hintUntil
      const key = `${view.label}|${view.gear}|${Math.round(view.speed)}|${view.loaded === undefined}|${view.hasGun}|${view.touch}|${showHint}`
      if (key === last) return
      last = key
      title.textContent = view.label
      gear.textContent = `Gear ${view.gear}`
      speed.textContent = `${Math.round(view.speed * 3.6)} km/h`
      gunBar.style.display = view.loaded === undefined ? 'none' : ''
      pad.style.display = view.touch ? '' : 'none'
      root!.classList.toggle('och-touch', view.touch)
      machineGun.style.display = view.hasGun ? '' : 'none'
      hint.style.display = showHint ? '' : 'none'
      hint.textContent = view.touch
        ? 'Stick drives and steers. Drag to aim. The up arrow brakes.'
        : `W S drive · A D steer · Space brake · Mouse aims · Click fires${view.hasGun ? ' · Right-click machine gun' : ''} · R gets out`
    },
  }
}
