import { describe, it, expect } from 'vitest'
import { BOARDS } from '../../src/game/board.js'
import { DEFAULTS } from '../../src/game/settings.js'
import { buildMatch } from '../../src/game/online.js'

const { triangles, edges, nodes } = BOARDS.medium
const [a, b, c] = [...new Set(triangles[0].flatMap((e) => edges[e]))]
const letters = Array(25).fill(null)
for (const n of nodes) letters[n] = 'A'
const dictionary = new Map(['ALBA', 'ALDA', 'ALFA'].map((w) => [w, 0]))
const game = (moves) => ({
  letters, settings: DEFAULTS, players: [{ id: 'h' }, { id: 'g' }], startedAt: 0, moves,
})
const move = (player, from, to, word, at = 1000) => ({ player, from, to, word, at })

describe('buildMatch', () => {
  it('sense jugades, el tauler està buit', () => {
    expect(buildMatch(game([]), dictionary).points).toEqual({ h: 0, g: 0 })
  })
  it('aplica les jugades en ordre: el triangle és de qui el tanca', () => {
    const match = buildMatch(game([
      move('h', a, b, 'ALBA'), move('h', b, c, 'ALDA'), move('g', a, c, 'ALFA'),
    ]), dictionary)
    expect(match.points).toEqual({ h: 80, g: 140 })
    expect(match.triangles[0]).toBe('g')
  })
  it('ignora una jugada amb una paraula inventada', () => {
    const match = buildMatch(game([move('h', a, b, 'AXQA')]), dictionary)
    expect(match.edges.every((e) => e === null)).toBe(true)
  })
  it('ignora una jugada feta fora de temps', () => {
    expect(buildMatch(game([move('h', a, b, 'ALBA', 999_999)]), dictionary).points.h).toBe(0)
  })
  it('respecta els punts del servidor quan arriben a la jugada', () => {
    const match = buildMatch(game([{ ...move('h', a, b, 'ALBA'), points: 123 }]), dictionary)
    expect(match.points.h).toBe(123)
  })
})
