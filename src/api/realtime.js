// Client de Supabase Realtime fet amb el WebSocket natiu, sense SDK.
//
// Només l'usem per a avisar: "ha canviat alguna cosa en esta partida".
// Qui rep l'avís demana l'estat a la base de dades, que és qui mana.
// El protocol és el de Phoenix: missatges JSON { topic, event, payload, ref }.

export const HEARTBEAT_MS = 25_000
export const RECONNECT_MS = 2_000

export function openChannel({ url, key, room, onPoke, WebSocketClass }) {
  const topic = `realtime:${room}`
  const address = `${url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(key)}&vsn=1.0.0`
  let socket, heartbeat, retry
  let joined = false
  let closed = false
  let ref = 0

  function send(event, payload, to = topic) {
    socket.send(JSON.stringify({ topic: to, event, payload, ref: String(++ref) }))
  }

  function connect() {
    socket = new WebSocketClass(address)
    socket.onopen = () => {
      send('phx_join', { config: { broadcast: { self: false } } })
      heartbeat = setInterval(() => send('heartbeat', {}, 'phoenix'), HEARTBEAT_MS)
    }
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data)
      if (message.topic !== topic) return
      if (message.event === 'phx_reply' && message.payload.status === 'ok' && !joined) {
        joined = true
        onPoke() // mentre connectàvem ens podem haver perdut alguna cosa
      } else if (message.event === 'broadcast') {
        onPoke()
      } else if (message.event === 'phx_error' || message.event === 'phx_close') {
        socket.close()
      }
    }
    socket.onclose = () => {
      joined = false
      clearInterval(heartbeat)
      if (!closed) retry = setTimeout(connect, RECONNECT_MS)
    }
  }

  connect()
  return {
    // Avisa els altres. Si ara mateix no hi ha connexió no passa res:
    // els clients també pregunten cada pocs segons.
    poke() {
      if (joined) send('broadcast', { type: 'broadcast', event: 'poke', payload: {} })
    },
    close() {
      closed = true
      clearTimeout(retry)
      socket.close()
    },
  }
}
