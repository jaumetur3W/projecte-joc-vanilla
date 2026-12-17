// Partida online. L'estat de veritat està a la base de dades: ací es demana
// (quan arriba un avís pel WebSocket i, per si es perd, cada 3 segons) i es pinta.
// Mentre la partida no ha començat és una sala d'espera (lobby.js); quan comença, el tauler.
import { auth } from '../auth.js'
import { db, connect } from '../backend.js'
import { createMove, isFinished, TRIANGLE_POINTS } from '../game/match.js'
import { buildMatch } from '../game/online.js'
import { loadDictionary } from '../game/dictionary.js'
import { PALABREJA_RARITY, POINTS_PER_LETTER, RARITY_BONUS } from '../game/score.js'
import { createView, ERRORS, formatMoveMessage } from './view.js'
import { createLobby } from './lobby.js'
import { openPopup } from './popup.js'

const POLL_MS = 3000
const PING_MS = 10_000

const LOADING = `
  <div class="card status-card">
    <div class="loader-tri" aria-hidden="true">
      <svg viewBox="0 0 40 36"><polygon points="20,4 36,32 4,32" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>
    </div>
    <h2>Cargando partida...</h2>
    <p class="hint">Preparando el tablero y el diccionario.</p>
  </div>`

export function match(container, id) {
  const user = auth.currentUser()
  if (!user) {
    location.hash = '#/login'
    return
  }

  let state, dictionary, loadingWords, view, lobby, channel, room
  let offset = 0 // hora del servidor - hora d'este ordinador
  let left = false
  let playing = false // ja s'ha pintat el tauler
  let entering = false // s'està passant de la sala d'espera al tauler
  let abandoned = false // ja hem eixit de la sala (o l'hem cancel·lada) per nosaltres mateixos
  let finishedShown = false
  let syncing = null
  let again = false
  let lastPoll = 0
  let lastPing = Date.now()
  let shownMoves = -1
  const now = () => Date.now() + offset

  container.innerHTML = LOADING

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

  // El diccionari es comença a baixar en saber les lletres, des de la sala d'espera,
  // perquè la partida puga començar sense esperar.
  function loadWords(letters) {
    loadingWords ??= loadDictionary(letters.filter(Boolean), (url) => fetch(url))
      .then((loaded) => (dictionary = loaded))
      .catch((error) => {
        loadingWords = null
        throw error
      })
    return loadingWords
  }

  async function refresh() {
    const sent = Date.now()
    const data = await db.getGame(id)
    if (left) return
    if (!data) {
      gone()
      return
    }
    offset = data.now - (sent + Date.now()) / 2
    room = data
    loadWords(data.letters).catch((error) => console.error(error))

    if (data.startedAt == null) {
      if (!lobby) {
        lobby = createLobby(container, { me: user.id, onStart: startRoom, onLeave: leaveRoom })
        channel.poke() // avisa els altres que ja som ací
      }
      lobby.update(data)
      return
    }

    if (!playing) {
      if (!entering) enter(data).catch((error) => console.error(error))
      return
    }
    state = buildMatch(data, dictionary)
    if (data.moves.length !== shownMoves) {
      shownMoves = data.moves.length
      view.update(state)
    }
  }

  // La sala ha començat: es deixa la sala d'espera i es pinta el tauler.
  async function enter(data) {
    entering = true
    try {
      // Si estaves jugant en solitari, abans un avís amb compte arrere.
      if (lobby?.busy()) await lobby.announceStart(data.startedAt, now)
      if (left) return
      lobby?.destroy()
      lobby = null
      container.innerHTML = LOADING
      await loadWords(data.letters)
      if (left) return
      const rivals = data.players
        .filter((p) => p.id !== user.id)
        .map((p) => ({ id: p.id, name: p.username }))
      view = createView(container, { me: user.id, rivals, settings: data.settings, now, onSubmit: submit })
      view.message('Pulsa dos letras vecinas.')
      playing = true
    } finally {
      entering = false
    }
    await sync()
  }

  function gone() {
    let slot = container.querySelector('#popup-slot')
    if (!slot) {
      slot = document.createElement('div')
      slot.id = 'popup-slot'
      container.append(slot)
    }
    openPopup(slot, {
      tone: 'info',
      title: 'Esta partida ya no existe',
      text: 'Es posible que el anfitrión haya cancelado la sala, que te hayan sacado por no dar señales de vida o que la partida haya caducado.',
      actions: [{ label: 'Volver al inicio', href: '#/', kind: 'primary' }],
    })
    abandoned = true
    stop()
  }

  async function startRoom() {
    await db.startGame(id)
    channel.poke()
    await sync()
  }

  async function leaveRoom() {
    await (room?.host === user.id ? db.cancelGame(id) : db.leaveGame(id))
    abandoned = true
    channel.poke()
    location.hash = '#/'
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
    // En la sala, tots diuen que continuen ahí: qui tanca la pàgina deixa d'eixir.
    if (lobby && t - lastPing > PING_MS) {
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
        view.message('')
        view.showResult()
        if (!container.querySelector('.end-actions')) {
          const actions = document.createElement('div')
          actions.className = 'actions end-actions'
          actions.innerHTML = '<button type="button" id="see-result" class="btn ghost">Ver resultado</button><a class="btn" href="#/">Volver al inicio</a>'
          actions.querySelector('#see-result').addEventListener('click', () => view.showResult())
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
    // Si es ix de la pàgina des de la sala, s'ix també de la sala (o es cancel·la, si és l'amfitrió).
    if (lobby && !abandoned) {
      ;(room?.host === user.id ? db.cancelGame(id) : db.leaveGame(id)).catch((error) => console.error(error))
      channel.poke()
    }
    lobby?.destroy()
    stop()
  }
}
