import '@fontsource-variable/fredoka'
import '@fontsource-variable/caveat'
import './style.css'
import { startRouter } from './router.js'
import { auth } from './auth.js'
import { home } from './pages/index.js'
import { login, register } from './pages/auth.js'
import { game } from './pages/game.js'
import { match } from './pages/match.js'
import { speedrun } from './pages/speedrun.js'

const nav = document.querySelector('nav')
function renderNav() {
  const user = auth.currentUser()
  const [route = ''] = location.hash.replace(/^#\/?/, '').split('/')
  const active = (name) => (route === name ? ' class="active" aria-current="page"' : '')
  nav.innerHTML = `
    <div class="nav-links">
      <a href="#/"${active('')}>Inicio</a>
      <a href="#/game"${active('game')}>Jugar</a>
      <a href="#/speedrun"${active('speedrun')}>Speedrun</a>
    </div>
    ${user
      ? `<div class="nav-user">
          <span class="user-pill"><span class="avatar-dot" aria-hidden="true"></span><span id="username"></span></span>
          <a href="#/" id="logout" class="nav-logout">Salir</a>
        </div>`
      : `<div class="nav-auth">
          <a href="#/login"${active('login')}>Entrar</a>
          <a href="#/register" class="nav-cta${route === 'register' ? ' active' : ''}"${route === 'register' ? ' aria-current="page"' : ''}>Registrarse</a>
        </div>`}`
  if (user) {
    nav.querySelector('#username').textContent = user.username
    nav.querySelector('.avatar-dot').textContent = (user.username[0] ?? '?').toUpperCase()
    nav.querySelector('#logout').addEventListener('click', async () => {
      await auth.signOut()
      renderNav()
    })
  }
}
window.addEventListener('hashchange', renderNav)
renderNav()

startRouter(
  { '/': home, '/game': game, '/match': match, '/speedrun': speedrun, '/login': login, '/register': register },
  document.querySelector('#app'),
)
