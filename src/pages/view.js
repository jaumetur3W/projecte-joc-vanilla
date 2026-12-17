// Dibuix del tauler, el marcador i el formulari. El fan servir la partida
// contra el bot i la partida online. No sap d'on venen les jugades.
import { BOARDS } from '../game/board.js'
import { isFinished, isGoldenActive } from '../game/match.js'
import { PALABREJA_RARITY } from '../game/score.js'
import { normalize } from '../game/words.js'
import { describeSettings } from './options.js'

export const ERRORS = {
  'match-finished': 'La partida ha terminado.',
  'edge-taken': 'Esa línea ya está cogida.',
  'too-short': 'Esa palabra es demasiado corta.',
  'wrong-start': 'No empieza por la primera letra.',
  'wrong-end': 'No termina por la segunda letra.',
  'not-in-dictionary': 'Esa palabra no está en el diccionario.',
  'already-used': 'Esa palabra ya se ha usado.',
  'not-neighbours': 'Solo puedes unir letras vecinas.',
  'not-started': 'La partida todavía no ha empezado.',
  network: 'No hay conexión con el servidor.',
}

const ERROR_TEXTS = new Set(Object.values(ERRORS))
const SCALE = 100
const MARGIN = 48

function inferTone(text) {
  if (!text) return 'info'
  if (ERROR_TEXTS.has(text) || text.startsWith('No se ha podido')) return 'error'
  if (
    text.includes('Triángulo') ||
    text.includes('Palabreja') ||
    text.includes('Letra de oro') ||
    text.includes('¡Has ganado!')
  ) return 'bonus'
  if (text.includes(': +') || text === '¡Ya!') return 'success'
  return 'info'
}

export function formatMoveMessage(move) {
  const tags = []
  if (move.rarity === PALABREJA_RARITY) tags.push('¡Palabreja rara!')
  if (move.golden) tags.push('¡Letra de oro!')
  if (move.triangles.length) tags.push(`¡Triángulo${move.triangles.length > 1 ? 's' : ''}!`)
  if (tags.length) return `${tags.join(' ')} ${move.word}: +${move.points}`
  return `${move.word}: +${move.points}`
}

// onSubmit({ from, to, text }) ha de tornar (o resoldre a) true si la jugada s'ha fet.
// now() torna l'hora de la partida en ms.
// Amb solo ({ clockText }) no hi ha rival: el marcador compta línies i el text del rellotge el posa la pàgina.
export function createView(container, { me, rivalName = '', settings, now, onSubmit, solo }) {
  const board = BOARDS[settings.size]
  const point = (node) => {
    const { x, y } = board.position(node)
    return [x * SCALE + MARGIN, y * SCALE + MARGIN]
  }
  const triangleNodes = (sides) => [...new Set(sides.flatMap((e) => board.edges[e]))]
  const trianglePoints = (sides) => triangleNodes(sides).map((n) => point(n).join(',')).join(' ')
  const triangleCenter = (sides) => {
    const pts = triangleNodes(sides).map(point)
    const cx = pts.reduce((s, [x]) => s + x, 0) / pts.length
    const cy = pts.reduce((s, [, y]) => s + y, 0) / pts.length
    return [cx, cy]
  }

  const vw = 2 * board.radius * SCALE + 2 * MARGIN
  const vh = board.radius * Math.sqrt(3) * SCALE + 2 * MARGIN

  container.innerHTML = `
    <div class="game${solo ? ' solo' : ''}">
      <div class="hud">
        <div class="player-card yo" id="hud-me">
          <div class="player-meta">
            <span class="player-dot" aria-hidden="true"></span>
            <span class="player-name">${solo ? 'Líneas' : 'Tú'}</span>
            <span class="tri-pill" id="my-tris" title="Triángulos cerrados">▲ 0</span>
          </div>
          <b id="my-points">0</b>
        </div>
        <div class="clock-pill" id="clock-wrap">
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="11" r="6.8" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M10 7.5v3.5l2.3 1.4M8 2.4h4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>
          <span id="clock">--:--</span>
        </div>
        <div class="player-card bot" id="hud-rival">
          <b id="rival-points">0</b>
          <div class="player-meta">
            <span class="tri-pill" id="rival-tris" title="Triángulos cerrados">▲ 0</span>
            <span class="player-name" id="rival-name"></span>
            <span class="player-dot" aria-hidden="true"></span>
          </div>
        </div>
      </div>

      <div class="balance-wrap" aria-hidden="true">
        <div class="balance-bar">
          <div class="balance-me" id="bar-me" style="width: 50%"></div>
          <div class="balance-rival" id="bar-rival" style="width: 50%"></div>
        </div>
        <div class="board-meta">
          <span class="level-tag">${describeSettings(settings)}</span>
          <span class="tris-left" id="tris-left">${board.triangles.length} triángulos libres</span>
        </div>
      </div>

      <div class="board-tray">
        <svg id="board" viewBox="0 0 ${vw} ${vh}" role="img" aria-label="Tablero hexagonal de letras"></svg>
      </div>

      <form id="form">
        <div id="prompt" class="prompt-area">
          <span class="prompt-hint">1. Toca una letra</span>
        </div>
        <div class="word-input-wrap">
          <input id="word" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Elige dos letras vecinas" disabled />
          <span id="word-meter" class="word-meter" hidden>0/${settings.minLength}</span>
        </div>
        <button type="button" id="clear-sel" class="icon-btn" title="Cancelar selección (Esc)" aria-label="Cancelar selección" hidden>✕</button>
        <button type="submit" id="send-btn" disabled>Enviar</button>
      </form>
      <p id="message" role="status" data-tone="info"></p>
      <div id="result-slot"></div>
    </div>`

  const $ = (selector) => container.querySelector(selector)
  const svgEl = $('#board')
  const input = $('#word')
  const promptEl = $('#prompt')
  const meterEl = $('#word-meter')
  const clearBtn = $('#clear-sel')
  const sendBtn = $('#send-btn')
  const msgEl = $('#message')
  $('#rival-name').textContent = rivalName

  // Build static SVG geometry once so CSS transitions and animations work smoothly.
  const triMarkup = board.triangles.map((sides, i) => {
    const [cx, cy] = triangleCenter(sides)
    return `<g class="tri-group" data-tri="${i}">
      <polygon class="triangle" points="${trianglePoints(sides)}" />
      <path class="tri-crest" d="M${cx} ${cy - 7} L${cx + 2.2} ${cy - 2.2} L${cx + 7} ${cy} L${cx + 2.2} ${cy + 2.2} L${cx} ${cy + 7} L${cx - 2.2} ${cy + 2.2} L${cx - 7} ${cy} L${cx - 2.2} ${cy - 2.2} Z" />
    </g>`
  }).join('')

  const edgeMarkup = board.edges.map(([a, b], i) => {
    const [x1, y1] = point(a)
    const [x2, y2] = point(b)
    return `<g class="edge-group" data-edge="${i}">
      <line class="edge-hit" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />
      <line class="edge" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />
      <title></title>
    </g>`
  }).join('')

  const nodeMarkup = board.nodes.map((node, idx) => {
    const [x, y] = point(node)
    return `<g class="node color-${idx % 4}" data-node="${node}">
      <circle class="node-hit" cx="${x}" cy="${y}" r="45" />
      <circle class="node-ring" cx="${x}" cy="${y}" r="33" />
      <circle class="node-shadow" cx="${x}" cy="${y + 3.5}" r="26.5" />
      <circle class="node-face" cx="${x}" cy="${y}" r="26.5" />
      <path class="node-gloss" d="M${x - 15} ${y - 11} A 19 19 0 0 1 ${x + 15} ${y - 11}" />
      <text class="node-letter" x="${x}" y="${y}"></text>
      <g class="node-star" transform="translate(${x - 18}, ${y - 18})">
        <circle r="9" />
        <text y="0.5">★</text>
      </g>
      <g class="node-badge" transform="translate(${x + 18}, ${y - 18})">
        <circle r="9" />
        <text y="0.5"></text>
      </g>
    </g>`
  }).join('')

  svgEl.innerHTML = `
    <g class="layer-triangles">${triMarkup}</g>
    <g class="layer-edges">${edgeMarkup}</g>
    <g class="layer-guide">
      <g class="dir-arrow" visibility="hidden">
        <path class="chev c1" d="M-13 -4 L-8.5 0 L-13 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
        <path class="chev c2" d="M-2.2 -4 L2.3 0 L-2.2 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
        <path class="chev c3" d="M8.6 -4 L13.1 0 L8.6 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      </g>
    </g>
    <g class="layer-nodes">${nodeMarkup}</g>`

  const triEls = [...svgEl.querySelectorAll('.tri-group')]
  const edgeEls = [...svgEl.querySelectorAll('.edge-group')]
  const nodeEls = new Map([...svgEl.querySelectorAll('.node')].map((el) => [Number(el.dataset.node), el]))
  const dirArrow = svgEl.querySelector('.dir-arrow')

  let match, from, to
  let sending = false
  let lastGoldenActive = false
  let goldenAnnounced = false
  let prevTriangles = Array(board.triangles.length).fill(null)

  const playable = () => match && now() < match.deadline && !isFinished(match, now())
  const side = (owner) => (owner == null ? '' : owner === me ? 'yo' : 'bot')

  function message(text) {
    msgEl.textContent = text
    msgEl.dataset.tone = inferTone(text)
    msgEl.classList.remove('pop-msg')
    void msgEl.offsetWidth
    if (text) msgEl.classList.add('pop-msg')
  }

  function clearSelection() {
    from = to = undefined
    input.value = ''
  }

  function updateMeter() {
    if (to === undefined || !match) {
      meterEl.hidden = true
      return
    }
    const word = normalize(input.value)
    const len = word.length
    const startOk = word[0] === match.letters[from]
    const endOk = word.at(-1) === match.letters[to]
    const readyToSend = len >= settings.minLength && startOk && endOk
    meterEl.hidden = false
    meterEl.textContent = `${len}/${settings.minLength}`
    meterEl.classList.toggle('ok', readyToSend)
  }

  function renderPrompt() {
    if (!match || from === undefined) {
      promptEl.innerHTML = '<span class="prompt-hint">1. Toca una letra</span>'
      input.placeholder = 'Elige dos letras vecinas'
      return
    }
    const startL = match.letters[from]
    const goldenNow = isGoldenActive(match, now())
    const usesGolden = goldenNow && (from === match.goldenNode || to === match.goldenNode)
    const goldTag = usesGolden ? '<span class="gold-tag" title="Bonus Letra de Oro">+50 ★</span>' : ''
    if (to === undefined) {
      promptEl.innerHTML = `
        <span class="tile tile-from"></span>
        <span class="prompt-arrow">→</span>
        <span class="tile tile-empty" title="Elige una letra vecina">?</span>
        ${goldTag}`
      // Les lletres venen de qui ha creat la partida: mai dins d'innerHTML.
      promptEl.querySelector('.tile-from').textContent = startL
      input.placeholder = `Elige vecina de ${startL}`
      return
    }
    const endL = match.letters[to]
    promptEl.innerHTML = `
      <span class="tile tile-from"></span>
      <span class="prompt-arrow">→</span>
      <span class="tile tile-to"></span>
      ${goldTag}`
    promptEl.querySelector('.tile-from').textContent = startL
    promptEl.querySelector('.tile-to').textContent = endL
    input.placeholder = `${startL}···${endL} (mín. ${settings.minLength})`
  }

  function draw() {
    let myTriCount = 0
    let rivalTriCount = 0
    board.triangles.forEach((_, i) => {
      const owner = match.triangles[i]
      if (owner === me) myTriCount++
      else if (owner != null) rivalTriCount++

      const group = triEls[i]
      const poly = group.querySelector('.triangle')
      const ownerCls = side(owner)
      poly.className.baseVal = `triangle ${ownerCls}`
      group.classList.toggle('claimed', owner != null)
      group.classList.toggle('yo', owner === me)
      group.classList.toggle('bot', owner != null && owner !== me)

      if (prevTriangles[i] == null && owner != null) {
        group.classList.remove('just-claimed')
        void group.offsetWidth
        group.classList.add('just-claimed')
      }
      prevTriangles[i] = owner
    })

    const selected = to === undefined ? -1 : board.edgeBetween(from, to)
    const candidateNodes = new Set()

    board.edges.forEach(([a, b], i) => {
      const edgeData = match.edges[i]
      const ownerCls = side(edgeData?.owner)
      const isCandidate = from !== undefined && to === undefined && !edgeData && (a === from || b === from)
      if (isCandidate) candidateNodes.add(a === from ? b : a)

      const group = edgeEls[i]
      const line = group.querySelector('.edge')
      const title = group.querySelector('title')
      line.className.baseVal = `edge ${ownerCls}${i === selected ? ' selected' : ''}${isCandidate ? ' candidate' : ''}`
      title.textContent = edgeData
        ? `${edgeData.word} (${edgeData.owner === me ? 'Tú' : rivalName})`
        : ''
    })

    if (selected !== -1) {
      const [x1, y1] = point(from)
      const [x2, y2] = point(to)
      const mx = (x1 + x2) / 2
      const my = (y1 + y2) / 2
      const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI
      dirArrow.setAttribute('transform', `translate(${mx}, ${my}) rotate(${angle})`)
      dirArrow.setAttribute('visibility', 'visible')
    } else {
      dirArrow.setAttribute('visibility', 'hidden')
    }

    const goldenNow = isGoldenActive(match, now())
    lastGoldenActive = goldenNow
    for (const node of board.nodes) {
      const el = nodeEls.get(node)
      el.querySelector('.node-letter').textContent = match.letters[node]
      const isFrom = node === from
      const isTo = node === to
      const isCand = candidateNodes.has(node)
      const isDimmed = from !== undefined && to === undefined && !isFrom && !isCand
      const isGolden = goldenNow && node === match.goldenNode

      el.classList.toggle('from', isFrom)
      el.classList.toggle('to', isTo)
      el.classList.toggle('candidate', isCand)
      el.classList.toggle('dimmed', isDimmed)
      el.classList.toggle('golden', isGolden)
      el.querySelector('.node-badge text').textContent = isFrom ? '1' : isTo ? '2' : ''
    }

    let rival = 0
    for (const [id, points] of Object.entries(match.points)) if (id !== me) rival = points
    const mine = match.points[me]
    $('#my-points').textContent = solo ? `${match.edges.filter(Boolean).length}/${board.edges.length}` : mine
    $('#rival-points').textContent = rival
    $('#my-tris').textContent = `▲ ${myTriCount}`
    $('#rival-tris').textContent = `▲ ${rivalTriCount}`
    $('#hud-me').classList.toggle('leading', mine > rival)
    $('#hud-rival').classList.toggle('leading', rival > mine)

    const totalPts = mine + rival
    const myShare = totalPts === 0 ? 50 : Math.round((mine / totalPts) * 100)
    $('#bar-me').style.width = `${myShare}%`
    $('#bar-rival').style.width = `${100 - myShare}%`

    const freeTris = board.triangles.length - myTriCount - rivalTriCount
    $('#tris-left').textContent = freeTris === 1 ? '1 triángulo libre' : `${freeTris} triángulos libres`

    const isPlayable = playable()
    const ready = to !== undefined && isPlayable && !sending
    input.disabled = sendBtn.disabled = !ready
    clearBtn.hidden = from === undefined || !isPlayable || sending
    renderPrompt()
    updateMeter()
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

  clearBtn.addEventListener('click', () => {
    if (!playable() || sending) return
    clearSelection()
    draw()
  })

  input.addEventListener('input', updateMeter)

  // En el mòbil, el teclat tapa mitja pantalla i el navegador puja la pàgina per a ensenyar
  // el camp. Mentre s'escriu, el tauler s'encongix perquè càpia sencer damunt del teclat.
  if (matchMedia('(pointer: coarse)').matches) {
    const game = $('.game')
    const viewport = window.visualViewport
    let timer
    const fit = () => {
      game.style.setProperty('--visible-height', `${viewport.height}px`)
      clearTimeout(timer)
      // Després que el navegador haja fet el seu scroll.
      timer = setTimeout(() => {
        if (game.classList.contains('typing')) {
          window.scrollBy(0, $('.hud').getBoundingClientRect().top - viewport.offsetTop - 6)
        }
      }, 250)
    }
    input.addEventListener('focus', () => {
      game.classList.add('typing')
      viewport.addEventListener('resize', fit)
      fit()
    })
    input.addEventListener('blur', () => {
      game.classList.remove('typing')
      viewport.removeEventListener('resize', fit)
    })
  }
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && from !== undefined && !sending) {
      clearSelection()
      draw()
    }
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
      if (!match) return
      if (solo) {
        $('#clock').textContent = solo.clockText()
        return
      }
      const current = now()
      const ms = settings.minutes
        ? match.deadline - Math.max(current, match.startedAt)
        : Math.min(current, match.deadline) - match.startedAt
      const seconds = (settings.minutes ? Math.ceil : Math.floor)(Math.max(0, ms) / 1000)
      $('#clock').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
      const urgent = Boolean(settings.minutes) && seconds <= 15 && playable()
      $('#clock-wrap').classList.toggle('urgent', urgent)

      const goldenNow = isGoldenActive(match, current)
      if (goldenNow !== lastGoldenActive) {
        draw()
        if (goldenNow && !goldenAnnounced) {
          goldenAnnounced = true
          message('¡Letra de oro activa! Úsala para +50 pts extra')
        }
      }
    },
    // onAgain: si es passa, el pop-up té un botó per a jugar una altra partida.
    showResult(winner, { onAgain } = {}) {
      if (!match) return
      const myPoints = match.points[me] ?? 0
      let rivalPoints = 0
      for (const [id, pts] of Object.entries(match.points)) if (id !== me) rivalPoints = pts
      const myTris = match.triangles.filter((owner) => owner === me).length
      const rivalTris = match.triangles.filter((owner) => owner != null && owner !== me).length
      const myMoves = match.history.filter((m) => m.player === me)
      const best = myMoves.reduce((top, cur) => (!top || cur.points > top.points ? cur : top), null)

      const outcome = winner === me ? 'win' : winner === null ? 'draw' : 'lose'
      const diff = Math.abs(myPoints - rivalPoints)
      const title = outcome === 'win'
        ? '¡Has ganado!'
        : outcome === 'draw'
          ? '¡Empate perfecto!'
          : `Gana ${rivalName}`
      const sub = outcome === 'win'
        ? diff > 0 ? `Victoria por ${diff} puntos de ventaja` : '¡Has dominado el tablero!'
        : outcome === 'draw'
          ? 'Habéis clavado exactamente la misma puntuación'
          : `Te quedaste a ${diff} puntos. ¡La revancha es tuya!`

      const confetti = outcome === 'win'
        ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>`
        : ''

      const slot = $('#result-slot')
      slot.innerHTML = `
        <dialog class="result-dialog">
        <section class="result-banner ${outcome}" aria-live="polite">
          ${confetti}
          <div class="result-icon" aria-hidden="true">
            ${outcome === 'win'
              ? '<svg viewBox="0 0 36 36"><path d="M9 11h18v5a9 9 0 0 1-18 0v-5Z" fill="#ffe38a" stroke="#e09f1f" stroke-width="2.2"/><path d="M9 13H5.5a2.5 2.5 0 0 0 0 5H9M27 13h3.5a2.5 2.5 0 0 1 0 5H27M18 25v5M12 30h12" fill="none" stroke="#e09f1f" stroke-width="2.2" stroke-linecap="round"/></svg>'
              : outcome === 'draw'
                ? '<svg viewBox="0 0 36 36"><circle cx="13" cy="18" r="7" fill="#a5d8f3" stroke="#2f86ad" stroke-width="2"/><circle cx="23" cy="18" r="7" fill="#f9a8c9" fill-opacity=".85" stroke="#cf4f84" stroke-width="2"/></svg>'
                : '<svg viewBox="0 0 36 36"><path d="M18 6l4 8 8.5 1.2-6.2 6 1.5 8.5L18 25.5l-7.8 4.2 1.5-8.5-6.2-6L14 14l4-8Z" fill="#f9d2e3" stroke="#cf4f84" stroke-width="2" stroke-linejoin="round"/></svg>'}
          </div>
          <h2 class="result-title"></h2>
          <p class="result-sub"></p>
          <div class="result-stats">
            <div class="stat-box"><small>Marcador</small><b>${myPoints} – ${rivalPoints}</b></div>
            <div class="stat-box"><small>Triángulos</small><b>▲ ${myTris} – ${rivalTris}</b></div>
            <div class="stat-box"><small>Tus palabras</small><b>${myMoves.length}</b></div>
            ${best ? `<div class="stat-box best"><small>Mejor palabra</small><b>${best.word} (+${best.points})</b></div>` : ''}
          </div>
          <div class="actions result-actions">
            ${onAgain ? '<button type="button" id="result-again" class="btn-primary">Jugar otra vez</button>' : ''}
            <a class="btn ${onAgain ? 'ghost' : 'btn-primary'}" href="#/">Volver al inicio</a>
            <button type="button" id="result-close" class="ghost">Ver tablero</button>
          </div>
        </section>
        </dialog>`
      const dialog = slot.querySelector('dialog')
      slot.querySelector('#result-close').addEventListener('click', () => dialog.close())
      slot.querySelector('#result-again')?.addEventListener('click', onAgain)
      slot.querySelector('.result-title').textContent = title
      slot.querySelector('.result-sub').textContent = sub
      input.blur()
      dialog.showModal()
    },
  }
}
