import { describe, it, expect } from 'vitest'
import { scoreWord, PALABREJA_RARITY, PALABREJA_BONUS } from '../../src/game/score.js'

describe('scoreWord', () => {
  it.each([
    ['PRECIO', 0, 60],
    ['PINTOR', 1, 63],
    ['CRIPTA', 2, 66],
    ['PRETOR', 3, 69],
  ])('%s amb raresa %i val %i', (word, rarity, points) => {
    expect(scoreWord(word, rarity)).toBe(points)
  })

  it('ARMERO comuna val més que RAMO molt rara', () => {
    expect(scoreWord('ARMERO', 0)).toBeGreaterThan(scoreWord('RAMO', 3))
  })

  it('una paraula més llarga sempre val més, siga com siga de rara', () => {
    for (let length = 4; length < 25; length++) {
      expect(scoreWord('A'.repeat(length + 1), 0)).toBeGreaterThan(scoreWord('A'.repeat(length), 3))
    }
  })

  it('amb les mateixes lletres, val més la més rara', () => {
    expect(scoreWord('RAMO', 2)).toBeGreaterThan(scoreWord('AMOR', 0))
  })

  it('les palabrejas raras donen una puntuació aleatòria dins del rang', () => {
    const [min, max] = PALABREJA_BONUS
    expect(scoreWord('ZASCANDIL', PALABREJA_RARITY, () => 0)).toBe(90 + min)
    expect(scoreWord('ZASCANDIL', PALABREJA_RARITY, () => 0.9999)).toBe(90 + max)
  })
})
