# TRIVOX

Joc de paraules en temps real per a 2 a 4 jugadors, inspirat en la mecànica de tancar triangles: unix dues lletres veïnes amb una paraula en castellà i queda't els triangles abans que els teus rivals.

**Jugar:** https://projecte-joc-vanilla.vercel.app

## Índex

- [Regles del joc](#regles-del-joc)
- [Arquitectura](#arquitectura)
- [Estructura del tauler](#estructura-del-tauler)
- [Base de dades](#base-de-dades)
- [Temps real](#temps-real)
- [Tests](#tests)
- [CI/CD](#cicd)
- [Posar-ho en marxa](#posar-ho-en-marxa)

## Regles del joc

1. El tauler és un hexàgon ple de lletres.
2. Tries **dues lletres veïnes**. L'ordre importa.
3. Escrius una paraula en castellà que **comence per la primera lletra i acabe per la segona**. Per exemple, de la `A` a la `O`: `ABRAZO`.
4. Si val, es dibuixa una línia del teu color entre les dues lletres.
5. Qui posa la **tercera línia d'un triangle se'l queda**, encara que les altres dues siguen d'altres jugadors.
6. **No hi ha torns.** Tots juguen alhora. Si dos van a per la mateixa línia, se la queda qui envie abans.

Una paraula val si:

- té almenys les lletres mínimes de la partida (es pot triar des de 3: valen paraules curtes com `ESA`, `OYE` o `MIA`),
- està en el diccionari (els accents no compten, la `Ñ` és diferent de la `N`),
- ningú l'ha usada ja en eixa partida.

El diccionari inclou també conjuncions, preposicions i pronoms (`QUE`, `PERO`, `AUNQUE`, `PORQUE`, `MIENTRAS`...).

### Puntuació

| Acció | Punts |
|---|---|
| Cada lletra de la paraula | 10 |
| Paraula molt comuna / normal / rara / molt rara | +0 / +3 / +6 / +9 |
| Tancar un triangle | +100 (una línia en pot tancar dos: +200) |
| *Palabreja rara*: paraules especials com `ZASCANDIL` o `GALIMATÍAS` | en lloc del bonus de raresa, un bonus a l'atzar de +15 a +65 |
| Letra de oro | +50 |

Entre paraules normals, una de més llarga sempre val més que una de més curta, i entre dues de la mateixa longitud val més la més rara.

### Letra de oro

Cap al final de la partida (entre el 65% i el 85% del temps, o entre els 45 i els 90 segons en el mode sense temps) una lletra del tauler es torna daurada. La primera paraula que comence o acabe en ella s'emporta 50 punts extra.

### Final i guanyador

La partida acaba quan s'esgota el temps o quan s'han tancat tots els triangles. Guanya qui té **més punts que tots els altres**; si els primers empaten, és empat.

El resultat ix sempre en un **pop-up** amb la classificació de tots els jugadors i els botons per a jugar una altra vegada, veure el tauler o tornar a l'inici. Els altres avisos grans també: una sala que ja no existix, l'inici d'una partida online mentre jugues en solitari o el resultat del speedrun.

### Opcions de partida

| Opció | Valors |
|---|---|
| Tauler | Xicotet (7 lletres, 6 triangles), mitjà (19 lletres, 24 triangles), gran (37 lletres, 54 triangles) |
| Mode | Contrarellotge d'1, 3 o 5 minuts, o fins a omplir el tauler (màxim 30 minuts) |
| Lletres mínimes | 3, 4, 5, 6 o 7 (per defecte, 4) |
| Jugadors | 2, 3 o 4 (només online) |
| Sala | Pública o privada (només online) |
| Rival | Altres persones, online, o el bot |

Nivells del bot:

- **Fàcil:** lent, paraules molt comunes, no busca triangles.
- **Mitjà:** tanca triangles quan pot.
- **Difícil:** més ràpid, i evita deixar triangles amb dos costats posats.
- **Expert:** com el difícil, molt més ràpid i amb més vocabulari.

### Partides online: sales i codis

Una partida online és una **sala** de 2, 3 o 4 jugadors.

1. Qui la crea tria el tauler, el temps, les lletres mínimes, el nombre de jugadors i si és **pública** (ix en la llista de la portada) o **privada** (només s'hi entra amb el codi).
2. La sala té un **codi de 5 caràcters**, per exemple `K7M2Q` (sense `I`, `O`, `0` ni `1`, que es confonen). Els amics l'escriuen en «Unirse con código» de la portada.
3. Mentre espera, tots veuen qui ha entrat. L'amfitrió pot **començar** quan hi ha almenys 2 jugadors; si la sala s'òmpli, la partida comença sola (una sala de 2 jugadors comença quan entra el segon).
4. La partida comença 3 segons després, a la mateixa hora per a tots.
5. **Mentre esperes pots jugar en solitari**: el speedrun semanal o una partida contra el bot amb les regles de la sala. Si la partida online comença, ix un avís amb compte arrere i la partida en solitari es tanca.
6. Qui tanca la pàgina i fa més de 45 segons que no dóna senyals se'n va de la sala. Si l'amfitrió la cancel·la, desapareix per a tots.

Cada jugador només pot estar en una sala en espera a la vegada.

### Speedrun semanal

Mode per a una persona: cal dibuixar les 12 línies del tauler xicotet en el menor temps possible, amb paraules de 4 lletres o més i sense repetir-ne.

- El tauler és **el mateix per a tots** i canvia cada dilluns (hora d'Espanya).
- Es pot intentar les vegades que es vulga. En el ranking setmanal compta el millor temps de cadascú.
- També es pot jugar des de la sala d'espera d'una partida online.
- **El temps el mesura el servidor**, des de la fi del compte arrere fins que arriba la dotzena línia.
- En acabar es genera una imatge amb el temps i la posició, per a compartir-la o descarregar-la. No ensenya lletres ni paraules, per a no donar la solució.

## Arquitectura

| Part | Tecnologia |
|---|---|
| Frontend | JavaScript vanilla (mòduls ES), HTML, CSS, SVG. Empaquetat amb Vite |
| Backend | Supabase: Auth, Postgres i Realtime. **Sense el SDK**: `fetch` i `WebSocket` natius |
| Tests | Vitest, cobertura amb V8 |
| Allotjament | Vercel |
| CI/CD | Git hooks, GitHub Actions i Vercel |

```
src/
├── game/        Lògica pura del joc. No toca el DOM ni la xarxa
│   ├── board.js        geometria de l'hexàgon i generació de lletres
│   ├── match.js        regles: validar i aplicar jugades, final, guanyador i classificació (2 a 4 jugadors)
│   ├── words.js        normalització i validació de paraules
│   ├── score.js        puntuació
│   ├── settings.js     opcions de partida
│   ├── bot.js          rival simulat
│   ├── speedrun.js     mode speedrun
│   ├── online.js       reconstrucció d'una partida a partir de les jugades
│   └── dictionary.js   càrrega del diccionari
├── api/         Comunicació amb Supabase
│   ├── auth.js         registre, login i renovació de la sessió (REST)
│   ├── db.js           crides a les funcions de Postgres (REST)
│   └── realtime.js     client de Realtime (WebSocket, protocol Phoenix)
├── pages/       Interfície: inici, login i registre, sala d'espera, partida, speedrun i pop-ups
├── router.js    Rutes amb hash (#/, #/login, #/game, #/match/:id, #/speedrun)
└── main.js      Punt d'entrada
supabase/migrations/   Esquema de la base de dades, versionat
public/dict/           Diccionari, un fitxer per lletra inicial
scripts/               Script que genera el diccionari
tests/                 Tests unitaris
```

La idea principal és la separació: `game/` decidix **què passa**, `api/` **parla amb el servidor** i `pages/` **ho pinta**. Les funcions reben de fora tot el que no controlen (`fetch`, `WebSocket`, l'hora, l'atzar), i per això es poden testar sense navegador ni servidor.

## Estructura del tauler

Un hexàgon de radi `R` es guarda dins d'una matriu de `(2R+1) × (2R+1)`, en un **array pla**: la casella (fila, columna) és l'índex `fila * costat + columna`. Dos cantons de la matriu no s'usen i valen `null`.

Amb el tauler mitjà (`R = 2`, matriu de 5×5):

```
  la matriu            els índexs            com es dibuixa

  .  .  x  x  x     .   .   2   3   4           2   3   4
  .  x  x  x  x     .   6   7   8   9         6   7   8   9
  x  x  x  x  x    10  11  12  13  14      10  11  12  13  14
  x  x  x  x  .    15  16  17  18   .        15  16  17  18
  x  x  x  .  .    20  21  22   .   .          20  21  22
```

Dues caselles són veïnes si una està a la dreta, a baix, o en la diagonal de baix a l'esquerra de l'altra. A partir d'això es calculen les línies (arestes) i els triangles:

| Tauler | Radi | Matriu | Lletres | Línies | Triangles |
|---|---|---|---|---|---|
| Xicotet | 1 | 3×3 | 7 | 12 | 6 |
| Mitjà | 2 | 5×5 | 19 | 42 | 24 |
| Gran | 3 | 7×7 | 37 | 90 | 54 |

L'estat d'una partida en memòria són tres coses: `letters` (la matriu), `edges` (per a cada línia, `null` o `{ owner, word }`) i `triangles` (per a cada triangle, `null` o qui l'ha tancat). Una jugada només modifica **una línia i, com a molt, dos triangles**: el tauler s'actualitza parcialment.

Les lletres es generen de manera que dues veïnes mai siguen la mateixa lletra i que cada parell tinga almenys 50 paraules conegudes possibles, perquè no isquen línies impossibles.

## Base de dades

L'esquema està en [`supabase/migrations/`](supabase/migrations/).

```
auth.users (Supabase)
     │ 1:1
     ▼
  profiles ──────┐ host
  id             │
  username       ▼
  created_at   games ◄──────── moves
               id              game_id
               host            seq
               size            player
               minutes         from_node
               min_length      to_node
               max_players     word
               is_private      points
               code            created_at
               letters
               created_at
               seen_at
               started_at
                  ▲
                  │ de 2 a 4 jugadors per sala
             game_players
             game_id, player
             slot
             seen_at
```

### `profiles`

El nom públic de cada jugador. Es crea automàticament amb un trigger quan algú es registra. Email intern i contrasenya els gestiona Supabase Auth en `auth.users`: l'usuari només escriu nom i contrasenya, i l'app construïx l'email a partir del nom.

### `games`: una fila per sala o partida

| Columna | Tipus | Contingut |
|---|---|---|
| `id` | `uuid` | Identificador |
| `host` | `uuid` | Qui l'ha creada |
| `size` | `text` | `small`, `medium` o `large` |
| `minutes` | `int` | 1, 3 o 5. `0` = fins a omplir el tauler |
| `min_length` | `int` | Lletres mínimes per paraula, de 3 a 7 |
| `max_players` | `int` | Jugadors de la sala, de 2 a 4 |
| `is_private` | `boolean` | Una sala privada no ix en la llista de la portada |
| `code` | `text` | Codi de 5 caràcters per a entrar. Únic entre les sales en espera |
| `letters` | `jsonb` | L'array pla amb les lletres |
| `created_at` | `timestamptz` | Quan s'ha creat |
| `seen_at` | `timestamptz` | Últim senyal de l'amfitrió mentre espera. Si fa més d'un minut, deixa d'eixir en la llista |
| `started_at` | `timestamptz` | Inici de la partida: 3 segons després que l'amfitrió la comence o que la sala s'òmpliga. `null` mentre la sala espera |

### `game_players`: els jugadors de cada sala

| Columna | Tipus | Contingut |
|---|---|---|
| `game_id` | `uuid` | Sala |
| `player` | `uuid` | Jugador. Clau primària junt amb `game_id` |
| `slot` | `int` | Lloc dins la sala, d'1 a 4 (l'amfitrió és l'1). Únic dins la sala |
| `seen_at` | `timestamptz` | Últim senyal d'este jugador en la sala d'espera. Si fa més de 45 segons, se'l lleva de la sala |

### `moves`: una fila per jugada

| Columna | Tipus | Contingut |
|---|---|---|
| `game_id` | `uuid` | Partida |
| `seq` | `int` | Número de jugada: 1, 2, 3... Clau primària junt amb `game_id` |
| `player` | `uuid` | Qui l'ha feta |
| `from_node`, `to_node` | `int` | Les dues caselles, en l'ordre triat |
| `word` | `text` | La paraula. Única dins de la partida |
| `points` | `int` | Punts, incloent els triangles tancats. Els calcula Postgres |
| `created_at` | `timestamptz` | Quan s'ha fet, amb l'hora del servidor |

### Com es guarda una partida

**El tauler no es guarda: es guarden les jugades.** Per a saber com està una partida es comença amb el tauler buit i s'apliquen les files de `moves` en ordre de `seq` ([`online.js`](src/game/online.js)). Avantatges:

- cada jugada és un `INSERT` xicotet, no cal reescriure el tauler,
- si un jugador recarrega la pàgina, recupera la partida sencera,
- els dos jugadors arriben sempre al mateix estat.

El **ranking tampoc es guarda**: la funció `ranking()` el calcula a partir de les partides acabades.

### Speedrun: `speedrun_boards`, `speedruns` i `speedrun_moves`

| Taula | Contingut |
|---|---|
| `speedrun_boards` | 104 taulers preparats. La setmana decidix quin toca |
| `speedruns` | Un intent: `player`, `week` (el dilluns de la setmana), `started_at` i `finished_at`. El temps és la diferència entre les dues hores, posades per Postgres |
| `speedrun_moves` | Les línies d'un intent: `run_id`, `from_node`, `to_node`, `word` |

El ranking setmanal es calcula amb el millor intent acabat de cada jugador en la setmana actual. No cal esborrar res els dilluns.

### Funcions

El navegador no escriu mai en `games` ni `moves`. Totes les taules de joc tenen RLS activat i cap policy, i tot passa per estes funcions:

| Funció | Què fa |
|---|---|
| `create_game` | Crea una sala en espera amb el seu codi i hi posa l'amfitrió |
| `ping_game` | Cada jugador diu que continua en la sala d'espera |
| `cancel_game` | L'amfitrió esborra la seua sala en espera |
| `leave_game` | Un jugador ix d'una sala en espera |
| `join_game` | S'unix a una sala de la llista. Si s'òmpli, la partida comença. Si dos ho intenten per a l'últim lloc, només entra un |
| `join_game_by_code` | S'unix a una sala (pública o privada) amb el codi |
| `start_game` | L'amfitrió comença la partida (mínim 2 jugadors) |
| `get_game` | Torna la sala o la partida amb els jugadors i les jugades. Només als jugadors |
| `play_move` | Valida i guarda una jugada |
| `waiting_games` | Sales públiques en espera, per a la portada |
| `ranking` | Els 20 millors jugadors. En una partida de 3 o 4 guanya qui té més punts que tots els altres |
| `start_speedrun` | Obri un intent i torna el tauler de la setmana |
| `speedrun_move` | Valida i guarda una línia. Amb la dotzena, tanca l'intent i torna el temps |
| `speedrun_ranking` | Els 20 millors temps de la setmana, més el de qui ho pregunta |

`play_move` bloqueja la fila de la partida (`SELECT ... FOR UPDATE`). Així, **si dos jugadors reclamen la mateixa línia en el mateix instant, Postgres decidix qui ha arribat primer** i a l'altre li torna `edge-taken`.

### Què es valida en cada lloc

| Comprovació | Navegador | Base de dades |
|---|:---:|:---:|
| El jugador és de la partida | | ✅ |
| La partida ha començat i no ha acabat | ✅ | ✅ |
| Les lletres són veïnes | ✅ | ✅ |
| La línia està lliure | ✅ | ✅ |
| Comença i acaba per les lletres correctes | ✅ | ✅ |
| Longitud mínima | ✅ | ✅ |
| La paraula no s'ha usat | ✅ | ✅ |
| Les lletres del tauler són lletres | | ✅ |
| **La paraula està en el diccionari** | ✅ | ❌ |
| **La raresa de la paraula** | ✅ | només el rang |
| **Els punts extra** (*palabreja* i letra de oro) | ✅ | només el rang (0 a 120) |

Les tres últimes les decidix el client, tal com planteja l'enunciat. Algú que cride l'API a mà podria ocupar línies amb paraules inventades o sumar-se punts extra, i eixos punts contarien per al ranking. Per a una versió més segura, el diccionari i el càlcul dels bonus s'haurien de fer en `play_move`.

## Temps real

[`realtime.js`](src/api/realtime.js) parla directament amb Supabase Realtime per WebSocket.

1. El jugador A envia la jugada a `play_move` (REST).
2. Si Postgres l'accepta, A envia un avís pel canal `game:<id>`.
3. B rep l'avís i demana la partida amb `get_game`.
4. B reconstruïx el tauler i el pinta.

El WebSocket només porta l'avís de "hi ha novetats"; **la font de veritat és sempre la base de dades**. A més, els clients pregunten cada 3 segons, per si s'ha perdut algun avís o s'ha tallat la connexió.

La sala d'espera funciona igual: quan algú entra, ix o l'amfitrió comença, s'envia un avís i tots tornen a demanar `get_game`. Mentre la sala espera, cada jugador diu cada 10 segons que continua ahí (`ping_game`).

## Tests

```bash
npm test            # passar els tests
npm run coverage    # tests + informe de cobertura
```

190 tests unitaris amb Vitest. La lògica del joc (`src/game/`) i la comunicació amb el servidor (`src/api/`) tenen un **100% de cobertura** en sentències, branques, funcions i línies, i està configurat com a mínim obligatori en [`vite.config.js`](vite.config.js): si baixa, els tests fallen. La interfície no es testa.

| Fitxer de test | Què comprova | Com |
|---|---|---|
| `board.test.js` | Geometria dels tres taulers i generació de lletres | Compta línies i triangles, mesura que totes les línies siguen iguals i genera taulers comprovant que no hi ha línies impossibles |
| `words.test.js` | Accents, Ñ, inici, final, longitud (des de 3 lletres), repetides | Taules de casos amb `it.each` |
| `score.test.js` | Punts i raresa | Inclou la propietat "una paraula més llarga sempre val més" |
| `match.test.js` | Jugades, triangles, final, guanyador i classificació de 2 a 4 jugadors (empats inclosos) | L'hora es passa com a paràmetre, així es testa el final d'una partida de 30 minuts sense esperar |
| `settings.test.js` | Opcions vàlides (lletres mínimes de 3 a 7, 2 a 4 jugadors) i duracions | Taules de casos |
| `bot.test.js` | Els quatre nivells del bot | L'atzar es passa com a paràmetre, per a fer-lo predictible |
| `online.test.js` | Reconstrucció d'una partida | Llistes de jugades, incloses invàlides i fora de temps |
| `speedrun.test.js` | Regles del speedrun, format del temps i de la setmana | Ompli un tauler sencer i comprova que no acaba abans de la dotzena línia |
| `dictionary.test.js` | Càrrega del diccionari | `fetch` fals, incloent l'error 404 |
| `auth.test.js` | Registre, login, logout, renovació del token | `fetch`, `localStorage` i rellotge falsos. Inclou errors de xarxa, 4xx i 5xx |
| `db.test.js` | Cada crida a la base de dades, incloses les de les sales i els codis | `fetch` fals: es comprova URL, capçaleres, cos i errors |
| `realtime.test.js` | Protocol del WebSocket | `WebSocket` fals i temporitzadors falsos: connexió, heartbeat, avisos (també un avís enviat abans d'entrar al canal) i reconnexió |

## CI/CD

1. **En local:** un hook `pre-push` ([`.githooks/pre-push`](.githooks/pre-push)) passa els tests amb cobertura. Si fallen, el push es cancel·la. S'activa sol en fer `npm install`.
2. **GitHub Actions** ([`deploy.yml`](.github/workflows/deploy.yml)): en cada push a `main` torna a passar els tests i, només si passen, aplica a Supabase les migracions noves.
3. **Vercel** ([`vercel.json`](vercel.json)): executa els tests abans de compilar. Si fallen, no es publica.

## Posar-ho en marxa

Cal Node 24 i un projecte de Supabase.

```bash
git clone https://github.com/jaumetur3W/projecte-joc-vanilla.git
cd projecte-joc-vanilla
npm install
```

Crea un fitxer `.env` en l'arrel (no es puja a Git):

```
VITE_SUPABASE_URL=https://<projecte>.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
```

En Supabase:

1. Desactiva **Authentication → Sign In / Providers → Email → Confirm email**.
2. Aplica les migracions: `npx supabase db push --remote="<connexió Session pooler>"`.

I ja està:

```bash
npm run dev
```

Per a desplegar-ho:

- **Vercel:** importar el repositori i afegir les dues variables `VITE_*`.
- **GitHub:** crear el secret `SUPABASE_DB_URL` amb la cadena de connexió *Session pooler*. Porta la contrasenya de la base de dades: no ha d'anar en cap fitxer del repositori.

## Crèdits

- Paraules: [an-array-of-spanish-words](https://www.npmjs.com/package/an-array-of-spanish-words) (MIT).
- Freqüències per a calcular la raresa: [FrequencyWords](https://github.com/hermitdave/FrequencyWords), de Hermit Dave (CC BY-SA 4.0).
- Tipografies: Fredoka i Caveat (SIL Open Font License), via Fontsource.
