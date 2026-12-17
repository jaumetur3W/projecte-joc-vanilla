// Pop-up modal per als missatges grans: el final d'una partida, una sala que ja no existeix...
// El <dialog> es penja d'un element de la pàgina (slot), així que en canviar de pàgina desapareix sol.

const ICONS = {
  win: '<svg viewBox="0 0 36 36"><path d="M9 11h18v5a9 9 0 0 1-18 0v-5Z" fill="#ffe38a" stroke="#e09f1f" stroke-width="2.2"/><path d="M9 13H5.5a2.5 2.5 0 0 0 0 5H9M27 13h3.5a2.5 2.5 0 0 1 0 5H27M18 25v5M12 30h12" fill="none" stroke="#e09f1f" stroke-width="2.2" stroke-linecap="round"/></svg>',
  draw: '<svg viewBox="0 0 36 36"><circle cx="13" cy="18" r="7" fill="#a5d8f3" stroke="#2f86ad" stroke-width="2"/><circle cx="23" cy="18" r="7" fill="#f9a8c9" fill-opacity=".85" stroke="#cf4f84" stroke-width="2"/></svg>',
  lose: '<svg viewBox="0 0 36 36"><path d="M18 6l4 8 8.5 1.2-6.2 6 1.5 8.5L18 25.5l-7.8 4.2 1.5-8.5-6.2-6L14 14l4-8Z" fill="#f9d2e3" stroke="#cf4f84" stroke-width="2" stroke-linejoin="round"/></svg>',
  info: '<svg viewBox="0 0 36 36"><polygon points="18,5 32,30 4,30" fill="#f1e7ff" stroke="#8b5cf6" stroke-width="2.2" stroke-linejoin="round"/><path d="M18 14v8" stroke="#8b5cf6" stroke-width="2.6" stroke-linecap="round"/><circle cx="18" cy="26" r="1.6" fill="#8b5cf6"/></svg>',
}

const CONFETTI = `<div class="confetti" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>`

// tone: win, lose, draw o info (el color i la icona).
// body: un element que va entre el text i els botons.
// actions: [{ label, href, onClick, kind: 'primary' | 'ghost', close }]. Amb close, el botó també tanca el pop-up.
// Torna el <dialog>. Un slot només té un pop-up a la vegada.
export function openPopup(slot, { tone = 'info', title, text = '', body, actions = [], confetti = false }) {
  const dialog = document.createElement('dialog')
  dialog.className = 'result-dialog'
  dialog.innerHTML = `
    <section class="result-banner ${tone}" aria-live="polite">
      ${confetti ? CONFETTI : ''}
      <div class="result-icon" aria-hidden="true">${ICONS[tone]}</div>
      <h2 class="result-title"></h2>
      <p class="result-sub"></p>
      <div class="result-body"></div>
      <div class="actions result-actions"></div>
    </section>`
  // Els noms dels jugadors van dins dels textos: mai dins d'innerHTML.
  dialog.querySelector('.result-title').textContent = title
  const sub = dialog.querySelector('.result-sub')
  sub.textContent = text
  sub.hidden = !text
  const bodySlot = dialog.querySelector('.result-body')
  if (body) bodySlot.append(body)
  else bodySlot.remove()

  const buttons = dialog.querySelector('.result-actions')
  for (const { label, href, onClick, kind = 'ghost', close = false } of actions) {
    const element = document.createElement(href ? 'a' : 'button')
    element.textContent = label
    element.className = kind === 'primary' ? 'btn btn-primary' : 'btn ghost'
    if (href) element.href = href
    else element.type = 'button'
    element.addEventListener('click', () => {
      if (close) dialog.close()
      onClick?.()
    })
    buttons.append(element)
  }

  slot.replaceChildren(dialog)
  dialog.showModal()
  return dialog
}
