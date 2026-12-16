import { describe, it, expect, vi } from 'vitest'
import { fileFor, addLevels, loadDictionary } from '../../src/game/dictionary.js'

it.each([['A', 'a.json'], ['Ñ', 'enye.json']])('fileFor(%s) -> %s', (letter, file) => {
  expect(fileFor(letter)).toBe(file)
})

it('addLevels assigna a cada paraula la raresa del seu nivell', () => {
  expect(addLevels(new Map(), ['ALAS', 'ALBA ALDA', '', 'ALFOZ'])).toEqual(
    new Map([['ALAS', 0], ['ALBA', 1], ['ALDA', 1], ['ALFOZ', 3]]),
  )
})

describe('loadDictionary', () => {
  it('demana cada lletra una sola vegada i ho ajunta', async () => {
    const data = { '/dict/a.json': ['ALAS'], '/dict/o.json': ['OJOS'] }
    const fetchFn = vi.fn(async (url) => ({ ok: true, json: async () => data[url] }))
    const dict = await loadDictionary(['A', 'O', 'A'], fetchFn)
    expect(fetchFn).toHaveBeenCalledTimes(2)
    expect([...dict.keys()].sort()).toEqual(['ALAS', 'OJOS'])
  })
  it('falla si el servidor respon amb error', async () => {
    const fetchFn = async () => ({ ok: false, status: 404 })
    await expect(loadDictionary(['A'], fetchFn)).rejects.toThrow(/404/)
  })
})
