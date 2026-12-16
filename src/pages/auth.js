// Pantalles de login i registre. Només formulari: la comunicació està a src/api/auth.js.
import { auth } from '../auth.js'

const ERRORS = {
  invalid_credentials: 'Email o contraseña incorrectos.',
  user_already_exists: 'Ya hay una cuenta con ese email.',
  weak_password: 'La contraseña es demasiado débil.',
  email_address_invalid: 'Ese email no es válido.',
  validation_failed: 'Revisa el email y la contraseña.',
  unexpected_failure: 'No se ha podido crear la cuenta. Prueba con otro nombre de usuario.',
  over_request_rate_limit: 'Demasiados intentos. Espera un momento.',
  network: 'No hay conexión con el servidor.',
}

function page(title, action, withUsername) {
  return (container) => {
    container.innerHTML = `
      <h1>${title}</h1>
      <form class="auth">
        ${withUsername ? `<label>Nombre de usuario
          <input name="username" required pattern="[A-Za-z0-9_]{3,20}" title="De 3 a 20: letras sin acentos, números o _" autocomplete="username" />
        </label>` : ''}
        <label>Email
          <input name="email" type="email" required autocomplete="email" />
        </label>
        <label>Contraseña
          <input name="password" type="password" required minlength="6" autocomplete="${withUsername ? 'new-password' : 'current-password'}" />
        </label>
        <button>${title}</button>
        <p role="alert"></p>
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
