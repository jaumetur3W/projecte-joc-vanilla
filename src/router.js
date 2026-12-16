// Router amb hash: mira què hi ha després del # i pinta eixa pàgina.
// Cada pàgina és una funció que rep el contenidor, el pinta i, si ha
// deixat coses en marxa (temporitzadors...), torna una funció per a parar-les.
export function startRouter(routes, container) {
  let cleanup
  function render() {
    cleanup?.()
    const path = location.hash.slice(1) || '/'
    const page = routes[path] ?? routes['/']
    cleanup = page(container)
  }
  window.addEventListener('hashchange', render)
  render()
}
