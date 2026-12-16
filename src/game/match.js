// Estat d'una partida i les seues regles.
// El temps sempre arriba com a paràmetre (now, en ms): així es pot testar.
//
// Una jugada es fa en dos passos:
//   1. createMove valida i calcula la jugada (no modifica res)
//   2. applyMove la guarda a l'estat
import { BOARDS } from './board.js'
import { DEFAULTS, durationMs, validateSettings } from './settings.js'
import { normalize, validateWord } from './words.js'
import { GOLDEN_BONUS, scoreWord } from './score.js'

export const TRIANGLE_POINTS = 100

export function createMatch({ letters, players, startedAt, settings = DEFAULTS, random = Math.random }) {
  if (players.length !== 2 || players[0] === players[1]) {
    throw new Error('Calen 2 jugadors diferents')
  }
  if (!validateSettings(settings)) throw new Error('Opcions de partida no vàlides')
  const board = BOARDS[settings.size]
  const duration = durationMs(settings.minutes)
  const goldenNode = board.nodes[Math.floor(random() * board.nodes.length)]
  const goldenAt = settings.minutes > 0
    ? startedAt + Math.round(duration * (0.65 + random() * 0.2))
    : startedAt + Math.round(45_000 + random() * 45_000)
  return {
    letters,
    board,
    minLength: settings.minLength,
    startedAt,
    deadline: startedAt + duration,
    goldenNode,
    goldenAt,
    goldenUsed: false,
    history: [],
    edges: Array(board.edges.length).fill(null), // null o { owner, word }
    triangles: Array(board.triangles.length).fill(null), // null o id de qui l'ha tancat
    points: Object.fromEntries(players.map((id) => [id, 0])),
  }
}

export function isFinished(match, now) {
  return now >= match.deadline || match.triangles.every((owner) => owner !== null)
}

export function isGoldenActive(match, now) {
  if (match.goldenUsed || now < match.goldenAt || isFinished(match, now)) return false
  return match.board.edges.some(([a, b], i) =>
    !match.edges[i] && (a === match.goldenNode || b === match.goldenNode))
}

// Id de qui va guanyant, o null si van empatats.
export function leader(match) {
  const [[a, pa], [b, pb]] = Object.entries(match.points)
  if (pa === pb) return null
  return pa > pb ? a : b
}

// from i to són nodes, en l'ordre en què s'han seleccionat.
export function createMove(match, { player, from, to, text, dictionary, now, random = Math.random }) {
  if (!Object.hasOwn(match.points, player)) throw new Error(`Jugador desconegut: ${player}`)
  const fail = (reason) => ({ ok: false, reason })

  if (isFinished(match, now)) return fail('match-finished')
  const edge = match.board.edgeBetween(from, to)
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
  match.board.triangles.forEach((sides, i) => {
    if (sides.includes(edge) && sides.every((s) => s === edge || match.edges[s])) triangles.push(i)
  })
  const rarity = dictionary.get(word)
  const golden = isGoldenActive(match, now) && (from === match.goldenNode || to === match.goldenNode)
  const wordPoints = scoreWord(word, rarity, random)
  const points = wordPoints + triangles.length * TRIANGLE_POINTS + (golden ? GOLDEN_BONUS : 0)
  return { ok: true, move: { player, edge, word, rarity, golden, triangles, points } }
}

export function applyMove(match, move) {
  if (match.edges[move.edge]) throw new Error(`L'aresta ${move.edge} ja està ocupada`)
  match.edges[move.edge] = { owner: move.player, word: move.word }
  if (move.golden) match.goldenUsed = true
  match.history.push({
    player: move.player,
    word: move.word,
    points: move.points,
    rarity: move.rarity,
    golden: Boolean(move.golden),
  })
  for (const t of move.triangles) match.triangles[t] = move.player
  match.points[move.player] += move.points
}
