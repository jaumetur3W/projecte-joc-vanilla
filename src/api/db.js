// Crides a les funcions de la base de dades per l'API REST de Supabase, sense SDK.
// Les funcions estan definides en supabase/02-multiplayer.sql.

export function createDb({ url, key, fetchFn, auth }) {
  async function rpc(name, args = {}) {
    const session = await auth.getSession()
    let response
    try {
      response = await fetchFn(`${url}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers: {
          apikey: key,
          'Content-Type': 'application/json',
          ...(session && { Authorization: `Bearer ${session.accessToken}` }),
        },
        body: JSON.stringify(args),
      })
    } catch {
      throw Object.assign(new Error('Network error'), { code: 'network' })
    }
    // Les funcions que no tornen res responen amb el cos buit.
    const text = await response.text()
    let data = null
    try {
      if (text) data = JSON.parse(text)
    } catch {
      if (response.ok) throw Object.assign(new Error('Resposta no vàlida'), { code: 'unknown' })
    }
    if (!response.ok) {
      // En els errors nostres (raise exception 'edge-taken'), el codi ve en message.
      throw Object.assign(new Error(`${name}: HTTP ${response.status}`), { code: data?.message ?? 'unknown' })
    }
    return data
  }

  return {
    createGame: (letters, { size, minutes, minLength }) =>
      rpc('create_game', { p_letters: letters, p_size: size, p_minutes: minutes, p_min_length: minLength }),
    cancelGame: (id) => rpc('cancel_game', { p_id: id }),
    pingGame: (id) => rpc('ping_game', { p_id: id }),
    joinGame: (id) => rpc('join_game', { p_id: id }),
    getGame: (id) => rpc('get_game', { p_id: id }),
    playMove: (id, { from, to, word, rarity, extra = 0 }) =>
      rpc('play_move', {
        p_id: id, p_from: from, p_to: to, p_word: word, p_rarity: rarity,
        ...(extra ? { p_extra: extra } : {}),
      }),
    waitingGames: () => rpc('waiting_games'),
    ranking: () => rpc('ranking'),
    startSpeedrun: () => rpc('start_speedrun'),
    speedrunMove: (id, { from, to, word }) =>
      rpc('speedrun_move', { p_id: id, p_from: from, p_to: to, p_word: word }),
    speedrunRanking: () => rpc('speedrun_ranking'),
  }
}
