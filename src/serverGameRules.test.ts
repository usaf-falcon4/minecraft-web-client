// `/gamerule` on the built-in server. A rule keeps the value it was given: `true` and `false` are booleans, a number stays a
// number and other text stays text. A saved rule reads back as the same value (level.dat keeps every rule as text).
import { describe, expect, it } from 'vitest'

const gamerules = require('flying-squid/dist/lib/modules/gamerules')

const gameRuleServer = (savedRules?: Record<string, string>) => {
  const commands: Array<{ base: string, action: (data: string[], ctx: object) => string }> = []
  const pluginsReady: Array<() => void> = []
  const serv: any = {
    commands: { add: (command: any) => commands.push(command) },
    color: { yellow: '' },
    levelData: savedRules && { GameRules: savedRules },
    on: (event: string, task: () => void) => event === 'pluginsReady' && pluginsReady.push(task),
  }
  gamerules.server(serv, {})
  for (const task of pluginsReady) task()
  const run = (...args: string[]) => commands.find(command => command.base === 'gamerule')!.action(args, {})
  return { serv, run }
}

describe('/gamerule', () => {
  it('keeps a number as a number', () => {
    const { serv, run } = gameRuleServer()
    expect(run('randomTickSpeed', '10')).toBe('Set randomTickSpeed to 10')
    expect(serv.gamerules.randomTickSpeed).toBe(10)
  })

  it('keeps text as text', () => {
    const { serv, run } = gameRuleServer()
    run('customRule', 'hello')
    expect(serv.gamerules.customRule).toBe('hello')
  })

  it('keeps true and false as booleans', () => {
    const { serv, run } = gameRuleServer()
    run('doDaylightCycle', 'false')
    expect(serv.gamerules.doDaylightCycle).toBe(false)
    run('doDaylightCycle', 'true')
    expect(serv.gamerules.doDaylightCycle).toBe(true)
  })

  it('reads back the values a save wrote as text', () => {
    const { serv } = gameRuleServer({ randomTickSpeed: '10', doDaylightCycle: 'false', doFireTick: 'true', customRule: 'hello' })
    expect(serv.gamerules).toEqual({ randomTickSpeed: 10, doDaylightCycle: false, doFireTick: true, customRule: 'hello' })
  })

  it('shows a number rule by its value', () => {
    const { run } = gameRuleServer()
    run('randomTickSpeed', '10')
    expect(run('randomTickSpeed')).toBe('randomTickSpeed is 10')
  })
})
