import { describe, it, expect, beforeEach } from 'vitest'
import { BOARDS } from '../../src/game/board.js'
import { DEFAULTS } from '../../src/game/settings.js'
import { createMatch, createMove, applyMove, isFinished, isGoldenActive, leader, standings } from '../../src/game/match.js'
import { GOLDEN_BONUS } from '../../src/game/score.js'

const { edges: EDGES, triangles: TRIANGLES, nodes: NODES } = BOARDS.medium
// Un triangle qualsevol, amb A, O i S en els seus tres nodes.
const [n1, n2, n3] = [...new Set(TRIANGLES[0].flatMap((e) => EDGES[e]))]
const letters = Array(25).fill('X')
letters[n1] = 'A'
letters[n2] = 'O'
letters[n3] = 'S'
const dictionary = new Map([['ABRAZO', 0], ['OJOS', 0], ['ALAS', 0], ['AMIGO', 3]])
const create = (settings = {}, players = ['ana', 'biel']) =>
  createMatch({ letters, players, startedAt: 0, settings: { ...DEFAULTS, ...settings } })

let match
beforeEach(() => {
  match = create()
})
const move = (player, from, to, text, now = 1000) =>
  createMove(match, { player, from, to, text, dictionary, now })
const play = (...args) => {
  const result = move(...args)
  applyMove(match, result.move)
  return result.move
}

describe('createMatch', () => {
  it.each([[['ana']], [['ana', 'ana']], [['a', 'b', 'c', 'd', 'e']], [['a', 'b', 'a']]])('rebutja els jugadors %j', (players) => {
    expect(() => create({}, players)).toThrow(/jugadors/)
  })
  it.each([[['a', 'b']], [['a', 'b', 'c']], [['a', 'b', 'c', 'd']]])('accepta de 2 a 4 jugadors: %j', (players) => {
    expect(Object.keys(create({}, players).points)).toEqual(players)
  })
  it('rebutja opcions no vàlides', () => {
    expect(() => create({ size: 'x' })).toThrow(/Opcions/)
  })
  it('sense opcions usa les de per defecte', () => {
    expect(createMatch({ letters, players: ['a', 'b'], startedAt: 0 }).deadline).toBe(180_000)
  })
  it.each(['small', 'large'])('el tauler %s té les seues línies', (size) => {
    expect(create({ size }).edges).toHaveLength(BOARDS[size].edges.length)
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
    const before = structuredClone({ ...match, board: null })
    move('ana', n1, n2, 'abrazo')
    expect({ ...match, board: null }).toEqual(before)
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
  it.each([[4, true], [5, false], [7, false]])('amb mínim %i, OJOS -> %s', (minLength, ok) => {
    match = create({ minLength })
    expect(move('ana', n2, n3, 'ojos').ok).toBe(ok)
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
    expect(play('biel', n1, n3, 'alas')).toMatchObject({ triangles: [0], points: 140 })
    expect(match.triangles[0]).toBe('biel')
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
  it.each([[1, 60_000], [3, 180_000], [5, 300_000], [0, 1_800_000]])('mode %i min acaba als %i ms', (minutes, end) => {
    match = create({ minutes })
    expect(isFinished(match, end - 1)).toBe(false)
    expect(isFinished(match, end)).toBe(true)
  })
  it('no deixa jugar quan s’ha acabat el temps', () => {
    expect(move('ana', n1, n2, 'abrazo', 180_000).reason).toBe('match-finished')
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
  it.each([
    [[10, 40, 30], 'b'],
    [[10, 40, 40], null],
    [[50, 40, 40, 10], 'a'],
    [[0, 0, 0], null],
  ])('amb molts jugadors %j -> %s', (points, winner) => {
    match = create({}, ['a', 'b', 'c', 'd'].slice(0, points.length))
    Object.keys(match.points).forEach((id, i) => { match.points[id] = points[i] })
    expect(leader(match)).toBe(winner)
  })
})

describe('standings', () => {
  it('ordena de més a menys punts i compta els triangles de cadascú', () => {
    match = create({}, ['ana', 'biel', 'carla'])
    match.points = { ana: 10, biel: 120, carla: 60 }
    match.triangles[0] = 'biel'
    match.triangles[1] = 'biel'
    match.triangles[2] = 'carla'
    expect(standings(match)).toEqual([
      { id: 'biel', points: 120, triangles: 2, rank: 1 },
      { id: 'carla', points: 60, triangles: 1, rank: 2 },
      { id: 'ana', points: 10, triangles: 0, rank: 3 },
    ])
  })
  it('els empatats comparteixen lloc i el següent se salta', () => {
    match = create({}, ['a', 'b', 'c', 'd'])
    match.points = { a: 40, b: 70, c: 70, d: 10 }
    expect(standings(match).map((r) => [r.id, r.rank])).toEqual([['b', 1], ['c', 1], ['a', 3], ['d', 4]])
  })
})

describe('lletra d’or', () => {
  it('apareix en un node i moment aleatori cap al final del temps', () => {
    const timed = createMatch({ letters, players: ['ana', 'biel'], startedAt: 0, settings: DEFAULTS, random: () => 0 })
    expect(timed.goldenNode).toBe(NODES[0])
    expect(timed.goldenAt).toBe(117_000)

    const untimed = createMatch({
      letters, players: ['ana', 'biel'], startedAt: 0, settings: { ...DEFAULTS, minutes: 0 }, random: () => 0,
    })
    expect(untimed.goldenAt).toBe(45_000)
  })

  it('dona punts extra una sola vegada quan s’usa el node d’or actiu', () => {
    const goldIndex = NODES.indexOf(n1)
    const goldMatch = createMatch({
      letters, players: ['ana', 'biel'], startedAt: 0, settings: DEFAULTS, random: () => goldIndex / NODES.length,
    })
    expect(isGoldenActive(goldMatch, 1000)).toBe(false)
    expect(isGoldenActive(goldMatch, goldMatch.goldenAt)).toBe(true)

    const other = createMove(goldMatch, { player: 'biel', from: n2, to: n3, text: 'ojos', dictionary, now: goldMatch.goldenAt })
    expect(other.move.golden).toBe(false)

    const hit = createMove(goldMatch, { player: 'ana', from: n1, to: n2, text: 'abrazo', dictionary, now: goldMatch.goldenAt })
    expect(hit.move.golden).toBe(true)
    expect(hit.move.points).toBe(60 + GOLDEN_BONUS)
    applyMove(goldMatch, hit.move)

    expect(goldMatch.goldenUsed).toBe(true)
    expect(isGoldenActive(goldMatch, goldMatch.goldenAt + 1000)).toBe(false)

    const next = createMove(goldMatch, { player: 'biel', from: n1, to: n3, text: 'alas', dictionary, now: goldMatch.goldenAt + 1000 })
    expect(next.move.golden).toBe(false)
    expect(next.move.points).toBe(40)
  })

  it('també activa el bonus d’or quan el node d’or és el destí', () => {
    const goldIndex = NODES.indexOf(n2)
    const goldMatch = createMatch({
      letters, players: ['ana', 'biel'], startedAt: 0, settings: DEFAULTS, random: () => goldIndex / NODES.length,
    })
    const hit = createMove(goldMatch, { player: 'ana', from: n1, to: n2, text: 'abrazo', dictionary, now: goldMatch.goldenAt })
    expect(hit.move.golden).toBe(true)
    expect(hit.move.points).toBe(60 + GOLDEN_BONUS)
  })

  it('no s’activa si totes les arestes del node d’or ja estan ocupades', () => {
    const goldIndex = NODES.indexOf(n1)
    const goldMatch = createMatch({
      letters, players: ['ana', 'biel'], startedAt: 0, settings: DEFAULTS, random: () => goldIndex / NODES.length,
    })
    EDGES.forEach(([a, b], i) => {
      if (a === n1 || b === n1) goldMatch.edges[i] = { owner: 'ana', word: `W${i}` }
    })
    expect(isGoldenActive(goldMatch, goldMatch.goldenAt)).toBe(false)
  })
})
