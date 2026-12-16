import '@fontsource-variable/fredoka'
import '@fontsource-variable/caveat'
import './style.css'
import { startRouter } from './router.js'
import { auth } from './auth.js'
import { home } from './pages/index.js'
import { login, register } from './pages/auth.js'
import { game } from './pages/game.js'
import { match } from './pages/match.js'

const nav = document.querySelector('nav')
function renderNav() {
  const user = auth.currentUser()
  nav.innerHTML = `
    <a href="#/">Inicio</a>
    <a href="#/game">Jugar</a>
    ${user
      ? '<span id="username"></span><a href="#/" id="logout">Salir</a>'
      : '<a href="#/login">Entrar</a><a href="#/register">Registrarse</a>'}`
  if (user) {
    nav.querySelector('#username').textContent = user.username
    nav.querySelector('#logout').addEventListener('click', async () => {
      await auth.signOut()
      renderNav()
    })
  }
}
window.addEventListener('hashchange', renderNav)
renderNav()

startRouter(
  { '/': home, '/game': game, '/match': match, '/login': login, '/register': register },
  document.querySelector('#app'),
)
