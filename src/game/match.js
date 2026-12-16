// Estat d'una partida i les seues regles.
// El temps sempre arriba com a paràmetre (now, en ms): així es pot testar.
//
// Una jugada es fa en dos passos:
//   1. createMove valida i calcula la jugada (no modifica res)
//   2. applyMove la guarda a l'estat
// En multijugador, el que viatjarà pel WebSocket és la jugada, no el tauler.
import { EDGES, TRIANGLES, edgeBetween } from './board.js'
import { normalize, validateWord } from './words.js'
import { scoreWord } from './score.js'
import { LEVELS } from './levels.js'

export const DURATION_MS = 180_000
export const TRIANGLE_POINTS = 100

export function createMatch({ letters, players, startedAt, level = 'easy' }) {
  if (players.length !== 2 || players[0] === players[1]) throw new Error('Calen 2 jugadors diferents')
  if (!(level in LEVELS)) throw new Error(`Nivell desconegut: ${level}`)
  return {
    letters,
    minLength: LEVELS[level].minLength,
    deadline: startedAt + DURATION_MS,
    edges: Array(EDGES.length).fill(null), // null o { owner, word }
    triangles: Array(TRIANGLES.length).fill(null), // null o id de qui l'ha tancat
    points: Object.fromEntries(players.map((id) => [id, 0])),
  }
}

export function isFinished(match, now) {
  return now >= match.deadline || match.triangles.every((owner) => owner !== null)
}

// Id del guanyador, o null si van empatats.
export function leader(match) {
  const [[a, pa], [b, pb]] = Object.entries(match.points)
  if (pa === pb) return null
  return pa > pb ? a : b
}

// from i to són nodes, en l'ordre en què s'han seleccionat.
export function createMove(match, { player, from, to, text, dictionary, now }) {
  if (!(player in match.points)) throw new Error(`Jugador desconegut: ${player}`)
  const fail = (reason) => ({ ok: false, reason })

  if (isFinished(match, now)) return fail('match-finished')
  const edge = edgeBetween(from, to)
  if (edge === -1) return fail('not-neighbours')
  if (match.edges[edge]) return fail('edge-taken')

  const word = normalize(text)
  const reason = validateWord(word, {
    start: match.letters[from],
    end: match.letters[to],
    dictionary,
    minLength: match.minLength,
    used: match.edges.filter(Boolean).map((e) => e.word),
  })
  if (reason) return fail(reason)

  // Els triangles que tenen esta aresta i les altres dos ja posades.
  const triangles = []
  TRIANGLES.forEach((sides, i) => {
    if (sides.includes(edge) && sides.every((s) => s === edge || match.edges[s])) triangles.push(i)
  })
  const points = scoreWord(word, dictionary.get(word)) + triangles.length * TRIANGLE_POINTS
  return { ok: true, move: { player, edge, word, triangles, points } }
}

export function applyMove(match, move) {
  if (match.edges[move.edge]) throw new Error(`L'aresta ${move.edge} ja està ocupada`)
  match.edges[move.edge] = { owner: move.player, word: move.word }
  for (const t of move.triangles) match.triangles[t] = move.player
  match.points[move.player] += move.points
}
