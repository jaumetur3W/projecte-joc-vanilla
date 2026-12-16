// Geometria del tauler hexagonal.
//
// L'hexàgon es guarda dins d'una matriu de 5x5 (array pla de 25 caselles):
// la casella (fila, columna) és l'índex fila * 5 + columna.
// Sobren dos cantons, que no s'usen:
//
//      . . x x x          . = casella fora del tauler
//      . x x x x          x = casella amb lletra
//      x x x x x
//      x x x x .
//      x x x . .
//
// Amb esta disposició, dos caselles són veïnes si estan a la dreta,
// a baix o en la diagonal de baix a l'esquerra una de l'altra.
export const SIZE = 5

function inside(row, col) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE && row + col >= 2 && row + col <= 6
}

export const NODES = []
export const EDGES = [] // [nodeA, nodeB], amb nodeA < nodeB
export const TRIANGLES = [] // [aresta, aresta, aresta], índexs dins d'EDGES

for (let row = 0; row < SIZE; row++) {
  for (let col = 0; col < SIZE; col++) {
    if (!inside(row, col)) continue
    NODES.push(row * SIZE + col)
    for (const [dr, dc] of [[0, 1], [1, -1], [1, 0]]) {
      if (inside(row + dr, col + dc)) EDGES.push([row * SIZE + col, (row + dr) * SIZE + col + dc])
    }
  }
}

// Índex de l'aresta que uneix a i b (en qualsevol ordre), o -1 si no són veïns.
export function edgeBetween(a, b) {
  return EDGES.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a))
}

for (const a of NODES) {
  for (const b of NODES) {
    for (const c of NODES) {
      if (a >= b || b >= c) continue
      const sides = [edgeBetween(a, b), edgeBetween(a, c), edgeBetween(b, c)]
      if (!sides.includes(-1)) TRIANGLES.push(sides)
    }
  }
}

// Posició per a dibuixar el node, en unitats de "distància entre veïns".
export function position(node) {
  const row = Math.floor(node / SIZE)
  const col = node % SIZE
  return { x: col + row / 2 - 1, y: (row * Math.sqrt(3)) / 2 }
}

// Genera les lletres (array de 25, null fora del tauler) de manera que
// cada parell de veïns tinga almenys minWords paraules en algun sentit.
// pairs: { "AO": 123 }. random: funció com Math.random.
const POOL = 'AAAAAAEEEEEEOOOOOSSSSRRRLLLNNNDDCCTTMMPI'

export function generateLetters(pairs, random, minWords = 5, maxAttempts = 5000) {
  const ok = (a, b) => (pairs[a + b] ?? 0) + (pairs[b + a] ?? 0) >= minWords
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const letters = Array(SIZE * SIZE).fill(null)
    const complete = NODES.every((node) => {
      const placed = EDGES.filter(([, b]) => b === node).map(([a]) => letters[a])
      const options = [...POOL].filter((l) => placed.every((other) => ok(other, l)))
      if (options.length === 0) return false
      letters[node] = options[Math.floor(random() * options.length)]
      return true
    })
    if (complete) return letters
  }
  throw new Error("No s'ha pogut generar un tauler")
}
