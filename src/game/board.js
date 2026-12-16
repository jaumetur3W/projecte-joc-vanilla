// Geometria del tauler hexagonal, per a qualsevol grandària.
//
// Un hexàgon de radi R es guarda dins d'una matriu de (2R+1) x (2R+1), en un
// array pla: la casella (fila, columna) és l'índex fila * costat + columna.
// Sobren dos cantons, que no s'usen. Amb R = 2 (matriu de 5x5):
//
//      . . x x x          . = casella fora del tauler
//      . x x x x          x = casella amb lletra
//      x x x x x
//      x x x x .
//      x x x . .
//
// Amb esta disposició, dos caselles són veïnes si estan a la dreta,
// a baix o en la diagonal de baix a l'esquerra una de l'altra.
import { SIZES } from './settings.js'

function makeBoard(radius) {
  const side = 2 * radius + 1
  const inside = (row, col) =>
    row >= 0 && row < side && col >= 0 && col < side && row + col >= radius && row + col <= 3 * radius

  const nodes = []
  const edges = [] // [nodeA, nodeB], amb nodeA < nodeB
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      if (!inside(row, col)) continue
      nodes.push(row * side + col)
      for (const [dr, dc] of [[0, 1], [1, -1], [1, 0]]) {
        if (inside(row + dr, col + dc)) edges.push([row * side + col, (row + dr) * side + col + dc])
      }
    }
  }

  // Índex de l'aresta que uneix a i b (en qualsevol ordre), o -1 si no són veïns.
  const edgeBetween = (a, b) => edges.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a))

  const triangles = [] // [aresta, aresta, aresta], índexs dins d'edges
  for (const a of nodes) {
    for (const b of nodes) {
      for (const c of nodes) {
        if (a >= b || b >= c) continue
        const sides = [edgeBetween(a, b), edgeBetween(a, c), edgeBetween(b, c)]
        if (!sides.includes(-1)) triangles.push(sides)
      }
    }
  }

  // Posició per a dibuixar el node, en unitats de "distància entre veïns".
  const position = (node) => {
    const row = Math.floor(node / side)
    const col = node % side
    return { x: col + row / 2 - radius / 2, y: (row * Math.sqrt(3)) / 2 }
  }

  return { radius, cells: side * side, nodes, edges, triangles, edgeBetween, position }
}

export const BOARDS = Object.fromEntries(
  Object.entries(SIZES).map(([size, { radius }]) => [size, makeBoard(radius)]),
)

// Genera les lletres (null fora del tauler) de manera que cada parell de
// veïns tinga almenys minWords paraules en algun sentit.
// pairs: { "AO": 123 }. random: funció com Math.random.
const POOL = 'AAAAAAEEEEEEOOOOOSSSSRRRLLLNNNDDCCTTMMPI'

export function generateLetters(board, pairs, random, minWords = 50, maxAttempts = 5000) {
  const ok = (a, b) => a !== b && (pairs[a + b] ?? 0) + (pairs[b + a] ?? 0) >= minWords
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const letters = Array(board.cells).fill(null)
    const complete = board.nodes.every((node) => {
      const placed = board.edges.filter(([, b]) => b === node).map(([a]) => letters[a])
      const options = [...POOL].filter((l) => placed.every((other) => ok(other, l)))
      if (options.length === 0) return false
      letters[node] = options[Math.floor(random() * options.length)]
      return true
    })
    if (complete) return letters
  }
  throw new Error("No s'ha pogut generar un tauler")
}
