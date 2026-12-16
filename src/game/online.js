// Reconstruïx una partida online a partir del que torna get_game():
// es comença amb el tauler buit i s'apliquen les jugades en ordre,
// amb les mateixes regles que la partida contra el bot.
import { createMatch, createMove, applyMove } from './match.js'

function seededRandom(seed, letters) {
  let h = (Math.floor(seed) ^ 0x9e3779b9) >>> 0
  for (const ch of letters) {
    if (!ch) continue
    h = Math.imul(h ^ ch.codePointAt(0), 0x85ebca6b) >>> 0
  }
  return () => {
    h = (h + 0x6d2b79f5) >>> 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function buildMatch(game, dictionary) {
  const match = createMatch({
    letters: game.letters,
    players: game.players.map((p) => p.id),
    startedAt: game.startedAt,
    settings: game.settings,
    random: seededRandom(game.startedAt, game.letters),
  })
  for (const { player, from, to, word, at, points } of game.moves) {
    const result = createMove(match, { player, from, to, text: word, dictionary, now: at })
    // Una jugada que no passa les regles (algú ha fet trampes cridant l'API) s'ignora.
    if (result.ok) {
      if (points != null) result.move.points = points
      applyMove(match, result.move)
    }
  }
  return match
}
