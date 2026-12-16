// Validació de paraules. No sap res de la pantalla ni del servidor.

export const MIN_LENGTH = 4
export const SAME_START_LENGTH = 4

// "Cántico" -> "CANTICO". Lleva accents i dièresis, però conserva la Ñ.
export function normalize(text) {
  return text
    .trim()
    .normalize('NFC')
    .toUpperCase()
    .replace(/[ÁÀÄÉÈËÍÌÏÓÒÖÚÙÜ]/g, (c) => c.normalize('NFD')[0])
}

// { A: 2, M: 1, ... }
export function countLetters(word) {
  const counts = {}
  for (const letter of word) counts[letter] = (counts[letter] ?? 0) + 1
  return counts
}

// Es pot escriure `word` amb les lletres de `base`, respectant les repeticions?
export function canForm(word, base) {
  const available = countLetters(base)
  return Object.entries(countLetters(word)).every(
    ([letter, needed]) => needed <= (available[letter] ?? 0),
  )
}

// Torna null si la paraula val, o el motiu pel qual no val.
// bases: paraules base ja normalitzades (1 o 2)
// dictionary: Map de paraula normalitzada -> raresa (0..3)
// used: paraules que este jugador ja ha posat, normalitzades
export function validateWord(word, { bases, dictionary, used }) {
  if (word.length < MIN_LENGTH) return 'too-short'
  if (!canForm(word, bases.join(''))) return 'wrong-letters'
  if (bases.includes(word)) return 'is-base'
  if (!dictionary.has(word)) return 'not-in-dictionary'
  const start = word.slice(0, SAME_START_LENGTH)
  if (used.some((w) => w.slice(0, SAME_START_LENGTH) === start)) return 'same-start'
  return null
}
