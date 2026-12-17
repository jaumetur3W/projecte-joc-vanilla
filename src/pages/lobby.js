// Sala d'espera d'una partida online: el codi, els jugadors i, mentre arriben, una partida
// en solitari (speedrun o contra la IA) dins de la mateixa pàgina. Així no s'ix de la sala.
// No parla amb el servidor: ho fa la pàgina de la partida (match.js), que li passa les dades.
import { game } from './game.js'
import { speedrun } from './speedrun.js'
import { botLevelGroup, describeSettings } from './options.js'
import { openPopup } from './popup.js'

// Si l'amfitrió no dóna senyals en tant de temps, els convidats ho veuen.
const HOST_SILENT_MS = 30_000

const ERRORS = {
  'not-enough-players': 'Necesitas al menos 2 jugadores para empezar.',
  'game-not-available': 'La sala ya no está disponible.',
}

// onStart(): l'amfitrió comença la partida. onLeave(): eixir de la sala (o cancel·lar-la si és l'amfitrió).
// Les dos tornen una promesa que falla si no s'ha pogut.
export function createLobby(container, { me, onStart, onLeave }) {
  container.innerHTML = `
    <div class="lobby">
      <section class="card lobby-room" id="lobby-room"></section>
      <section class="card lobby-solo">
        <div class="card-head">
          <h2>Mientras esperas</h2>
          <span class="card-sub">En solitario</span>
        </div>
        <div id="solo-area"></div>
      </section>
      <div id="lobby-slot"></div>
    </div>`
  const root = container.querySelector('.lobby')
  const $ = (selector) => root.querySelector(selector)

  let data
  let painted = '' // el que hi ha pintat, per a no repintar la sala si no ha canviat res
  let stopSolo = null // com parar la partida en solitari que hi ha en marxa
  let copyTimer

  function renderRoom() {
    const isHost = data.host === me
    const count = data.players.length
    const silent = !isHost && data.idleMs > HOST_SILENT_MS
    const key = JSON.stringify([data.players.map((p) => p.id), data.maxPlayers, data.code, isHost, silent])
    if (key === painted) return
    painted = key

    const note = isHost
      ? count < 2
        ? 'Necesitas al menos 2 jugadores para empezar.'
        : count < data.maxPlayers
          ? 'Puedes empezar ya o esperar a más gente. Si la sala se llena, la partida empieza sola.'
          : ''
      : silent
        ? 'El anfitrión no da señales de vida. Puede que haya cerrado la página.'
        : 'Esperando a que el anfitrión empiece. Si la sala se llena, la partida empieza sola.'

    const room = $('#lobby-room')
    room.innerHTML = `
      <div class="card-head">
        <h1>Sala de espera</h1>
        <span class="live-dot" title="Actualización automática"><i aria-hidden="true"></i>${count}/${data.maxPlayers}</span>
      </div>
      <div class="lobby-code-box">
        <small>Código de la sala</small>
        <div class="lobby-code">
          <b id="lobby-code" aria-label="Código de la sala"></b>
          <button type="button" id="copy" class="btn ghost">Copiar</button>
        </div>
        <p class="hint lobby-help">Díselo a tus amigos: lo escriben en «Unirse con código» de la página de inicio.</p>
      </div>
      <ul class="lobby-players" aria-label="Jugadores"></ul>
      <p class="lobby-settings"></p>
      <p class="hint lobby-note"></p>
      <div class="actions lobby-actions">
        ${isHost ? '<button type="button" id="start" class="btn-primary">Empezar partida</button>' : ''}
        <button type="button" id="leave" class="btn ghost">${isHost ? 'Cancelar sala' : 'Salir de la sala'}</button>
      </div>
      <p id="lobby-error" class="lobby-error" role="alert"></p>`

    // Els noms dels jugadors i el codi venen del servidor: sempre amb textContent.
    $('#lobby-code').textContent = data.code ?? '·····'
    $('.lobby-settings').textContent = describeSettings(data.settings)
    $('.lobby-note').textContent = note
    $('.lobby-note').hidden = !note
    $('.lobby-note').classList.toggle('warn', silent)

    const list = $('.lobby-players')
    for (let i = 0; i < data.maxPlayers; i++) {
      const player = data.players[i]
      const item = document.createElement('li')
      item.className = `lobby-player${player ? '' : ' empty'}${player?.id === me ? ' is-me' : ''}`
      item.innerHTML = '<span class="lobby-avatar" aria-hidden="true"></span><span class="lobby-name"></span><small class="lobby-tag"></small>'
      item.querySelector('.lobby-avatar').textContent = player ? (player.username[0] ?? '?').toUpperCase() : '+'
      item.querySelector('.lobby-name').textContent = player ? player.username : 'Esperando jugador...'
      item.querySelector('.lobby-tag').textContent = !player ? '' : player.id === data.host ? 'Anfitrión' : player.id === me ? 'Tú' : ''
      list.append(item)
    }

    const start = $('#start')
    if (start) {
      start.disabled = count < 2
      start.textContent = `Empezar partida (${count}/${data.maxPlayers})`
      start.addEventListener('click', async () => {
        start.disabled = true
        $('#lobby-error').textContent = ''
        try {
          await onStart()
        } catch (error) {
          console.error(error)
          $('#lobby-error').textContent = ERRORS[error.code] ?? 'No se ha podido empezar la partida.'
          start.disabled = false
        }
      })
    }

    $('#leave').addEventListener('click', async (event) => {
      event.target.disabled = true
      try {
        await onLeave()
      } catch (error) {
        console.error(error)
        $('#lobby-error').textContent = 'No se ha podido salir de la sala.'
        event.target.disabled = false
      }
    })

    $('#copy').addEventListener('click', async (event) => {
      const button = event.target
      try {
        await navigator.clipboard.writeText(data.code)
        button.textContent = '¡Copiado!'
      } catch {
        button.textContent = 'Cópialo a mano'
      }
      clearTimeout(copyTimer)
      copyTimer = setTimeout(() => (button.textContent = 'Copiar'), 1800)
    })
  }

  function stopPlaying() {
    stopSolo?.()
    stopSolo = null
  }

  function play(page, param) {
    stopPlaying()
    const stage = document.createElement('div')
    stage.className = 'solo-stage'
    $('#solo-area').replaceChildren(stage)
    stopSolo = page(stage, param, { exit: { label: 'Volver a la sala', onClick: showChooser } })
    root.classList.add('compact')
  }

  function showChooser() {
    stopPlaying()
    root.classList.remove('compact')
    $('#solo-area').innerHTML = `
      <p class="hint solo-hint">Juega mientras llega gente. Si la partida online empieza, te avisamos.</p>
      <div class="solo-options">
        <div class="solo-option">
          <h3>Speedrun semanal</h3>
          <p>Rellena el tablero pequeño lo más rápido que puedas y sube en el ranking.</p>
          <button type="button" id="solo-speedrun" class="btn-primary">Jugar speedrun</button>
        </div>
        <form class="solo-option" id="solo-bot-form">
          <h3>Contra la IA</h3>
          <p class="solo-rules"></p>
          ${botLevelGroup('easy')}
          <button type="submit" class="btn-primary">Jugar contra la IA</button>
        </form>
      </div>`
    $('.solo-rules').textContent = `Con las reglas de esta sala: ${describeSettings(data.settings)}.`
    $('#solo-speedrun').addEventListener('click', () => play(speedrun))
    $('#solo-bot-form').addEventListener('submit', (event) => {
      event.preventDefault()
      const { size, minutes, minLength } = data.settings
      play(game, `${size}.${minutes}.${minLength}.${new FormData(event.target).get('bot')}`)
    })
    renderRoom()
  }

  return {
    // Dades noves de la sala (get_game).
    update(next) {
      const first = !data
      data = next
      if (first) showChooser()
      else renderRoom()
    },
    // Si hi ha una partida en solitari en marxa.
    busy: () => Boolean(stopSolo),
    // La partida online ha començat mentre es jugava en solitari: pop-up amb compte arrere.
    // Torna una promesa que es resol quan és hora d'entrar (o quan es prem el botó).
    announceStart(startedAt, now) {
      return new Promise((resolve) => {
        let timer
        const enter = () => {
          clearInterval(timer)
          resolve()
        }
        const dialog = openPopup($('#lobby-slot'), {
          tone: 'info',
          title: '¡Empieza la partida online!',
          actions: [{ label: 'Entrar ya', kind: 'primary', onClick: enter }],
        })
        // No es pot tancar amb Esc: la partida va a començar igual.
        dialog.addEventListener('cancel', (event) => event.preventDefault())
        const text = dialog.querySelector('.result-sub')
        const tick = () => {
          const seconds = Math.ceil((startedAt - now()) / 1000)
          if (seconds <= 0) return enter()
          text.hidden = false
          text.textContent = `Empieza en ${seconds}... Tu partida en solitario se cerrará.`
        }
        timer = setInterval(tick, 200)
        tick()
      })
    },
    destroy() {
      clearTimeout(copyTimer)
      stopPlaying()
    },
  }
}
