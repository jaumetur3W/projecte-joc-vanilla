import { describe, it, expect } from 'vitest'
import { BOARDS, generateLetters } from '../../src/game/board.js'
import pairs from '../../src/game/pairs.json'

describe.each([
  ['small', 7, 12, 6],
  ['medium', 19, 42, 24],
  ['large', 37, 90, 54],
])('tauler %s', (size, nodes, edges, triangles) => {
  const board = BOARDS[size]

  it(`té ${nodes} lletres, ${edges} línies i ${triangles} triangles`, () => {
    expect([board.nodes.length, board.edges.length, board.triangles.length]).toEqual([nodes, edges, triangles])
  })

  it('totes les línies medeixen el mateix', () => {
    for (const [a, b] of board.edges) {
      const p = board.position(a), q = board.position(b)
      expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeCloseTo(1)
    }
  })

  it('cada triangle són tres línies que comparteixen tres nodes', () => {
    for (const sides of board.triangles) {
      expect(new Set(sides.flatMap((e) => board.edges[e])).size).toBe(3)
    }
  })

  it('posa lletra només dins del tauler i mai genera una línia impossible', () => {
    for (let n = 0; n < 40; n++) {
      const l = generateLetters(board, pairs, Math.random)
      expect(l).toHaveLength(board.cells)
      l.forEach((letter, i) => expect(letter !== null).toBe(board.nodes.includes(i)))
      for (const [a, b] of board.edges) {
        expect(l[a]).not.toBe(l[b])
        expect((pairs[l[a] + l[b]] ?? 0) + (pairs[l[b] + l[a]] ?? 0)).toBeGreaterThanOrEqual(50)
      }
    }
  })
})

describe('edgeBetween', () => {
  const board = BOARDS.medium
  it('no depén de l’ordre', () => {
    const [a, b] = board.edges[7]
    expect(board.edgeBetween(a, b)).toBe(7)
    expect(board.edgeBetween(b, a)).toBe(7)
  })
  it('torna -1 si no són veïns', () => {
    expect(board.edgeBetween(board.nodes[0], board.nodes.at(-1))).toBe(-1)
  })
})

it('generateLetters falla amb un missatge clar si no hi ha paraules', () => {
  expect(() => generateLetters(BOARDS.small, {}, () => 0, 5, 3)).toThrow(/tauler/)
})
