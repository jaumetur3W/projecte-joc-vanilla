// Crides a les funcions de la base de dades per l'API REST de Supabase, sense SDK.
// Les funcions estan definides en supabase/migrations/.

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
    // Crea una sala. Amb un codi i fins a maxPlayers jugadors. Si és privada, no ix en la llista.
    createGame: (letters, { size, minutes, minLength }, { maxPlayers = 2, isPrivate = false } = {}) =>
      rpc('create_game', {
        p_letters: letters, p_size: size, p_minutes: minutes, p_min_length: minLength,
        p_max_players: maxPlayers, p_private: isPrivate,
      }),
    cancelGame: (id) => rpc('cancel_game', { p_id: id }),
    leaveGame: (id) => rpc('leave_game', { p_id: id }),
    startGame: (id) => rpc('start_game', { p_id: id }),
    // Torna l'id de la sala amb eixe codi.
    joinGameByCode: (code) => rpc('join_game_by_code', { p_code: code }),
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
