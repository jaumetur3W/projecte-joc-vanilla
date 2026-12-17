// Les opcions d'una partida.
export const SIZES = {
  small: { label: 'Pequeño', radius: 1 },
  medium: { label: 'Mediano', radius: 2 },
  large: { label: 'Grande', radius: 3 },
}
export const MINUTES = [1, 3, 5, 0] // 0 = fins que s'òmpliga el tauler
export const MIN_LENGTHS = [3, 4, 5, 6, 7]
// Quants jugadors pot tindre una sala online.
export const PLAYER_COUNTS = [2, 3, 4]
// Límit de seguretat de les partides "fins que s'acabe", perquè cap dure per a sempre.
export const UNTIMED_MAX_MS = 30 * 60_000

export const DEFAULTS = { size: 'medium', minutes: 3, minLength: 4 }

export function validateSettings({ size, minutes, minLength }) {
  return Object.hasOwn(SIZES, size) && MINUTES.includes(minutes) &&
    MIN_LENGTHS.includes(minLength)
}

export function durationMs(minutes) {
  return minutes === 0 ? UNTIMED_MAX_MS : minutes * 60_000
}
