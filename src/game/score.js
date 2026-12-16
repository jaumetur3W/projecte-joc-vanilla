export const POINTS_PER_LETTER = 10
// Índex = raresa: 0 molt comuna, 1 normal, 2 rara, 3 molt rara, 4 palabreja rara.
// El bonus màxim de raresa normal ha de ser menor que POINTS_PER_LETTER perquè mane la longitud.
export const RARITY_BONUS = [0, 3, 6, 9]
export const PALABREJA_RARITY = 4
export const PALABREJA_BONUS = [15, 65]
export const GOLDEN_BONUS = 50

export function scoreWord(word, rarity, random = Math.random) {
  const base = word.length * POINTS_PER_LETTER
  if (rarity === PALABREJA_RARITY) {
    const [min, max] = PALABREJA_BONUS
    return base + min + Math.floor(random() * (max - min + 1))
  }
  return base + RARITY_BONUS[rarity]
}
