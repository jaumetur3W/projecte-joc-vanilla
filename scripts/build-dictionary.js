// Genera el diccionari del joc. Només cal executar-lo si es vol regenerar:
//   node scripts/build-dictionary.js ruta/a/es_50k.txt
// Fonts:
//   paraules:    npm an-array-of-spanish-words (MIT)
//   freqüències: github.com/hermitdave/FrequencyWords, content/2018/es/es_50k.txt (CC BY-SA 4.0)
//
// Eixida:
//   public/dict/<lletra>.json  -> 5 strings, una per raresa (4 = palabreja rara), paraules separades per espais
//   src/game/pairs.json        -> { "AO": 123 }: quantes paraules conegudes (de 4 lletres o més) comencen per A i acaben en O
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { normalize, MIN_LENGTH } from '../src/game/words.js'
import { fileFor } from '../src/game/dictionary.js'
import palabrejas from '../src/game/palabrejas.json' with { type: 'json' }

const frequencyFile = process.argv[2]
if (!frequencyFile) throw new Error('Ús: node scripts/build-dictionary.js ruta/a/es_50k.txt')

// Les de 3 lletres no compten per a generar el tauler: només valen en les partides que les permeten.
const PAIRS_MIN_LENGTH = 4

const palabrejasSet = new Set(palabrejas.map(normalize))

const rank = new Map()
readFileSync(frequencyFile, 'utf8').split('\n').forEach((line, i) => {
  const word = normalize(line.split(' ')[0])
  if (word && !rank.has(word)) rank.set(word, i)
})

function rarityOf(word) {
  if (palabrejasSet.has(word)) return 4
  const r = rank.get(word)
  if (r === undefined) return 3
  if (r < 5000) return 0
  if (r < 20000) return 1
  return 2
}

const words = new Set([
  ...createRequire(import.meta.url)('an-array-of-spanish-words')
    .map(normalize)
    .filter((w) => w.length >= MIN_LENGTH && /^[A-ZÑ]+$/.test(w)),
  ...palabrejasSet,
])

const files = {}
const pairs = {}
for (const word of [...words].sort()) {
  const rarity = rarityOf(word)
  ;(files[word[0]] ??= [[], [], [], [], []])[rarity].push(word)
  if (rarity < 3 && word.length >= PAIRS_MIN_LENGTH) {
    const key = word[0] + word.at(-1)
    pairs[key] = (pairs[key] ?? 0) + 1
  }
}

rmSync('public/dict', { recursive: true, force: true })
mkdirSync('public/dict', { recursive: true })
for (const [letter, levels] of Object.entries(files)) {
  writeFileSync(`public/dict/${fileFor(letter)}`, JSON.stringify(levels.map((l) => l.join(' '))))
}
writeFileSync('src/game/pairs.json', JSON.stringify(pairs))
console.log(`${words.size} paraules, ${Object.keys(files).length} fitxers`)
