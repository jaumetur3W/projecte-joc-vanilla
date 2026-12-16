// Pàgina principal: partides en espera i ranking.
import { auth } from '../auth.js'
import { db } from '../backend.js'
import { BOARDS, generateLetters } from '../game/board.js'
import { DEFAULTS } from '../game/settings.js'
import { optionsForm, readOptions, describeSettings } from './options.js'
import pairs from '../game/pairs.json'

function item(text, className = '') {
  const li = document.createElement('li')
  li.className = className
  const span = document.createElement('span')
  span.textContent = text
  li.append(span)
  return li
}

export function home(container) {
  const user = auth.currentUser()
  container.innerHTML = `
    <h1 class="brand">TRIVOX</h1>
    <p class="tagline">Une letras con palabras. Cierra triángulos. Gana.</p>
    <div class="card">
      <h2>Nueva partida</h2>
      ${optionsForm(DEFAULTS, 'easy')}
      <div class="actions">
        ${user ? '<button id="create">Crear partida online</button>' : ''}
        <a class="btn ghost" id="bot" href="#/game/medium.3.4.easy">Jugar contra el bot</a>
      </div>
      ${user ? '' : '<p class="hint"><a href="#/login">Entra</a> o <a href="#/register">regístrate</a> para jugar contra otras personas.</p>'}
      <p id="error" role="alert"></p>
    </div>
    <div class="card">
      <h2>Partidas en espera</h2>
      <ul id="waiting" class="list"><li class="empty">Cargando...</li></ul>
    </div>
    <div class="card">
      <h2>Ranking</h2>
      <ol id="ranking" class="list"><li class="empty">Cargando...</li></ol>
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
      const { settings } = readOptions($('#options'))
      const id = await db.createGame(generateLetters(BOARDS[settings.size], pairs, Math.random), settings)
      if (!left) location.hash = `#/match/${id}`
    } catch (error) {
      console.error(error)
      $('#error').textContent = 'No se ha podido crear la partida.'
      event.target.disabled = false
    }
  })

  async function load() {
    try {
      const [games, ranking] = await Promise.all([db.waitingGames(), db.ranking()])
      if (left) return
      const others = games.filter((g) => g.host !== user?.id)
      $('#waiting').replaceChildren(...(others.length ? others.map((g) => {
        const li = item(`${g.username} · ${describeSettings({ size: g.size, minutes: g.minutes, minLength: g.min_length })}`)
        if (user) {
          const button = document.createElement('button')
          button.textContent = 'Jugar'
          button.addEventListener('click', async () => {
            button.disabled = true
            try {
              await db.joinGame(g.id)
              if (!left) location.hash = `#/match/${g.id}`
            } catch (error) {
              console.error(error)
              $('#error').textContent = 'Esa partida ya no está disponible.'
              load()
            }
          })
          li.append(button)
        }
        return li
      }) : [item('No hay nadie esperando. ¡Crea una!', 'empty')]))
      $('#ranking').replaceChildren(...(ranking.length
        ? ranking.map((r) => item(`${r.username}: ${r.wins} ganadas de ${r.played}`))
        : [item('Todavía no hay partidas acabadas.', 'empty')]))
    } catch (error) {
      console.error(error)
      if (!left) $('#waiting').replaceChildren(item('No se ha podido conectar con el servidor.', 'empty'))
    }
  }

  load()
  const timer = setInterval(load, 4000)
  return () => {
    left = true
    clearInterval(timer)
  }
}
