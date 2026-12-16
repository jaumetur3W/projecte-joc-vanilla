// Partida contra el bot, tot en el navegador.
import { BOARDS, generateLetters } from '../game/board.js'
import { DEFAULTS, validateSettings } from '../game/settings.js'
import { createMatch, createMove, applyMove, isFinished, leader } from '../game/match.js'
import { chooseMove, BOT_LEVELS } from '../game/bot.js'
import { loadDictionary } from '../game/dictionary.js'
import pairs from '../game/pairs.json'
import { createView, ERRORS, formatMoveMessage } from './view.js'

const ME = 'yo'
const BOT = 'bot'

export function game(container, param) {
  // param: "medium.3.4.easy" = tamany, minuts, lletres mínimes, nivell del bot
  const [size, minutes, minLength, botLevel] = (param ?? '').split('.')
  const asked = { size, minutes: Number(minutes), minLength: Number(minLength) }
  const settings = validateSettings(asked) ? asked : DEFAULTS
  const level = Object.hasOwn(BOT_LEVELS, botLevel ?? '') ? botLevel : 'easy'
  const [minDelay, maxDelay] = BOT_LEVELS[level].delayMs
  let match, dictionary, view, clockTimer, botTimer
  let generation = 0 // per a ignorar càrregues que acaben després d'eixir o reiniciar

  function stopTimers() {
    clearInterval(clockTimer)
    clearTimeout(botTimer)
  }

  function finish() {
    stopTimers()
    view.update(match)
    const winner = leader(match)
    view.message(winner === ME ? '¡Has ganado!' : winner === BOT ? 'Gana el bot.' : 'Empate.')
    view.showResult(winner, { onAgain: start })
    container.querySelector('#again').hidden = false
    container.querySelector('#end-actions').hidden = false
  }

  function updateClock() {
    view.clock()
    if (isFinished(match, Date.now())) finish()
  }

  function scheduleBot() {
    botTimer = setTimeout(() => {
      const move = chooseMove(match, { player: BOT, dictionary, now: Date.now(), random: Math.random, level })
      if (move) {
        applyMove(match, move)
        view.message(move.golden
          ? `¡El bot cogió la Letra de oro! ${move.word} (+${move.points})`
          : `El bot ha puesto ${move.word} (+${move.points})`)
        view.update(match)
      }
      if (isFinished(match, Date.now())) finish()
      else scheduleBot()
    }, minDelay + Math.random() * (maxDelay - minDelay))
  }

  function submit({ from, to, text }) {
    const result = createMove(match, { player: ME, from, to, text, dictionary, now: Date.now() })
    if (!result.ok) {
      view.message(ERRORS[result.reason])
      return false
    }
    applyMove(match, result.move)
    view.message(formatMoveMessage(result.move))
    if (isFinished(match, Date.now())) finish()
    return true
  }

  async function start() {
    const mine = ++generation
    stopTimers()
    container.innerHTML = `
      <div id="stage"></div>
      <div id="end-actions" class="actions end-actions" hidden>
        <button id="again" hidden>Jugar otra vez</button>
        <a class="btn ghost" href="#/">Cambiar opciones</a>
      </div>`
    container.querySelector('#again').addEventListener('click', start)
    view = createView(container.querySelector('#stage'), {
      me: ME, rivalName: `Bot ${BOT_LEVELS[level].label}`, settings, now: () => Date.now(), onSubmit: submit,
    })
    view.message('Cargando diccionario...')
    const letters = generateLetters(BOARDS[settings.size], pairs, Math.random)
    try {
      const loaded = await loadDictionary(letters.filter(Boolean), (url) => fetch(url))
      if (mine !== generation) return
      dictionary = loaded
    } catch (error) {
      console.error(error)
      if (mine === generation) view.message('No se ha podido cargar el diccionario. Recarga la página.')
      return
    }
    match = createMatch({ letters, players: [ME, BOT], startedAt: Date.now(), settings })
    view.message('Pulsa dos letras vecinas.')
    view.update(match)
    updateClock()
    clockTimer = setInterval(updateClock, 250)
    scheduleBot()
  }

  start()
  return () => {
    generation++
    stopTimers()
  }
}
