import { describe, it, expect } from 'vitest'
import { NODES, EDGES, TRIANGLES, edgeBetween, position, generateLetters } from '../../src/game/board.js'
import pairs from '../../src/game/pairs.json'

describe('geometria', () => {
  it('té 19 lletres, 42 línies i 24 triangles', () => {
    expect([NODES.length, EDGES.length, TRIANGLES.length]).toEqual([19, 42, 24])
  })

  it('totes les línies medeixen el mateix', () => {
    for (const [a, b] of EDGES) {
      const p = position(a), q = position(b)
      expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeCloseTo(1)
    }
  })

  it('cada triangle són tres línies que comparteixen tres nodes', () => {
    for (const sides of TRIANGLES) {
      expect(new Set(sides.flatMap((e) => EDGES[e])).size).toBe(3)
    }
  })

  it('edgeBetween no depén de l’ordre', () => {
    const [a, b] = EDGES[7]
    expect(edgeBetween(a, b)).toBe(7)
    expect(edgeBetween(b, a)).toBe(7)
  })

  it('edgeBetween torna -1 si no són veïns', () => {
    expect(edgeBetween(NODES[0], NODES.at(-1))).toBe(-1)
  })
})

describe('generateLetters', () => {
  it('posa lletra a les 19 caselles i null a les altres', () => {
    const letters = generateLetters(pairs, Math.random)
    expect(letters).toHaveLength(25)
    letters.forEach((l, i) => expect(l !== null).toBe(NODES.includes(i)))
  })

  it('mai genera una línia impossible', () => {
    for (let n = 0; n < 200; n++) {
      const l = generateLetters(pairs, Math.random)
      for (const [a, b] of EDGES) {
        expect((pairs[l[a] + l[b]] ?? 0) + (pairs[l[b] + l[a]] ?? 0)).toBeGreaterThanOrEqual(5)
      }
    }
  })

  it('falla amb un missatge clar si no hi ha paraules', () => {
    expect(() => generateLetters({}, () => 0, 5, 3)).toThrow(/tauler/)
  })
})
