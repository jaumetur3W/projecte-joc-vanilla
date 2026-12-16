// Dibuix del tauler, el marcador i el formulari. El fan servir la partida
// contra el bot i la partida online. No sap d'on venen les jugades.
import { BOARDS } from '../game/board.js'
import { isFinished } from '../game/match.js'
import { describeSettings } from './options.js'

export const ERRORS = {
  'match-finished': 'La partida ha terminado.',
  'edge-taken': 'Esa línea ya está cogida.',
  'too-short': `Esa palabra es demasiado corta.`,
  'wrong-start': 'No empieza por la primera letra.',
  'wrong-end': 'No termina por la segunda letra.',
  'not-in-dictionary': 'Esa palabra no está en el diccionario.',
  'already-used': 'Esa palabra ya se ha usado.',
  'not-neighbours': 'Solo puedes unir letras vecinas.',
  'not-started': 'La partida todavía no ha empezado.',
  network: 'No hay conexión con el servidor.',
}

const SCALE = 100
const MARGIN = 45

// onSubmit({ from, to, text }) ha de tornar (o resoldre a) true si la jugada s'ha fet.
// now() torna l'hora de la partida en ms.
export function createView(container, { me, rivalName, settings, now, onSubmit }) {
  const board = BOARDS[settings.size]
  const point = (node) => {
    const { x, y } = board.position(node)
    return [x * SCALE + MARGIN, y * SCALE + MARGIN]
  }
  const trianglePoints = (sides) =>
    [...new Set(sides.flatMap((e) => board.edges[e]))].map((n) => point(n).join(',')).join(' ')
  container.innerHTML = `
    <div class="game">
      <div class="hud">
        <span class="yo">Tú <b id="my-points">0</b></span>
        <span id="clock"></span>
        <span class="bot"><b id="rival-points">0</b> <span id="rival-name"></span></span>
      </div>
      <p class="level-tag">${describeSettings(settings)}</p>
      <svg id="board" viewBox="0 0 ${2 * board.radius * SCALE + 2 * MARGIN} ${board.radius * Math.sqrt(3) * SCALE + 2 * MARGIN}"></svg>
      <form id="form">
        <span id="prompt"></span>
        <input id="word" autocomplete="off" spellcheck="false" disabled />
        <button disabled>Enviar</button>
      </form>
      <p id="message" role="status"></p>
    </div>`
  const $ = (selector) => container.querySelector(selector)
  const input = $('#word')
  $('#rival-name').textContent = rivalName
  let match, from, to
  let sending = false

  const playable = () => match && now() < match.deadline && !isFinished(match, now())
  const side = (owner) => (owner == null ? '' : owner === me ? 'yo' : 'bot')
  const message = (text) => {
    $('#message').textContent = text
  }

  function clearSelection() {
    from = to = undefined
    input.value = ''
  }

  function draw() {
    let svg = ''
    board.triangles.forEach((sides, i) => {
      svg += `<polygon class="triangle ${side(match.triangles[i])}" points="${trianglePoints(sides)}" />`
    })
    const selected = to === undefined ? -1 : board.edgeBetween(from, to)
    board.edges.forEach(([a, b], i) => {
      const [x1, y1] = point(a)
      const [x2, y2] = point(b)
      svg += `<line class="edge ${side(match.edges[i]?.owner)} ${i === selected ? 'selected' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />`
    })
    for (const node of board.nodes) {
      const [x, y] = point(node)
      const cls = node === from ? 'from' : node === to ? 'to' : ''
      svg += `<g class="node ${cls}" data-node="${node}">
        <circle cx="${x}" cy="${y}" r="27" />
        <text x="${x}" y="${y}">${match.letters[node]}</text></g>`
    }
    $('#board').innerHTML = svg
    let rival = 0
    for (const [id, points] of Object.entries(match.points)) if (id !== me) rival = points
    $('#my-points').textContent = match.points[me]
    $('#rival-points').textContent = rival
    const ready = to !== undefined && playable() && !sending
    input.disabled = $('#form button').disabled = !ready
    $('#prompt').textContent = ready ? `${match.letters[from]} … ${match.letters[to]}` : ''
    if (ready) input.focus()
  }

  $('#board').addEventListener('click', (event) => {
    const target = event.target.closest('[data-node]')
    if (!target || !playable() || sending) return
    const node = Number(target.dataset.node)
    if (from === undefined || to !== undefined || node === from) {
      const deselect = node === from && to === undefined
      clearSelection()
      if (!deselect) from = node
    } else {
      const edge = board.edgeBetween(from, node)
      if (edge === -1) message(ERRORS['not-neighbours'])
      else if (match.edges[edge]) message(ERRORS['edge-taken'])
      else to = node
    }
    draw()
  })

  $('#form').addEventListener('submit', async (event) => {
    event.preventDefault()
    if (to === undefined || sending) return
    sending = true
    draw()
    const done = await onSubmit({ from, to, text: input.value })
    sending = false
    if (done) clearSelection()
    draw()
  })

  return {
    message,
    update(next) {
      match = next
      if (!playable() || (to !== undefined && match.edges[board.edgeBetween(from, to)])) clearSelection()
      draw()
    },
    // Contrarellotge: temps que queda. Fins que s'acabe: temps que portem.
    clock() {
      const ms = settings.minutes
        ? match.deadline - Math.max(now(), match.startedAt)
        : Math.min(now(), match.deadline) - match.startedAt
      const seconds = (settings.minutes ? Math.ceil : Math.floor)(Math.max(0, ms) / 1000)
      $('#clock').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
    },
  }
}
