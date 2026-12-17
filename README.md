# Dispositivo di negoziazione · Alta Lessinia

Prototipo di console multispecie su due pagine:

- **`index.html`, la tavola**: redesign di dicembre 2026 (Figma "Interfaccia nuova", tre frame: Territorio, Presenze, Conflitti; riferimenti in `IMMAGINI REFERENCE/`). Fondo nero, tutto in Silvana Text (`fonts/`). A sinistra la tavola dell'Alta Lessinia, sotto la legenda su quattro colonne. A destra **NECESSITÀ**: gli otto verbi con valore e barra (sopra *Homo sapiens*, sotto *Canis lupus*), i quattro quadranti (Risorse, Spazi, Limiti, Continuità) e il radar con un quadrilatero per specie. Sotto, la sezione del livello della mappa: **TERRITORIO** (boschi, pascoli e praterie in % della tavola, strade in % delle strade aperte), **PRESENZE** (% della tavola occupata da *Canis lupus* e da *Homo sapiens*); accanto a ogni numero lo scarto in punti dall'inizio della seduta (tutti gli slider a 50), per esempio "+2 punti", **CONFLITTI** (l'ultimo caso della seduta, come notizia). Le frasi del verbale (W in `js/config.js`) per ora non sono sulla tavola.
- **`console.html`, gli 8 slider**: 4 azioni di *Homo sapiens* (MONITORARE, PRESIDIARE, ABITARE, ALLEVARE) e 4 comportamenti di *Canis lupus* (NUTRIRSI, ATTRAVERSARE, CONFINARE, RIPRODURSI). In installazione va su un secondo schermo.

- **`trattato.html`, il Trattato generativo**: i quattro atti: `trattato.html` apre l'Atto I (alimentazione), `?atto=2` l'Atto II (attraversamento), `?atto=3` l'Atto III (prossimità), `?atto=4` l'Atto IV (riproduzione). In cima al banco quattro bottoni (o le frecce ← →) passano da un atto all'altro. Testi e riformulazioni vengono da `TRATTATO.pdf`. Il testo si modifica con gli stessi slider. Ogni atto è legato a una coppia: la Riformulazione la muove la coppia dell'atto (Atto I: NUTRIRSI e ALLEVARE, nove punti; Atto II: ATTRAVERSARE e ABITARE, dieci punti; Atto III: CONFINARE e PRESIDIARE, otto punti; Atto IV, RIPRODURSI e MONITORARE: in redazione). I punti vengono riscritti uno alla volta e l'originale resta visibile sotto l'ink bleed. La Voce (peso del carattere) la muovono gli altri tre slider di *Canis lupus*. Accanto alla colonna del ledwall c'è un banco che spiega che cosa modifica ogni slider. Decisioni e storia del prototipo sono in `trattato/docs/PROTOTIPO_ATTO1.md`, il testo integrale in `trattato/docs/TRATTATO.md`.
- **`stanza.html`, la stanza**: le due sale dell'allestimento ricostruite in Blender e viste come nuvole di punti; la navigazione riprende bidsforsurvival.com. **Sala 1**: il ledwall a 4 pannelli, con i quattro atti vivi, uno per pannello (`trattato.html?ledwall&atto=N` in un iframe, seguono gli slider); poi rack e monitor, fototrappola, stendardi, tavolo e dossier. **Sala 2 · negoziazione**: tavolo, prototipo, teli, stampante, schermo sospeso, proiezione. Si gira attorno al centro della sala (solo rotazione). Un clic su un oggetto porta la camera sulla sua inquadratura (le camere di Blender) e il resto della sala si sfalda; Esc o un clic tornano indietro. ‹ › o le frecce cambiano sala; P o il nome della sala aprono la pianta, con tutte le sale viste da lontano. Si disegna solo la sala in cui si è, e la sua nuvola si scarica quando ci si va; gli iframe del trattato si svuotano fuori dalla Sala 1. L'indirizzo ricorda dove si è (`#sala1`, `#sala2`, `#pianta`). Three.js e le nuvole li carica solo questa pagina, in `vendor/three/` e `stanza/`; le altre pagine non cambiano. Per rigenerare le nuvole dopo una modifica alla scena, apri `render_artefatti.blend` ed esegui `tools/esporta_stanza.py` (Text Editor › Run Script). Lo script scrive `stanza/stanza.json` e, per ogni sala, `<sala>.bin` più `<sala>_pianta.bin`. Colori e luce li legge Cycles dai materiali veri (immagini, procedurali, ombre, rimbalzi, schermi accesi). Con `STANZA_SALE=sala2` riesporta una sola sala. Le sale, gli oggetti attivi e le loro camere sono elencati in cima allo script.
- **`suono.html`, il suono**: la colonna sonora ambient, scritta in [Strudel](https://strudel.cc). La pagina ascolta la tavola come il trattato e ne ricava poche **macro** tra 0 e 1 (`instabilita`, `moto`, `volume`, più il valore di ciascuno degli otto slider così come lo mostra la tavola; la pagina li legge soltanto e non cambia come gli slider si muovono; il calcolo è provvisorio, in `js/suono.js`). La **partitura** è codice Strudel in `suono/base.strudel.js` e legge le macro con `macro('nome')`: più la seduta è instabile, più la base diventa grunge e lo-fi. Nella quiete: fondo, gocce rade, orologio, una cassa lenta. La macro `spinta` sale con il conflitto oppure con lo spazio che *Homo sapiens* si prende (la media dei suoi quattro slider oltre il centro), di più se salgono entrambi: con la spinta la musica accelera (ciclo da 4 a 3,3 secondi), la cassa passa da due a quattro colpi e poi alle sincopi, entrano un basso scuro e appena saturo (attrito) e un ticchettio secco (gratta), sale la grana e un filtro lo-fi stringe la banda. Gli slider di *Canis lupus* agiscono uno per uno: NUTRIRSI → fondo più pesante; ATTRAVERSARE → gocce sparse da sinistra a destra; CONFINARE → gocce più vicine; RIPRODURSI → gocce più fitte. La macro `conflitto` usa il valore `conflitto` (0–1) se la tavola lo manda nello stato; per ora non lo manda e vale l'instabilità. Partiture precedenti in `suono/` (`richiami`, `vento`, `asettica`, `impulso`, `asciutta`, `completa`), da aprire con `suono.html?partitura=nome`. Il suono segue gli slider anche quando la pagina è in secondo piano. La stessa partitura si prova su strudel.cc (istruzioni in cima al file). *Avvia il suono* (o la barra spaziatrice) parte e, se suona già, ricarica la partitura dopo una modifica; *a mano* muove le macro senza la tavola, per comporre. Sotto, **Strati e parametri**: ogni strato della partitura (dichiarato con `strato(...)`) ha muto, solo, una spia e i suoi parametri (dichiarati con `par(...)`) come cursori; i valori mossi restano nel browser e *Copia i valori* li copia come testo. `?partitura=nome` carica `suono/nome.strudel.js`. Strudel è in `vendor/strudel/` e funziona offline; le altre pagine non lo caricano.

La simulazione gira nella tavola. La console le manda i gesti e riceve lo stato (`js/link.js`, BroadcastChannel).

La tavola non disegna i viventi. Mostra le loro **presenze**: dove passa *Canis lupus*, dove sta *Homo sapiens*, dove le due presenze si toccano (zone di conflitto) e dove si attraversano (corridoi e attraversamenti).

I testi dell'interfaccia seguono `LESSICO_TRATTATO.md`: l'interfaccia è scritta come gli atti di una seduta del Trattato. "Il modello assume" segna i legami della simulazione che non hanno appoggio nelle schede di `FONTI.md`.

## Come avviarlo

Con un server locale, che serve perché le due pagine si parlino in modo affidabile (e per MIDI e seriale):

```bash
python3 -m http.server 8420
```

poi apri <http://localhost:8420/index.html> e <http://localhost:8420/console.html>, anche con il tasto `C` dalla tavola. Da `file://` le pagine provano a parlarsi attraverso localStorage, ma non è garantito.

La tavola è disegnata sulle coordinate del riferimento (2576 × 1449) e si scala per riempire lo schermo senza deformarsi: rende al meglio su schermi 16:9.

| Tasto | Azione |
|---|---|
| trascina uno slider (console) | lo tieni: diventa input puro |
| frecce su uno slider (console) | ±2, con Maiusc ±10 |
| `C` (tavola) | apre la console in una finestra |
| `T` (tavola) | apre il trattato in una finestra |
| `←` `→` (trattato) | atto precedente e successivo |
| `1` `2` `3` · `I` · `H` (trattato) | formato del ledwall (9:16, 1:2, 1:3) · inverti · nascondi il banco (`trattato.html?ledwall`: solo la colonna, a tutta pagina) |
| manopola sopra gli slider (console) · `1` `2` `3` (tavola) | livello della tavola: 1 territorio, 2 + presenze, 3 + conflitti (si parte da 3) |
| `R` / **reset** | tutto a 50 |
| `D` (tavola) | debug: valori, ancore, statistiche, MIDI/seriale |
| `F` | schermo intero |

## Il pannello

- **Verbi**: il valore dello slider e la direzione dell'ultimo movimento. Il triangolo è pieno mentre lo slider si muove.
- **Elementi del territorio**: Branchi, Incontri, Cani da guardiania e Uccisioni. Non sono sul pannello: muovono la mappa (`js/territory.js`) e gli eventi (`js/eventi.js`). Hanno la forma `50 + Σ peso × (slider − 50)`, tra 0 e 100, e leggono solo gli slider: si calcolano in `calcolaElementi()` (`js/simulation.js`). I valori sono nel pannello di debug (tasto `D`).
- **Quadranti**: le quattro necessità, uguali per le due specie: Risorse, Spazi, Limiti, Continuità. In alto *Homo sapiens* (tacche nere), in basso *Canis lupus* (tacche brune). Hanno la forma `50 + Σ peso × (slider − 50)` sugli 8 slider (`calcolaStato()` in `js/simulation.js`): ogni peso dice da solo quanto uno slider sposta una necessità.
- **Stato della convivenza**: combina lo squilibrio tra le necessità medie delle due specie e il conflitto. Se la convivenza è stabile, la scritta STABILE è scura e le linee sono dritte. Quando non lo è, la scritta si schiarisce, diventa INSTABILE e le linee vanno a zig-zag.
- **Stato del conflitto**: 18 barre, quante ne dice il conflitto simulato.
- **Grafico**: ogni punto è un evento della seduta. Asse x: il tempo (ultime 8 settimane, scorre). Asse y: l'intensità.
- **Ultimo evento e verbale**: l'ultimo evento simulato (`js/eventi.js`, calendario simulato che parte dalla data di apertura, un giorno ogni 1,5 s) e le frasi più recenti della negoziazione (`DN.config.W`).
- **Sulla tavola**: □ (animale da allevamento ucciso) e × (*Canis lupus* ucciso) sono gli eventi **simulati** delle ultime settimane.

Passando il mouse sulla tavola leggi la cella: uso del suolo, presenze, tipo di conflitto e costo per entrambi. Sui nodi e sugli eventi simulati compaiono le schede.

## Come funziona la negoziazione

1. **Si muovono solo gli slider di *Homo sapiens*.** I quattro di *Canis lupus* si possono afferrare, ma al rilascio tornano dove il sistema li vuole: li sposta solo il sistema. Uno slider lasciato resta dove l'hai messo.
2. **Gli altri rispondono, durante il gesto.** Solo *Homo sapiens* spinge, con i pesi della matrice in `js/config.js`. All'inizio del gesto si salvano le posizioni di partenza. Uno slider di *Homo sapiens* spinto va a `partenza + peso × spostamento della sorgente` (es. ABITARE → ALLEVARE → PRESIDIARE); uno di *Canis lupus* va a `50 + Σ peso × (sorgente − 50)`. Gli slider spinti arrivano in circa mezzo secondo; mappa, necessità e conflitti seguono in tempo reale. Esempio: PRESIDIARE a 10 spinge NUTRIRSI verso gli animali da allevamento (mandrie e greggi incustodite) e CONFINARE verso la specie umana.
3. **Si vede chi spinge chi.**
   - Sulla console, linee nere vanno dallo slider che spinge a quelli che rispondono. Lo spessore indica la forza della spinta, ▲/▼ la direzione.
   - Nel riquadro **Verbale**, nella colonna destra, c'è il motivo, in una frase.
4. **Senza gesti, tutto resta fermo.** Il gesto finisce quando lasci lo slider o dopo 600 ms senza cambiamenti. Gli slider spinti finiscono la corsa e si fermano; la tavola non cambia più finché qualcuno non muove uno slider. Non c'è nessun ritorno verso il centro.

## La tavola

**Finestra.** Alta Lessinia centrale, 14 × 12 km: Erbezzo, Bosco Chiesanuova, Sant'Anna d'Alfaedo, l'altopiano dei pascoli e le malghe di Podestaria, Scortigara, Lago Boaro, Campolevà, Pealda e Boldera.

**Griglia.** 117 × 99 celle da 120 m, ricavate dai GeoJSON dell'*Atlante della Lessinia* (OpenStreetMap). Una cella prende la classe che ne copre almeno metà, come nella tavola a matrice dell'atlante.

**Segni della matrice** (pattern radi e sottili):
- freccia-albero, una ogni quattro celle = bosco
- vuoto = prateria e pascolo
- puntinato = arbusteto, o ex pascolo
- piccolo triangolo = roccia
- tinta grigia piatta = paesi e contrade

**Stile.** La tavola segue il Figma "Interfaccia nuova" (`css/style.css`, Silvana Text): le misure del frame 1920 × 1080 sono riportate sul palco di 2576 × 1449 × 1,3417. La mappa è ancora nello stile precedente (aree piene: beige per *Canis lupus*, grigio per *Homo sapiens*, rosso con alone per i conflitti) e sarà ridisegnata. La console resta un pannello di sintetizzatore come in `IMMAGINI REFERENCE/stile slider.png` (`css/console.css`): il LED di ogni modulo è rosso quando lo slider si muove da solo, nero quando è tenuto in mano.

Strade, sentieri, isoipse (TINITALY), malghe e paesi sono vettori reali.

**Cosa cambia con gli slider:**
- **ALLEVARE**: sotto 55 i pascoli più lontani dalle malghe si abbandonano e diventano arbusteto. Sopra 55 il pascolo si allarga attorno alle malghe.
- **ABITARE**: sopra 45 i paesi crescono lungo le strade. Le strade locali più lontane dai paesi si chiudono quando ABITARE scende (*abbandonare il territorio*).
- **Presenza di *Canis lupus*** (beige): è un campo continuo. Sale con il bosco e la quiete, scende vicino a paesi e strade, è attratta dai pascoli se NUTRIRSI tende a bovini e ovicaprini e mandrie e greggi sono incustodite. L'area mostrata cresce con il numero di lupi. Con RIPRODURSI basso diventa frammentata. CONFINARE riduce la distanza che il lupo tiene dai paesi.
- **Presenza di *Homo sapiens*** (grigio): paesi, pascoli attivi e strade.
- **Zone di conflitto** (rosso, l'unico colore d'accento). Sono di tre tipi:
  - *uccisioni di bovini e ovicaprini*: pascolo incustodito dentro la zona del lupo;
  - *margine delle contrade*: con CONFINARE alto;
  - *trappola* (×): con MONITORARE sopra 50, vicino a pascoli e paesi.

  Dove il pascolo è custodito compare invece un segno senza conflitto registrato.
- **Corridoi e attraversamenti**: cammini a costo minimo tra le aree di presenza del lupo e verso il bordo della tavola, tanti quanto dice ATTRAVERSARE. Ogni punto in cui una strada aperta taglia un corridoio o un'area del lupo è un attraversamento: *interrotto*, *trappola*, oppure *passaggio per altre specie* se PRESIDIARE è alto.

## Rigenerare i dati o spostare la finestra

```bash
python3 tools/prepara_dati.py ../Atlante-Lessinia/app/data
```

La finestra (`W, S, E, N`) e il lato della cella (`CELLA_M`) sono in cima allo script. Lo script non ha dipendenze e scrive `data/lessinia.js`.

## Struttura

```
index.html              tavola, legenda, NECESSITÀ, CONFLITTI
console.html            gli 8 slider
trattato.html           Trattato generativo, Atto I (?atto=2, 3, 4: gli altri atti)
css/trattato.css        trattato
js/trattato.js          testo marcato, due modifiche (voce, riformulazione), banco
trattato/               docs (TRATTATO.md, PROTOTIPO_ATTO1.md), riferimenti, prototipo originale
stanza.html             le sale dell'allestimento come nuvole di punti, con il trattato sugli schermi
css/stanza.css          stanza
js/stanza.js            nuvole di punti (pixel fissi, bordi che si sfaldano), sale, oggetti attivi, pianta, transizioni, schermi CSS3D
stanza/                 nuvole esportate da Blender (stanza.json, sala1/sala2 .bin e _pianta.bin)
vendor/three/           three.js 0.170 in locale (solo per stanza.html)
tools/esporta_stanza.py esporta le nuvole da Blender
suono.html              colonna sonora ambient in Strudel, segue gli slider
js/suono.js             macro (provvisorie) dallo stato della tavola, ponte macro() verso Strudel, avvio
suono/                  partiture Strudel (base.strudel.js), da provare anche su strudel.cc
css/suono.css           suono
vendor/strudel/         @strudel/web 1.4.0 in locale, AGPL-3.0 (solo per suono.html)
css/style.css           tavola
css/console.css         console
data/lessinia.js        griglia e vettori reali (generato)
tools/prepara_dati.py   dai GeoJSON dell'Atlante alla griglia
tools/misura.js         calibrazione senza browser: risposta della tavola a uno slider di Homo sapiens (0–100), --salva / --confronta
misure/                 misure salvate da tools/misura.js (prima-<slider>.json = punto di partenza del 16/12/2026)
js/config.js            matrice W con le frasi delle risposte, tempi, parametri di tavola e corridoi
js/util.js              rumore, heap, A*, campi di distanza
js/input.js             SliderBus (stato separato dalla sorgente) + adattatori MIDI (BCF2000) e seriale
js/link.js              collegamento tavola ↔ console
js/eventi.js            calendario simulato ed eventi di conflitto
js/console.js           la pagina degli slider
js/simulation.js        ancore, spinte, calcolaStato(): tutte le formule di stato e bisogni
js/territory.js         tavola reale, pascoli, paesi, strade, presenze, conflitti
js/corridors.js         corridoi, attraversamenti, passaggi per altre specie, nodi
js/render.js            tavola a matrice su Canvas 2D
js/ui.js                pannello NECESSITÀ / CONFLITTI, verbale, schede sulla tavola
js/main.js              simulazione a 10 Hz, disegno a ogni frame
```

## Dove modificare i parametri

- **Pesi e frasi delle risposte**: `DN.config.W`.
- **Memoria e tempi**: `DN.config.TEMPO`. `RESPONSE_RATE` regola la velocità di risposta, `SOGLIA_QUIETE` la distanza sotto cui uno slider si ferma; `SOGLIA_RISPOSTA` è la spinta minima per mostrare una linea o una frase.
- **Tavola**: `DN.config.TERRITORIO`. Contiene soglie e quantità di abbandono ed espansione dei pascoli, crescita dei paesi, strade locali, area della presenza del lupo, distanza da paesi e strade, soglia di conflitto.
- **Corridoi**: `DN.config.CORRIDOI`.
- **Formule dei bisogni**: `calcolaStato()` in `js/simulation.js`.

## Slider fisici

`SliderBus` (`js/input.js`) separa lo stato degli slider dalla sorgente. Ogni tick `emitOutput()` manda le posizioni alle uscite, così i fader motorizzati seguono il sistema. Mouse, tastiera, console a schermo e fader fisici lavorano insieme sullo stesso stato.

### Behringer BCF2000

La BCF2000 si collega alla **tavola** (`index.html`), dove gira la simulazione. Funziona anche con `console.html` chiusa; se è aperta, gli slider a schermo seguono i fader e viceversa.

1. Collega la BCF2000 via USB e apri la tavola in **Chrome o Edge** da `http://localhost` o `http://127.0.0.1` (Web MIDI non funziona da `file://` né in Safari o Firefox). Tavola e console vanno aperte dallo stesso indirizzo, altrimenti non si parlano.
2. Al primo avvio il browser chiede il permesso per i dispositivi MIDI: consentilo. La tavola si collega da sola (`DN.config.MIDI.AUTO`) e aggancia la BCF2000 anche se la colleghi dopo. In alternativa: pannello debug (`D`) → *collega MIDI*.
3. Lo stato è nel pannello debug (righe `MIDI`, messaggi ricevuti, tick al secondo) e nell'intestazione di `console.html` (*fader MIDI collegati*). Per vedere i messaggi grezzi del preset caricato: `tools/midi-monitor.html`.

**Fader 1→8**, da sinistra a destra, come sulla console a schermo: MONITORARE · PRESIDIARE · ABITARE · ALLEVARE | NUTRIRSI · ATTRAVERSARE · CONFINARE · RIPRODURSI. Si cambia con `DN.config.MIDI.ORDINE`.

**Encoder 1: livello della tavola.** Come la manopola della console, a tre posizioni: un gesto, un livello. Basta un minimo movimento per passare al livello successivo o precedente; una rotazione lunga sposta comunque di un solo livello. Il gesto finisce dopo una pausa di 180 ms (`GESTO_MS`) (1 territorio, 2 presenze, 3 conflitti). L'anello di LED mostra il livello: 5, 10 o 15 LED accesi, anche quando il livello cambia dalla console o dai tasti `1` `2` `3`. Sulla BCF2000 l'anello dell'encoder 1 va impostato in modo **barra** nel preset. Il CC dell'encoder si regola in `DN.config.MIDI.ENCODER` (di default CC 10 sul canale 1; per verificarlo, girare l'encoder in `tools/midi-monitor.html`).

**Encoder 2–8.** Non sono usati: la tavola non legge i loro messaggi e non manda niente ai loro anelli.

**Fader di *Canis lupus*.** Si possono toccare, ma il gesto non entra nel sistema: mentre la mano è sul fader il motore non spinge, quando la mano si stacca il motore lo riporta dove lo vuole il sistema.

**Modi della BCF2000** (`DN.config.MIDI.MODO`, di default `auto`: il modo si riconosce dal primo fader mosso):

- **BC standard** (`cc`): Control Change, in uno di due schemi riconosciuti da soli: fader *n* = CC 7 sul canale *n* (preset da mixer, `CC_PER_CANALE`), oppure fader su CC 81–88 sul canale 1 (`CC_PRIMO`, `CC_CANALE`). In questo modo la BCF2000 non dice quando la mano tocca o lascia il fader: il fader si considera lasciato dopo 700 ms senza movimento (`RILASCIO_MS`). I fader che devono tornare indietro si considerano lasciati dopo 300 ms (`RILASCIO_BLOCCATO_MS`). Finché la mano è sul fader il motore non lavora; i fader che devono tornare indietro (quelli di *Canis lupus*, e tutti durante l'attesa) tornano poi in una corsa sola. In modo Mackie Control (`mc`) il tocco è esatto e il ritorno parte appena la mano si stacca.
- **Mackie Control** (`mc`): fader in pitch bend a 14 bit sui canali 1–8, tocco sulle note 104–111. Presa e rilascio sono esatti: finché la mano è sul fader il motore non lo muove. **È il modo consigliato per l'installazione.** Si sceglie all'accensione della BCF2000 (vedi il manuale Behringer).

**Calibrazione dei fader fisici.** Se un fader legge male la propria posizione, si corregge in `DN.config.MIDI.CALIBRAZIONE` con il numero del fader fisico (1–8) e il minimo e il massimo che legge davvero (in valori MIDI 0–127, da `tools/midi-monitor.html`). La correzione è solo hardware: la simulazione continua a vedere 0–100. **Oggi il fader 4 (ALLEVARE) legge 11 invece di 0 in fondo alla corsa ed è calibrato `[11, 127]`**: dopo la riparazione va tolta quella riga. Il codice è in `js/input.js` (`_daFader`, `_aFader`), con i commenti per passare a una correzione non lineare.

**Seduta e tasti 90/91/92** (`js/seduta.js`, `MIDI.TASTI` e `SEDUTA` in `js/config.js`). All'apertura la tavola è *in attesa*: i fader di *Homo sapiens* non muovono il sistema. Il tasto CC 91 ("debug") azzera la seduta, muove i fader in un'onda sinusoidale da sinistra a destra (le barre a tacche del pannello vanno 0 → 100 → 0 → valore della seduta) e apre la negoziazione. Il tasto CC 92 la chiude: avviso *in stampa*, poi dopo `RITORNO_MS` (4 s) la seduta si azzera e si torna in attesa. I tasti della BCF2000 sono on/off: ogni messaggio vale come pressione e la spia la decide la tavola (accesa = tasto da premere). La console a schermo resta sempre attiva, per gli esperimenti. Il tasto CC 90 è il Reset, come quello della console a schermo: riporta gli slider a 50, in qualsiasi momento, e la sua spia resta spenta. Da tastiera sulla tavola: `A` apre, `X` chiude. `SEDUTA.ATTIVA: false` salta l'attesa.

**Movimento dei motori.** Mentre la mano si muove, gli slider in risposta restano fermi. Quando la mano è ferma da `RISPOSTA_ATTESA_MS`, partono uno alla volta, a catena (la spinta più grande per prima): il successivo parte quando il precedente è quasi arrivato (`RISPOSTA_ARRIVO`) e dopo almeno `RISPOSTA_SFALSAMENTO_MS` dalla sua partenza (`TEMPO` in `js/config.js`). Al suo turno ogni motore riceve una posizione sola, quella d'arrivo, e ci arriva con la sua corsa continua, come i fader di *Canis lupus* quando la mano si stacca. Tavola e console a schermo seguono la stessa sequenza. L'uscita gira al passo degli slider (`SLIDER_HZ`) e manda solo i valori cambiati.

Quando il fader si muove sotto il motore rimanda la sua posizione: l'adattatore la riconosce e non la scambia per una mano (`ECO_MS`).

**Finestre coperte.** Chrome rallenta i timer delle pagine nascoste o coperte. Gli orologi della simulazione girano in un Web Worker (`orologio()` in `js/main.js`), così la tavola e i motori rispondono anche quando davanti c'è la console.

### Altri dispositivi

- **MIDI generico**: imposta in `DN.config.MIDI` `DISPOSITIVO` (parte del nome della porta, `null` = tutte), `CC_PRIMO` e `CC_CANALE`.
- **Seriale** (Web Serial, 115200 baud): righe `allevare:73`, più `touch:allevare:1/0` facoltativi; `livello:2` sceglie il livello della tavola come i tasti `1` `2` `3`.

## Scelte di modellazione

- **Gesti al posto dell'inerzia.** Le versioni precedenti facevano scivolare gli slider verso `50 + Σ W·(v−50)`, poi verso un'*ancora*: il sistema tirava verso il centro e smussava le scelte, e il lupo spingeva a sua volta gli umani. Ora conta solo lo spostamento prodotto dal gesto; quando il gesto finisce, il sistema si ferma.
- **Presenze, non animali.** Non ci sono simboli di lupi, pecore o cani. La presenza del lupo è un campo simulato e **non rappresenta territori reali**: i territori dei branchi non sono pubblicati, come nota l'Atlante.
- **Necessità.** Dal 16/12/2026 leggono direttamente gli 8 slider, con pesi equivalenti alla vecchia catena slider → elementi → necessità. Gli elementi rimasti (Branchi, Incontri, Cani, Uccisioni) servono solo alla mappa e agli eventi. La catena va solo dagli slider alla mappa: i corridoi disegnati sulla mappa non tornano nei numeri.
- **Parità di scala.** Con tutti gli slider a 50 elementi e necessità valgono 50 per entrambe le specie: la forma comune `50 + Σ peso × (x − 50)` sostituisce le calibrazioni della prima versione.

## Limiti noti

- La copertura OSM ha completezza variabile: circa il 4% delle celle è senza dato e resta vuoto come il pascolo.
- Se la scheda del browser va in background, la simulazione rallenta.
