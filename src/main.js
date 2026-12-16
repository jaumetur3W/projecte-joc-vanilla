import { startRouter } from './router.js'
import { home, game, login, register } from './pages/index.js'

startRouter(
  { '/': home, '/game': game, '/login': login, '/register': register },
  document.querySelector('#app'),
)
