// Rivals simulats. Cada nivell canvia la velocitat i com tria la jugada:
//   - closes: si pot tancar un triangle, ho fa
//   - careful: evita deixar un triangle amb dos costats posats (que te'l regala)
//   - maxRarity: fins a quines paraules coneix
import { createMove } from './match.js'

export const BOT_LEVELS = {
  easy: { label: 'Fácil', delayMs: [9000, 14000], closes: false, careful: false, maxRarity: 0 },
  medium: { label: 'Medio', delayMs: [6000, 10000], closes: true, careful: false, maxRarity: 1 },
  hard: { label: 'Difícil', delayMs: [4000, 7000], closes: true, careful: true, maxRarity: 1 },
  expert: { label: 'Experto', delayMs: [2000, 4000], closes: true, careful: true, maxRarity: 2 },
}

function givesTriangle(match, edge) {
  return match.board.triangles.some((sides) =>
    sides.includes(edge) && sides.filter((s) => s !== edge && match.edges[s]).length === 1)
}

export function chooseMove(match, { player, dictionary, now, random, level }) {
  const { closes, careful, maxRarity } = BOT_LEVELS[level]
  const known = [...dictionary]
    .filter(([word, rarity]) => rarity <= maxRarity && word.length >= match.minLength)
    .map(([word]) => word)
  let moves = []
  for (const [a, b] of match.board.edges) {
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
  if (closes && most > 0) {
    moves = moves.filter((m) => m.triangles.length === most)
  } else if (careful) {
    const safe = moves.filter((m) => !givesTriangle(match, m.edge))
    if (safe.length > 0) moves = safe
  }
  return moves[Math.floor(random() * moves.length)]
}
