// Rival simulat per a jugar sense servidor. Tria una jugada vàlida:
// si pot tancar un triangle ho fa, i si no, agafa una línia lliure a l'atzar.
import { EDGES } from './board.js'
import { createMove } from './match.js'

export function chooseMove(match, { player, dictionary, now, random }) {
  // Només paraules conegudes (raresa 0 o 1), que si no és injust.
  const known = [...dictionary].filter(([word, rarity]) => rarity < 2 && word.length >= match.minLength).map(([word]) => word)
  const moves = []
  for (const [a, b] of EDGES) {
    for (const [from, to] of [[a, b], [b, a]]) {
      const fits = known.filter((w) => w[0] === match.letters[from] && w.at(-1) === match.letters[to])
      if (fits.length === 0) continue
      const text = fits[Math.floor(random() * fits.length)]
      const result = createMove(match, { player, from, to, text, dictionary, now })
      if (result.ok) moves.push(result.move)
    }
  }
  if (moves.length === 0) return null
  const most = Math.max(...moves.map((m) => m.triangles.length))
  const best = moves.filter((m) => m.triangles.length === most)
  return best[Math.floor(random() * best.length)]
}
