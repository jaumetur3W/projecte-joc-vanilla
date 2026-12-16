// Selectors d'opcions de partida de la pàgina principal.
import { SIZES, MINUTES, MIN_LENGTHS } from '../game/settings.js'
import { BOARDS } from '../game/board.js'
import { BOT_LEVELS } from '../game/bot.js'

const group = (title, name, selected, choices) => `
  <fieldset class="option">
    <legend>${title}</legend>
    <div class="choices">
      ${choices.map(([value, label, detail]) => `
        <label>
          <input type="radio" name="${name}" value="${value}" ${String(value) === String(selected) ? 'checked' : ''} />
          <b>${label}</b>${detail ? `<small>${detail}</small>` : ''}
        </label>`).join('')}
    </div>
  </fieldset>`

export const optionsForm = (s, botLevel) => `
  <form id="options">
    ${group('Tablero', 'size', s.size, Object.entries(SIZES).map(([id, { label }]) => [id, label, `${BOARDS[id].nodes.length} letras`]))}
    ${group('Modo', 'minutes', s.minutes, MINUTES.map((m) => (m ? [m, `${m} min`, 'contrarreloj'] : [m, '∞', 'hasta terminar'])))}
    ${group('Letras mínimas', 'minLength', s.minLength, MIN_LENGTHS.map((n) => [n, n]))}
    ${group('Nivel del bot', 'bot', botLevel, Object.entries(BOT_LEVELS).map(([id, { label }]) => [id, label]))}
  </form>`

export function readOptions(form) {
  const data = new FormData(form)
  return {
    settings: { size: data.get('size'), minutes: Number(data.get('minutes')), minLength: Number(data.get('minLength')) },
    botLevel: data.get('bot'),
  }
}

export const describeSettings = ({ size, minutes, minLength }) =>
  `${SIZES[size].label} · ${minutes ? `${minutes} min` : 'hasta terminar'} · mínimo ${minLength} letras`
