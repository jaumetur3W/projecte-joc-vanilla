// Router amb hash: mira què hi ha després del # i pinta eixa pàgina.
// "#/match/123" crida routes['/match'](container, '123').
// Cada pàgina és una funció que pinta el contenidor i, si ha deixat coses
// en marxa (temporitzadors...), torna una funció per a parar-les.
export function startRouter(routes, container) {
  let cleanup
  function render() {
    cleanup?.()
    const [name = '', param] = location.hash.replace(/^#\/?/, '').split('/')
    const page = routes[`/${name}`] ?? routes['/']
    cleanup = page(container, param)
  }
  window.addEventListener('hashchange', render)
  render()
}
