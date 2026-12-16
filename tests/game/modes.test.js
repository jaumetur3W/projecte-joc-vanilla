import { it, expect } from 'vitest'
import { MODES } from '../../src/game/modes.js'

it.each([
  ['flash', 1, 1, 45],
  ['fast', 3, 1, 90],
  ['normal', 5, 1, 150],
  ['long', 7, 2, 210],
  ['marathon', 10, 2, 300],
])('%s: %i paraules, %i base(s), %i s', (mode, words, bases, seconds) => {
  expect(MODES[mode]).toEqual({ words, bases, timeLimitMs: seconds * 1000 })
})
