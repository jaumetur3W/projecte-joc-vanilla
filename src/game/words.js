// Validació de paraules. No sap res de la pantalla ni del servidor.

// La paraula més curta que accepta el joc. Cada partida pot demanar-ne més (3 a 7).
export const MIN_LENGTH = 3

// "Cántico" -> "CANTICO". Lleva accents i dièresis, però conserva la Ñ.
export function normalize(text) {
  return text
    .trim()
    .normalize('NFC')
    .toUpperCase()
    .replace(/[ÁÀÄÉÈËÍÌÏÓÒÖÚÙÜ]/g, (c) => c.normalize('NFD')[0])
}

// Torna null si la paraula val, o el motiu pel qual no val.
// word ha d'estar ja normalitzada. dictionary: Map paraula -> raresa (0..3).
export function validateWord(word, { start, end, dictionary, used, minLength = MIN_LENGTH }) {
  if (word.length < minLength) return 'too-short'
  if (word[0] !== start) return 'wrong-start'
  if (word.at(-1) !== end) return 'wrong-end'
  if (!dictionary.has(word)) return 'not-in-dictionary'
  if (used.includes(word)) return 'already-used'
  return null
}
