// Pantalla de joc. Ací només es dibuixa i s'escolten clics: les regles estan a src/game/.
import { NODES, EDGES, TRIANGLES, position, generateLetters } from '../game/board.js'
import { createMatch, createMove, applyMove, isFinished, leader } from '../game/match.js'
import { chooseMove } from '../game/bot.js'
import { loadDictionary } from '../game/dictionary.js'
import pairs from '../game/pairs.json'

const ME = 'yo'
const BOT = 'bot'
const ERRORS = {
  'match-finished': 'La partida ha terminado.',
  'edge-taken': 'Esa línea ya está cogida.',
  'too-short': 'Mínimo 4 letras.',
  'wrong-start': 'No empieza por la primera letra.',
  'wrong-end': 'No termina por la segunda letra.',
  'not-in-dictionary': 'Esa palabra no está en el diccionario.',
  'already-used': 'Esa palabra ya se ha usado.',
  'not-neighbours': 'Solo puedes unir letras vecinas.',
}
const SCALE = 100
const MARGIN = 45

const point = (node) => {
  const { x, y } = position(node)
  return [x * SCALE + MARGIN, y * SCALE + MARGIN]
}
const trianglePoints = (sides) =>
  [...new Set(sides.flatMap((e) => EDGES[e]))].map((n) => point(n).join(',')).join(' ')

export function game(container) {
  container.innerHTML = `
    <div class="game">
      <div class="hud">
        <span class="yo">Tú <b id="my-points">0</b></span>
        <span id="clock">3:00</span>
        <span class="bot"><b id="bot-points">0</b> Bot</span>
      </div>
      <svg id="board" viewBox="0 0 ${4 * SCALE + 2 * MARGIN} ${2 * Math.sqrt(3) * SCALE + 2 * MARGIN}"></svg>
      <form id="form">
        <span id="prompt"></span>
        <input id="word" autocomplete="off" spellcheck="false" disabled />
        <button disabled>Enviar</button>
      </form>
      <p id="message" role="status">Cargando diccionario...</p>
      <button id="again" hidden>Jugar otra vez</button>
    </div>`
  const $ = (selector) => container.querySelector(selector)
  const input = $('#word')

  let match, dictionary, from, to, clockTimer, botTimer
  let generation = 0 // per a ignorar càrregues que acaben després d'eixir o reiniciar

  function draw() {
    const { letters } = match
    let svg = ''
    TRIANGLES.forEach((sides, i) => {
      svg += `<polygon class="triangle ${match.triangles[i] ?? ''}" points="${trianglePoints(sides)}" />`
    })
    EDGES.forEach(([a, b], i) => {
      const [x1, y1] = point(a)
      const [x2, y2] = point(b)
      const edge = match.edges[i]
      const selected = to !== undefined && [a, b].includes(from) && [a, b].includes(to)
      svg += `<line class="edge ${edge?.owner ?? ''} ${selected ? 'selected' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
        ${edge ? `<title>${edge.word}</title>` : ''}</line>`
    })
    for (const node of NODES) {
      const [x, y] = point(node)
      const cls = node === from ? 'from' : node === to ? 'to' : ''
      svg += `<g class="node ${cls}" data-node="${node}">
        <circle cx="${x}" cy="${y}" r="27" />
        <text x="${x}" y="${y}">${letters[node]}</text></g>`
    }
    $('#board').innerHTML = svg
    $('#my-points').textContent = match.points[ME]
    $('#bot-points').textContent = match.points[BOT]
    const ready = to !== undefined && !isFinished(match, Date.now())
    input.disabled = $('#form button').disabled = !ready
    $('#prompt').textContent = ready ? `${letters[from]} … ${letters[to]}` : ''
    if (ready) input.focus()
  }

  function clearSelection() {
    from = to = undefined
    input.value = ''
  }

  function updateClock() {
    const seconds = Math.ceil(Math.max(0, match.deadline - Date.now()) / 1000)
    $('#clock').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
    if (isFinished(match, Date.now())) finish()
  }

  function stopTimers() {
    clearInterval(clockTimer)
    clearTimeout(botTimer)
  }

  function finish() {
    stopTimers()
    clearSelection()
    draw()
    const winner = leader(match)
    $('#message').textContent = winner === ME ? '¡Has ganado!' : winner === BOT ? 'Gana el bot.' : 'Empate.'
    $('#again').hidden = false
  }

  function scheduleBot() {
    botTimer = setTimeout(() => {
      const move = chooseMove(match, { player: BOT, dictionary, now: Date.now(), random: Math.random })
      if (move) {
        applyMove(match, move)
        if (match.edges[move.edge] && to !== undefined && EDGES[move.edge].includes(from) && EDGES[move.edge].includes(to)) {
          clearSelection()
        }
        $('#message').textContent = `El bot ha puesto ${move.word}`
        draw()
      }
      if (isFinished(match, Date.now())) finish()
      else scheduleBot()
    }, 5000 + Math.random() * 4000)
  }

  async function start() {
    const mine = ++generation
    stopTimers()
    clearSelection()
    $('#again').hidden = true
    $('#message').textContent = 'Cargando diccionario...'
    const letters = generateLetters(pairs, Math.random)
    try {
      const loaded = await loadDictionary(letters.filter(Boolean), (url) => fetch(url))
      if (mine !== generation) return
      dictionary = loaded
    } catch (error) {
      console.error(error)
      if (mine !== generation) return
      $('#message').textContent = 'No se ha podido cargar el diccionario. Recarga la página.'
      return
    }
    match = createMatch({ letters, players: [ME, BOT], startedAt: Date.now() })
    $('#message').textContent = 'Pulsa dos letras vecinas.'
    draw()
    updateClock()
    clockTimer = setInterval(updateClock, 250)
    scheduleBot()
  }

  $('#board').addEventListener('click', (event) => {
    const target = event.target.closest('[data-node]')
    if (!target || !match || isFinished(match, Date.now())) return
    const node = Number(target.dataset.node)
    if (from === undefined || to !== undefined || node === from) {
      const deselect = node === from && to === undefined
      clearSelection()
      if (!deselect) from = node
    } else {
      const edge = EDGES.findIndex(([a, b]) => [a, b].includes(from) && [a, b].includes(node))
      if (edge === -1) $('#message').textContent = ERRORS['not-neighbours']
      else if (match.edges[edge]) $('#message').textContent = ERRORS['edge-taken']
      else to = node
    }
    draw()
  })

  $('#form').addEventListener('submit', (event) => {
    event.preventDefault()
    if (to === undefined) return
    const result = createMove(match, { player: ME, from, to, text: input.value, dictionary, now: Date.now() })
    if (!result.ok) {
      $('#message').textContent = ERRORS[result.reason]
      return
    }
    applyMove(match, result.move)
    const closed = result.move.triangles.length
    $('#message').textContent = closed
      ? `¡Triángulo${closed > 1 ? 's' : ''}! +${result.move.points}`
      : `${result.move.word}: +${result.move.points}`
    clearSelection()
    draw()
    if (isFinished(match, Date.now())) finish()
  })

  $('#again').addEventListener('click', start)
  start()

  return () => {
    generation++
    stopTimers()
  }
}
