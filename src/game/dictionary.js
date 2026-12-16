// Comunicació amb els fitxers del diccionari. fetchFn arriba com a
// paràmetre perquè els tests puguen passar-ne un de fals.

export function fileFor(letter) {
  return letter === 'Ñ' ? 'enye.json' : `${letter.toLowerCase()}.json`
}

// Afig a `dictionary` (Map paraula -> raresa) el contingut d'un fitxer.
export function addLevels(dictionary, levels) {
  levels.forEach((text, rarity) => {
    for (const word of text.split(' ')) if (word) dictionary.set(word, rarity)
  })
  return dictionary
}

export async function loadDictionary(letters, fetchFn) {
  const dictionary = new Map()
  await Promise.all(
    [...new Set(letters)].map(async (letter) => {
      const response = await fetchFn(`/dict/${fileFor(letter)}`)
      if (!response.ok) throw new Error(`No s'ha pogut carregar el diccionari (${letter}): ${response.status}`)
      addLevels(dictionary, await response.json())
    }),
  )
  return dictionary
}
