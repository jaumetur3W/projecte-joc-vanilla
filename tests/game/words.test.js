import { describe, it, expect } from 'vitest'
import { normalize, countLetters, canForm, validateWord } from '../../src/game/words.js'

describe('normalize', () => {
  it.each([
    ['cántico', 'CANTICO'],
    ['pingüino', 'PINGUINO'],
    ['  amor ', 'AMOR'],
    ['año', 'AÑO'],
    ['año', 'AÑO'],
  ])('%s -> %s', (input, expected) => expect(normalize(input)).toBe(expected))
})

it('countLetters compta les repeticions', () => {
  expect(countLetters('ARMERO')).toEqual({ A: 1, R: 2, M: 1, E: 1, O: 1 })
})

describe('canForm', () => {
  it.each([
    ['PRECIO', 'CARPINTERO', true],
    ['CRIPTA', 'CARPINTERO', true],
    ['CARPA', 'CARPINTERO', false], // només hi ha una A
    ['MAR', 'CARPINTERO', false], // no hi ha M
    ['ANO', 'AÑO', false], // la Ñ no és una N
  ])('%s amb %s -> %s', (word, base, expected) => expect(canForm(word, base)).toBe(expected))
})

describe('validateWord', () => {
  const dictionary = new Map(['PATO', 'PINTA', 'PINTOR', 'CARPINTERO'].map((w) => [w, 0]))
  const check = (word, used = [], bases = ['CARPINTERO']) =>
    validateWord(word, { bases, dictionary, used })

  it('accepta una paraula correcta', () => expect(check('PATO')).toBeNull())
  it('rebutja les de menys de 4 lletres', () => expect(check('PAN')).toBe('too-short'))
  it('rebutja lletres que no estan', () => expect(check('MESA')).toBe('wrong-letters'))
  it('rebutja la mateixa base', () => expect(check('CARPINTERO')).toBe('is-base'))
  it('rebutja les que no estan al diccionari', () => expect(check('TRAP')).toBe('not-in-dictionary'))
  it('rebutja repetir paraula', () => expect(check('PATO', ['PATO'])).toBe('same-start'))
  it('rebutja el mateix començament', () => expect(check('PINTOR', ['PINTA'])).toBe('same-start'))
  it('amb dues bases suma les lletres', () => {
    expect(check('PATO', [], ['PA', 'TO'])).toBeNull()
  })
})
