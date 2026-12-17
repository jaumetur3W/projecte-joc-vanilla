import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { openChannel, HEARTBEAT_MS, RECONNECT_MS } from '../../src/api/realtime.js'

let sockets, onPoke, channel
class FakeSocket {
  constructor(address) {
    this.address = address
    this.sent = []
    sockets.push(this)
  }
  send(text) { this.sent.push(JSON.parse(text)) }
  close() { this.onclose() }
  receive(event, payload = {}, topic = 'realtime:game:1') {
    this.onmessage({ data: JSON.stringify({ topic, event, payload }) })
  }
}
const socket = () => sockets.at(-1)
const join = () => {
  socket().onopen()
  socket().receive('phx_reply', { status: 'ok' })
}

beforeEach(() => {
  vi.useFakeTimers()
  sockets = []
  onPoke = vi.fn()
  channel = openChannel({ url: 'https://test', key: 'pk', room: 'game:1', onPoke, WebSocketClass: FakeSocket })
})
afterEach(() => vi.useRealTimers())

describe('connexió', () => {
  it('es connecta per wss amb la clau', () => {
    expect(socket().address).toBe('wss://test/realtime/v1/websocket?apikey=pk&vsn=1.0.0')
  })
  it('en obrir, s’apunta al canal', () => {
    socket().onopen()
    expect(socket().sent[0]).toEqual({
      topic: 'realtime:game:1', event: 'phx_join', ref: '1',
      payload: { config: { broadcast: { self: false } } },
    })
  })
  it('envia un heartbeat periòdic', () => {
    socket().onopen()
    vi.advanceTimersByTime(HEARTBEAT_MS)
    expect(socket().sent[1]).toMatchObject({ topic: 'phoenix', event: 'heartbeat' })
  })
})

describe('avisos', () => {
  it('avisa en connectar-se, una sola vegada', () => {
    join()
    socket().receive('phx_reply', { status: 'ok' })
    expect(onPoke).toHaveBeenCalledTimes(1)
  })
  it('una resposta d’error no compta com a connectat', () => {
    socket().receive('phx_reply', { status: 'error' })
    expect(onPoke).not.toHaveBeenCalled()
  })
  it('avisa quan arriba un broadcast', () => {
    join()
    socket().receive('broadcast')
    expect(onPoke).toHaveBeenCalledTimes(2)
  })
  it('ignora altres canals i altres events', () => {
    join()
    socket().receive('broadcast', {}, 'realtime:altre')
    socket().receive('system')
    expect(onPoke).toHaveBeenCalledTimes(1)
  })
  it('poke envia un broadcast', () => {
    join()
    channel.poke()
    expect(socket().sent.at(-1)).toMatchObject({ event: 'broadcast', payload: { type: 'broadcast', event: 'poke' } })
  })
  it('un poke abans de connectar-se s’envia en connectar-se, una sola vegada', () => {
    channel.poke()
    expect(socket().sent).toEqual([])
    join()
    const pokes = () => socket().sent.filter((m) => m.event === 'broadcast')
    expect(pokes()).toHaveLength(1)
    socket().receive('phx_reply', { status: 'ok' })
    expect(pokes()).toHaveLength(1)
  })
  it('un poke que ja es va enviar no es repeteix en reconnectar', () => {
    join()
    channel.poke()
    socket().close()
    vi.advanceTimersByTime(RECONNECT_MS)
    join()
    expect(socket().sent.filter((m) => m.event === 'broadcast')).toEqual([])
  })
})

describe('talls', () => {
  it.each(['phx_error', 'phx_close'])('amb %s es reconnecta', (event) => {
    join()
    socket().receive(event)
    vi.advanceTimersByTime(RECONNECT_MS)
    expect(sockets).toHaveLength(2)
  })
  it('després de reconnectar torna a avisar', () => {
    join()
    socket().close()
    vi.advanceTimersByTime(RECONNECT_MS)
    join()
    expect(onPoke).toHaveBeenCalledTimes(2)
  })
  it('el heartbeat s’atura quan es talla', () => {
    join()
    const first = socket()
    first.close()
    vi.advanceTimersByTime(HEARTBEAT_MS)
    expect(first.sent).toHaveLength(1)
  })
  it('close() no es reconnecta', () => {
    channel.close()
    vi.advanceTimersByTime(RECONNECT_MS * 5)
    expect(sockets).toHaveLength(1)
  })
})
