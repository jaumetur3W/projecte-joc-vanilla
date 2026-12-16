import { describe, it, expect } from 'vitest'
import { BOARDS } from '../../src/game/board.js'
import { DEFAULTS } from '../../src/game/settings.js'
import { createMatch } from '../../src/game/match.js'
import { chooseMove } from '../../src/game/bot.js'

const letters = Array(25).fill('A')
const dictionary = new Map(['ALBA', 'ALDA', 'ALFA', 'AMBA'].map((w) => [w, 0]))
const create = (settings = {}) =>
  createMatch({ letters, players: ['yo', 'bot'], startedAt: 0, settings: { ...DEFAULTS, ...settings } })
const choose = (match, level = 'medium', dict = dictionary) =>
  chooseMove(match, { player: 'bot', dictionary: dict, now: 0, random: () => 0, level })
const { triangles } = BOARDS.medium
const take = (match, edge) => {
  match.edges[edge] = { owner: 'yo', word: `W${edge}` }
}

describe('chooseMove', () => {
  it('tria una jugada vàlida', () => {
    expect(choose(create())).toMatchObject({ player: 'bot', word: 'ALBA' })
  })
  it.each(['medium', 'hard', 'expert'])('%s tanca un triangle si pot', (level) => {
    const match = create()
    const [a, b, c] = triangles[10]
    take(match, a)
    take(match, b)
    expect(choose(match, level).edge).toBe(c)
  })
  it('el fàcil no busca triangles', () => {
    const match = create()
    take(match, triangles[10][0])
    take(match, triangles[10][1])
    expect(choose(match, 'easy').triangles).toEqual([])
  })
  it('el difícil evita deixar un triangle amb dos costats', () => {
    const match = create()
    take(match, 0)
    const risky = new Set(triangles.filter((t) => t.includes(0)).flat())
    // Provem totes les tirades possibles del dau.
    const edgesFor = (level) => Array.from({ length: 200 }, (_, i) =>
      chooseMove(match, { player: 'bot', dictionary, now: 0, random: () => i / 200, level }).edge)
    expect(edgesFor('hard').some((e) => risky.has(e))).toBe(false)
    expect(edgesFor('medium').some((e) => risky.has(e))).toBe(true)
  })
  it('si totes les jugades són perilloses, juga igualment', () => {
    const match = create({ size: 'small' })
    // Tres radis alterns: cada triangle queda amb exactament un costat posat.
    const spokes = match.board.edges.flatMap(([x, y], e) => (x === 4 || y === 4 ? [e] : []))
    const center = (e) => match.board.edges[e].find((n) => n !== 4)
    const ring = [1, 2, 5, 7, 6, 3]
    spokes.sort((x, y) => ring.indexOf(center(x)) - ring.indexOf(center(y)))
    for (const e of [spokes[0], spokes[2], spokes[4]]) take(match, e)
    for (const sides of match.board.triangles) expect(sides.filter((e) => match.edges[e])).toHaveLength(1)
    expect(choose(match, 'hard')).not.toBeNull()
  })
  it.each([['easy', 1], ['medium', 2], ['hard', 2]])('%s no coneix paraules de raresa %i', (level, rarity) => {
    expect(choose(create(), level, new Map([['ALBA', rarity]]))).toBeNull()
  })
  it('l’expert sí que coneix les rares', () => {
    expect(choose(create(), 'expert', new Map([['ALBA', 2]]))).not.toBeNull()
  })
  it('respecta la longitud mínima', () => {
    expect(choose(create({ minLength: 5 }))).toBeNull()
  })
  it('torna null si totes les paraules estan gastades', () => {
    const match = create()
    match.edges[0] = { owner: 'yo', word: 'ALBA' }
    expect(choose(match, 'medium', new Map([['ALBA', 0]]))).toBeNull()
  })
})
