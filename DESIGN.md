---
name: Ricettario AN10
description: Il ricettario personale del cuoco, da usare in cucina su iPhone e iPad.
colors:
  blu-notte: "oklch(25% 0.038 228)"
  blu-cornice: "oklch(40% 0.075 228)"
  blu-medio: "oklch(52% 0.091 228)"
  blu-logo: "oklch(55.5% 0.107 228.5)"
  blu-vivo-chiaro: "oklch(83.5% 0.062 222)"
  bordo-forte: "oklch(78.8% 0.041 226)"
  bordo-campo: "oklch(86% 0.028 226)"
  bordo-scheda: "oklch(91% 0.021 224)"
  azzurro-segmento: "oklch(91.7% 0.026 224)"
  azzurro-zona: "oklch(95% 0.017 225)"
  fondo-pagina: "oklch(98% 0.006 224)"
  bianco: "#ffffff"
  grigio-testo: "oklch(51% 0.038 226)"
  grigio-chiaro: "oklch(65% 0.034 225)"
  testo-su-cornice: "oklch(92.3% 0.027 221)"
  testo-tenue-su-cornice: "oklch(80% 0.05 223)"
  arancio-azione: "oklch(64.4% 0.192 41.7)"
  arancio-pieno: "oklch(57.5% 0.19 41.7)"
  arancio-scuro: "oklch(54% 0.172 41.6)"
  arancio-velo: "oklch(96.7% 0.019 55)"
  giallo-tempo: "oklch(96.1% 0.068 96.6)"
  giallo-allarme: "oklch(88.3% 0.165 92)"
  giallo-inchiostro: "oklch(49% 0.1 85)"
  ambra-timer: "oklch(53.1% 0.119 65)"
  verde-fatto: "oklch(49% 0.106 154)"
  verde-velo: "oklch(94% 0.04 154)"
  rosa-errore: "oklch(53.9% 0.193 6.5)"
  rosa-velo: "oklch(95% 0.03 6)"
  oro-ospiti: "oklch(95% 0.07 95)"
  indaco-mio: "oklch(45% 0.15 270)"
  indaco-mio-velo: "oklch(93.5% 0.03 270)"
  area-ricette: "oklch(55.5% 0.107 228.5)"
  area-menu: "oklch(52% 0.13 330)"
  area-ingredienti: "oklch(55% 0.11 135)"
  area-vocabolario: "oklch(58% 0.12 70)"
  gestione-cornice: "oklch(27% 0.05 255)"
  gestione-fondo: "oklch(97.5% 0.007 255)"
typography:
  titolo-pagina:
    fontFamily: "-apple-system, SF Pro Text, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(1.375rem, calc(1.375rem + 8 * var(--f)), 1.875rem)"
    fontWeight: 700
    lineHeight: 1.15
  titolo-sezione:
    fontFamily: "-apple-system, SF Pro Text, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(1.0625rem, calc(1.0625rem + 3 * var(--f)), 1.25rem)"
    fontWeight: 700
    lineHeight: 1.2
  passo-corrente:
    fontFamily: "-apple-system, SF Pro Text, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(1.0625rem, calc(1.0625rem + 5 * var(--f)), 1.375rem)"
    fontWeight: 500
    lineHeight: 1.35
  testo:
    fontFamily: "-apple-system, SF Pro Text, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(0.9375rem, calc(0.9375rem + 1 * var(--f)), 1rem)"
    fontWeight: 400
    lineHeight: 1.4
  dettagli:
    fontFamily: "-apple-system, SF Pro Text, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(0.75rem, calc(0.75rem + 1 * var(--f)), 0.8125rem)"
    fontWeight: 400
    lineHeight: 1.35
  controlli:
    fontFamily: "-apple-system, SF Pro Text, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.3
  etichetta-colonna:
    fontFamily: "-apple-system, SF Pro Text, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    letterSpacing: "0.06em"
  timer:
    fontFamily: "-apple-system, SF Pro Text, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(1.625rem, calc(1.625rem + 10 * var(--f)), 2.25rem)"
    fontWeight: 800
    fontFeature: "tnum"
rounded:
  riga: "0.5625rem"
  campo: "0.625rem"
  controllo: "0.75rem"
  scheda: "1rem"
  finestra: "1.25rem"
  pill: "9999px"
spacing:
  gap: "clamp(0.75rem, calc(0.75rem + 10 * var(--f)), 1.375rem)"
  pad: "clamp(0.875rem, calc(0.875rem + 10 * var(--f)), 1.5rem)"
  altezza-campo: "clamp(2.125rem, calc(2.125rem + 6 * var(--f)), 2.5rem)"
  altezza-bottone: "clamp(2.375rem, calc(2.375rem + 6 * var(--f)), 2.75rem)"
  altezza-bottone-cucina: "clamp(2.75rem, calc(2.75rem + 10 * var(--f)), 3.375rem)"
  altezza-piccolo: "clamp(1.875rem, calc(1.875rem + 4 * var(--f)), 2.125rem)"
  azione-riga: "1.875rem"
  bersaglio-tocco: "44px"
components:
  button-primary:
    backgroundColor: "{colors.arancio-pieno}"
    textColor: "{colors.bianco}"
    rounded: "{rounded.controllo}"
    height: "{spacing.altezza-bottone}"
    padding: "0 1.05em"
  button-primary-hover:
    backgroundColor: "{colors.arancio-scuro}"
  button-secondary:
    backgroundColor: "{colors.bianco}"
    textColor: "{colors.blu-notte}"
    rounded: "{rounded.controllo}"
    height: "{spacing.altezza-bottone}"
  button-tonal:
    backgroundColor: "{colors.azzurro-segmento}"
    textColor: "{colors.blu-cornice}"
    rounded: "{rounded.controllo}"
    height: "{spacing.altezza-bottone}"
  button-ghost:
    textColor: "{colors.blu-medio}"
    rounded: "{rounded.controllo}"
  button-danger:
    backgroundColor: "{colors.bianco}"
    textColor: "{colors.rosa-errore}"
    rounded: "{rounded.controllo}"
  button-cucina:
    backgroundColor: "{colors.arancio-pieno}"
    textColor: "{colors.bianco}"
    rounded: "{rounded.controllo}"
    height: "{spacing.altezza-bottone-cucina}"
  icon-button-riga:
    backgroundColor: "{colors.bianco}"
    textColor: "{colors.blu-cornice}"
    rounded: "{rounded.riga}"
    size: "{spacing.azione-riga}"
  input:
    backgroundColor: "{colors.bianco}"
    textColor: "{colors.blu-notte}"
    rounded: "{rounded.campo}"
    height: "{spacing.altezza-campo}"
    padding: "0 0.6em"
  search-field:
    backgroundColor: "{colors.azzurro-zona}"
    textColor: "{colors.blu-notte}"
    rounded: "{rounded.campo}"
    height: "{spacing.altezza-campo}"
  chip:
    backgroundColor: "{colors.bianco}"
    textColor: "{colors.blu-notte}"
    rounded: "{rounded.pill}"
    height: "{spacing.altezza-piccolo}"
  chip-active:
    backgroundColor: "{colors.blu-cornice}"
    textColor: "{colors.bianco}"
  card:
    backgroundColor: "{colors.bianco}"
    rounded: "{rounded.scheda}"
    padding: "{spacing.pad}"
  passo-corrente:
    backgroundColor: "{colors.bianco}"
    textColor: "{colors.blu-notte}"
    typography: "{typography.passo-corrente}"
    rounded: "{rounded.scheda}"
  dialog:
    backgroundColor: "{colors.bianco}"
    rounded: "{rounded.finestra}"
  nav-rail:
    backgroundColor: "{colors.blu-cornice}"
    textColor: "{colors.testo-su-cornice}"
  nav-rail-gestione:
    backgroundColor: "{colors.gestione-cornice}"
    textColor: "{colors.testo-su-cornice}"
  tag-tempo:
    backgroundColor: "{colors.giallo-tempo}"
    textColor: "{colors.giallo-inchiostro}"
    rounded: "{rounded.pill}"
  tag-voto-ospiti:
    backgroundColor: "{colors.oro-ospiti}"
    textColor: "{colors.giallo-inchiostro}"
    rounded: "{rounded.pill}"
  tag-mio-voto:
    backgroundColor: "{colors.indaco-mio-velo}"
    textColor: "{colors.indaco-mio}"
    rounded: "{rounded.pill}"
---

# Design System: Ricettario AN10

> **Stato:** nuovo stile completo su tutte le pagine (restyle fasi 1–8, branch `feat/restyle-frontend`); in attesa delle prove del proprietario (fase 9) prima del rilascio. Aggiornato il 20/11/2026 dal codice, tenendo le decisioni D1–D8.
> Questo file registra le **decisioni di design prese**: chi aggiunge una funzione deve seguirle, non reinventarle. Token in testa (macchina), spiegazioni sotto (persone).
> Fonti: token `app/design-tokens.css` · componenti `components/ds/` (uno per elemento della tavola) · icone `components/icons/` · logo `components/brand/`. Riferimenti visivi: tavola `docs/design/elementi.html` (foto `elementi-*.png`), struttura `docs/design/struttura-*.png`, prototipi `docs/design/ricetta.html` e `docs/design/schermate/`. Contesto prodotto: `PRODUCT.md`.

## Overview

**Creative North Star: «Il Pass»**

Il pass è il bancone della cucina di un ristorante, da dove passano i piatti pronti: un posto ordinato, a portata di braccio, dove si vede subito cosa è in corso e cosa viene dopo. Il ricettario è costruito così. Una cornice blu fissa (navigazione e fila «Sto cucinando»), fogli bianchi dove si legge, zone azzurre dove si raggruppa, e pochi colori accesi che hanno sempre lo stesso significato. È uno strumento da usare con le mani occupate, non una rivista: la precisione e la calma contano più dell'effetto.

Densità media, tutto toccabile con un dito, misure che crescono con lo schermo invece di cambiare disposizione. Il PC è un iPad con più spazio. Niente vetro, niente gradienti, niente testo con opacità: il vecchio stile (gradiente fisso e schede semitrasparenti) è stato scartato proprio perché il contrasto cambiava scorrendo.

**Key Characteristics:**
- Il blu del logo `#0A7EA4` in tre toni con ruoli fissi (cornice, vivo, zone) e una scala di blu sulla stessa tinta.
- Quattro colori secondari, ognuno con **un solo significato**: arancio = azione e quantità, giallo = tempo, verde = fatto, rosa = elimina/errore.
- Font di sistema, cifre allineate per tutto ciò che si conta.
- Layout fluido a container query; un solo punto di rottura legato allo schermo (navigazione a 700px).
- Ogni elemento ha un **codice** della tavola (`3.2`, `8.7`…) e un solo componente.

### Come usare i codici

Ogni elemento della tavola ha un codice (`3.2`, `8.7`…). Nelle richieste di modifica, nei commit e nei commenti del codice si cita il codice: «8.7 passo corrente». Quando un elemento cambia, si aggiornano **insieme** la tavola, questo file e il componente.

## Colors

Una palette fredda costruita sul blu del logo, con accenti caldi rari e parlanti.

### Primary
- **Blu del logo** (`oklch(55.5% 0.107 228.5)`, `#0A7EA4`): ciò che è vivo. Fila e mini-barra «Sto cucinando», focus dei campi, contorno di focus da tastiera, colore di area delle ricette.
- **Blu cornice** (`oklch(40% 0.075 228)`): navigazione, fascia sotto la barra di stato, testate di gruppo, chip filtro attivo, fascia della vetrina, scheda «prossimo menù».
- **Blu notte** (`oklch(25% 0.038 228)`): testo principale e fondi scurissimi (overlay delle finestre).

### Secondary
- **Arancio azione** (`oklch(64.4% 0.192 41.7)`): le quantità (ingredienti, «Ti servono») e il bordo del passo corrente.
- **Arancio pieno** (`oklch(59% 0.19 41.7)`): il fondo dell'unica azione principale della zona (bottone primario, «Fatto», voce attiva della navigazione), con testo bianco. Hover `arancio-scuro`.

### Tertiary
- **Giallo tempo** (`oklch(96.1% 0.068 96.6)`) con **inchiostro** (`oklch(49% 0.1 85)`): timer, attese, tag dei passi di attesa; **giallo allarme** (`oklch(88.3% 0.165 92)`) per il timer scaduto. Numeri del timer su fondo chiaro in **ambra** (`oklch(53.1% 0.119 65)`).
- **Verde fatto** (`oklch(49% 0.106 154)`): spunte, passi fatti, «pronta», comprato.
- **Rosa errore** (`oklch(53.9% 0.193 6.5)`): elimina, errori, sforamento delle quantità.
- **Oro ospiti** (`oklch(95% 0.07 95)`) e **indaco mio** (`oklch(45% 0.15 270)` su `oklch(93.5% 0.03 270)`): voto degli ospiti (6.2) e voto personale (6.3), da non confondere mai.

### Neutral
- **Fondo pagina** (`oklch(96.8% 0.013 224)`, token `sfondo`, dal 03/12/2026: il blu-50 quasi bianco abbagliava su iPad): azzurro pastello pieno, mai gradiente. In Gestione `oklch(96.6% 0.012 255)` (`sfondo-adm`). `blu-50`/`adm-50` restano per righe e hover dentro le schede bianche; `blu-100` scurito a 94,3% per restare staccato dal fondo. Barra dei visitatori `blu-150`.
- **Bianco**: schede dove si legge, finestre, campi.
- **Azzurro zona** (`oklch(95% 0.017 225)`, blu-100) e **azzurro segmento** (`oklch(91.7% 0.026 224)`, blu-120): colonne, zone, ricerca, segmenti, bottone tonale.
- **Bordi**: scheda `blu-150`, campo `blu-200`, maniglie e spunte vuote `blu-250`.
- **Grigio testo** (`oklch(51% 0.038 226)`): testo secondario e dettagli (≥ 4.9:1 su ogni fondo chiaro). **Grigio chiaro** solo per segnaposto e disattivi.

### Named Rules
**La regola del significato unico.** Ogni colore secondario dice una cosa sola, in tutta l'app. Un giallo che non parla di tempo, o un rosa che non è un errore o un'eliminazione, è un bug.

**La regola della zona arancio.** In ogni zona c'è al massimo un'azione arancio. Le altre azioni sono secondarie, tonali o testuali (es. «Inizia a cucinare» è tonale accanto al «Fatto» del passo corrente).

**La regola dei colori di area.** Prugna, oliva, ocra e il blu del logo servono solo a riconoscere un'area (filo laterale, bordo superiore, icona). Mai come fondo pieno, mai per uno stato.

## Typography

**Font:** di sistema (`-apple-system`, SF Pro su iPhone/iPad, `system-ui` altrove), l'unico dell'app.

**Character:** un solo carattere, neutro e leggibilissimo: la personalità la danno il logo, le icone e il colore, non i font.

### Hierarchy
- **Titolo pagina** (700, 22→30px fluido, 1.15): testate di pagina (9.5) e nome della ricetta.
- **Titolo sezione** (700, 17→20px, 1.2): titoli delle schede (`Panel`, `FormCard`).
- **Passo corrente** (500, 17→22px, 1.35): il testo del passo che si sta facendo (8.7), leggibile a un braccio di distanza.
- **Testo** (400, 15→16px, 1.4): tutto il resto. I campi restano a 16px su touch (niente zoom di iOS).
- **Dettagli** (400, 12→13px): righe di dettaglio (2.6) sotto titoli e nomi.
- **Etichetta di colonna** (700, 12px, maiuscolo spaziato): intestazioni dei gruppi nelle liste e nella ricerca.
- **Timer** (800, 26→36px, cifre allineate).

### Named Rules
**La regola delle cifre allineate.** Timer, quantità, voti, contatori e prezzi usano sempre `tabular-nums` (classe `.tabular`).

**La regola della gerarchia senza opacità.** Si gerarchizza con peso e tinta (grigio-blu), mai con l'opacità del testo.

## Layout

Fluido a **container query**: `main` è un contenitore e le pagine decidono sullo spazio che hanno, non sul dispositivo. Un solo punto di rottura legato allo schermo, la navigazione: sotto i 700px barra in basso (9.2), sopra barra laterale (9.1). Soglie di contenitore ricorrenti: 480px (dettagli in riga), 620px (ingredienti e procedura affiancati, griglie a più colonne), 860px (form su due colonne), 1000px (terza colonna del dettaglio).

Spazi fluidi fra blocchi (`--gap` 12→22px) e dentro le schede (`--pad` 14→24px); dentro i componenti padding e icone in em. Margine laterale di pagina `--main-px` (16px, 24px da 640px), che a destra cresce sotto il notch dell'iPhone in orizzontale. La fascia blu in cima copre la barra di stato quando il sito è installato (barra di stato trasparente) e l'area del notch.

## Elevation & Depth

Piatto per scelta: la profondità la danno il tono (fondo `sfondo` → zone azzurre → schede bianche) e i bordi sottili `blu-150`, non le ombre. Le ombre compaiono solo su ciò che galleggia sopra la pagina.

### Shadow Vocabulary
- **Finestra** (`0 18px 50px oklch(25% 0.038 228 / .22)`): `Modal`, ricerca globale.
- **Elemento galleggiante** (`0 6px 18px oklch(25% 0.038 228 / .06–.18)`): barra 11.1 dei form, finto campo di ricerca della vetrina.
- **Controllo sopra un contenuto** (`0 4px 12px oklch(25% 0.038 228 / .14)`): frecce del carosello delle recensioni.
- **Segmento attivo** (`0 1px 2px oklch(25% 0.038 228 / .12)`).

### Named Rules
**La regola del foglio piatto.** Una scheda a riposo non ha ombra. Se sembra che serva un'ombra per staccare una scheda, manca un cambio di tono o un bordo.

## Shapes

Angoli morbidi ma non giocosi: 9px le azioni di riga, 10px i campi e i bottoni piccoli (3.9, torna indietro 9.4, occhio 4.8, icone e «⋯» della testata 9.5), 12px controlli e bottoni, 16px le schede, 20px le finestre, pill solo per chip, etichette e voto. **Ciò che si preme è squadrato** (giro da telefono 26/11/2026: il «torna indietro» a pillola stonava accanto ai bottoni squadrati); restano tondi solo i bottoni che stanno sopra una foto o un piatto (cuore e pentola delle card). Bordi da 1px; tratteggio per «aggiungi» e per «non pronta». Le icone di progetto sono disegnate sulla griglia di lucide (24, tratto 2, estremi tondi), così forme e icone parlano la stessa lingua.

## Components

- **Testata dei dettagli (9.5, rifatta il 26/11/2026)**: due piani. In alto la barra: «torna indietro» 9.4 a sinistra, azioni a destra. Sotto: miniatura · titolo · categorie (etichette 6.13) · tempo e porzioni con le icone. Su contenitore < 620px l'admin vede solo l'occhio 4.8 **senza scritta** e il **menù azioni «⋯» 3.14** (`ActionMenu`: tendina bianca nostra, non nativa, voci da 44px, Elimina in rosa sotto un filetto); da 620px le stesse azioni sono bottoni quadrati (`headerIconCls`). Il visitatore vede PDF e cuore.
- **Quantità degli ingredienti (8.6)**: unità uniformate solo a schermo (`lib/units.ts`: gr → g, qb → q.b., minuscole); le unità-parola («cucchiaino», «spicchi») vanno a capo sotto il numero, più piccole, invece di uscire dalla colonna.
- **Vista compatta dei dettagli** (27/11/2026): per chi cucina con il telefono in mano. Una scelta sola per tutto il sito (Impostazioni → In cucina, o «Vista compatta» nel «⋯» della testata). Accesa: niente foto né extra (voti, recensioni, note, tempi, costi, miniatura), ingredienti e procedura uno sotto l'altro senza schede, passi non correnti su una riga con la freccia che li apre (e mostra «Ti servono»), tutto al 92%. Il passo corrente resta intero.
- **Card ricetta 8.1 allineate**: le card della stessa riga condividono le righe della griglia (subgrid), così nome, dettagli, tag e categoria stanno alla stessa altezza in tutte.
- **6.13 · etichetta di categoria** (scelta il 26/11/2026 fra pallino, occhiello, filetto e fascia): nome su fondo tinto col colore della categoria, identica su card 8.1, riga 8.10 e testata 9.5. Nelle liste sta **in fondo** (una riga: prima categoria + «+N»): dice a che categoria appartiene la ricetta ma non è l'informazione principale.
- **Occhio 4.8 con la scritta**: le due scritte stanno sovrapposte, il bottone ha sempre la larghezza della più lunga e al cambio la scritta rotola (non pronta sale, pronta scende) insieme all'occhio. Mai più cambio di larghezza di colpo.

Ogni componente vive una volta sola in `components/ds/` (o nella cartella della sua area) con il codice della tavola nel commento.

- **Bottoni (3.x)** `Button` / `IconButton`: primario arancio pieno, secondario bianco con bordo, tonale azzurro, testuale `blu-700`, elimina rosa; altezze 38→44px, «da cucina» 44→54px, piccoli 30→34px. Link con aspetto di bottone tramite `buttonClasses`.
- **Azioni di riga (3.12)** `IconButton size="row"` / `rowIconCls`: 30px a vista, 44px toccabili (`hit-44`).
- **Campi (4.x)** `Field` + `TextInput` / `TextArea` / `Select` / `SearchField` / `ReadonlyValue`: sottili (34→40px), bordo `blu-200`, focus con bordo e alone blu del logo; ricerca su fondo azzurro senza bordo.
- **Visibilità (4.8)** `VisibilityToggle`: sempre l'occhio; verde «pronta», tratteggiato grigio «non pronta».
- **Scelte** `Checkbox` (4.9, spunta verde), `Segmented` (4.10, frecce da tastiera), `Chip` (4.11, attivo blu cornice; con `count` mostra il numero di ricette, `disabled` = scelta che darebbe 0 risultati, tratteggiata e in tinta chiara), `RatingInput` (4.12, il voto scelto in arancio), `Switch` (4.13, solo impostazioni).
- **Filtri della libreria (4.14 · 4.15, fase 9)** `RecipeFilters.tsx`, sulla struttura della versione di `main`: 4.14 filtri a tendina — da 860px di contenitore, accanto alla ricerca, bottoni «Categorie ▾» e «Tag ▾» col numero di scelti (bordo e pallino `blu-800`), visibilità (admin) e ordinamento; le tendine escono dal contenitore. Categorie = chip 4.11 col numero di ricette; tag = ricerca + elenco a caselle **ad altezza fissa** (100 tag occupano sempre lo stesso spazio; casella scelta `blu-800`, non il verde di «fatto»). Voci a 0 spente (**conteggi a faccette**). Su contenitore stretto il bottone «Filtri» apre le stesse sezioni in un **foglio dal basso** (`Modal variant="sheet"`, maniglia, angoli in alto, «Mostra N ricette» fisso in fondo). 4.15 ricerca che propone categorie e tag mentre si scrive. Sopra la lista solo la fila dei filtri attivi, togliibili con la ✕. (Da aggiungere alla tavola `elementi.html`.)
- **Etichette (6.x)** `Tag` e derivati: tipo di passo, voto ospiti (oro), mio voto (indaco), non pronta, opzionale, veloce, dosi, sforamento. **6.11** `RatingMedal`: il voto ospiti come medaglia gialla col bordo bianco e una stella piena più scura dietro il numero, appoggiata sul bordo del piatto (8.1, 8.10), sulla tovaglia in alto a destra nella card menù (8.5) o sul bordo del biglietto della data (8.11). **6.12** `MyRatingMedal`: il **mio voto** (voto personale dell'admin) come gemella della 6.11, indaco `mio-ink` col cappello da cuoco dietro il numero intero, un po' più piccola, in basso a sinistra del piatto (8.1, 8.10); sostituisce la scritta «mio N» nei dettagli. Sulla card le due medaglie sono agganciate al **bordo del cerchio a 45°**, non all'angolo del quadrato del piatto: sulle card grandi l'angolo è lontano dal piatto e la medaglia finiva sulla tovaglia. I menù non hanno voto personale.
- **Avanzamento (7.x)** `StepProgress`, `StepNumber`, `ProgressBar`, `TimerRing`, `Skeleton`.
- **Schede**: `Panel` (sezioni dei dettagli, `tone="note"` giallo), `RecipeCard` (8.1/8.2 «Piatto»: foto tonda come un piatto visto dall'alto sulla tovaglia `blu-100`, medaglia 6.11; non pronta = timbro «Non pronta» tratteggiato e inclinato sopra il piatto, testo e medaglia spenti, niente pentola né cuore), `RecipeRow` (8.10 «Carta»: vista a lista come la carta di un ristorante, piatto piccolo, nome · puntini · pentola e cuore, righe senza scheda), `MenuCard` (8.5 «menù stampato»: un menù è l'elenco dei suoi piatti, quindi sulla tovaglia c'è il cartoncino del menù con i nomi delle prime ricette — il dato che distingue un menù e che c'è sempre, anche senza foto —, un solo piatto con una foto se c'è, data 8.12 e voto 6.11 agli angoli in alto sulla tovaglia), `MenuRow` (8.11: biglietto e medaglia, nome · puntini), `DateTicket` (8.12: testata prugna = area menù col giorno della settimana, giorno grande, mese e, in fondo, l'ora del servizio su striscia gialla perché il giallo è il tempo), `CurrentStep` (8.7, bordo arancio). Griglia o lista e card per riga le sceglie chi guarda (`CollectionView`); le card mostrano più dettagli quando sono larghe.
- **Cornice (9.x)** `NavRail`, `TabBar` (cinque voci, tono per chi sei e riquadro arancio che scorre: D9), `CookingRow`/`CookingMiniBar`, `BackLink`, `PageHeader`, **logo di testata** 9.7 (`BrandHeader` in `AppShell`, 25/11/2026: logo orizzontale in cima a ogni pagina e a ogni larghezza, tranne vetrina, accesso e form; sta nella cornice, quindi non sparisce cambiando pagina né durante il caricamento, e la ricerca lo ripete nello stesso punto). **Loader AN10** 10.6 (`components/brand/An10Loader.tsx`): il «10» nell'anello della lente che gira, su un tondo bianco al centro del contenuto, sopra gli skeleton dei `loading.tsx`, dopo 200 ms, con una velatura scura sulla pagina (la navigazione resta sopra). **Scheda «Accedi»** 13.8 del visitatore in cima a `/impostazioni`: fondo `blu-800` come la barra di chi è entrato, «Entra in cucina», una riga, Accedi arancio grande, filigrana «10» in `blu-700`.
- **Messaggi (10.x)** `Modal`/`ConfirmModal`, `Toast`, `EmptyState`, `Banner`, `TimerAlert`, `FormError` (con «Riprova»).
- **Gestione (11–13)** `FormParts` (barra 11.1, blocchi 11.2, righe 11.3/11.4), `ChipSearch`, `AdminTable`, dashboard, costi, timeline.

## Do's and Don'ts

**Da fare**
- Riusare il componente dell'elemento della tavola; se manca, crearlo una volta con il codice nel commento.
- Usare solo i token di `app/design-tokens.css`; misure fluide con le variabili `--h-*`, `--fs-*`, `--gap`, `--pad`.
- Decidere il layout sullo spazio del contenitore (`@min-[620px]:`), non sul dispositivo.
- Tenere i campi a 16px su touch e i bersagli a 44px (`hit-44` se il disegno è più piccolo).
- Dare a ogni stato vuoto un `EmptyState` e a ogni caricamento che può fallire un «Riprova».

**Da non fare**
- Niente gradienti, vetro, `backdrop-blur` o schede semitrasparenti con testo.
- Niente testo con opacità per fare gerarchia.
- Mai due azioni arancio nella stessa zona; mai un colore secondario fuori dal suo significato.
- Mai l'interruttore a levetta per la visibilità «pronta / non pronta» (è sempre l'occhio).
- Mai un layout diverso per il PC: è l'iPad con più spazio.
- Mai due icone per lo stesso concetto; mai il logo animato in loop.

## Decisioni prese

### D1 · Struttura «Pass» (scelta del proprietario, 16/11/2026)
- **iPad / PC:** barra laterale di navigazione a sinistra (9.1); in alto la **fila delle ricette in corso** (8.4) sempre visibile mentre si cucina; sotto, la pagina. Ricetta = **ingredienti e procedura affiancati** (colonna ingredienti a sinistra, procedura a destra), il passo corrente (8.7) è una scheda evidenziata dentro la procedura.
- **iPhone:** barra in basso (9.2), banner «Sto cucinando» (9.3) in cima alla pagina quando c'è qualcosa sul fuoco, ricetta divisa in **Ingredienti / Procedura** con le schede a segmenti (4.10).
- **PC = iPad con più spazio:** stesse zone, colonne più larghe, eventuale terza colonna (foto, voto, recensioni). Mai un layout diverso per il PC.
- **Layout fluido, non per dispositivo** (16/11/2026). C'è un solo punto di rottura legato allo schermo, per la **navigazione**: sotto i 700px barra in basso (9.2), sopra barra laterale (9.1). Tutto il resto decide in base allo **spazio del proprio contenitore** (container query di CSS):
  - pagina sotto i 620px: ingredienti e procedura in due schede (4.10); la fila «in corso» diventa la mini-barra (9.3);
  - pagina dai 620px in su: ingredienti e procedura affiancati, colonne con larghezze elastiche (`clamp`). Comprende **iPad in verticale** (`ricetta-ipad-verticale.png`);
  - pagina dai 1000px in su: terza colonna con foto, voto e recensioni (iPad in orizzontale, PC).

### D2 · Colori: il blu del logo in tre toni (variante 1A)
I colori si scrivono in **OKLCH** (stessi colori dei mockup, solo convertiti). I blu sono una **scala con la stessa tinta (228°)** in cui cambia solo la chiarezza (`--blu-950` … `--blu-50`, elemento 1.14): un tono intermedio si ottiene cambiando la prima cifra, e i toni con la stessa chiarezza hanno lo stesso contrasto. I valori esatti sono i token di `app/design-tokens.css` (copia di riferimento in `docs/design/tokens.css`).

Il blu `#0A7EA4` del logo (`oklch(55.5% 0.107 228.5)`) è il colore principale, usato in **tre toni con ruoli fissi**:

| Tono | Codice | Ruolo | Non usarlo per |
|---|---|---|---|
| Blu scuro `#0B4F68` | 1.2 | cornice: navigazione, testate di gruppo, chip filtro attivo | testo lungo su bianco |
| Blu del logo `#0A7EA4` | 1.3 | ciò che è **vivo**: fila «in corso», mini-barra, focus dei campi, link | sfondi grandi di pagina |
| Azzurri chiari `#E3F1F7` / `#D2E8F1` | 1.5 | zone e colonne (ingredienti, colonne laterali PC), ricerca, segmenti | testo |
| Bianco | 1.7 | schede **dove si legge** (passo, schede ricetta, finestre) | — |

**Colori di area** (16/11/2026, elemento 13.2): ricette = blu del logo, menù = prugna, ingredienti = oliva, categorie e tag = ocra (`--area-*` in `tokens.css`). Servono solo a riconoscere un'area: bordo superiore e icona delle scorciatoie, icone della dashboard e della sotto-navigazione di Gestione, filo laterale delle schede menù. **Mai** come sfondo pieno e mai per indicare uno stato.

Colori secondari, ereditati dallo stile originale, con un **solo significato ciascuno**:
- **Arancio** `#E8590C` (1.9) = l'azione principale della schermata e le quantità. Una sola azione arancio per zona. I **fondi** arancio con testo bianco (bottoni, voce attiva) usano l'`arancio-pieno` un po' più scuro (`oklch(57.5% 0.19 41.7)`: in fase 8 era 59% = 4.45:1, scurito il 30/11/2026 per arrivare a 4.74:1, sopra il minimo AA di 4.5); le quantità restano nell'arancio pieno di sempre.
- **Giallo** `#FFF3BF`/`#FFD43B` (1.10) = tempo: timer, attese. Su fondo chiaro il numero del timer è **ambra** `#9A5B00` (1.11).
- **Verde** (1.12, `oklch(49% 0.106 154)` dalla fase 8 per il contrasto su `verde-50`) = fatto / comprato / pronto.
- **Rosa** `#C2255C` (1.13) = elimina, errori, timer finiti.

Sfondo di pagina **pieno** `#F4F9FB` (1.6): niente più gradiente fisso (vedi problema di contrasto in `CLAUDE.md`), niente vetro/trasparenze per le schede con testo.

### D3 · Tipografia
- Font di sistema (`-apple-system`, SF Pro su iPhone/iPad). Il Courier del vecchio marchio «AN10» (2.9) è sparito con il logo nuovo (D8).
- Ricette senza foto: nelle card e nelle righe a lista il **«10» blu sul piatto bianco** (8.2, 8.10); nelle testate e nelle righe del dettaglio menù il logo bianco su `blu-800` (`NoPhoto`).
- Menù senza foto: il **marchio dei menù** (`An10MenuMark`) nella miniatura della testata del dettaglio: il simbolo «10» del logo **intatto** con l'icona dei menù (cloche 5.23) dritta sopra come un cappello, in proporzione esatta (cloche ×13: il suo tratto diventa quello del logo). Non si ridisegna né il logo né la cloche: se cambia uno dei due, il marchio segue.
- Scala: 28 titolo pagina (2.1) · 20 titolo sezione (2.2) · 12 maiuscolo spaziato per le etichette di colonna (2.3) · **20 per il passo corrente** (2.4, leggibile a un braccio) · 16 testo (2.5) · 13 dettagli (2.6).
- Numeri che cambiano o si confrontano (timer, quantità, voti) con **cifre allineate** (`tabular-nums`).
- Gerarchia con peso e tinta (grigio-blu 1.8), **mai con l'opacità** del testo.

### D4 · Misure e tocco
- Le misure sono **fluide** e in **rem**: crescono con lo spazio disponibile, da 390px (iPhone) a 1440px (PC), con `clamp(min rem, rem + quota di larghezza, max rem)`, e seguono anche la dimensione del testo scelta dall'utente. **Dentro i componenti** padding, spazi e icone sono in **em**, così seguono il testo del componente; bordi, linee sottili e ombre restano in px. Token in `app/design-tokens.css`. Valori di partenza: campi 34→40px (4.x, **sottili**), bottoni 38→44 (3.2–3.9), bottone di cucina 44→54 (3.1), bottoni piccoli 30→34, titolo pagina 22→30, passo corrente 17→22, timer 26→36. Al telefono il dito ha comunque un'area utile di almeno 44px: si allarga l'area toccabile, non il disegno (classe `hit-44`, fase 8).
- Angoli: 10px bottoni piccoli e testata (9.4, 4.8, 3.14), 12px controlli, 14–16px schede, 20px finestre, pill solo per chip ed etichette: ciò che si preme è squadrato.
- Campi a 16px su iPhone/iPad (niente zoom al focus); padding interno ridotto (9→12px).
- **Due interruttori diversi per due cose diverse**: la visibilità «pronta / non pronta» di ricette e menù è sempre l'**occhio** (4.8, con o senza testo), ovunque compaia (form 11.1, testata 9.5, tabella 12.1). L'occhio è **animato** (`AnimatedEye`): la palpebra si chiude, spuntano le ciglia e si traccia la barra; al contrario quando si apre. Nella testata cambia subito al tocco e torna indietro se il salvataggio fallisce. L'interruttore a levetta (4.13) resta solo per le **impostazioni** (schermo acceso, sezioni negli ingredienti, ingrediente nelle statistiche 12.2).

### D5 · Icone
- Azioni generiche: **lucide** (5.1–5.18).
- Concetti del ricettario: **icone fatte apposta** (5.19–5.27: sto cucinando, tipi di passo, menù, spesa, dosi, posate AN10, veloce), disegnate sulla **stessa griglia 24 e tratto 2 con estremi tondi** di lucide, così si mescolano. Vivono in `components/icons/` come componenti con la stessa interfaccia di lucide (`size`, `className`, `strokeWidth`).
- Un concetto = una sola icona in tutta l'app (es. «Menù» è sempre la cloche 5.23).

### D6 · Elementi gemelli
Stessa funzione → stesso componente, in ricette, menù e admin (principio 3 di `PRODUCT.md`):
- un solo bottone (3.x), un solo campo (4.x), una sola etichetta (6.x) per tipo;
- tipi di passo sempre con 6.1 (azzurro preparazione, arancio chiaro cottura, giallo attesa);
- spunte (4.9) uguali per ingredienti, lista spesa e passi;
- voto sempre 4.12 in inserimento, 6.2 (ospiti, oro) e 6.3 (mio, indaco) in lettura;
- conferme distruttive sempre con 10.1.

### D7 · Admin
- **Stessi componenti della parte pubblica, cornice diversa** (16/11/2026): nell'area Gestione la barra laterale passa dal blu scuro all'**inchiostro-indaco** (`--adm-900`) e i fondi si raffreddano (`--adm-50/100/150`); accanto al titolo c'è l'etichetta «riservato» col lucchetto (era «admin»: si confondeva col ruolo, 30/11/2026). Bottoni, campi, tabelle, colori di stato e azione arancio restano identici.
- **Creare è separato dal consultare**, come nella dashboard di produzione: in cima il gruppo **«Crea»** (Nuova ricetta, Nuovo menù, Importa ricette), con schede-azione che hanno il **+ arancio**; sotto **«Consulta e gestisci»** (Ricette, Menù, Ingredienti, Categorie e tag, Recensioni, Utenti), con tessere-numero e freccia, senza +. Nella colonna di navigazione le creazioni stanno sopra, come bottoni, separate da una linea.
- **Hub `/admin` (30/11/2026, mockup `docs/design/schermate/7-hub-admin-v2.html`, scelto dopo tre proposte e due giri di Impeccable):** le cose principali su **ogni** schermo, nelle stesse zone; cambia solo il numero di colonne (1 · 2 · 3). In testata «Nuova ricetta» (l'unica azione arancio), «Nuovo menù» e il menù **«Altro» (13.10)**; poi la scheda del **prossimo servizio (13.9)** — la stessa di `/menu`, ma **indaco** come la navigazione dietro le quinte, così si vede a colpo d'occhio che è roba riservata —, **Da fare** (compare solo ciò che va sistemato), **Novità** (recensioni e cotture), **Archivio** (Ricette, Menù, Ingredienti). Le sezioni usate di rado (Categorie e tag, Statistiche, Importa, Utenti, Aspetto del sito, Profilo, Impostazioni, Esci) stanno in «Altro»: foglio dal basso sotto i 700px di schermo, pannello a destra sopra. Le statistiche hanno una pagina propria. Le sotto-pagine (dal 30/11/2026, al posto della colonna a sinistra) hanno in cima, a ogni larghezza, «‹ Gestione» e **«Sezioni»**: lo stesso pannello di «Altro» con in più Torna a Gestione, Crea e Archivio, pagina corrente segnata «qui». Un'organizzazione sola, quella dell'hub. Le **statistiche** (13.3) su iPad e PC stanno in **una schermata** a caselle (righe calcolate sull'altezza, le caselle in più in una pagina accanto da sfogliare); sul telefono una casella alla volta con la fila dei nomi sempre in vista; «Personalizza» sceglie caselle e ordine per dispositivo. Grafici con Observable Plot, un colore per casella; i voti degli ospiti in `oro-500` (oklch 64% 0,14 84, barre su bianco a 3:1), parente della medaglia 6.11.
- **Modalità cucina, «strada C»** (15/12/2026, mockup `docs/design/schermate/9-cucina-c.html` e `9-cucina-programma-v2.html`, elementi 13.6 e 13.11–13.16): **due viste della stessa pagina**, scelte con un `Segmented` «Programma | Cucina» a destra del titolo (13.12; sotto i 600px di contenitore a tutta larghezza sotto la testata). Sotto la testata, al posto di un riquadro bianco con tutto su una riga, una **fila di blocchi** senza sfondo separati da filetti verticali: etichetta piccola maiuscola sopra, valore grande e dettaglio grigio — su iPad e PC i blocchi si dividono tutta la larghezza col dettaglio a destra del valore, sul telefono stretti col dettaglio sotto — Servizio (20:00 · sab 26/12, sveglia gialla = tempo), Mancano (11 giorni · al servizio), Si inizia (21:30 · ven 18/12) o, partiti, In corso. Si legge da lontano e non tronca nulla. Il prossimo passo non si ripete qui (sta nelle card «Poi» e nell'agenda del telefono), i conteggi nemmeno (titoli dei gruppi, barre). Si apre su Cucina il giorno del servizio o se una ricetta del menù è già in «Sto cucinando», altrimenti su Programma.
  - **Regola degli orari:** il servizio decide solo finché l'admin non sceglie un orario; da lì comandano i suoi (inizio o fine della ricetta, ore fisse dei passi, durate dei passi solo per il menù) e il servizio resta un riferimento per l'avviso «dopo il servizio» (rosa). Due ore fisse incompatibili = avviso, non blocco.
  - **Date in una forma sola**: «ven 18/12», «venerdì 18/12», «sab 26/12 · 15:00» (mai «26 dic»), anche nel dettaglio menù («Inizia sab 26/12 · 15:00») e nel prossimo servizio.
  - **Programma (13.6):** nome e orari **sopra** la barra (niente colonna dei nomi); barra a segmenti per passo, preparazione e cottura piene, **attese sottili** in giallo, pause puntinate, puntina scura = ora fissa, anello rosa = finisce dopo il servizio, passi fatti sbiaditi e passo corrente con l'anello arancio, «3/4» o «✓ fatta» accanto al nome. Nessun colore per ricetta: il colore dice il tipo di passo. Ore vuote ≥ 3 h **piegate** («≈ 8h», «≈ 5 gg», «≈ 5 mesi»), linee «Adesso» e «Servizio», striscia «Mani occupate». **Il periodo è la scala, non un filtro** («4 ore · Da ieri · Settimana · Tutto»: quanto tempo sta in una schermata): le ricette ci sono sempre tutte, la timeline si apre scorsa fino al servizio e **scorre in orizzontale** fino alla prima ricetta; una barra fuori vista lascia il **nome sul bordo** con un chip «‹ ven 18/12 · 21:30 → 21:36» che porta a lei (niente fumetti: sul touch costerebbero un tocco a ricetta); ombre ai lati finché c'è altro da scorrere. Si trascina solo con «Sposta orari» acceso (scatti di 5 min). Testata su una riga da 960px di timeline, sotto due righe fisse (titolo · «Sposta orari», poi periodo e legenda).
  - **Pannello della ricetta (13.11):** a destra sopra i 900px di contenitore (la timeline si stringe), sotto la timeline più stretto. «Cambia orari» (inizio o fine, sposta tutta la ricetta), «Apri in Cucina ›», poi i passi. **L'orario del passo è il comando del passo**: bottoncino con la puntina, pieno `blu-800` se l'ora è fissa, chiaro se no; niente colonna di bottoni a parte.
  - **Editor del passo (13.13)**, uguale nelle due viste: giorno ‹ ›, ora (cambiata = ora fissa), «Durata in questo menù» con **−5 / +5** (il numero sul bottone dice di quanto cambia), «Come nella ricetta», esito prima di salvare, «Togli l'ora fissa».
  - **Cucina:** card in tre gruppi, dentro ogni gruppo in ordine di inizio. **In corso (13.14):** orari della ricetta, passi (7.1), passo corrente 8.7 con **Indietro e «Fatto» piccoli in alto a destra** (slot `aside`) e il **timer da solo nella riga sotto** (partendo si allarga senza spingere i bottoni; «+1 min» scritto), «Poi» con i 2 passi dopo, i cui orari aprono l'editor; in fondo **«Togli»** (smettere di cucinarla: esce da «Sto cucinando», passi azzerati, torna fra le da iniziare — la fila in cima in questa pagina non c'è) e «Segna cucinata». **Da iniziare (13.15):** card piccola con «inizia sab 26/12 · 17:00» (giorno e data sempre), primo passo, «Inizia» tonale in basso a destra. **Cucinate e veloci:** una scheda con una riga per ricetta. Misure normali, non quelle grandi del dettaglio ricetta: su iPad due card affiancate sono larghe come un telefono. Cambio di gruppo **animato solo per le azioni fatte lì** (la card scivola al nuovo posto e si accende), fermo con «Riduci movimento».
  - **Telefono (13.16):** il Programma è **da leggere**, con la scelta «Lista | Timeline» ricordata sul dispositivo (di partenza Lista). **Lista** = agenda («Adesso / Prossimi passi» e le ricette per giorno); **Timeline** = la stessa dell'iPad in versione compatta (corsie più basse, periodi a tutta larghezza, niente legenda); in tutte e due il tocco porta alla card in Cucina. Trascinamento e pannello solo da iPad o PC: sul telefono le modifiche al volo stanno nelle card (orari della ricetta, ora e durata del passo). Stesse zone su ogni schermo (D1), cambia come si mostrano.
- **«Dietro le quinte»** (24/11/2026, con D9): non c'è più una voce «Gestione» nella navigazione. La quinta voce dell'admin (cappello col nome) apre l'hub `/admin`, con due blocchi distinti: **«Il sito»** (tutto ciò che vale per tutti: Crea, contenuti, persone, «Aspetto del sito» con le informazioni sulle card) e **«Tu»**, corto e in fondo (Profilo e password, Impostazioni di questo dispositivo, Esci). Le impostazioni dell'admin stanno nella stessa cornice (sotto-navigazione e indaco). Regola: Gestione = «per tutti», Tu = «solo mio». L'ingranaggio è l'icona delle Impostazioni, mai di Gestione. Schermate prototipo in `docs/design/schermate/` (libreria, menù, dashboard, gestione ricette, catalogo ingredienti, form ricetta; foto `*-iphone.png` e `*-ipad.png`).
L'admin usa gli stessi elementi del resto dell'app più quelli delle sezioni 11–13 della tavola: form di ricetta e menù (11.x), gestione di ricette, ingredienti, categorie, utenti, recensioni e import (12.x), dashboard, costi, link recensioni e timeline di cucina (13.x). Le azioni di riga sono icone piccole (3.12); le azioni su più righe selezionate vanno in una barra scura (12.3).

### D9 · Navigazione: cinque voci e tono per chi sei (24/11/2026, scelto dal proprietario)
- **Cinque voci, uguali per tutti** (9.1, 9.2): Ricette · Menù · Cerca · Preferiti · quinta voce. Visitatore: «Accedi» (persona) → Impostazioni del dispositivo con Accedi in cima; entrato: cappello da cuoco col nome → «dietro le quinte» (vedi D7). Cinque è il massimo perché le scritte della barra in basso stiano su una riga dentro il riquadro attivo.
- **Voce attiva**: riquadro `arancio-pieno` attorno a icona **e** scritta, testo bianco; scivola fra le voci quando si cambia sezione (220 ms, nessun rimbalzo, parte al tocco; fermo con «Riduci movimento»). Vale per tutti: dice *dove sei*. È l'unica cosa arancio della barra (il badge dei Preferiti resta rosa). Cerca è un'azione: si accende finché la ricerca è aperta, poi il riquadro torna sulla pagina.
- **Il tono della barra dice *chi sei*** (eccezione dichiarata alla regola «colori di area mai per uno stato»: il colore della cornice non è un colore di area). Tre toni: **visitatore** barra chiara `blu-100` con icone e scritte `blu-800` e un filo `blu-150` verso la pagina, «Accedi» come pastiglia `blu-800` piena; **entrato** `blu-800`; **dietro le quinte** indaco `adm-900` (D7). Chiaro contro scuro si nota con la coda dell'occhio. Finché la sessione non è nota la barra resta `blu-800` (il cuoco è l'utente di tutti i giorni; il visitatore vede un passaggio di 300 ms).
- **Fascia del notch sempre scura** (`blu-800`, indaco dietro le quinte), anche per il visitatore: da app installata la barra di stato è trasparente con testo bianco (`black-translucent`) e su una fascia chiara non si leggerebbe.
- **Cerca = lente AN10** (9.6, `An10SearchMark`, 24/11/2026): il «10» intatto dentro il vetro di una lente (tratto del logo, manico a 45°), un po' più grande delle altre icone, con la scritta «Cerca» sotto. Barra in basso: al centro, alzata su una **collinetta** dello stesso colore della barra. Barra laterale: in cima, al posto del logo. Il logo così è sempre in vista, anche sull'iPhone. La lente è uguale per tutti: il cappello sopra la lente è stato provato e tolto (alle misure della barra veniva schiacciato); «sei entrato» lo dicono il tono della barra e il cappello col nome della quinta voce.
- **Il logo non porta più alla vetrina `/`**: la vetrina è solo la pagina d'ingresso di chi apre il link (scelta B); poi si naviga con la barra come tutti.
- **«Sto cucinando» su schermo stretto è un banner in cima** (9.3), non più una mini-barra sopra la barra in basso, dove ora c'è la collinetta.

### D8 · Logo (16/11/2026, scelto dal proprietario)
«AN10» con il tratto unico tondo delle icone; ogni lettera nasconde un oggetto: **A** = mattarello, **N** = forchetta, **1** = coltello (manico tondo, lama incavata), **0** = uovo con il pallino. Il simbolo da solo è «10». Sempre a un colore (blu del logo, blu notte, bianco o nero). File in `public/brand/`, componente `components/brand/An10Logo.tsx` (colore = `currentColor`), guida d'uso in `docs/design/loghi/kit/GUIDA.md`, tavola `docs/design/loghi/kit/suite.png`, animazione `docs/design/loghi/kit/logo-animato.html` (nell'app `components/brand/An10LogoAnimated.tsx`, solo nella pagina di accesso, una volta, mai in loop). Le esplorazioni scartate sono in `docs/design/loghi/concetti/` (giri 1-7).

## Da decidere / da completare
- Movimento e transizioni: oggi solo micro-animazioni funzionali (pannelli a comparsa, timer, logo all'accesso), tutte con `prefers-reduced-motion`. Da rivedere nelle prove della fase 9.
- Schermate di avvio per iOS (`apple-touch-startup-image`): non fatte, all'apertura dell'app installata si vede un attimo il fondo bianco.
