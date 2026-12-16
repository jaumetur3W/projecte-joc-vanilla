import { describe, it, expect } from 'vitest'
import { createMatch, submitWord, tick } from '../../src/game/match.js'

// Raresa 0 i 3 per a poder controlar qui té més punts amb la mateixa longitud.
const dictionary = new Map([
  ['PATO', 0], ['CINE', 0], ['TRIO', 0],
  ['RETO', 3], ['NOTA', 3], ['PENA', 3],
])
const create = (overrides = {}) =>
  createMatch({
    mode: 'fast', bases: ['carpintero'], dictionary,
    players: ['ana', 'biel'], startedAt: 0, ...overrides,
  })
const play = (match, player, words, now) => words.forEach((w) => submitWord(match, player, w, now))
const COMMON = ['pato', 'cine', 'trio'] // 120 punts
const RARE = ['reto', 'nota', 'pena'] // 147 punts

describe('createMatch', () => {
  it('rebutja un mode desconegut', () => expect(() => create({ mode: 'x' })).toThrow(/Mode/))
  it('rebutja un nombre de bases incorrecte', () => expect(() => create({ bases: [] })).toThrow(/base/))
  it('rebutja un sol jugador', () => expect(() => create({ players: ['ana'] })).toThrow(/jugadors/))
  it('rebutja jugadors repetits', () => expect(() => create({ players: ['a', 'a'] })).toThrow(/jugadors/))
})

describe('submitWord', () => {
  it('suma la paraula i els punts', () => {
    const m = create()
    expect(submitWord(m, 'ana', 'reto', 1000)).toEqual({ ok: true, word: 'RETO', points: 49 })
    expect(m.players.ana).toEqual({ words: ['RETO'], points: 49 })
  })

  it('una paraula invàlida no canvia res', () => {
    const m = create()
    expect(submitWord(m, 'ana', 'mesa', 1000)).toEqual({ ok: false, reason: 'wrong-letters' })
    expect(m.players.ana.words).toEqual([])
  })

  it('els dos poden usar la mateixa paraula', () => {
    const m = create()
    submitWord(m, 'ana', 'pato', 1000)
    expect(submitWord(m, 'biel', 'pato', 1000).ok).toBe(true)
  })

  it('rebutja un jugador que no és de la partida', () => {
    expect(() => submitWord(create(), 'carles', 'pato', 0)).toThrow(/desconegut/)
  })

  it('el primer no pot afegir més paraules després d’acabar', () => {
    const m = create()
    play(m, 'ana', COMMON, 1000)
    expect(submitWord(m, 'ana', 'reto', 2000).reason).toBe('already-completed')
  })

  it('no accepta paraules amb la partida acabada', () => {
    const m = create()
    expect(submitWord(m, 'ana', 'pato', 90_000).reason).toBe('match-finished')
  })
})

describe('qui guanya', () => {
  it('quan acaba el primer comencen els 20 s', () => {
    const m = create()
    play(m, 'ana', COMMON, 30_000)
    expect(m.first).toBe('ana')
    expect(m.deadline).toBe(50_000)
    expect(m.finished).toBe(false)
  })

  it('els 20 s són sencers encara que quede poc de temps límit', () => {
    const m = create()
    play(m, 'ana', COMMON, 85_000)
    expect(m.deadline).toBe(105_000)
  })

  it('el segon guanya si arriba a temps amb més punts', () => {
    const m = create()
    play(m, 'ana', COMMON, 10_000)
    play(m, 'biel', RARE, 29_999)
    expect(m).toMatchObject({ finished: true, winner: 'biel' })
  })

  it('el primer guanya si el segon arriba amb menys punts', () => {
    const m = create()
    play(m, 'ana', RARE, 10_000)
    play(m, 'biel', COMMON, 15_000)
    expect(m).toMatchObject({ finished: true, winner: 'ana' })
  })

  it('el primer guanya si empaten a punts', () => {
    const m = create()
    play(m, 'ana', COMMON, 10_000)
    play(m, 'biel', COMMON, 15_000)
    expect(m).toMatchObject({ finished: true, winner: 'ana' })
  })

  it('als 20 s justos sona el final i guanya el primer', () => {
    const m = create()
    play(m, 'ana', COMMON, 10_000)
    play(m, 'biel', RARE, 30_000)
    expect(m).toMatchObject({ finished: true, winner: 'ana' })
    expect(m.players.biel.words).toEqual([])
  })
})

describe('tick: no acaba cap', () => {
  it('abans del límit no fa res', () => {
    const m = create()
    tick(m, 89_999)
    expect(m.finished).toBe(false)
  })

  it('guanya qui té més paraules', () => {
    const m = create()
    play(m, 'ana', ['reto'], 1000)
    play(m, 'biel', ['pato', 'cine'], 1000)
    tick(m, 90_000)
    expect(m.winner).toBe('biel')
  })

  it('amb les mateixes paraules, guanya qui té més punts', () => {
    const m = create()
    play(m, 'ana', ['reto'], 1000)
    play(m, 'biel', ['pato'], 1000)
    tick(m, 90_000)
    expect(m.winner).toBe('ana')
  })

  it('si tot és igual, empat', () => {
    const m = create()
    tick(m, 90_000)
    expect(m).toMatchObject({ finished: true, winner: null })
  })

  it('una partida acabada no torna a canviar', () => {
    const m = create()
    tick(m, 90_000)
    m.players.ana.points = 999
    tick(m, 100_000)
    expect(m.winner).toBeNull()
  })
})
