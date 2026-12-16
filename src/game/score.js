export const POINTS_PER_LETTER = 10
// Índex = raresa: 0 molt comuna, 1 normal, 2 rara, 3 molt rara.
// El bonus màxim ha de ser menor que POINTS_PER_LETTER perquè mane la longitud.
export const RARITY_BONUS = [0, 3, 6, 9]

export function scoreWord(word, rarity) {
  return word.length * POINTS_PER_LETTER + RARITY_BONUS[rarity]
}
