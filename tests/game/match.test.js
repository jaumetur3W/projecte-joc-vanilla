import { describe, it, expect, beforeEach } from 'vitest'
import { TRIANGLES, EDGES, NODES } from '../../src/game/board.js'
import { createMatch, createMove, applyMove, isFinished, leader } from '../../src/game/match.js'

// Un triangle qualsevol, amb A, O i S en els seus tres nodes.
const [n1, n2, n3] = [...new Set(TRIANGLES[0].flatMap((e) => EDGES[e]))]
const letters = Array(25).fill('X')
letters[n1] = 'A'
letters[n2] = 'O'
letters[n3] = 'S'
const dictionary = new Map([['ABRAZO', 0], ['OJOS', 0], ['ALAS', 0], ['AMIGO', 3]])

let match
beforeEach(() => {
  match = createMatch({ letters, players: ['ana', 'biel'], startedAt: 0 })
})
const move = (player, from, to, text, now = 1000) =>
  createMove(match, { player, from, to, text, dictionary, now })
const play = (...args) => {
  const result = move(...args)
  applyMove(match, result.move)
  return result.move
}

describe('createMatch', () => {
  it.each([[['ana']], [['ana', 'ana']]])('rebutja els jugadors %j', (players) => {
    expect(() => createMatch({ letters, players, startedAt: 0 })).toThrow(/jugadors/)
  })
})

describe('nivells', () => {
  it.each([['easy', true], ['medium', true], ['hard', true]])('%s accepta ABRAZO', (level, ok) => {
    match = createMatch({ letters, players: ['ana', 'biel'], startedAt: 0, level })
    expect(move('ana', n1, n2, 'abrazo').ok).toBe(ok)
  })
  it.each(['medium', 'hard'])('%s rebutja una paraula de 4 lletres', (level) => {
    match = createMatch({ letters, players: ['ana', 'biel'], startedAt: 0, level })
    expect(move('ana', n2, n3, 'ojos').reason).toBe('too-short')
  })
  it('rebutja un nivell que no existix', () => {
    expect(() => createMatch({ letters, players: ['ana', 'biel'], startedAt: 0, level: 'x' })).toThrow(/Nivell/)
  })
})

describe('createMove', () => {
  it('calcula els punts de la paraula', () => {
    expect(move('ana', n1, n2, 'abrazo')).toMatchObject({ ok: true, move: { points: 60, triangles: [] } })
  })
  it('suma el bonus de raresa', () => {
    expect(move('ana', n1, n2, 'amigo').move.points).toBe(59)
  })
  it('no modifica la partida', () => {
    const before = structuredClone(match)
    move('ana', n1, n2, 'abrazo')
    expect(match).toEqual(before)
  })
  it('importa l’ordre en què selecciones les lletres', () => {
    expect(move('ana', n2, n1, 'abrazo').reason).toBe('wrong-start')
  })
  it('només deixa unir veïns', () => {
    expect(move('ana', NODES[0], NODES.at(-1), 'abrazo').reason).toBe('not-neighbours')
  })
  it('no deixa agafar una línia ocupada', () => {
    play('ana', n1, n2, 'abrazo')
    expect(move('biel', n1, n2, 'amigo').reason).toBe('edge-taken')
  })
  it('no deixa repetir una paraula, ni la del rival', () => {
    play('ana', n1, n2, 'abrazo')
    match.letters = [...letters]
    match.letters[n3] = 'O'
    expect(move('biel', n1, n3, 'abrazo').reason).toBe('already-used')
  })
  it('no deixa jugar quan s’ha acabat el temps', () => {
    expect(move('ana', n1, n2, 'abrazo', 180_000).reason).toBe('match-finished')
  })
  it('rebutja un jugador que no és de la partida', () => {
    expect(() => move('carles', n1, n2, 'abrazo')).toThrow(/desconegut/)
  })
})

describe('triangles', () => {
  it('amb dos línies encara no és de ningú', () => {
    play('ana', n1, n2, 'abrazo')
    play('ana', n2, n3, 'ojos')
    expect(match.triangles.every((t) => t === null)).toBe(true)
  })
  it('se’l queda qui el tanca, encara que les altres dos siguen del rival', () => {
    play('ana', n1, n2, 'abrazo')
    play('ana', n2, n3, 'ojos')
    const closing = play('biel', n1, n3, 'alas')
    expect(closing).toMatchObject({ triangles: [0], points: 140 })
    expect(match.triangles[0]).toBe('biel')
    expect(match.points.biel).toBe(140)
  })
  it('una línia pot tancar dos triangles a la vegada', () => {
    const shared = EDGES.findIndex((_, e) => TRIANGLES.filter((t) => t.includes(e)).length === 2)
    for (const t of TRIANGLES.filter((t) => t.includes(shared))) {
      for (const e of t) if (e !== shared) match.edges[e] = { owner: 'ana', word: `W${e}` }
    }
    const [a, b] = EDGES[shared]
    match.letters = Array(25).fill('A')
    const result = createMove(match, {
      player: 'ana', from: a, to: b, text: 'alda', dictionary: new Map([['ALDA', 0]]), now: 0,
    })
    expect(result.move.triangles).toHaveLength(2)
    expect(result.move.points).toBe(240)
  })
})

describe('applyMove', () => {
  it('guarda línia, amo, paraula i punts', () => {
    const m = play('ana', n1, n2, 'abrazo')
    expect(match.edges[m.edge]).toEqual({ owner: 'ana', word: 'ABRAZO' })
    expect(match.points.ana).toBe(60)
  })
  it('rebutja una jugada remota sobre una línia ocupada', () => {
    const m = play('ana', n1, n2, 'abrazo')
    expect(() => applyMove(match, m)).toThrow(/ocupada/)
  })
})

describe('final i guanyador', () => {
  it('no ha acabat abans dels 3 minuts', () => {
    expect(isFinished(match, 179_999)).toBe(false)
  })
  it('acaba als 3 minuts', () => {
    expect(isFinished(match, 180_000)).toBe(true)
  })
  it('acaba abans si es tanquen tots els triangles', () => {
    match.triangles.fill('ana')
    expect(isFinished(match, 0)).toBe(true)
  })
  it.each([
    [100, 50, 'ana'],
    [50, 100, 'biel'],
    [70, 70, null],
  ])('%i a %i -> %s', (ana, biel, winner) => {
    match.points = { ana, biel }
    expect(leader(match)).toBe(winner)
  })
})
