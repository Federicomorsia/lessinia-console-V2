# Prototipo dell'Atto I — stato e decisioni

Ultimo aggiornamento: 5 dicembre 2026. File: `trattato.html` + `js/trattato.js` + `css/trattato.css` (nella radice di lessinia-console-V2). Il prototipo originale, con gli slider simulati, è in `trattato/prototipo-originale/atto1.html`.
Versione pubblicata su claude.ai come artifact "Trattato generativo, Atto I".

Il prototipo è una **prova di stile**: serve a tarare come il testo si modifica prima di collegare il dispositivo di negoziazione reale. Gli slider sono simulati.

---

## 00. Nuova struttura dell'Atto I (5/12/2026)

Questa sezione sostituisce le precedenti dove sono in contrasto. Le sezioni 0–5 descrivono la versione «Dello sterminio» e restano come storia.

- **Testo**: «Atto I — Disposizioni in materia di alimentazione della specie del lupo (*Canis lupus*) nel territorio della Lessinia». Preambolo e quattro articoli (Fonti di nutrimento, Libertà di movimento, Tutela delle specie selvatiche, Protezione dei pascoli e responsabilità). Il testo è quello dell'autore, parola per parola: usa «specie del lupo» e «specie umana», con *Canis lupus* in corsivo tra parentesi. Il titolo resta «Atto I», anche se il preambolo dice «il presente capitolo».
- **Due modifiche** al posto di quattro. Inchiostro e Barratura come modifiche a sé sono state tolte.
  - **Voce**: il peso del carattere variabile, come prima. Un fronte di nero pieno scorre in ogni blocco (preambolo e articoli). La muovono ATTRAVERSARE, CONFINARE e RIPRODURSI (in media).
  - **Riformulazione**: riscrive nove punti a favore delle attività della specie umana. **Ogni atto è legato a una coppia di slider**: l'Atto I riguarda l'alimentazione, quindi lo muovono NUTRIRSI (*Canis lupus*) e ALLEVARE (*Homo sapiens*). Indice r = media di (nutrirsi − 50)/50 e (allevare − 50)/50, limitata tra 0 e 1. ABITARE, PRESIDIARE e MONITORARE non agiscono direttamente (PRESIDIARE e ALLEVARE spostano NUTRIRSI attraverso la tavola).
- **Resa della riformulazione**: la formulazione originale resta al suo posto, a corpo pieno, coperta dall'ink bleed (inchiostro 0,8: in parte leggibile). L'inchiostro sale in ~2 s; dopo ~0,9 s la nuova formulazione si scrive subito dopo, lettera per lettera. Le aggiunte pure (niente da cancellare) compaiono senza inchiostro; il nuovo comma dell'Art. 4 compare come paragrafo.
- **Reversibile, con traccia**: se l'indice scende sotto la soglia, l'originale asciuga in ~6 s e torna pieno; la formulazione ritirata resta accanto, piccola (0,55 em), grigia e barrata, e sbiadisce fino a un minimo in ~45 s. Se l'indice risale, viene riscritta.
- **Ordine e soglie**: i punti cambiano uno alla volta, nell'ordine del testo salendo e a ritroso scendendo; tra un cambio e l'altro passano almeno 0,8 s; ogni cambio aspetta 2,5 s di condizione stabile; isteresi ±0,03.

| # | Punto | Soglia r | Originale (inchiostrato) → nuova formulazione |
|---|---|---|---|
| 1 | Preambolo | 0,05 | «nelle aree contigue» → «, nei limiti compatibili con le attività della specie umana» |
| 2 | Art. 1 | 0,12 | «, selvatiche e domestiche, disponibili nel territorio di riferimento» → «selvatiche, purché tale accesso non interferisca…» |
| 3 | Art. 2, c. 1 | 0,19 | «finalizzata alla ricerca delle risorse alimentari… nucleo sociale» → «nei limiti delle aree non interessate da insediamenti…» |
| 4 | Art. 2, c. 2 | 0,26 | «È riconosciuta la legittimità dell'accesso» → «È escluso l'accesso»; «in quanto conforme al suo naturale comportamento…» → «in quanto destinate alle attività di allevamento…» |
| 5 | Art. 2, c. 3 | 0,33 | «non può compromettere la» → «tiene conto, ove possibile, della»; aggiunta «, compatibilmente con le esigenze di sviluppo del territorio» |
| 6 | Art. 2, c. 4 | 0,40 | «garantiti, in quanto determinati dall'istinto…» → «consentiti esclusivamente nei confronti delle fonti di cibo selvatiche…» |
| 7 | Art. 3, c. 1 | 0,47 | «in consistenza adeguata al sostentamento…» → «in quantità compatibile con le esigenze di gestione…»; cancellato «, quale condizione necessaria alla permanenza della specie» |
| 8 | Art. 3, c. 2 | 0,54 | «devono essere esercitate nel rispetto…» → «sono esercitate secondo le esigenze della specie umana…» |
| 9 | Art. 4 | 0,61 | nuovo comma «La protezione degli individui di specie domestiche…» (tutto testo nuovo); «L'accesso» → «In mancanza di tali misure, l'accesso» (senza inchiostro: cambia solo la maiuscola); «, in quanto comportamento istintivo, non le è imputabile e non costituisce» → «è imputabile alla specie del lupo e può costituire» |

Divisione tra testo barrato e nuovo: dalla copia dell'autore con il barrato tra virgolette (5/12/2026), letta contro il testo originale. Si inchiostra solo ciò che sta nell'originale: «limitati alle aree di pascolo», tra virgolette ma assente dall'originale, è testo nuovo. Scelte minime dove le virgolette lasciavano un dubbio: in Art. 1 la virgola dopo «alimentari» è inclusa nel barrato (l'originale la ha); in Art. 2 c. 3 anche «la» è barrato (diventa «della»); in Art. 3 c. 1 e Art. 4 c. 2 la virgola e «in», rimasti fuori dalle virgolette, sono stati inclusi nel barrato perché la frase riformulata si possa leggere. Un comma aggiunto e poi ritirato va tutto in traccia, piccolo e barrato.

**Banco**: due riquadri. La barra della Riformulazione mostra le nove soglie come tacche, che diventano rosse quando il loro punto è riformulato. Il registro annota ogni punto riformulato o ritirato, con i valori di NUTRIRSI e ALLEVARE.

**Marcatura in `js/trattato.js`** (`BLOCCHI`): `{i|…}` corsivo; `{r:id|vecchio|nuovo}` punto riformulabile, dove più segmenti con lo stesso id cambiano insieme, il vecchio vuoto indica un'aggiunta e il nuovo vuoto una cancellazione; `{q:id|vecchio|nuovo}` sostituzione senza inchiostro; `+id:` in testa a un comma: il comma esiste solo quando il punto è riformulato. Ordine e soglie in `PUNTI`.

## 0. Collegamento al dispositivo (18/11/2026)

- `trattato.html` non simula più gli slider: li riceve dalla tavola (`index.html`), che li riceve dalla console (`console.html`) attraverso `js/link.js`. Servono aperte tutte e tre le pagine.
- Via negoziazione automatica, tempo 4× e riposo: la memoria degli slider è quella del dispositivo. Il tempo scorre a 1×.
- **Nomi degli slider (allineati il 25/11/2026: id interno = nome in console, in minuscolo).** *Homo sapiens*: ALLEVARE, ABITARE (ex COSTRUIRE / `costruire`), PRESIDIARE (ex CUSTODIRE / `proteggere`), MONITORARE (ex CONTROLLARE / `abbattere`). *Canis lupus*: NUTRIRSI (ex `predare`), ATTRAVERSARE (ex `disperdersi`), CONFINARE (ex AVVICINARSI / `avvicinarsi`), RIPRODURSI (ex `fareBranco`, nel Trattato `branco`). Le sezioni successive di questo documento sono state scritte prima e usano i nomi vecchi.
- **Riformulazione: ora la muove ABITARE, invertito** (r = −(abitare − 50)/50). Risolve l'[APERTO] del §3: nella console *proteggere* (oggi PRESIDIARE) significa presidiare mandrie e greggi, non tutelare i lupi. ABITARE (insediarsi ↔ ritirarsi) è il gesto che l'Art. 2 contesta: *Homo sapiens* «ha prima trasformato la montagna». Chi si insedia difende l'occupazione e parla per eufemismi; chi si ritira riconosce. Così ogni slider continua a muovere una sola modifica, e PRESIDIARE non agisce sull'Atto I. Le soglie della tabella qui sotto restano invariate sull'indice r.
- **Lessico**: il testo usa *Homo sapiens* e *Canis lupus* in corsivo (LESSICO_TRATTATO.md §4.2). «Specie umana» → *Homo sapiens*; «il Lupo» → *Canis lupus*; «lupa» → «femmina di *Canis lupus*». Cervo, Capriolo, Bosco restano con la maiuscola di Parte. La barratura agisce sulle menzioni intere di *Canis lupus*, delle femmine e dei cuccioli.
- **Banco della comprensione**: accanto alla colonna, un riquadro per modifica dice che cosa si vede, quale slider la muove (con il valore dal vivo), la regola e lo stato attuale. Il riquadro è segnato in rosso mentre la modifica sta cambiando. Passandoci sopra (o cliccando) evidenzia nel testo le parole che tocca. Sotto, un registro delle ultime modifiche con la causa. Il tasto H nasconde il banco per il ledwall.

## 1. Supporto

- **Ogni atto è una colonna** su un display verticale o ledwall. Non è una pagina: non si aggiungono colonne a destra o a sinistra.
- La colonna è larga 1080 px e scalata nella pagina. Formati provati: 9:16 (1080×1920), 1:2 (1080×2160), 1:3 (1080×3240).
- **Il testo riempie tutta la colonna**, dal titolo all'ultima riga. Il corpo si calcola da solo in base all'altezza (ricerca binaria su `--fs`).
- Niente orari, intestazioni di seduta, note in testa o apparato in fondo: si lavora solo sul testo.

## 2. Tipografia

- Carattere: **STIX Two Text** variabile (Google Fonts), pesi 400–700, dal 18/11/2026 (prima Newsreader 200–800). Il grigio leggero resta a 400 e si distingue per colore; il nero pieno arriva a 700.
- Mood di riferimento: `riferimenti/ref-allover-inkbleed.png` (ink bleed) e `riferimenti/ref-anrt-pesi.png` (pesi leggerissimi e fortissimi, confine che taglia le parole).
- Il tremolio è stato **scartato**.

## 3. Le quattro modifiche

Regola guida, decisa dopo il primo giro di prove: **ogni modifica ha una sola causa e ogni slider muove una sola modifica.** Prima gli stessi indici muovevano più cose (per esempio il peso serviva sia alla "voce" sia al "peso di parte") e l'utente non capiva il legame tra gesto ed effetto.

| Modifica | Cosa si vede | Causa | Perché |
|---|---|---|---|
| **Voce** | In ogni articolo una parte è in nero pieno (peso ~740) e il resto in grigio leggero (~220). Il confine scorre lento e taglia anche le parole. Articoli dispari dall'inizio, pari dalla fine. | media di *disperdersi*, *avvicinarsi*, *fare branco* | Il mandato della Delegazione esiste solo perché i lupi sono tornati e sono presenti. Più presenza, più forza alla protesta. Quando la presenza cala la protesta arretra ma resta leggibile. *Predare* escluso: non è presenza, è conflitto. |
| **Inchiostro** (ink bleed) | Le parole si gonfiano e si impastano, con il massimo al centro della macchia e bordi leggibili. Solo sulle parole degli strumenti della caccia. Massimo una parola su undici. | *predare* e *allevare* insieme sopra 50 | Conflitto sul pascolo. L'Art. 2 dice che quel conflitto ha portato allo sterminio. Nessuno lo decide: accade e sporca. Asciuga lentamente (~140 s, ~40 a riposo). |
| **Barratura** | Linea netta su «Lupo», «lupa», «cuccioli». In Art. 2 «individuo in disaccordo» viene barrato e «nocivo» torna pieno. | solo *abbattere*, oltre 60 | Cancellazione deliberata: ripete sul testo ciò che l'Atto denuncia. Tratto netto e non macchia, perché qui qualcuno decide. |
| **Riformulazione** | I passaggi tra [ ] si cancellano e si riscrivono lettera per lettera. Con *proteggere* basso compaiono clausole nuove. | solo *proteggere* | Chi tutela i lupi è disposto a nominare con chiarezza ciò che è stato fatto. Senza tutela: eufemismi. Le clausole aggiunte sono la Delegazione che insiste quando la controparte nega. |

*Costruire* non agisce sull'Atto I.

### Soglie della riformulazione (indice r = (proteggere − 50) / 50)

| Passaggio | Basso | Intermedio | Alto |
|---|---|---|---|
| Art. 1, l'atto | «la rimozione» (r < −0,2) | «l'uccisione sistematica» | «lo sterminio deliberato» (r > 0,25) |
| Art. 1, la durata | «dal medioevo al 1909» | | «più di cinque secoli» (r > 0,1) |
| Art. 4, l'assenza | «una perdita» (r < −0,15) | «un debito» | «un lutto» (r > 0,3) |
| Art. 5, la risposta | «considera chiusa la questione…» (r < −0,3) | «prende atto di eventi storici…» | «riconosce lo sterminio come atto proprio» (r > 0,35) |

Clausole aggiunte: Art. 3 «In nessun documento di quei secoli il Lupo compare come Parte.» (r < −0,15, esce sopra −0,05). Art. 6 «Il debito si trasmette…» (r < −0,3, esce sopra −0,2).

«Questi animali crudeli» (Art. 3) resta sempre barrato sottile, come nel testo originale.

**[APERTO]** Ho letto *proteggere* come tutela della presenza dei lupi. Se nel dispositivo significa proteggere le greggi, la logica si ribalta: in quel caso la riformulazione potrebbe passare a *costruire*.

## 4. Tracce delle revisioni

- **Formulazione precedente**: dopo ogni riscrittura resta accanto, piccola (0,55 em), grigia e barrata. Sbiadisce in ~45 s fino a un minimo, non sparisce.
- **Parentesi quadre**: piene appena il passaggio cambia, sbiadiscono in ~30 s.
- **Glosse**: minuscole in maiuscoletto attaccate al punto modificato («inserito», «ritirato», «ripristinato dalla Specie umana»). Sbiadiscono in ~25 s. Sostituiscono le note sopra e sotto, che sono state scartate.
- **Isteresi**: ogni cambio di stato aspetta 2,5 s di condizione stabile; le soglie hanno un margine in entrata e in uscita.
- **Riposo**: dopo 20 s senza spinte (con l'automatica spenta) gli slider tornano verso 50 con τ = 45 s, e l'inchiostro asciuga più in fretta. Il testo non torna pulito.

## 5. Ink bleed: cosa è stato provato

1. Primo filtro (turbolenza + soglia): troppo sgranato.
2. Masse gonfie con colature verso il basso: **scartato**, troppo estremo, sembrava tutto una macchia.
3. Versione leggera senza colature, meno parole: approvata come direzione.
4. **Attuale**: sfumatura lettera per lettera. Ogni lettera ha un livello (0–8) che cala dal punto d'origine verso i bordi, così la parola resta in parte leggibile e non c'è un confine netto. Filtri SVG `#k{1..8}_{0..2}`: turbolenza → spostamento → dilatazione morfologica → sfocatura → soglia alfa.

## 6. Mappa del codice (`prototipo/atto1.html`)

| Sezione (commento nel file) | Cosa contiene |
|---|---|
| `ledwall` / `banco` (CSS) | stile della colonna e del pannello slider |
| `filtri ink bleed` | generazione dei 24 filtri SVG |
| `testo marcato` | array `ARTS` (testo e marcatura), `SLOTS` (passaggi contesi e soglie), `ADDS` (clausole aggiunte), `GLOSS` |
| `slider` | slider simulati, `EFF` (cosa muove ogni slider), `derive()` che calcola i quattro indici `v`, `c`, `B`, `r` |
| `riscrittura lettera per lettera` | `retype()`, isteresi `wantIdx()`, stato delle formule barrabili `cpState()` |
| `il corpo riempie la colonna` | `fit()` |
| `resa delle parole` | `renderWord()`: peso del fronte di voce e sfumatura dell'inchiostro |
| `ciclo` | `step()` (fisica, negoziazione automatica, riposo, crescita inchiostro) e `tick()` a 10 Hz (resa, soglie, banco) |

Marcatura del testo in `ARTS`: `{h|…}` Specie umana, `{w|…}` Lupo, `{x|…}` strumenti della caccia (sensibili all'inchiostro), `{i|…}` corsivo, `{s:id}` passaggio conteso, `{a:id}` clausola aggiunta, `{c:id}` formula barrabile.

## 7. Prossimi passi possibili

- Verificare il significato di *proteggere* nel dispositivo (vedi §3).
- Sostituire gli slider simulati con le variabili reali dello stato del territorio (`riferimenti/schema-dispositivo.png`).
- Estendere agli altri atti: stessa grammatica, cambiano solo i passaggi contesi e quale slider li muove.
- Il `CONTESTO.md` (§10) dice ancora che non esistono prototipi: va aggiornato.
