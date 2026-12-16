import { describe, it, expect } from 'vitest'
import { normalize, validateWord } from '../../src/game/words.js'

describe('normalize', () => {
  it.each([
    ['cántico', 'CANTICO'],
    ['pingüino', 'PINGUINO'],
    ['  amor ', 'AMOR'],
    ['año', 'AÑO'],
    ['año', 'AÑO'],
  ])('%s -> %s', (input, expected) => expect(normalize(input)).toBe(expected))
})

describe('validateWord, de la A a la O', () => {
  const dictionary = new Map([['ABRAZO', 0], ['ALAS', 0]])
  const check = (word, used = []) => validateWord(word, { start: 'A', end: 'O', dictionary, used })

  it.each([
    ['ABRAZO', [], null],
    ['AÑO', [], 'too-short'],
    ['OJOS', [], 'wrong-start'],
    ['ALAS', [], 'wrong-end'],
    ['ASDFO', [], 'not-in-dictionary'],
    ['ABRAZO', ['ABRAZO'], 'already-used'],
  ])('%s -> %s', (word, used, expected) => expect(check(word, used)).toBe(expected))
})
