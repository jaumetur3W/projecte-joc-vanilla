// El tauler és una matriu de rows x cols guardada en un array pla:
// la casella (fila, columna) és cells[fila * cols + columna].
// Les modificacions són parcials: cada canvi torna un "delta"
// [[índex, lletra], ...] amb només les caselles que han canviat,
// que és el que després s'enviarà per WebSocket.

export function createBoard(rows, cols) {
  return { rows, cols, cells: Array(rows * cols).fill('') }
}

export function getRow(board, row) {
  const start = row * board.cols
  return board.cells.slice(start, start + board.cols).join('')
}

export function diffRow(board, row, word) {
  if (!Number.isInteger(row) || row < 0 || row >= board.rows) {
    throw new RangeError(`Fila fora del tauler: ${row}`)
  }
  if (word.length > board.cols) {
    throw new RangeError(`La paraula no cap: ${word}`)
  }
  const delta = []
  for (let col = 0; col < board.cols; col++) {
    const index = row * board.cols + col
    const letter = word[col] ?? ''
    if (board.cells[index] !== letter) delta.push([index, letter])
  }
  return delta
}

// Modifica el tauler in situ: només toca les caselles del delta.
export function applyDelta(board, delta) {
  for (const [index, letter] of delta) {
    if (!Number.isInteger(index) || index < 0 || index >= board.cells.length) {
      throw new RangeError(`Casella fora del tauler: ${index}`)
    }
  }
  for (const [index, letter] of delta) board.cells[index] = letter
}
