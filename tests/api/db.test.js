import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createDb } from '../../src/api/db.js'

const reply = (status, text) => ({ ok: status < 400, status, text: async () => text })
let fetchFn, auth, db
beforeEach(() => {
  fetchFn = vi.fn(async () => reply(200, ''))
  auth = { getSession: vi.fn(async () => ({ accessToken: 'tok' })) }
  db = createDb({ url: 'https://test', key: 'pk', fetchFn, auth })
})

describe('cada operació crida la seua funció', () => {
  it.each([
    ['createGame', [['A'], { size: 'small', minutes: 1, minLength: 5 }], 'create_game',
      { p_letters: ['A'], p_size: 'small', p_minutes: 1, p_min_length: 5, p_max_players: 2, p_private: false }],
    ['createGame', [['A'], { size: 'large', minutes: 0, minLength: 3 }, { maxPlayers: 4, isPrivate: true }], 'create_game',
      { p_letters: ['A'], p_size: 'large', p_minutes: 0, p_min_length: 3, p_max_players: 4, p_private: true }],
    ['cancelGame', ['g1'], 'cancel_game', { p_id: 'g1' }],
    ['leaveGame', ['g1'], 'leave_game', { p_id: 'g1' }],
    ['startGame', ['g1'], 'start_game', { p_id: 'g1' }],
    ['joinGameByCode', ['K7M2Q'], 'join_game_by_code', { p_code: 'K7M2Q' }],
    ['pingGame', ['g1'], 'ping_game', { p_id: 'g1' }],
    ['joinGame', ['g1'], 'join_game', { p_id: 'g1' }],
    ['getGame', ['g1'], 'get_game', { p_id: 'g1' }],
    ['playMove', ['g1', { from: 2, to: 3, word: 'ALBA', rarity: 1 }], 'play_move',
      { p_id: 'g1', p_from: 2, p_to: 3, p_word: 'ALBA', p_rarity: 1 }],
    ['playMove', ['g1', { from: 2, to: 3, word: 'ZASCANDIL', rarity: 4, extra: 42 }], 'play_move',
      { p_id: 'g1', p_from: 2, p_to: 3, p_word: 'ZASCANDIL', p_rarity: 4, p_extra: 42 }],
    ['waitingGames', [], 'waiting_games', {}],
    ['ranking', [], 'ranking', {}],
    ['startSpeedrun', [], 'start_speedrun', {}],
    ['speedrunMove', ['r1', { from: 2, to: 3, word: 'ALBA' }], 'speedrun_move',
      { p_id: 'r1', p_from: 2, p_to: 3, p_word: 'ALBA' }],
    ['speedrunRanking', [], 'speedrun_ranking', {}],
  ])('%s -> %s', async (method, args, name, body) => {
    await db[method](...args)
    expect(fetchFn).toHaveBeenCalledWith(`https://test/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: 'pk', 'Content-Type': 'application/json', Authorization: 'Bearer tok' },
      body: JSON.stringify(body),
    })
  })
})

describe('respostes', () => {
  it('torna el JSON', async () => {
    fetchFn.mockResolvedValue(reply(200, '[{"username":"ana"}]'))
    expect(await db.ranking()).toEqual([{ username: 'ana' }])
  })
  it('un cos buit és null', async () => {
    expect(await db.joinGame('g1')).toBeNull()
  })
  it('sense sessió no envia Authorization', async () => {
    auth.getSession.mockResolvedValue(null)
    await db.ranking()
    expect(fetchFn.mock.calls[0][1].headers).not.toHaveProperty('Authorization')
  })
  it('el codi d’error és el missatge de Postgres', async () => {
    fetchFn.mockResolvedValue(reply(400, '{"message":"edge-taken"}'))
    await expect(db.ranking()).rejects.toMatchObject({ code: 'edge-taken' })
  })
  it('un error sense JSON és unknown', async () => {
    fetchFn.mockResolvedValue(reply(502, '<html>'))
    await expect(db.ranking()).rejects.toMatchObject({ code: 'unknown' })
  })
  it('un error amb el cos buit és unknown', async () => {
    fetchFn.mockResolvedValue(reply(500, ''))
    await expect(db.ranking()).rejects.toMatchObject({ code: 'unknown' })
  })
  it('un 200 que no és JSON falla', async () => {
    fetchFn.mockResolvedValue(reply(200, '<html>'))
    await expect(db.ranking()).rejects.toMatchObject({ code: 'unknown' })
  })
  it('sense connexió', async () => {
    fetchFn.mockRejectedValue(new TypeError())
    await expect(db.ranking()).rejects.toMatchObject({ code: 'network' })
  })
})
