// El client de la base de dades i el de Realtime, ja connectats a Supabase i al navegador.
import { auth } from './auth.js'
import { createDb } from './api/db.js'
import { openChannel } from './api/realtime.js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const db = createDb({ url, key, auth, fetchFn: (...args) => fetch(...args) })
export const connect = (room, onPoke) => openChannel({ url, key, room, onPoke, WebSocketClass: WebSocket })
