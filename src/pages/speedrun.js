// Mode speedrun: omplir el tauler de la setmana en el menor temps possible.
// El temps que compta és el del servidor; el cronòmetre de la pantalla és orientatiu fins al final.
import { auth } from '../auth.js'
import { db } from '../backend.js'
import { applyMove } from '../game/match.js'
import { loadDictionary } from '../game/dictionary.js'
import {
  ME, SETTINGS, createRun, createRunMove, linesDone, formatTime, weekLabel, shareText,
} from '../game/speedrun.js'
import { createView, ERRORS } from './view.js'
import { openPopup } from './popup.js'
import { speedItem, emptyItem } from './lists.js'
import { drawResult, canShareFile, download } from './share.js'

// exit: { label, onClick }. La sala d'espera el passa per a poder tornar-hi sense eixir de la sala.
export function speedrun(container, _param, { exit } = {}) {
  const user = auth.currentUser()
  let generation = 0 // per a ignorar respostes que arriben després d'eixir o reiniciar
  let timer

  const $ = (selector) => container.querySelector(selector)

  async function loadRanking(mine) {
    try {
      const ranking = await db.speedrunRanking()
      if (mine !== generation) return null
      $('#week').textContent = weekLabel(ranking.week)
      $('#speed-ranking').replaceChildren(...(ranking.rows.length
        ? ranking.rows.map(speedItem)
        : [emptyItem('Nadie lo ha terminado todavía. ¡Estrena el ranking!')]))
      return ranking
    } catch (error) {
      console.error(error)
      if (mine === generation) $('#speed-ranking').replaceChildren(emptyItem('No se ha podido cargar el ranking.'))
      return null
    }
  }

  function intro() {
    const mine = ++generation
    clearInterval(timer)
    container.innerHTML = `
      <div class="speed-intro">
        <section class="card speed-card">
          <p class="speed-kicker">contra el reloj</p>
          <h1>Speedrun semanal</h1>
          <ul class="speed-rules">
            <li>Dibuja las <b>12 líneas</b> del tablero pequeño lo más rápido que puedas.</li>
            <li>Palabras de <b>4 letras o más</b>, sin repetir.</li>
            <li>El tablero es <b>el mismo para todos</b> y cambia cada lunes.</li>
            <li>Puedes intentarlo las veces que quieras: cuenta tu mejor tiempo.</li>
          </ul>
          ${user
            ? '<button id="start" class="btn-primary">Empezar</button>'
            : '<a class="btn btn-primary" href="#/login">Entra para jugar</a><p class="hint">Necesitas una cuenta para salir en el ranking.</p>'}
          ${exit ? '<button id="exit" class="btn ghost"></button>' : ''}
          <p id="error" role="alert"></p>
        </section>
        <section class="card">
          <div class="card-head"><h2>Ranking</h2><span class="card-sub" id="week"></span></div>
          <ol id="speed-ranking" class="list"><li class="empty"><span>Cargando...</span></li></ol>
        </section>
      </div>`
    $('#start')?.addEventListener('click', start)
    if (exit) {
      $('#exit').textContent = exit.label
      $('#exit').addEventListener('click', exit.onClick)
    }
    loadRanking(mine)
  }

  async function start() {
    const mine = ++generation
    clearInterval(timer)
    container.innerHTML = `
      <div class="countdown" id="countdown" role="status"><small>Prepárate</small><b id="count">…</b></div>`
    let data, dictionary, offset
    try {
      data = await db.startSpeedrun()
      offset = data.now - Date.now()
      dictionary = await loadDictionary(data.letters.filter(Boolean), (url) => fetch(url))
    } catch (error) {
      console.error(error)
      if (mine !== generation) return
      intro()
      $('#error').textContent = 'No se ha podido empezar. Revisa la conexión e inténtalo otra vez.'
      return
    }
    if (mine !== generation) return
    const now = () => Date.now() + offset
    const tick = () => {
      const left = data.startedAt - now()
      if (left > 0) {
        $('#count').textContent = Math.ceil(left / 1000)
        return
      }
      clearInterval(timer)
      run(mine, data, dictionary, now)
    }
    timer = setInterval(tick, 100)
    tick()
  }

  function run(mine, data, dictionary, now) {
    const match = createRun(data.letters, data.startedAt)
    let finalMs = null
    container.innerHTML = `
      <div id="stage"></div>
      <div class="actions end-actions" id="run-actions">
        <button id="restart" class="ghost">Reiniciar</button>
        <button id="quit" class="ghost">Salir</button>
      </div>`
    $('#restart').addEventListener('click', start)
    $('#quit').addEventListener('click', intro)

    const view = createView($('#stage'), {
      me: ME,
      settings: SETTINGS,
      now,
      solo: { clockText: () => formatTime(finalMs ?? now() - data.startedAt) },
      async onSubmit({ from, to, text }) {
        const result = createRunMove(match, { from, to, text, dictionary, now: now() })
        if (!result.ok) {
          view.message(ERRORS[result.reason])
          return false
        }
        let ms
        try {
          ms = await db.speedrunMove(data.id, { from, to, word: result.move.word })
        } catch (error) {
          console.error(error)
          if (mine === generation) view.message(ERRORS[error.code] ?? 'No se ha podido enviar. Inténtalo otra vez.')
          return false
        }
        if (mine !== generation) return false
        applyMove(match, result.move)
        view.update(match)
        if (ms == null) view.message(`${result.move.word} ✓  Te quedan ${12 - linesDone(match)}`)
        else {
          finalMs = ms
          finish(mine, ms)
        }
        return true
      },
    })
    view.message('¡Ya!')
    view.update(match)
    view.clock()
    timer = setInterval(() => view.clock(), 100)

    function finish(mine, ms) {
      clearInterval(timer)
      view.clock()
      view.message('')
      showResult(mine, ms)
    }
  }

  async function showResult(mine, ms) {
    const body = document.createElement('div')
    body.className = 'speed-result'
    body.innerHTML = `
      <b class="speed-time">${formatTime(ms)}</b>
      <p class="result-sub" id="place">Mirando el ranking...</p>
      <img id="share-preview" alt="Imagen con tu resultado" hidden />
      <div class="actions">
        <button id="share" class="btn-primary" hidden>Compartir</button>
        <button id="download" hidden>Descargar imagen</button>
      </div>
      <p id="share-message" role="status"></p>`
    openPopup($('#result-slot'), {
      tone: 'win',
      title: '¡Tablero completo!',
      body,
      confetti: true,
      actions: [
        { label: 'Otra vez', kind: 'primary', onClick: start },
        { label: 'Ver ranking', kind: 'ghost', onClick: intro },
        { label: 'Ver tablero', kind: 'ghost', close: true },
      ],
    })

    let ranking = null
    try {
      ranking = await db.speedrunRanking()
    } catch (error) {
      console.error(error)
    }
    if (mine !== generation) return
    const me = ranking?.rows.find((row) => row.me)
    const position = me?.pos
    $('#place').textContent = !me
      ? 'No se ha podido cargar tu posición.'
      : me.ms < Math.round(ms)
        ? `Tu récord sigue siendo ${formatTime(me.ms)} (#${position} esta semana).`
        : `Eres #${position} esta semana.`
    if (!ranking) return

    // La imatge es prepara ara: navigator.share s'ha de cridar just en fer clic.
    let file
    try {
      const blob = await drawResult({
        ms: me?.ms ?? ms, position, username: user.username, week: ranking.week, host: location.host,
      })
      file = new File([blob], 'trivox-speedrun.png', { type: 'image/png' })
    } catch (error) {
      console.error(error)
      return
    }
    if (mine !== generation) return
    const preview = $('#share-preview')
    const reader = new FileReader()
    reader.onload = () => {
      preview.src = reader.result
      preview.hidden = false
    }
    reader.readAsDataURL(file)
    $('#download').hidden = false
    $('#download').addEventListener('click', () => download(file))
    if (canShareFile(file)) {
      $('#download').classList.add('ghost')
      $('#share').hidden = false
      $('#share').addEventListener('click', async () => {
        const text = shareText({ ms: me?.ms ?? ms, position, url: location.origin })
        try {
          await navigator.share({ files: [file], text })
        } catch (error) {
          if (error.name !== 'AbortError') $('#share-message').textContent = 'No se ha podido compartir. Prueba a descargar la imagen.'
        }
      })
    } else {
      $('#download').classList.add('btn-primary')
    }
  }

  intro()
  return () => {
    generation++
    clearInterval(timer)
  }
}
