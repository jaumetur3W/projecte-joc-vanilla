// Dibuixa la imatge de resultats en un canvas i la comparteix o la descarrega.
// No hi apareixen ni les lletres ni les paraules: el tauler és el mateix per a tots
// durant la setmana i seria regalar la solució.
import { BOARDS } from '../game/board.js'
import { formatTime, weekLabel } from '../game/speedrun.js'

const W = 1080
const H = 1350
const ROUND = "'Fredoka Variable', system-ui, sans-serif"
const SCRIPT = "'Caveat Variable', cursive"
const TRIANGLE_COLORS = ['#a5d8f3', '#f9a8c9', '#ffe38a', '#b9e6c8', '#d9c7fa', '#ffcfb3']

export async function drawResult({ ms, position, username, week, host }) {
  await Promise.all([
    document.fonts.load(`600 100px ${ROUND}`),
    document.fonts.load(`600 100px ${SCRIPT}`),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  const background = ctx.createLinearGradient(0, 0, W, H)
  background.addColorStop(0, '#ffeaf2')
  background.addColorStop(0.5, '#fffaf5')
  background.addColorStop(1, '#e8f6fd')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#eadcf5'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.roundRect(60, 60, W - 120, H - 120, 56)
  ctx.fill()
  ctx.stroke()

  function text(value, y, size, color, font = ROUND, weight = 600) {
    ctx.font = `${weight} ${size}px ${font}`
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.fillText(value, W / 2, y, W - 200)
  }

  ctx.letterSpacing = '12px'
  text('TRIVOX', 215, 130, '#8b5cf6')
  ctx.letterSpacing = '0px'
  text('speedrun semanal', 300, 76, '#bd3e73', SCRIPT)
  text(weekLabel(week), 365, 36, '#6c5d83', ROUND, 500)

  const board = BOARDS.small
  const scale = 205
  const point = (node) => {
    const { x, y } = board.position(node)
    return [W / 2 + (x - 1) * scale, 450 + y * scale]
  }
  ctx.lineJoin = 'round'
  board.triangles.forEach((sides, i) => {
    const corners = [...new Set(sides.flatMap((e) => board.edges[e]))].map(point)
    ctx.beginPath()
    corners.forEach(([x, y]) => ctx.lineTo(x, y))
    ctx.closePath()
    ctx.fillStyle = TRIANGLE_COLORS[i]
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 8
    ctx.stroke()
  })
  for (const node of board.nodes) {
    const [x, y] = point(node)
    ctx.beginPath()
    ctx.arc(x, y, 46, 0, Math.PI * 2)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.strokeStyle = '#b794f4'
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.font = `600 50px ${ROUND}`
    ctx.fillStyle = '#8b5cf6'
    ctx.textBaseline = 'middle'
    ctx.fillText('?', x, y + 3)
    ctx.textBaseline = 'alphabetic'
  }

  text(formatTime(ms), 1035, 190, '#3f3353')
  text(position ? `#${position} esta semana · ${username}` : username, 1115, 46, '#237499', ROUND, 500)
  text('¿me ganas?', 1205, 92, '#bd3e73', SCRIPT)
  text(host, 1255, 30, '#6c5d83', ROUND, 500)

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob'))), 'image/png'))
}

export function canShareFile(file) {
  return Boolean(navigator.canShare?.({ files: [file] }))
}

export function download(file) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
