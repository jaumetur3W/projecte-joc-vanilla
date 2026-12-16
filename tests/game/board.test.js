import { describe, it, expect } from 'vitest'
import { createBoard, getRow, diffRow, applyDelta } from '../../src/game/board.js'

describe('tauler', () => {
  it('es crea buit', () => {
    expect(createBoard(2, 3)).toEqual({ rows: 2, cols: 3, cells: Array(6).fill('') })
  })

  it('escriure una lletra només canvia una casella', () => {
    const board = createBoard(3, 6)
    applyDelta(board, diffRow(board, 1, 'PAT'))
    expect(diffRow(board, 1, 'PATO')).toEqual([[9, 'O']])
  })

  it('esborrar una lletra buida la casella', () => {
    const board = createBoard(1, 4)
    applyDelta(board, diffRow(board, 0, 'PATO'))
    expect(diffRow(board, 0, 'PAT')).toEqual([[3, '']])
  })

  it('aplicar els deltes en un altre tauler el deixa igual', () => {
    const mine = createBoard(2, 5)
    const theirs = createBoard(2, 5)
    const delta = diffRow(mine, 1, 'CINTA')
    applyDelta(mine, delta)
    applyDelta(theirs, delta)
    expect(theirs).toEqual(mine)
    expect(getRow(theirs, 1)).toBe('CINTA')
    expect(getRow(theirs, 0)).toBe('')
  })

  it.each([-1, 2, 0.5])('rebutja la fila %s', (row) => {
    expect(() => diffRow(createBoard(2, 4), row, 'A')).toThrow(RangeError)
  })

  it('rebutja paraules que no caben', () => {
    expect(() => diffRow(createBoard(1, 4), 0, 'PINTA')).toThrow(RangeError)
  })

  it.each([-1, 4, 1.5])('rebutja la casella %s i no aplica res', (index) => {
    const board = createBoard(1, 4)
    expect(() => applyDelta(board, [[0, 'A'], [index, 'B']])).toThrow(RangeError)
    expect(getRow(board, 0)).toBe('')
  })
})
