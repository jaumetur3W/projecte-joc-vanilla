import { it, expect } from 'vitest'
import { DEFAULTS, MIN_LENGTHS, PLAYER_COUNTS, validateSettings, durationMs } from '../../src/game/settings.js'

it.each([
  [{}, true],
  [{ size: 'large', minutes: 0, minLength: 7 }, true],
  [{ size: 'enorme' }, false],
  [{ minutes: 2 }, false],
  [{ minLength: 3 }, true],
  [{ minLength: 2 }, false],
  [{ minLength: 8 }, false],
])('validateSettings(%j) -> %s', (change, ok) => {
  expect(validateSettings({ ...DEFAULTS, ...change })).toBe(ok)
})

it.each([[1, 60_000], [3, 180_000], [5, 300_000], [0, 1_800_000]])('durationMs(%i) -> %i', (min, ms) => {
  expect(durationMs(min)).toBe(ms)
})

it('es permeten paraules de 3 lletres i sales de 2 a 4 jugadors', () => {
  expect(Math.min(...MIN_LENGTHS)).toBe(3)
  expect(PLAYER_COUNTS).toEqual([2, 3, 4])
})
