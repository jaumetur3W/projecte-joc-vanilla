// Mode speedrun: les mateixes regles que una partida, però amb una sola persona,
// tauler xicotet, sense lletra d'or i amb l'objectiu d'omplir-lo com més prompte millor.
import { createMatch, createMove } from './match.js'

export const ME = 'yo'
export const SETTINGS = { size: 'small', minutes: 0, minLength: 4 }

export function createRun(letters, startedAt) {
  const run = createMatch({ letters, players: [ME, '-'], startedAt, settings: SETTINGS })
  run.goldenAt = Infinity
  return run
}

export function createRunMove(run, { from, to, text, dictionary, now }) {
  return createMove(run, { player: ME, from, to, text, dictionary, now })
}

export function linesDone(run) {
  return run.edges.filter(Boolean).length
}

// 83456 -> "1:23.4". Es talla a les dècimes, com un cronòmetre.
export function formatTime(ms) {
  const tenths = Math.floor(Math.max(0, ms) / 100)
  const seconds = Math.floor(tenths / 10)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}.${tenths % 10}`
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

// "2026-12-14" (un dilluns) -> "14 dic – 20 dic"
export function weekLabel(monday) {
  const [year, month, day] = monday.split('-').map(Number)
  const label = (offset) => {
    const date = new Date(Date.UTC(year, month - 1, day + offset))
    return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`
  }
  return `${label(0)} – ${label(6)}`
}

export function shareText({ ms, position, url }) {
  const place = position ? ` y voy #${position} en el ranking semanal` : ''
  return `He completado el speedrun de TRIVOX en ${formatTime(ms)}${place}. ¿Me ganas? ${url}`
}
