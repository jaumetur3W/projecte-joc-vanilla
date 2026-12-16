import { describe, it, expect } from 'vitest'
import { BOARDS } from '../../src/game/board.js'
import { applyMove, isFinished, isGoldenActive } from '../../src/game/match.js'
import {
  createRun, createRunMove, linesDone, formatTime, weekLabel, shareText,
} from '../../src/game/speedrun.js'

const letters = [null, 'A', 'B', 'C', 'D', 'E', 'F', 'G', null]
const wordFor = ([a, b]) => `${letters[a]}XX${letters[b]}`
const dictionary = new Map(BOARDS.small.edges.map((e) => [wordFor(e), 0]))
const play = (run, [from, to], now = 2000) =>
  createRunMove(run, { from, to, text: wordFor([from, to]), dictionary, now })

describe('createRun', () => {
  it('comença buit, en el tauler xicotet', () => {
    const run = createRun(letters, 1000)
    expect(run.edges).toEqual(Array(12).fill(null))
    expect(linesDone(run)).toBe(0)
  })
  it('no té mai lletra d’or', () => {
    expect(isGoldenActive(createRun(letters, 1000), 1000 + 29 * 60_000)).toBe(false)
  })
})

describe('jugades', () => {
  it('compta les línies', () => {
    const run = createRun(letters, 1000)
    applyMove(run, play(run, BOARDS.small.edges[0]).move)
    expect(linesDone(run)).toBe(1)
  })
  it('s’acaba en dibuixar les 12, i no abans', () => {
    const run = createRun(letters, 1000)
    BOARDS.small.edges.forEach((edge, i) => {
      expect(isFinished(run, 2000), `abans de la línia ${i + 1}`).toBe(false)
      applyMove(run, play(run, edge).move)
    })
    expect(isFinished(run, 2000)).toBe(true)
  })
  it('aplica les regles normals', () => {
    const run = createRun(letters, 1000)
    const [from, to] = BOARDS.small.edges[0]
    expect(createRunMove(run, { from, to, text: 'ZZZZ', dictionary, now: 2000 }))
      .toEqual({ ok: false, reason: 'wrong-start' })
  })
})

describe('formatTime', () => {
  it.each([
    [0, '0:00.0'], [-50, '0:00.0'], [999, '0:00.9'], [9_050, '0:09.0'],
    [83_456, '1:23.4'], [600_000, '10:00.0'],
  ])('%i -> %s', (ms, text) => expect(formatTime(ms)).toBe(text))
})

describe('weekLabel', () => {
  it.each([
    ['2026-12-14', '14 dic – 20 dic'],
    ['2026-11-30', '30 nov – 6 dic'],
    ['2026-12-28', '28 dic – 3 ene'],
  ])('%s -> %s', (monday, text) => expect(weekLabel(monday)).toBe(text))
})

describe('shareText', () => {
  it('amb posició', () => {
    expect(shareText({ ms: 83_456, position: 3, url: 'https://x' }))
      .toBe('He completado el speedrun de TRIVOX en 1:23.4 y voy #3 en el ranking semanal. ¿Me ganas? https://x')
  })
  it('sense posició', () => {
    expect(shareText({ ms: 83_456, url: 'https://x' }))
      .toBe('He completado el speedrun de TRIVOX en 1:23.4. ¿Me ganas? https://x')
  })
})
