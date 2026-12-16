import './style.css'
import { startRouter } from './router.js'
import { home, login, register } from './pages/index.js'
import { game } from './pages/game.js'

startRouter(
  { '/': home, '/game': game, '/login': login, '/register': register },
  document.querySelector('#app'),
)
