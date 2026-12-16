// Pantalles de login i registre. Només formulari: la comunicació està a src/api/auth.js.
import { auth } from '../auth.js'

const ERRORS = {
  invalid_credentials: 'Usuario o contraseña incorrectos.',
  user_already_exists: 'Ese nombre de usuario ya está cogido.',
  weak_password: 'La contraseña es demasiado débil.',
  email_address_invalid: 'Ese nombre de usuario no es válido.',
  validation_failed: 'Revisa el usuario y la contraseña.',
  unexpected_failure: 'No se ha podido crear la cuenta. Prueba con otro nombre de usuario.',
  over_request_rate_limit: 'Demasiados intentos. Espera un momento.',
  network: 'No hay conexión con el servidor.',
}

function page(title, action, withUsername) {
  return (container) => {
    container.innerHTML = `
      <form class="auth card">
        <div class="auth-head">
          <span class="auth-badge" aria-hidden="true">
            <svg viewBox="0 0 32 32"><path d="M16 5 28 26H4Z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><circle cx="16" cy="5" r="3" fill="#f9a8c9"/><circle cx="4" cy="26" r="3" fill="#a5d8f3"/><circle cx="28" cy="26" r="3" fill="#c4a7f5"/></svg>
          </span>
          <h2>${title}</h2>
          <p class="auth-sub">${withUsername ? 'Crea tu cuenta para jugar online y guardar tus victorias' : 'Accede para crear o unirte a partidas online'}</p>
        </div>
        <label>Nombre de usuario
          <input name="username" required autocomplete="username" placeholder="Ej. jugador_12"
            ${withUsername ? 'pattern="[A-Za-z0-9_]{3,20}" title="De 3 a 20: letras sin acentos, números o _"' : ''} />
        </label>
        <label>Contraseña
          <input name="password" type="password" required minlength="6" placeholder="Mínimo 6 caracteres" autocomplete="${withUsername ? 'new-password' : 'current-password'}" />
        </label>
        <button>${title}</button>
        <p role="alert"></p>
        <p class="auth-switch">${withUsername
          ? '¿Ya tienes cuenta? <a href="#/login">Entra aquí</a>'
          : '¿No tienes cuenta? <a href="#/register">Regístrate gratis</a>'}</p>
      </form>`
    const form = container.querySelector('form')
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      const button = form.querySelector('button')
      const message = form.querySelector('[role=alert]')
      button.disabled = true
      message.textContent = ''
      try {
        await auth[action](Object.fromEntries(new FormData(form)))
        if (form.isConnected) location.hash = '#/'
      } catch (error) {
        console.error(error)
        message.textContent = ERRORS[error.code] ?? 'Algo ha fallado. Inténtalo otra vez.'
        button.disabled = false
      }
    })
  }
}

export const login = page('Entrar', 'signIn', false)
export const register = page('Registrarse', 'signUp', true)
