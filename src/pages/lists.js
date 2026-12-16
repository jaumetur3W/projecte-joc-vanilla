// Files de les llistes que es pinten en més d'una pàgina. Els noms van amb textContent.
import { formatTime } from '../game/speedrun.js'

export function emptyItem(text) {
  const li = document.createElement('li')
  li.className = 'empty'
  const span = document.createElement('span')
  span.textContent = text
  li.append(span)
  return li
}

export function speedItem(row) {
  const li = document.createElement('li')
  li.className = 'rank-item speed-item'
  if (row.pos <= 3) li.classList.add(`top-${row.pos}`)
  if (row.me) li.classList.add('is-me')

  const name = document.createElement('span')
  name.className = 'rank-name'
  name.textContent = row.pos > 20 ? `#${row.pos} ${row.username}` : row.username

  const stats = document.createElement('div')
  stats.className = 'rank-stats'
  const time = document.createElement('b')
  time.textContent = formatTime(row.ms)
  stats.append(time)

  li.append(name, stats)
  return li
}
