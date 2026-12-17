// Pàgina principal: partides en espera i ranking.
import { auth } from '../auth.js'
import { db } from '../backend.js'
import { BOARDS, generateLetters } from '../game/board.js'
import { DEFAULTS, SIZES } from '../game/settings.js'
import { optionsForm, readOptions } from './options.js'
import pairs from '../game/pairs.json'
import { emptyItem, speedItem } from './lists.js'

function waitingItem(game, canJoin, onJoin) {
  const li = document.createElement('li')
  li.className = 'waiting-item'

  const info = document.createElement('div')
  info.className = 'waiting-info'

  const host = document.createElement('strong')
  host.className = 'waiting-host'
  host.textContent = game.username

  const tags = document.createElement('div')
  tags.className = 'chip-row'
  const chips = [
    SIZES[game.size]?.label ?? game.size,
    game.minutes ? `${game.minutes} min` : '∞',
    `${game.min_length}+ letras`,
    `${game.players}/${game.max_players} jugadores`,
  ]
  for (const label of chips) {
    const chip = document.createElement('span')
    chip.className = 'chip'
    chip.textContent = label
    tags.append(chip)
  }

  info.append(host, tags)
  li.append(info)

  if (canJoin) {
    const button = document.createElement('button')
    button.className = 'join-btn'
    button.textContent = 'Jugar'
    button.addEventListener('click', () => onJoin(button))
    li.append(button)
  }
  return li
}

function rankingItem(row, index, currentUsername) {
  const li = document.createElement('li')
  li.className = 'rank-item'
  if (index < 3) li.classList.add(`top-${index + 1}`)
  if (currentUsername && row.username === currentUsername) li.classList.add('is-me')

  const name = document.createElement('span')
  name.className = 'rank-name'
  name.textContent = row.username

  const stats = document.createElement('div')
  stats.className = 'rank-stats'

  const wins = document.createElement('b')
  wins.textContent = `${row.wins}`
  const label = document.createElement('small')
  label.textContent = ` / ${row.played} ${row.played === 1 ? 'partida' : 'partidas'}`

  stats.append(wins, label)
  li.append(name, stats)
  return li
}

export function home(container) {
  const user = auth.currentUser()
  container.innerHTML = `
    <section class="hero">
      <h1 class="brand">TRIVOX</h1>
      <p class="tagline">Une letras con palabras. Cierra triángulos. Gana.</p>
      <div class="how-strip" aria-label="Cómo se juega">
        <div class="how-step">
          <svg viewBox="0 0 36 28" aria-hidden="true">
            <line x1="8" y1="14" x2="28" y2="14" stroke="#f6c453" stroke-width="3" stroke-dasharray="3 3" stroke-linecap="round"/>
            <circle cx="8" cy="14" r="6.5" fill="#ffe38a" stroke="#f0b93a" stroke-width="2"/>
            <circle cx="28" cy="14" r="6.5" fill="#fff0f6" stroke="#cdb8f0" stroke-width="2"/>
          </svg>
          <span><b>1.</b> Elige dos letras vecinas</span>
        </div>
        <div class="how-step">
          <svg viewBox="0 0 36 28" aria-hidden="true">
            <rect x="2" y="5" width="32" height="18" rx="9" fill="#eef8ff" stroke="#8ccbea" stroke-width="2"/>
            <path d="M9 14h18" stroke="#2f86ad" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="2 3"/>
          </svg>
          <span><b>2.</b> Escribe una palabra entre ambas</span>
        </div>
        <div class="how-step">
          <svg viewBox="0 0 36 28" aria-hidden="true">
            <polygon points="18,4 30,23 6,23" fill="#a5d8f3" fill-opacity=".65" stroke="#6fbde3" stroke-width="2.5" stroke-linejoin="round"/>
            <circle cx="18" cy="4" r="3" fill="#2f86ad"/>
            <circle cx="30" cy="23" r="3" fill="#2f86ad"/>
            <circle cx="6" cy="23" r="3" fill="#2f86ad"/>
          </svg>
          <span><b>3.</b> Cierra triángulos (+100 pts)</span>
        </div>
      </div>
    </section>

    <div class="home-grid">
      <section class="card setup-card">
        <div class="card-head">
          <h2>Nueva partida</h2>
          <span class="card-sub">Configura tu tablero</span>
        </div>
        ${optionsForm(DEFAULTS, 'easy')}
        <div class="actions">
          ${user ? '<button id="create" class="btn-primary">Crear partida online</button>' : ''}
          <a class="btn ${user ? 'ghost' : 'btn-primary'}" id="bot" href="#/game/medium.3.4.easy">Jugar contra el bot</a>
        </div>
        ${user ? '' : '<p class="hint"><a href="#/login">Entra</a> o <a href="#/register">regístrate</a> para jugar contra otras personas.</p>'}
        <p id="error" role="alert"></p>
      </section>

      <div class="home-side">
        <section class="card join-card">
          <div class="card-head">
            <h2>Unirse con código</h2>
            <span class="card-sub">Salas de amigos</span>
          </div>
          ${user
            ? `<form id="join-form" class="join-form" autocomplete="off">
                <input id="join-code" maxlength="5" placeholder="K7M2Q" aria-label="Código de la sala" autocapitalize="characters" spellcheck="false" required />
                <button type="submit" class="btn-primary">Unirme</button>
              </form>
              <p id="join-error" class="join-error" role="alert"></p>`
            : '<p class="hint" style="margin-top:0"><a href="#/login">Entra</a> para unirte a la sala de un amigo.</p>'}
        </section>
        <section class="card speed-home">
          <div class="card-head">
            <h2>Speedrun semanal</h2>
            <span class="card-sub">Mejores tiempos</span>
          </div>
          <ol id="speed-ranking" class="list"><li class="empty"><span>Cargando...</span></li></ol>
          <a class="btn btn-primary" href="#/speedrun">Jugar speedrun</a>
        </section>
        <section class="card">
          <div class="card-head">
            <h2>Partidas en espera</h2>
            <span class="live-dot" title="Actualización automática"><i aria-hidden="true"></i>En vivo</span>
          </div>
          <ul id="waiting" class="list"><li class="empty"><span>Cargando...</span></li></ul>
        </section>
        <section class="card">
          <div class="card-head">
            <h2>Ranking</h2>
            <span class="card-sub">Victorias</span>
          </div>
          <ol id="ranking" class="list"><li class="empty"><span>Cargando...</span></li></ol>
        </section>
      </div>
    </div>`
  const $ = (selector) => container.querySelector(selector)
  let left = false
  $('#options').addEventListener('change', () => {
    const { settings: s, botLevel } = readOptions($('#options'))
    $('#bot').href = `#/game/${s.size}.${s.minutes}.${s.minLength}.${botLevel}`
  })

  container.querySelector('#create')?.addEventListener('click', async (event) => {
    event.target.disabled = true
    try {
      const { settings, maxPlayers, isPrivate } = readOptions($('#options'))
      const letters = generateLetters(BOARDS[settings.size], pairs, Math.random)
      const id = await db.createGame(letters, settings, { maxPlayers, isPrivate })
      if (!left) location.hash = `#/match/${id}`
    } catch (error) {
      console.error(error)
      $('#error').textContent = 'No se ha podido crear la partida.'
      event.target.disabled = false
    }
  })

  // El codi són 5 caràcters, sense espais ni símbols; s'escriu en majúscules per a no haver de pensar-ho.
  $('#join-code')?.addEventListener('input', (event) => {
    event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
  })
  $('#join-form')?.addEventListener('submit', async (event) => {
    event.preventDefault()
    const code = $('#join-code').value
    if (code.length !== 5) {
      $('#join-error').textContent = 'El código tiene 5 caracteres.'
      return
    }
    const button = event.target.querySelector('button')
    button.disabled = true
    $('#join-error').textContent = ''
    try {
      const id = await db.joinGameByCode(code)
      if (!left) location.hash = `#/match/${id}`
    } catch (error) {
      console.error(error)
      $('#join-error').textContent = error.code === 'game-not-available'
        ? 'No hay ninguna sala abierta con ese código.'
        : 'No se ha podido entrar en la sala.'
      button.disabled = false
    }
  })

  async function load() {
    try {
      const [games, ranking] = await Promise.all([db.waitingGames(), db.ranking()])
      if (left) return
      const others = games.filter((g) => g.host !== user?.id)
      $('#waiting').replaceChildren(...(others.length ? others.map((g) =>
        waitingItem(g, Boolean(user), async (button) => {
          button.disabled = true
          try {
            await db.joinGame(g.id)
            if (!left) location.hash = `#/match/${g.id}`
          } catch (error) {
            console.error(error)
            $('#error').textContent = 'Esa partida ya no está disponible.'
            load()
          }
        })) : [emptyItem('No hay nadie esperando. ¡Crea una!')]))
      $('#ranking').replaceChildren(...(ranking.length
        ? ranking.map((r, i) => rankingItem(r, i, user?.username))
        : [emptyItem('Todavía no hay partidas acabadas.')]))
    } catch (error) {
      console.error(error)
      if (!left) $('#waiting').replaceChildren(emptyItem('No se ha podido conectar con el servidor.'))
    }
  }

  async function loadSpeedruns() {
    try {
      const { rows } = await db.speedrunRanking()
      if (left) return
      $('#speed-ranking').replaceChildren(...(rows.length
        ? rows.filter((row) => row.pos <= 5 || row.me).map(speedItem)
        : [emptyItem('Nadie lo ha terminado todavía.')]))
    } catch (error) {
      console.error(error)
      if (!left) $('#speed-ranking').replaceChildren(emptyItem('No se ha podido cargar.'))
    }
  }

  loadSpeedruns()
  load()
  const timer = setInterval(load, 4000)
  return () => {
    left = true
    clearInterval(timer)
  }
}
