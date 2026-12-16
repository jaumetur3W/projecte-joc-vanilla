// Pàgines provisionals. S'ompliran en les fases de Supabase.
const placeholder = (html) => (container) => {
  container.innerHTML = html
}

export const home = placeholder('<h1>Triángulos de palabras</h1><p><a href="#/game">Jugar contra el bot</a></p><p>Aquí irán el ranking y las partidas en espera.</p>')
export const login = placeholder('<h1>Entrar</h1>')
export const register = placeholder('<h1>Registrarse</h1>')
