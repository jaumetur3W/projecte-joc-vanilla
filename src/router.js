// Router amb hash: mira què hi ha després del # i pinta eixa pàgina.
export function startRouter(routes, container) {
  function render() {
    const path = location.hash.slice(1) || '/'
    const page = routes[path] ?? routes['/']
    container.innerHTML = page()
  }
  window.addEventListener('hashchange', render)
  render()
}
