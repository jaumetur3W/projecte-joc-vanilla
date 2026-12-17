// Selectors d'opcions de partida de la pàgina principal.
import { SIZES, MINUTES, MIN_LENGTHS, PLAYER_COUNTS } from '../game/settings.js'
import { BOARDS } from '../game/board.js'
import { BOT_LEVELS } from '../game/bot.js'

const ICONS = {
  size: '<svg viewBox="0 0 20 20" aria-hidden="true"><polygon points="10,2 17,6 17,14 10,18 3,14 3,6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  minutes: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 7v4l2.5 1.5M8 2h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  minLength: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 14L7 5l4 9M4.5 11h5M13 8h4m-4 3.5h4M13 15h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  players: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="7" cy="7.5" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="14" cy="8.5" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2.5 16c.4-3 2.2-4.5 4.5-4.5s4.1 1.5 4.5 4.5M12 12.2c.6-.3 1.2-.4 2-.4 2 0 3.3 1.3 3.6 3.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  room: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="9" width="12" height="8" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  bot: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="6" width="12" height="10" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="11" r="1.2" fill="currentColor"/><circle cx="12" cy="11" r="1.2" fill="currentColor"/><path d="M10 6V3.5M7 3.5h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
}

const group = (title, name, selected, choices, badge = '') => `
  <fieldset class="option">
    <legend>${ICONS[name] ?? ''}<span>${title}</span>${badge ? `<em class="legend-badge">${badge}</em>` : ''}</legend>
    <div class="choices">
      ${choices.map(([value, label, detail]) => `
        <label>
          <input type="radio" name="${name}" value="${value}" ${String(value) === String(selected) ? 'checked' : ''} />
          <b>${label}</b>${detail ? `<small>${detail}</small>` : ''}
        </label>`).join('')}
    </div>
  </fieldset>`

const botLevels = () => Object.entries(BOT_LEVELS).map(([id, { label }]) => [id, label])

// El selector del nivell del bot, per a les pàgines que no porten tot el formulari.
export const botLevelGroup = (selected) => group('Nivel de la IA', 'bot', selected, botLevels())

export const optionsForm = (s, botLevel) => `
  <form id="options">
    ${group('Tablero', 'size', s.size, Object.entries(SIZES).map(([id, { label }]) => [id, label, `${BOARDS[id].nodes.length} letras`]))}
    ${group('Modo', 'minutes', s.minutes, MINUTES.map((m) => (m ? [m, `${m} min`, 'contrarreloj'] : [m, '∞', 'sin tiempo'])))}
    ${group('Letras mínimas', 'minLength', s.minLength, MIN_LENGTHS.map((n) => [n, `${n}+`, 'letras']))}
    ${group('Jugadores', 'players', 2, PLAYER_COUNTS.map((n) => [n, n, 'jugadores']), 'Online')}
    ${group('Sala', 'room', 'public', [['public', 'Pública', 'sale en la lista'], ['private', 'Privada', 'solo con código']], 'Online')}
    ${group('Nivel del bot', 'bot', botLevel, botLevels(), 'Solo bot')}
  </form>`

export function readOptions(form) {
  const data = new FormData(form)
  return {
    settings: { size: data.get('size'), minutes: Number(data.get('minutes')), minLength: Number(data.get('minLength')) },
    botLevel: data.get('bot'),
    maxPlayers: Number(data.get('players')),
    isPrivate: data.get('room') === 'private',
  }
}

export const describeSettings = ({ size, minutes, minLength }) =>
  `${SIZES[size].label} · ${minutes ? `${minutes} min` : 'hasta terminar'} · mínimo ${minLength} letras`
