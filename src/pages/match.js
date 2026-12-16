// Partida online. L'estat de veritat està a la base de dades: ací es demana
// (quan arriba un avís pel WebSocket i, per si es perd, cada 3 segons) i es pinta.
import { auth } from '../auth.js'
import { db, connect } from '../backend.js'
import { createMove, isFinished, leader, TRIANGLE_POINTS } from '../game/match.js'
import { buildMatch } from '../game/online.js'
import { loadDictionary } from '../game/dictionary.js'
import { PALABREJA_RARITY, POINTS_PER_LETTER, RARITY_BONUS } from '../game/score.js'
import { createView, ERRORS, formatMoveMessage } from './view.js'

const POLL_MS = 3000
const PING_MS = 10_000

export function match(container, id) {
  const user = auth.currentUser()
  if (!user) {
    location.hash = '#/login'
    return
  }

  let state, dictionary, view, channel
  let offset = 0 // hora del servidor - hora d'este ordinador
  let left = false
  let waiting = false
  let finishedShown = false
  let syncing = null
  let again = false
  let lastPoll = 0
  let lastPing = Date.now()
  let shownMoves = -1
  const now = () => Date.now() + offset

  container.innerHTML = `
    <div class="card status-card">
      <div class="loader-tri" aria-hidden="true">
        <svg viewBox="0 0 40 36"><polygon points="20,4 36,32 4,32" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>
      </div>
      <h2>Cargando partida...</h2>
      <p class="hint">Preparando el tablero y el diccionario.</p>
    </div>`

  // Només una petició a la vegada; si arriba un avís mentrestant, se'n fa una altra després.
  function sync() {
    if (syncing) {
      again = true
      return syncing
    }
    syncing = (async () => {
      do {
        again = false
        lastPoll = Date.now()
        await refresh()
      } while (again && !left)
    })()
      .catch((error) => console.error(error))
      .finally(() => {
        syncing = null
      })
    return syncing
  }

  async function refresh() {
    const sent = Date.now()
    const data = await db.getGame(id)
    if (left) return
    if (!data) {
      container.innerHTML = `
        <div class="card status-card">
          <h2>Esta partida ya no existe</h2>
          <p class="hint">Es posible que el anfitrión haya salido o la partida haya caducado.</p>
          <div class="actions"><a class="btn" href="#/">Volver al inicio</a></div>
        </div>`
      stop()
      return
    }
    if (!data.guest) {
      if (!waiting) showWaiting()
      return
    }
    waiting = false
    offset = data.now - (sent + Date.now()) / 2
    if (!dictionary) {
      const loaded = await loadDictionary(data.letters.filter(Boolean), (url) => fetch(url))
      if (left) return
      dictionary = loaded
      const rival = data.host.id === user.id ? data.guest : data.host
      view = createView(container, { me: user.id, rivalName: rival.username, settings: data.settings, now, onSubmit: submit })
      view.message('Pulsa dos letras vecinas.')
      channel.poke() // avisa l'amfitrió que ja som ací
    }
    state = buildMatch({ ...data, players: [data.host, data.guest] }, dictionary)
    if (data.moves.length !== shownMoves) {
      shownMoves = data.moves.length
      view.update(state)
    }
  }

  function showWaiting() {
    waiting = true
    container.innerHTML = `
      <div class="card status-card">
        <div class="loader-tri pulse" aria-hidden="true">
          <svg viewBox="0 0 40 36"><polygon points="20,4 36,32 4,32" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>
        </div>
        <h1>Esperando rival...</h1>
        <p class="hint">Tu partida ya aparece en la página de inicio de los demás jugadores. No cierres esta pantalla.</p>
        <div class="actions">
          <a class="btn ghost" href="#/">Cancelar partida</a>
        </div>
      </div>`
  }

  async function submit({ from, to, text }) {
    if (now() < state.startedAt) {
      view.message(ERRORS['not-started'])
      return false
    }
    const result = createMove(state, { player: user.id, from, to, text, dictionary, now: now() })
    if (!result.ok) {
      view.message(ERRORS[result.reason])
      return false
    }
    const { word, rarity, triangles, points } = result.move
    const base = word.length * POINTS_PER_LETTER + triangles.length * TRIANGLE_POINTS +
      (rarity < PALABREJA_RARITY ? RARITY_BONUS[rarity] : 0)
    const extra = points - base
    try {
      await db.playMove(id, { from, to, word, rarity, extra })
    } catch (error) {
      view.message(ERRORS[error.code] ?? 'No se ha podido enviar. Inténtalo otra vez.')
      await sync()
      return false
    }
    view.message(formatMoveMessage(result.move))
    channel.poke()
    await sync()
    return true
  }

  function tick() {
    const t = Date.now()
    if (waiting && t - lastPing > PING_MS) {
      lastPing = t
      db.pingGame(id).catch((error) => console.error(error))
    }
    if (!finishedShown && t - lastPoll > POLL_MS) sync()
    if (!view || !state) return
    const untilStart = state.startedAt - now()
    view.clock()
    if (untilStart > 0) {
      view.message(`Empieza en ${Math.ceil(untilStart / 1000)}...`)
    } else if (!finishedShown && isFinished(state, now())) {
      finishedShown = true
      // Una última lectura, per si una jugada ha entrat en l'últim instant.
      setTimeout(async () => {
        await sync()
        if (left) return
        view.update(state)
        const winner = leader(state)
        view.message(winner === null ? 'Empate.' : winner === user.id ? '¡Has ganado!' : 'Has perdido.')
        view.showResult(winner)
        if (!container.querySelector('.end-actions')) {
          const actions = document.createElement('div')
          actions.className = 'actions end-actions'
          actions.innerHTML = '<a class="btn" href="#/">Volver al inicio</a>'
          container.append(actions)
        }
      }, 800)
    } else if (container.querySelector('#message')?.textContent.startsWith('Empieza en')) {
      view.message('¡Ya!')
      view.update(state)
    }
  }

  const timer = setInterval(tick, 250)
  channel = connect(`game:${id}`, sync)
  sync()

  function stop() {
    left = true
    clearInterval(timer)
    channel.close()
  }

  return () => {
    if (waiting) db.cancelGame(id).catch((error) => console.error(error))
    stop()
  }
}
