//@ts-check
import * as nbt from 'prismarine-nbt'
import { options } from './optionsStorage'

const { EventEmitter } = require('events')
const debug = require('debug')('minecraft-protocol')
const states = require('minecraft-protocol/src/states')

window.serverDataChannel ??= {}

// Packets between the built-in server and the game travel through these two lines, one for each direction.
// Each line delivers strictly in the order things were sent. Giving every packet its own timer (as before) let
// a later packet overtake an earlier one, because browsers delay timers by different amounts depending on where
// they were started. That showed up as creatures that were removed and then came back as ghosts.
const DELIVERY_BUDGET_MS = 8
const makeLine = (receiver) => {
  /** @type {any[]} */
  let waiting = []
  let next = 0
  let scheduled = false
  const deliver = () => {
    scheduled = false
    const started = performance.now()
    while (next < waiting.length) {
      const data = waiting[next++]
      try {
        window.serverDataChannel[receiver](data)
      } catch (err) {
        // One bad packet must not swallow the ones behind it. Report it the way an uncaught timer error would be.
        setTimeout(() => { throw err })
      }
      // Leave room for the screen to draw when a lot arrives at once, such as a burst of chunks.
      if (next < waiting.length && performance.now() - started > DELIVERY_BUDGET_MS) {
        scheduled = true
        setTimeout(deliver)
        return
      }
    }
    waiting = []
    next = 0
  }
  return (data) => {
    waiting.push(data)
    if (scheduled) return
    scheduled = true
    setTimeout(deliver)
  }
}
const toClient = makeLine('emitClient')
const toServer = makeLine('emitServer')

export const customCommunication = {
  sendData(data) {
    if (this.isServer) toClient(data)
    else toServer(data)
  },
  receiverSetup(processData) {
    window.serverDataChannel[this.isServer ? 'emitServer' : 'emitClient'] = (data) => {
      processData(data)
    }
  }
}

class CustomChannelClient extends EventEmitter {
  constructor(isServer, version) {
    super()
    this.version = version
    this.isServer = !!isServer
    this.state = states.HANDSHAKING
  }

  get state() {
    return this.protocolState
  }

  setSerializer(state) {
    customCommunication.receiverSetup.call(this, (/** @type {{name, params, state?}} */parsed) => {
      if (!options.excludeCommunicationDebugEvents.includes(parsed.name)) {
        debug(`receive in ${this.isServer ? 'server' : 'client'}: ${parsed.name}`)
      }
      this.emit(parsed.name, parsed.params, parsed)
      this.emit('packet_name', parsed.name, parsed.params, parsed)
    })
  }

  // eslint-disable-next-line @typescript-eslint/adjacent-overload-signatures, grouped-accessor-pairs
  set state(newProperty) {
    const oldProperty = this.protocolState
    this.protocolState = newProperty

    this.setSerializer(this.protocolState)

    this.emit('state', newProperty, oldProperty)
  }

  end(endReason, fullReason) {
    // eslint-disable-next-line unicorn/no-this-assignment
    const client = this
    if (client.state === states.PLAY) {
      fullReason ||= loadedData.supportFeature('chatPacketsUseNbtComponents')
        ? nbt.comp({ text: nbt.string(endReason) })
        : JSON.stringify({ text: endReason })
      client.write('kick_disconnect', { reason: fullReason })
    } else if (client.state === states.LOGIN) {
      fullReason ||= JSON.stringify({ text: endReason })
      client.write('disconnect', { reason: fullReason })
    }

    this._endReason = endReason
    this.emit('end', this._endReason) // still emits on server side only, doesn't send anything to our client
  }

  write(name, params) {
    if (!options.excludeCommunicationDebugEvents.includes(name)) {
      debug(`[${this.state}] from ${this.isServer ? 'server' : 'client'}: ` + name)
      debug(params)
    }

    this.emit('writePacket', name, params)
    customCommunication.sendData.call(this, { name, params, state: this.state })
  }

  writeBundle(packets) {
    // no-op
  }

  writeRaw(buffer) {
    // no-op
  }
}

export default CustomChannelClient
