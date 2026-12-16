// Selector de nivell de la pàgina principal.
import { LEVELS } from '../game/levels.js'

export const levelPicker = (selected) => `
  <fieldset class="levels">
    ${Object.entries(LEVELS).map(([id, { label, minLength }]) => `
      <label>
        <input type="radio" name="level" value="${id}" ${id === selected ? 'checked' : ''} />
        <b>${label}</b><small>${minLength}+ letras</small>
      </label>`).join('')}
  </fieldset>`
