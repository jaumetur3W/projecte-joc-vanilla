// La instància d'auth que usa l'app, ja connectada a Supabase i al navegador.
import { createAuth } from './api/auth.js'

export const auth = createAuth({
  url: import.meta.env.VITE_SUPABASE_URL,
  key: import.meta.env.VITE_SUPABASE_ANON_KEY,
  fetchFn: (...args) => fetch(...args),
  storage: localStorage,
  now: () => Date.now(),
})
