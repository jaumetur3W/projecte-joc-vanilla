// Client de Supabase Auth fet amb fetch, sense SDK.
// Tot el que ve de fora (fetch, localStorage, rellotge) arriba com a
// paràmetre, així els tests poden passar versions falses.

const KEY = 'session'
const REFRESH_MARGIN_MS = 30_000

// L'usuari entra amb nom i contrasenya, però Supabase Auth vol un email:
// en fabriquem un d'intern a partir del nom. Com que els emails no es poden
// repetir, els noms tampoc (i no distingix majúscules).
// Si porta @, és un compte antic fet amb email de veritat.
export function emailFor(username) {
  return username.includes('@') ? username : `${username.toLowerCase()}@users.trivox.app`
}

export function createAuth({ url, key, fetchFn, storage, now }) {
  async function post(path, body, token) {
    let response
    try {
      response = await fetchFn(`${url}/auth/v1/${path}`, {
        method: 'POST',
        headers: {
          apikey: key,
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify(body),
      })
    } catch {
      throw Object.assign(new Error('Network error'), { code: 'network' })
    }
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw Object.assign(new Error(data.msg ?? `HTTP ${response.status}`), {
        code: data.error_code ?? 'unknown',
        status: response.status,
      })
    }
    return data
  }

  function save(data) {
    const session = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: now() + data.expires_in * 1000,
      user: { id: data.user.id, username: data.user.user_metadata.username },
    }
    storage.setItem(KEY, JSON.stringify(session))
    return session
  }

  function stored() {
    try {
      return JSON.parse(storage.getItem(KEY))
    } catch {
      return null
    }
  }

  return {
    async signUp({ username, password }) {
      return save(await post('signup', { email: emailFor(username), password, data: { username } }))
    },

    async signIn({ username, password }) {
      return save(await post('token?grant_type=password', { email: emailFor(username), password }))
    },

    async signOut() {
      const session = stored()
      storage.removeItem(KEY)
      // Si falla l'avís al servidor, en este navegador la sessió ja està tancada.
      if (session) await post('logout', {}, session.accessToken).catch(() => {})
    },

    currentUser() {
      return stored()?.user ?? null
    },

    // Sessió amb un token que encara val, renovant-lo si cal. null si no n'hi ha.
    async getSession() {
      const session = stored()
      if (!session) return null
      if (session.expiresAt - now() > REFRESH_MARGIN_MS) return session
      try {
        return save(await post('token?grant_type=refresh_token', { refresh_token: session.refreshToken }))
      } catch (error) {
        if (error.status >= 400 && error.status < 500 && error.status !== 429) {
          storage.removeItem(KEY)
          return null
        }
        throw error
      }
    },
  }
}
