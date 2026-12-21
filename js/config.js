/* =====================================================================
   CONFIG — tutti i parametri modificabili del dispositivo.
   Matrice delle influenze (con le frasi che spiegano ogni risposta),
   costanti di tempo, parametri del territorio e dei corridoi.
   Le formule dello stato e dei bisogni sono in js/simulation.js.
   I dati geografici reali sono in data/lessinia.js (tools/prepara_dati.py).
   ===================================================================== */
(function (DN) {
  'use strict';

  DN.config = {

    /* ---------------------------------------------------------------
       Gli 8 slider. Ogni slider è un'azione (un verbo), non una cosa.
       sx = estremo 0, dx = estremo 100.
       manovrabile: false = lo slider si può afferrare ma il gesto non entra
       nel sistema; al rilascio torna dove il sistema lo vuole.
       --------------------------------------------------------------- */
    SLIDERS: [
      { id: 'allevare',     nome: 'ALLEVARE',     sx: "abbandonare l'alpeggio", dx: "estendere l'alpeggio", manovrabile: true,  animale: 'umano', coppia: 'risorse' },
      { id: 'abitare',      nome: 'ABITARE',      sx: 'abbandonare il territorio', dx: 'costruire il territorio', manovrabile: true,  animale: 'umano', coppia: 'spazi' },
      { id: 'presidiare',   nome: 'PRESIDIARE',   sx: 'lasciare il gruppo incustodito', dx: 'proteggere il gregge', manovrabile: true,  animale: 'umano', coppia: 'limiti' },
      { id: 'monitorare',   nome: 'MONITORARE',   sx: 'non intervenire sulla specie del lupo', dx: 'eliminare la specie del lupo', manovrabile: true,  animale: 'umano', coppia: 'continuita' },
      { id: 'nutrirsi',     nome: 'NUTRIRSI',     sx: 'tendenza per la selvaggina', dx: 'tendenza per gli animali da allevamento', manovrabile: false, animale: 'lupo', coppia: 'risorse' },
      { id: 'attraversare', nome: 'ATTRAVERSARE', sx: 'spostamenti ostacolati', dx: 'spostamenti senza ostacoli', manovrabile: false, animale: 'lupo', coppia: 'spazi' },
      { id: 'confinare',    nome: 'CONFINARE',    sx: 'allontanarsi dalla specie umana', dx: 'avvicinarsi alla specie umana', manovrabile: false, animale: 'lupo', coppia: 'limiti' },
      { id: 'riprodursi',   nome: 'RIPRODURSI',   sx: 'condizioni sfavorevoli alla riproduzione', dx: 'condizioni favorevoli alla riproduzione', manovrabile: false, animale: 'lupo', coppia: 'continuita' }
    ],

    COPPIE: [
      { id: 'risorse',     umano: 'allevare',   lupo: 'nutrirsi' },
      { id: 'spazi',       umano: 'abitare',    lupo: 'attraversare' },
      { id: 'limiti',      umano: 'presidiare', lupo: 'confinare' },
      { id: 'continuita',  umano: 'monitorare', lupo: 'riprodursi' }
    ],

    // Le quattro necessità, uguali per le due specie (formule in simulation.js).
    // id nel codice, nome sullo schermo (pannello e console).
    // critica: la frase che compare nel quadrante quando la necessità di
    // quella specie scende sotto 30 (vertice rosso del radar, ui.js)
    NECESSITA: [
      { id: 'risorse',    nome: 'Risorse', critica: {
        umano: 'Pochi capi in alpeggio: il pascolo non regge.',
        lupo: 'Prede poco accessibili: i nuclei sociali faticano a nutrirsi.' } },
      { id: 'spazi',      nome: 'Spazi', critica: {
        umano: 'Contrade e pascoli si svuotano.',
        lupo: 'Passaggi frammentati: i corridoi si interrompono.' } },
      { id: 'limiti',     nome: 'Limiti', critica: {
        umano: 'Pascoli senza custodia.',
        lupo: 'Nessuna zona lontana dagli umani.' } },
      { id: 'continuita', nome: 'Continuità', critica: {
        umano: 'La presenza in quota non si rinnova.',
        lupo: 'I nuclei sociali non si rinnovano.' } }
    ],

    /* ---------------------------------------------------------------
       Matrice delle influenze W[sorgente][bersaglio]. Solo Homo sapiens spinge.
       w   = peso. Durante un gesto (vedi simulation.js):
             Homo sapiens spinto: target = partenza + Σ_i w(i→j) · (v_i − partenza_i)
             Canis lupus:         target = 50 + Σ_i w(i→j) · (v_i − 50)
       su  = cosa succede quando la sorgente SALE
       giu = cosa succede quando la sorgente SCENDE
       [SOSPESO, 2/12/2026] Le frasi su/giu non compaiono più sulla tavola:
       il verbale è uscito dal pannello CONFLITTI con il nuovo layout.
       Restano qui, pronte da ricollegare (console, Trattato o altro):
       decisione rimandata.
       Registro: LESSICO_TRATTATO.md. "Il modello assume" segna i legami
       che non hanno appoggio nelle schede delle fonti.
       --------------------------------------------------------------- */
    W: {
      // --- Homo sapiens: gli unici slider manovrabili (calibrazione del 29/11/2026)
      allevare: {
        nutrirsi:     { w: +0.30, su: 'Più bovini e ovicaprini al pascolo. A verbale più animali uccisi. Ogni capo ucciso apre un debito.', giu: 'Meno bovini e ovicaprini al pascolo. A verbale più caprioli e altri ungulati uccisi. Nessuno li rappresenta.' },
        confinare:    { w: +0.20, su: 'I pascoli raggiungono i margini dei paesi. Il limite si sposta con loro.', giu: 'Meno pascoli vicino alle case. Il limite non è stato notificato a chi lo attraversa.' },
        presidiare:   { w: -0.20, su: 'Più bovini e ovicaprini in alpeggio, più custodia: pastore, cani da guardiania, recinzioni. Le notti di veglia sono a carico di chi alleva.', giu: 'Meno bovini e ovicaprini in alpeggio, meno custodia. I cani da guardiania restano a valle.' },
        attraversare: { w: -0.10, su: 'Più alpeggio aperto, meno copertura: il modello assume spostamenti più esposti e ostacolati. Il pascolo non è stato consultato.', giu: 'L\'alpeggio abbandonato si chiude in arbusteto: il modello assume spostamenti con meno ostacoli. L\'arbusteto non costituisce corridoio concordato.' }
      },
      abitare: {
        confinare:    { w: +0.30, su: 'Più margini delle contrade da attraversare. Il margine è annotato da chi resta.', giu: 'Meno margini delle contrade. La contrada arretra. <i>Canis lupus</i> non ne è informato.' },
        riprodursi:   { w: -0.20, su: 'Territorio frammentato: il modello assume meno branchi stabili. La frammentazione è sottoscritta da una sola specie.', giu: 'Territorio continuo: il modello assume branchi più stabili. La continuità non costituisce accordo.' },
        attraversare: { w: -0.30, su: 'Più strade, case e recinzioni: spostamenti ostacolati. L\'ostacolo è registrato da chi lo ha costruito.', giu: 'Meno strade aperte, meno ostacoli agli spostamenti. La strada chiusa resta sulla carta.' },
        allevare:     { w: +0.10, su: 'Contrade abitate tengono aperte le malghe. Il modello assume che chi resta allevi.', giu: 'Contrade abbandonate, malghe senza custodi. L\'alpeggio si chiude senza delibera.' }
      },
      presidiare: {
        nutrirsi:     { w: -0.30, su: 'Mandrie e greggi custodite da pastore, cani e recinzione. A verbale meno bovini e ovicaprini uccisi. Dei custodi uno solo ha sottoscritto.', giu: 'Mandrie e greggi incustodite. A verbale più bovini e ovicaprini uccisi. Il costo delle notti di veglia non è stato ripartito.' },
        attraversare: { w: -0.25, su: 'Reti, cani da guardiania e pastore ostacolano gli spostamenti attorno al pascolo. Il limite è segnalato in una sola lingua.', giu: 'Pascoli incustoditi: spostamenti senza ostacoli. Nessuno ha notificato il varco.' },
        allevare:     { w: +0.10, su: 'La custodia costa notti, cani e reti. Il modello assume meno capi in alpeggio. Le tre valute non sono convertibili.', giu: 'Meno costi di custodia, più capi in alpeggio. Il rischio non è stato ripartito.' },
        confinare:    { w: -0.25, su: 'Mandrie e greggi custodite: <i>Canis lupus</i> evita case e stalle. L\'evitamento è registrato come presenza, non come assenso.', giu: 'Custodia allentata: passaggi più vicini a case e stalle. A verbale la preoccupazione di chi abita.' },
        riprodursi:   { w: -0.15 }
      },
      monitorare: {
        riprodursi:   { w: -0.60, su: 'Il modello assume che uccidere individui adulti riduca la stabilità dei branchi. Ogni <i>Canis lupus</i> ucciso apre un debito. Nessun animale risulta creditore.', giu: 'Meno uccisioni: il modello assume branchi più stabili.' },
        // PARADOSSO: giovani senza un branco da cui apprendere la caccia
        // ad altri ungulati uccidono più bovini e ovicaprini
        nutrirsi:     { w: +0.40, su: 'Il modello assume che giovani senza branco da cui apprendere uccidano più bovini e ovicaprini.', giu: 'Il modello assume che branchi stabili si nutrano soprattutto di caprioli e altri ungulati.' },
        confinare:    { w: -0.10, su: 'Il modello assume che dove si uccide <i>Canis lupus</i> si allontani dalle case. L\'allontanamento non vale accordo.', giu: 'Meno uccisioni: il modello assume passaggi più vicini alle case. Il passaggio non costituisce sconfinamento.' },
        presidiare:   { w: -0.20 }
      }
      // Canis lupus non ha righe: i suoi slider non spingono nessuno, li muove solo il sistema.
    },

    /* ---------------------------------------------------------------
       Console MIDI (Behringer BCF2000, 8 fader motorizzati).
       La tavola (index.html) legge i fader e li muove: quando il
       sistema risponde, i motori portano i fader nella nuova posizione.
       Gli slider a schermo (console.html) restano attivi in parallelo.
       I fader di Canis lupus si possono toccare ma il gesto non entra:
       al rilascio il motore li riporta dove li vuole il sistema.
       MODO:
         'auto' — riconosce da solo i messaggi in arrivo (consigliato)
         'cc'   — modo BC standard: Control Change, rilascio a tempo
         'mc'   — modo Mackie Control: pitch bend a 14 bit e tocco del
                  fader (presa e rilascio esatti, i motori non lottano
                  con la mano)
       --------------------------------------------------------------- */
    MIDI: {
      AUTO: true,                   // prova a collegarsi all'apertura della tavola
      DISPOSITIVO: 'BCF2000',       // parte del nome della porta; se manca usa tutte le porte
      MODO: 'auto',
      // fader 1→8 da sinistra a destra. null = stesso ordine della console a
      // schermo (MONITORARE PRESIDIARE ABITARE ALLEVARE | NUTRIRSI ATTRAVERSARE
      // CONFINARE RIPRODURSI)
      ORDINE: null,
      // modo BC: due schemi di Control Change, riconosciuti da soli
      //  - per canale: fader n = CC_PER_CANALE sul canale n (preset da mixer, CC 7 = volume)
      //  - consecutivi: fader n = CC_PRIMO + n − 1 sul canale CC_CANALE
      CC_PER_CANALE: 7,
      CC_CANALE: 1,                 // 1–16; null = qualsiasi canale
      CC_PRIMO: 81,
      TOCCO_NOTA: 104,              // modo MC: tocco dei fader su note 104–111
      RILASCIO_MS: 700,             // modo CC: senza messaggi per questo tempo il fader è lasciato
      RILASCIO_BLOCCATO_MS: 300,    // modo CC, fader che tornano indietro (Canis lupus, e tutti in attesa)
      ECO_MS: 400,                  // ignora i valori che il fader rimanda mentre lo muove il motore

      // CALIBRAZIONE DEI FADER FISICI — correzione solo hardware.
      // Serve quando un fader legge male la propria posizione: la logica e i
      // valori degli slider (0–100) non cambiano, la correzione sta tutta
      // nell'adattatore MIDI (js/input.js, _daFader / _aFader).
      //   chiave  = numero del fader fisico, 1–8 da sinistra (non il nome
      //             dello slider: se cambia ORDINE la correzione resta sul
      //             fader difettoso)
      //   valore  = [minimo, massimo] letti dal fader in fondo e in cima alla
      //             corsa, in valori MIDI 0–127 (si leggono con
      //             tools/midi-monitor.html)
      // In ingresso la lettura [minimo, massimo] diventa 0–100; in uscita i
      // motori ricevono posizioni dentro [minimo, massimo], così non cercano
      // un valore che il fader non legge mai (il motore si posiziona con la
      // stessa lettura). La correzione è lineare: presuppone che l'errore sia
      // uno spostamento uniforme lungo tutta la corsa.
      //
      // Fader 4 (oggi ALLEVARE), dicembre 2026: scorre per tutta la corsa ma
      // in fondo legge 11 invece di 0. Da riparare; dopo la riparazione,
      // togliere la riga (o mettere [0, 127]) e controllare con il monitor.
      CALIBRAZIONE: {
        4: [11, 127]
      },
      // Tasti della seduta (js/seduta.js), sul canale 1. Sono on/off: ogni
      // pressione conta, la spia la decide la tavola (accesa = da premere).
      //   AVVIA    "debug": dall'attesa avvia l'onboarding; durante l'onboarding lo salta
      //   CONCLUDI chiude la negoziazione: avviso "in stampa", poi attesa
      //   RESET    riporta gli slider a 50, come Reset sulla console (spia sempre spenta)
      //   STAFF    "Gruppo 4 · staff only": salta l'onboarding e apre subito la
      //            negoziazione, con l'avviso "modalità di lavoro per staff"
      //            (SEDUTA.STAFF_AVVISO_MS; spia accesa finché la seduta non si chiude)
      TASTI: { CANALE: 1, RESET: 90, AVVIA: 91, CONCLUDI: 92, STAFF: 89 },
      // Encoder 1: livello della tavola (1 territorio, 2 presenze, 3 conflitti),
      // come la manopola della console. Sulla BCF2000 l'anello dell'encoder va
      // impostato in modo "barra": i tre livelli accendono 5, 10, 15 LED.
      ENCODER: {
        CC: 1, CANALE: 1,           // modo cc: CC dell'encoder 1 nel preset caricato (vedi tools/midi-monitor.html)
        TIPO: 'assoluto',           // 'assoluto' (0–127) o 'relativo' (64 ± scatti)
        GESTO_MS: 180,              // un gesto = un livello; il gesto finisce dopo questa pausa
        ANELLO: [42, 85, 127],      // valori che accendono 5, 10, 15 LED
        MC_ANELLO: [0x24, 0x28, 0x2b] // modo mc: anello a barra, 4, 8, 11 posizioni su 11
      }
      // Encoder 2–8: non usati, la tavola non manda niente ai loro anelli
    },

    /* ---------------------------------------------------------------
       Seduta (js/seduta.js): attesa → onboarding → negoziazione →
       conclusa → attesa. ATTIVA: false salta l'attesa (tavola sempre aperta).
       Onda (passo 1 dell'onboarding, vedi ONBOARDING): ogni fader oscilla attorno a 50 come una
       sinusoide (ampiezza ONDA_AMPIEZZA, periodo ONDA_PERIODO_MS, ONDA_CICLI
       oscillazioni complete) e parte ONDA_SFALSAMENTO_MS dopo quello alla
       sua sinistra: l'onda corre da sinistra a destra e finisce a 50.
       RITORNO_MS: durata dell'avviso "in stampa" prima di tornare in attesa.
       --------------------------------------------------------------- */
    SEDUTA: {
      ATTIVA: true,
      ONDA_AMPIEZZA: 45,
      ONDA_PERIODO_MS: 600,
      ONDA_CICLI: 2,
      ONDA_SFALSAMENTO_MS: 70,
      RITORNO_MS: 4000,
      STAFF_AVVISO_MS: 5000         // tasto staff: quanto resta a video l'avviso "modalità di lavoro"
    },

    /* ---------------------------------------------------------------
       Onboarding: apertura della seduta (js/seduta.js; documento
       "Onboarding: apertura della seduta", tabella Parametri). Valori di
       partenza, da regolare provando con la console. Tempi in ms.
       --------------------------------------------------------------- */
    ONBOARDING: {
      // [19/12/2026, onboarding-narrato] scene 1–8 (Figma ONBOARDING 1–8,
      // racconto sulla dashboard): durata di ogni scena, in ms. L'indice è il
      // numero della scena (0 = attesa, non a tempo). Per rallentare il
      // racconto basta allungare questi valori
      // [19/12/2026] accorciate: 2 → 3 (le due file di cappe) e 4–7 (le due specie)
      // [19/12/2026] scene 9–16: nelle interattive il valore è un minimo, la
      // scena aspetta anche la fine del gesto e della risposta (seduta.js):
      // 12 attende il gesto (nessun minimo), 13 la risposta e il ritorno di
      // ALLEVARE a 50, 15 il gesto su ABITARE e la risposta, 16 la risposta
      // [19/12/2026] tutto un po' più rapido, circa −25% (era 3500, 1500, 2500,
      // 2000, 2700, 2000, 2700, 6000, 3000, 3500, 5000, 0, 4000, 4000, 2500, 6000)
      // 17–19 a tempo; 20 aspetta che giri la manopola, 21 l'esplorazione dei livelli
      // 22 reset, avviso d'inizio e tasto STAMPA; 23 onda dei fader e "la seduta è aperta"
      SCENE_MS: [0, 2600, 1100, 1900, 1500, 2400, 1500, 2400, 4500, 2200, 2600, 3800, 0, 2800, 2800, 1500, 4500, 3000, 4500, 4500, 0, 0, 7000, 2500],
      NECESSITA_MS: 5500,           // [20/12/2026] scene 14.1–14.4: quanto resta ciascuna necessità con la sua didascalia
      // [21/12/2026] scene 20–21, percorso guidato dei livelli (seduta.js, _ruota e _livelli)
      LIVELLO_FERMO_MS: 1000,       // la manopola è sensibile: un livello conta solo se resta fermo per questo tempo
      LIVELLO_FATTO_MS: 2500,       // dopo il gesto sul livello: "azione registrata", poi l'invito al livello dopo (minimo: si aspetta anche la risposta)
      LIVELLI_FINE_MS: 3000,        // dopo il gesto sul terzo livello, prima della scena 22
      ATTESA_LIVELLO_MS: 10000,     // senza cambi di livello per questo tempo, il livello giusto lo porta il sistema
      LIVELLI_SLIDER: { 1: 'allevare', 2: 'abitare', 3: 'presidiare' },   // lo slider da muovere su ciascun livello
      BINARI_VUOTI_MS: 700,         // prima della scena 2: titolo e binari vuoti, poi le cappe (4 + 4)
      // scene 5 e 7: la fila della specie convocata sale, resta e torna a 50.
      // I motori ricevono solo la meta e ci arrivano con la loro corsa; la
      // dashboard anima salita e discesa (seduta.js, _impulso)
      IMPULSO_PICCO: 100,           // dove sale (Figma: in cima) [19/12/2026: provato 75, movimento quasi invisibile]
      IMPULSO_SCATTO_MS: 700,       // salita e discesa sulla dashboard; la discesa dei motori parte a IMPULSO_MS − questo
      IMPULSO_MS: 2200,             // durata totale, salita e discesa comprese (sta dentro la scena)
      FADER_SU: 100,                // fader comandati con 'SU' (SCENE[].fader), oggi non usato
      FADER_CORSA_MS: 900,          // durata della corsa dei fader comandati con SCENE[].fader
      // valori dell'onboarding di prima (passi 2–5): restano per i passi dopo la
      // scena 8, da ricollegare quando arrivano i frame
      // durata di ogni riga di testo (tutti i passi):
      // max(TESTO_MIN_MS, TESTO_BASE_MS + TESTO_MS_CARATTERE × caratteri)
      TESTO_MIN_MS: 2500,
      TESTO_BASE_MS: 1000,
      TESTO_MS_CARATTERE: 55,
      ONDA_CICLI: 1,                // onda dell'appello del vecchio onboarding (passo 1), non più usata: l'onda all'avvio usa SEDUTA.ONDA_CICLI
      APPELLO_PICCO: 75,            // appello per file, dopo l'onda: 50 → 75 → 50, prima Homo sapiens poi Canis lupus (passo 1) [17/12/2026: era 55, fila 900, pausa 150]
      APPELLO_FILA_MS: 2000,        // quanto una fila resta su, salita e discesa comprese (passo 1)
      APPELLO_SCATTO_MS: 400,       // durata della salita e della discesa (passo 1) [17/12/2026: era 120, troppo a scatto]
      APPELLO_PAUSA_MS: 500,        // pausa dopo l'onda e dopo ogni fila (passo 1)
      // scene 12 e 15: gesto su ALLEVARE, poi su ABITARE
      ATTESA_GESTO_MS: 6000,        // attesa del gesto dall'inizio della scena; poi lo slider lo sposta il motore [19/12/2026: era 8000]
      GESTO_MIN: 15,                // spostamento minimo che vale come gesto, in punti
      DEMO_VALORE: 75,              // dove il motore porta lo slider se il gesto non arriva [19/12/2026: era ALLEVARE_DEMO]
      DEMO_MS: 700,                 // durata delle corse del motore (gesto mancato, scena 16) [19/12/2026: era 900]
      ATTESA_FOGLIO_MS: 3500,       // attesa per ogni scatto della manopola, dalla fine del testo del foglio (passo 4)
      SPIA_STAMPA_MS: 2000,         // accensione della spia del tasto STAMPA, MIDI.TASTI.CONCLUDI (passo 5)
      LUPO_TENTATIVI: 3,            // tentativi sui fader di Canis lupus ...
      LUPO_FINESTRA_MS: 30000,      // ... entro questo tempo (messaggio)
      LUPO_MESSAGGIO_MS: 5000,      // durata del messaggio
      LUPO_PAUSA_MS: 60000,         // pausa prima di una nuova comparsa
      // durata minima dei passi 1–5 finché sono segnaposto (documento: circa
      // 4 s, 3–8 s, circa 5 s, 6–12 s, circa 3 s); un passo dura comunque
      // almeno la somma delle sue righe (e, nel passo 4, delle attese)
      PASSI_MS: [4000, 3000, 5000, 6000, 3000]
    },

    /* ---------------------------------------------------------------
       Disegno della mappa
       DPR_MAX: risoluzione massima della tela rispetto ai pixel CSS.
       1 = un pixel per pixel CSS (leggero); 2 = nitido su Retina ma
       circa 4 volte più lento da disegnare.
       --------------------------------------------------------------- */
    RENDER: {
      DPR_MAX: 1
    },

    /* ---------------------------------------------------------------
       Tempo e dinamica degli slider
       --------------------------------------------------------------- */
    TEMPO: {
      TICK_HZ: 10,
      // Gli slider spinti seguono il gesto subito, con una corsa breve e continua
      // (60 passi al secondo, indipendente da TICK_HZ): in CORSA_MS ne coprono
      // il 63%, in 3 × CORSA_MS il 95%. La console anima con la stessa curva.
      // Il sistema non si muove mai da solo.
      SLIDER_HZ: 60,
      CORSA_MS: 90,
      SOGLIA_QUIETE: 0.25,          // sotto questa distanza dal target lo slider si ferma
      FINE_GESTO_MS: 600,           // senza cambiamenti per questo tempo il gesto è finito
      // Risposta (simulation.js): mentre la mano si muove gli slider spinti
      // restano fermi; quando la mano è ferma da ATTESA partono e vanno dritti
      // alla posizione d'arrivo. Il successivo parte quando il precedente ha
      // fatto ARRIVO della sua corsa (0–1) e sono passati almeno SFALSAMENTO ms
      // dalla sua partenza (al massimo uno per passo, 1/60 s).
      // Valgono per tavola, console e motori, onboarding e negoziazione.
      // [19/12/2026] tolta la risposta uno alla volta, troppo lenta: partono
      // quasi insieme (era ATTESA 200, SFALSAMENTO 100, ARRIVO 0.6)
      RISPOSTA_ATTESA_MS: 60,
      RISPOSTA_SFALSAMENTO_MS: 0,
      RISPOSTA_ARRIVO: 0.01,         // non 0: in simulation.js 0 vale 1
      RITORNO_MS: 500,              // ritorno di uno slider non manovrabile dopo il rilascio
      SOGLIA_RISPOSTA: 2.5          // spinta minima (punti) per mostrare un legame o una frase
    },

    /* ---------------------------------------------------------------
       Territorio (sulla griglia reale di data/lessinia.js)
       --------------------------------------------------------------- */
    TERRITORIO: {
      VELOCITA_TRANSIZIONE: 0.10,   // frazione del massimo di ciascun cambiamento per tick (circa 1 s)
      // ALLEVARE: il pascolo è la prateria usata attorno alle malghe. A 50 sono
      // pascolo le praterie entro PASCOLO_RAGGIO_CELLE da una malga; sotto 50 la
      // quota cala dalle più lontane (a 0 nessun pascolo, solo prateria); sopra 50
      // si allarga alle praterie più lontane e ai margini di bosco vicini alle malghe
      PASCOLO_RAGGIO_CELLE: 8,      // circa 1 km (celle da 120 m)
      ESPANSIONE_PASCOLO_MAX: 0.22, // celle di bosco/margine rese pascolo con allevare = 100, rispetto alle praterie esistenti
      // ABITARE: Homo sapiens decide strade e case sparse, non la crescita dei paesi.
      // Sotto 50 le strade locali più lontane dai paesi si chiudono (non si disegnano);
      // sopra 50 compaiono case sparse lungo le strade. Le case esistenti restano.
      STRADE_LOCALI_MIN: 0.4,       // quota di strade locali aperte con abitare = 0 (da 50 in su tutte)
      CASE_SPARSE_MAX: 60,          // case sparse con abitare = 100
      CASE_DIST_STRADA: 1,          // celle: al massimo a questa distanza da una strada aperta
      CASE_DIST_ABITATO: 3,         // celle: almeno a questa distanza da qualunque abitato
      CASE_DIST_TRA: 3,             // celle: almeno a questa distanza tra due case nuove
      // presenza del lupo: quota di territorio con Branchi = 0 e Branchi = 100
      PRESENZA_AREA_MIN: 0.05,
      PRESENZA_AREA_MAX: 0.48,
      // posizione del lupo sulla mappa (territory.js, _presenze)
      AMPLIFICA_LUPO: 2,          // scarto da 50 di CONFINARE e NUTRIRSI, moltiplicato
      SPINTA_UMANA: 0.85,         // quanto l'occupazione umana (pascoli compresi) respinge
      RICHIAMO_PASCOLI: 0.8,      // quanto i pascoli scoperti attirano se NUTRIRSI è alto
      LIBERO_RIFERIMENTO: 0.66,   // quota di tavola non occupata da Homo sapiens con tutto a 50
      EVITA_PAESI_CELLE: 7,         // distanza a cui il lupo evita i paesi (con confinare = 0)
      EVITA_STRADE_CELLE: 2.5,
      // soglia minima del conflitto (territory.js, _conflittoMinimo): sotto queste
      // celle rosse si aggiunge un conflitto percepito, dove Canis lupus è entro
      // PERCEPITO_RAGGIO celle (120 m l'una) da pascoli e abitato.
      // Con tutto a 50 le celle rosse sono circa 87: il minimo non interviene
      CONFLITTO_MIN_CELLE: 25,
      PERCEPITO_RAGGIO: 3
    },

    /* ---------------------------------------------------------------
       Corridoi
       --------------------------------------------------------------- */
    CORRIDOI: {
      MAX_PERCORSI: 8,
      MIN_MISURA: 3,
      INTERVALLO_MS: 500,
      SOGLIA_CAMBIO: 1.5,
      COSTO: { vuoto: 2, bosco: 1, prateria: 3, arbusto: 1.4, roccia: 3, abitato: 16 },
      COSTO_STRADA: [0, 26, 18, 7],   // per rango: 1 principale, 2 secondaria, 3 locale
    },

    /* ---------------------------------------------------------------
       Eventi della seduta (pannello CONFLITTI e foglio 3)
       Nessun calendario: gli eventi nascono a ogni gesto concluso e
       portano il numero del gesto (momento 1, 2, 3...).
       --------------------------------------------------------------- */
    EVENTI: {
      // medie per gesto (Poisson) e luoghi: vedi js/eventi.js (8a, 8b)
      MOMENTI_EVIDENTI: 2,          // ultimo gesto in evidenza, il precedente attenuato [16/12/2026: erano 3]
      MAX: 120
    }
  };

})(window.DN = window.DN || {});
