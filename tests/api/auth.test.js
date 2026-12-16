import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createAuth, emailFor } from '../../src/api/auth.js'

const reply = (status, body) => ({ ok: status < 400, status, json: async () => body })
const tokens = {
  access_token: 'acc', refresh_token: 'ref', expires_in: 3600,
  user: { id: 'u1', user_metadata: { username: 'ana' } },
}
const session = { accessToken: 'acc', refreshToken: 'ref', expiresAt: 3_601_000, user: { id: 'u1', username: 'ana' } }

let fetchFn, storage, auth, time
beforeEach(() => {
  time = 1000
  const data = new Map()
  storage = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  }
  fetchFn = vi.fn(async () => reply(200, tokens))
  auth = createAuth({ url: 'https://test', key: 'pk', fetchFn, storage, now: () => time })
})

describe('registre i login', () => {
  it('signUp envia el nom d’usuari i guarda la sessió', async () => {
    expect(await auth.signUp({ password: '123456', username: 'ana' })).toEqual(session)
    expect(fetchFn).toHaveBeenCalledWith('https://test/auth/v1/signup', {
      method: 'POST',
      headers: { apikey: 'pk', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ana@users.trivox.app', password: '123456', data: { username: 'ana' } }),
    })
    expect(auth.currentUser()).toEqual(session.user)
  })

  it('signIn demana un token amb la contrasenya', async () => {
    await auth.signIn({ username: 'ana', password: '123456' })
    expect(fetchFn.mock.calls[0][0]).toBe('https://test/auth/v1/token?grant_type=password')
  })

  it('passa el codi d’error de Supabase', async () => {
    fetchFn.mockResolvedValue(reply(400, { error_code: 'invalid_credentials', msg: 'Invalid' }))
    await expect(auth.signIn({ username: 'ana', password: '123456' })).rejects.toMatchObject({ code: 'invalid_credentials', status: 400, message: 'Invalid' })
    expect(auth.currentUser()).toBeNull()
  })

  it('aguanta una resposta d’error que no és JSON', async () => {
    fetchFn.mockResolvedValue({ ok: false, status: 502, json: async () => { throw new SyntaxError() } })
    await expect(auth.signIn({ username: 'ana', password: '123456' })).rejects.toMatchObject({ code: 'unknown', message: 'HTTP 502' })
  })

  it('distingeix quan no hi ha connexió', async () => {
    fetchFn.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(auth.signIn({ username: 'ana', password: '123456' })).rejects.toMatchObject({ code: 'network' })
  })
})

describe('signOut', () => {
  it('esborra la sessió i avisa el servidor amb el token', async () => {
    await auth.signIn({ username: 'ana', password: '123456' })
    await auth.signOut()
    expect(auth.currentUser()).toBeNull()
    expect(fetchFn.mock.calls[1][1].headers.Authorization).toBe('Bearer acc')
  })

  it('esborra la sessió encara que el servidor falle', async () => {
    await auth.signIn({ username: 'ana', password: '123456' })
    fetchFn.mockRejectedValue(new Error())
    await auth.signOut()
    expect(auth.currentUser()).toBeNull()
  })

  it('sense sessió no crida el servidor', async () => {
    await auth.signOut()
    expect(fetchFn).not.toHaveBeenCalled()
  })
})

describe('getSession', () => {
  beforeEach(async () => {
    await auth.signIn({ username: 'ana', password: '123456' })
    fetchFn.mockClear()
  })

  it('torna la sessió guardada si encara val', async () => {
    expect(await auth.getSession()).toEqual(session)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('la renova si està a punt de caducar', async () => {
    time = 3_590_000
    expect((await auth.getSession()).expiresAt).toBe(7_190_000)
    expect(fetchFn.mock.calls[0][0]).toBe('https://test/auth/v1/token?grant_type=refresh_token')
  })

  it('la tanca si Supabase rebutja el refresh token', async () => {
    time = 9_000_000
    fetchFn.mockResolvedValue(reply(400, {}))
    expect(await auth.getSession()).toBeNull()
    expect(auth.currentUser()).toBeNull()
  })

  it.each([429, 500])('no la tanca per un error temporal (%i)', async (status) => {
    time = 9_000_000
    fetchFn.mockResolvedValue(reply(status, {}))
    await expect(auth.getSession()).rejects.toMatchObject({ status })
    expect(auth.currentUser()).toEqual(session.user)
  })

  it('no la tanca per estar sense connexió', async () => {
    time = 9_000_000
    fetchFn.mockRejectedValue(new TypeError())
    await expect(auth.getSession()).rejects.toMatchObject({ code: 'network' })
    expect(auth.currentUser()).toEqual(session.user)
  })

  it('torna null si no hi ha sessió o està corrompuda', async () => {
    storage.removeItem('session')
    expect(await auth.getSession()).toBeNull()
    storage.setItem('session', '{mal')
    expect(await auth.getSession()).toBeNull()
  })
})

it.each([
  ['ana', 'ana@users.trivox.app'],
  ['AnA', 'ana@users.trivox.app'],
  ['vell@correu.es', 'vell@correu.es'],
])('emailFor(%s) -> %s', (input, email) => expect(emailFor(input)).toBe(email))
