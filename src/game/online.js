// Reconstruïx una partida online a partir del que torna get_game():
// es comença amb el tauler buit i s'apliquen les jugades en ordre,
// amb les mateixes regles que la partida contra el bot.
import { createMatch, createMove, applyMove } from './match.js'

export function buildMatch(game, dictionary) {
  const match = createMatch({
    letters: game.letters,
    players: game.players.map((p) => p.id),
    startedAt: game.startedAt,
    settings: game.settings,
  })
  for (const { player, from, to, word, at } of game.moves) {
    const result = createMove(match, { player, from, to, text: word, dictionary, now: at })
    // Una jugada que no passa les regles (algú ha fet trampes cridant l'API) s'ignora.
    if (result.ok) applyMove(match, result.move)
  }
  return match
}
