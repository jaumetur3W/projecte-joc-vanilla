// Estat d'una partida i regles de qui guanya.
// El temps sempre arriba com a paràmetre (now, en ms) en lloc de llegir
// el rellotge ací: així els tests no han d'esperar 20 segons de veritat.
import { MODES } from './modes.js'
import { normalize, validateWord } from './words.js'
import { scoreWord } from './score.js'

export const GRACE_MS = 20_000

export function createMatch({ mode, bases, dictionary, players, startedAt }) {
  const config = MODES[mode]
  if (!config) throw new Error(`Mode desconegut: ${mode}`)
  if (bases.length !== config.bases) throw new Error(`El mode ${mode} necessita ${config.bases} base(s)`)
  if (players.length !== 2 || players[0] === players[1]) throw new Error('Calen 2 jugadors diferents')

  return {
    target: config.words,
    bases: bases.map(normalize),
    dictionary,
    deadline: startedAt + config.timeLimitMs,
    players: Object.fromEntries(players.map((id) => [id, { words: [], points: 0 }])),
    first: null, // id del primer que completa totes les paraules
    finished: false,
    winner: null, // id del guanyador; null amb finished = true és empat
  }
}

function end(match, winner) {
  match.finished = true
  match.winner = winner
}

// Es crida periòdicament: tanca la partida si s'ha acabat el temps.
export function tick(match, now) {
  if (match.finished || now < match.deadline) return
  if (match.first !== null) return end(match, match.first)

  const [a, b] = Object.keys(match.players)
  const pa = match.players[a]
  const pb = match.players[b]
  const diff = pa.words.length - pb.words.length || pa.points - pb.points
  end(match, diff > 0 ? a : diff < 0 ? b : null)
}

export function submitWord(match, playerId, text, now) {
  const player = match.players[playerId]
  if (!player) throw new Error(`Jugador desconegut: ${playerId}`)

  tick(match, now)
  if (match.finished) return { ok: false, reason: 'match-finished' }
  if (match.first === playerId) return { ok: false, reason: 'already-completed' }

  const word = normalize(text)
  const reason = validateWord(word, {
    bases: match.bases,
    dictionary: match.dictionary,
    used: player.words,
  })
  if (reason) return { ok: false, reason }

  const points = scoreWord(word, match.dictionary.get(word))
  player.words.push(word)
  player.points += points

  if (player.words.length === match.target) {
    if (match.first === null) {
      match.first = playerId
      match.deadline = now + GRACE_MS
    } else {
      // És el segon i ha arribat a temps: només guanya si té MÉS punts.
      const beats = player.points > match.players[match.first].points
      end(match, beats ? playerId : match.first)
    }
  }
  return { ok: true, word, points }
}
