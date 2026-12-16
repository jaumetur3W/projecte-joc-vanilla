import { describe, it, expect } from 'vitest'
import { TRIANGLES } from '../../src/game/board.js'
import { createMatch } from '../../src/game/match.js'
import { chooseMove } from '../../src/game/bot.js'

const letters = Array(25).fill('A')
const dictionary = new Map(['ALBA', 'ALDA', 'ALFA', 'AMBA'].map((w) => [w, 0]))
const create = () => createMatch({ letters, players: ['yo', 'bot'], startedAt: 0 })
const choose = (match, dict = dictionary) =>
  chooseMove(match, { player: 'bot', dictionary: dict, now: 0, random: () => 0 })

describe('chooseMove', () => {
  it('tria una jugada vàlida', () => {
    expect(choose(create())).toMatchObject({ player: 'bot', word: 'ALBA' })
  })
  it('si pot tancar un triangle, el tanca', () => {
    const match = create()
    const [a, b, c] = TRIANGLES[10]
    match.edges[a] = { owner: 'yo', word: 'X' }
    match.edges[b] = { owner: 'yo', word: 'Y' }
    const move = choose(match)
    expect(move.edge).toBe(c)
    expect(move.triangles).toContain(10)
  })
  it('no usa paraules rares', () => {
    expect(choose(create(), new Map([['ALBA', 2]]))).toBeNull()
  })
  it('respecta la longitud mínima del nivell', () => {
    const match = createMatch({ letters, players: ['yo', 'bot'], startedAt: 0, level: 'hard' })
    expect(choose(match)).toBeNull()
  })
  it('torna null si totes les paraules estan gastades', () => {
    const match = create()
    match.edges[0] = { owner: 'yo', word: 'ALBA' }
    expect(choose(match, new Map([['ALBA', 0]]))).toBeNull()
  })
})
