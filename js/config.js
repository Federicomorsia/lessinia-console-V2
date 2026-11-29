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
      { id: 'allevare',     nome: 'ALLEVARE',     sx: "abbandonare l'alpeggio", dx: "estendere l'alpeggio", manovrabile: true,  animale: 'umano', coppia: 'cibo' },
      { id: 'abitare',      nome: 'ABITARE',      sx: 'abbandonare il territorio', dx: 'costruire il territorio', manovrabile: true,  animale: 'umano', coppia: 'spazio' },
      { id: 'presidiare',   nome: 'PRESIDIARE',   sx: 'lasciare il gruppo incustodito', dx: 'proteggere il gregge', manovrabile: true,  animale: 'umano', coppia: 'limite' },
      { id: 'monitorare',   nome: 'MONITORARE',   sx: 'non intervenire sulla specie del lupo', dx: 'eliminare la specie del lupo', manovrabile: true,  animale: 'umano', coppia: 'discendenza' },
      { id: 'nutrirsi',     nome: 'NUTRIRSI',     sx: 'tendenza per la selvaggina', dx: 'tendenza per gli animali da allevamento', manovrabile: false, animale: 'lupo', coppia: 'cibo' },
      { id: 'attraversare', nome: 'ATTRAVERSARE', sx: 'spostamenti ostacolati', dx: 'spostamenti senza ostacoli', manovrabile: false, animale: 'lupo', coppia: 'spazio' },
      { id: 'confinare',    nome: 'CONFINARE',    sx: 'allontanarsi dalla specie umana', dx: 'avvicinarsi alla specie umana', manovrabile: false, animale: 'lupo', coppia: 'limite' },
      { id: 'riprodursi',   nome: 'RIPRODURSI',   sx: 'condizioni sfavorevoli alla riproduzione', dx: 'condizioni favorevoli alla riproduzione', manovrabile: false, animale: 'lupo', coppia: 'discendenza' }
    ],

    COPPIE: [
      { id: 'cibo',        umano: 'allevare',   lupo: 'nutrirsi' },
      { id: 'spazio',      umano: 'abitare',    lupo: 'attraversare' },
      { id: 'limite',      umano: 'presidiare', lupo: 'confinare' },
      { id: 'discendenza', umano: 'monitorare', lupo: 'riprodursi' }
    ],

    /* ---------------------------------------------------------------
       Matrice delle influenze W[sorgente][bersaglio].
       w   = peso: target[j] = ancora[j] + Σ_i w(i→j) · (value[i] − 50)
       su  = cosa succede quando la sorgente sta SOPRA il centro (50)
       giu = cosa succede quando la sorgente sta SOTTO il centro
       Le frasi compaiono nel "Verbale" sotto il bilancio.
       Registro: LESSICO_TRATTATO.md. "Il modello assume" segna i legami
       che non hanno appoggio nelle schede delle fonti.
       --------------------------------------------------------------- */
    W: {
      // --- Homo sapiens: gli unici slider manovrabili (calibrazione del 29/11/2026)
      allevare: {
        nutrirsi:     { w: +0.30, su: 'Più bovini e ovicaprini al pascolo. A verbale più animali uccisi. Ogni capo ucciso apre un debito.', giu: 'Meno bovini e ovicaprini al pascolo. A verbale più caprioli e altri ungulati uccisi. Nessuno li rappresenta.' },
        confinare:    { w: +0.10, su: 'I pascoli raggiungono i margini dei paesi. Il limite si sposta con loro.', giu: 'Meno pascoli vicino alle case. Il limite non è stato notificato a chi lo attraversa.' },
        presidiare:   { w: +0.20, su: 'Più bovini e ovicaprini in alpeggio, più custodia: pastore, cani da guardiania, recinzioni. Le notti di veglia sono a carico di chi alleva.', giu: 'Meno bovini e ovicaprini in alpeggio, meno custodia. I cani da guardiania restano a valle.' },
        attraversare: { w: +0.20, su: 'Il modello assume che l\'alpeggio esteso si attraversi senza ostacoli. Il passaggio non costituisce visita.', giu: 'Il modello assume che l\'alpeggio abbandonato ostacoli gli spostamenti. L\'arbusteto non è stato consultato.' }
      },
      abitare: {
        confinare:    { w: +0.20, su: 'Più margini delle contrade da attraversare. Il margine è annotato da chi resta.', giu: 'Meno margini delle contrade. La contrada arretra. <i>Canis lupus</i> non ne è informato.' },
        riprodursi:   { w: -0.20, su: 'Territorio frammentato: il modello assume meno branchi stabili. La frammentazione è sottoscritta da una sola specie.', giu: 'Territorio continuo: il modello assume branchi più stabili. La continuità non costituisce accordo.' },
        attraversare: { w: -0.30, su: 'Più strade, case e recinzioni: spostamenti ostacolati. L\'ostacolo è registrato da chi lo ha costruito.', giu: 'Meno strade aperte, meno ostacoli agli spostamenti. La strada chiusa resta sulla carta.' },
        allevare:     { w: +0.10, su: 'Contrade abitate tengono aperte le malghe. Il modello assume che chi resta allevi.', giu: 'Contrade abbandonate, malghe senza custodi. L\'alpeggio si chiude senza delibera.' }
      },
      presidiare: {
        nutrirsi:     { w: -0.40, su: 'Mandrie e greggi custodite da pastore, cani e recinzione. A verbale meno bovini e ovicaprini uccisi. Dei custodi uno solo ha sottoscritto.', giu: 'Mandrie e greggi incustodite. A verbale più bovini e ovicaprini uccisi. Il costo delle notti di veglia non è stato ripartito.' },
        attraversare: { w: -0.15, su: 'Reti, cani da guardiania e pastore ostacolano gli spostamenti attorno al pascolo. Il limite è segnalato in una sola lingua.', giu: 'Pascoli incustoditi: spostamenti senza ostacoli. Nessuno ha notificato il varco.' },
        allevare:     { w: -0.10, su: 'La custodia costa notti, cani e reti. Il modello assume meno capi in alpeggio. Le tre valute non sono convertibili.', giu: 'Meno costi di custodia, più capi in alpeggio. Il rischio non è stato ripartito.' },
        confinare:    { w: -0.25, su: 'Mandrie e greggi custodite: <i>Canis lupus</i> evita case e stalle. L\'evitamento è registrato come presenza, non come assenso.', giu: 'Custodia allentata: passaggi più vicini a case e stalle. A verbale la preoccupazione di chi abita.' }
      },
      monitorare: {
        riprodursi:   { w: -0.40, su: 'Il modello assume che uccidere individui adulti riduca la stabilità dei branchi. Ogni <i>Canis lupus</i> ucciso apre un debito. Nessun animale risulta creditore.', giu: 'Meno uccisioni: il modello assume branchi più stabili.' },
        // PARADOSSO: giovani senza un branco da cui apprendere la caccia
        // ad altri ungulati uccidono più bovini e ovicaprini
        nutrirsi:     { w: +0.25, su: 'Il modello assume che giovani senza branco da cui apprendere uccidano più bovini e ovicaprini.', giu: 'Il modello assume che branchi stabili si nutrano soprattutto di caprioli e altri ungulati.' },
        confinare:    { w: -0.10, su: 'Il modello assume che dove si uccide <i>Canis lupus</i> si allontani dalle case. L\'allontanamento non vale accordo.', giu: 'Meno uccisioni: il modello assume passaggi più vicini alle case. Il passaggio non costituisce sconfinamento.' }
      },
      // --- Canis lupus: slider non manovrabili, li muove solo il sistema (righe invariate)
      nutrirsi: {
        monitorare:  { w: +0.35, su: 'Aumentano le richieste di abbattimento. Ogni capo ucciso apre un debito. Il Trattato non stabilisce verso chi.', giu: 'Meno bovini e ovicaprini uccisi, meno richieste di abbattimento. Le partite precedenti restano aperte.' },
        presidiare: { w: +0.20, su: 'Chi alleva aggiunge reti, cani e notti di veglia. <i>Canis lupus</i> non è stato informato della spesa.', giu: 'Meno bovini e ovicaprini uccisi, la custodia si allenta. L\'assenza di uccisioni non dimostra l\'assenza di <i>Canis lupus</i>.' }
      },
      attraversare: {
        confinare: { w: +0.15, su: '<i>Canis lupus</i> in aree nuove, spesso con case e contrade. Il passaggio non costituisce visita né dichiarazione.', giu: 'Meno passaggi vicino ai paesi. Il verbale annota l\'assenza.' },
        monitorare:   { w: +0.10, su: '<i>Canis lupus</i> in comunità non ancora attrezzate. Aumentano le richieste di abbattimento.', giu: 'Meno comparse inattese. Inattese da una sola specie.' }
      },
      confinare: {
        monitorare:  { w: +0.30, su: '<i>Canis lupus</i> rilevato vicino alle case. Aumentano le richieste di abbattimento.', giu: '<i>Canis lupus</i> non rilevato vicino alle case, meno richieste di abbattimento. Il verbale non stabilisce dove sia passato.' },
        presidiare: { w: +0.10, su: 'Preoccupazione nei paesi, più reti e cani. La preoccupazione è misurata da chi la prova.', giu: 'Meno preoccupazione, meno reti e cani. Il limite va rinnovato.' }
      },
      riprodursi: {
        nutrirsi:     { w: -0.20, su: 'Il modello assume che un branco stabile si nutra soprattutto di caprioli e altri ungulati. I caprioli non sono stati convocati.', giu: 'Il modello assume che individui soli uccidano più bovini e ovicaprini.' },
        attraversare: { w: +0.20, su: 'Più cuccioli, più giovani che si allontanano. La partenza non è stata notificata.', giu: 'Meno cuccioli, meno partenze.' }
      }
    },

    /* ---------------------------------------------------------------
       Tempo e dinamica degli slider
       --------------------------------------------------------------- */
    TEMPO: {
      TICK_HZ: 10,
      RESPONSE_RATE: 0.02,          // quanto della distanza dal target si copre per tick
      // MEMORIA: uno slider lasciato resta dove l'hai messo; gli altri trovano il loro
      // assetto e si fermano. Il sistema non si muove mai da solo.
      SOGLIA_QUIETE: 0.25,          // sotto questa distanza dal target lo slider si ferma
      RITORNO_MS: 500,              // ritorno di uno slider non manovrabile dopo il rilascio
      FRECCE_DURATA: 30,            // secondi dopo i quali le frecce del bilancio sfumano
      SOGLIA_RISPOSTA: 2.5          // spinta minima (punti) per mostrare un legame o una frase
    },

    /* ---------------------------------------------------------------
       Territorio (sulla griglia reale di data/lessinia.js)
       --------------------------------------------------------------- */
    TERRITORIO: {
      VELOCITA_TRANSIZIONE: 0.02,   // frazione del massimo di ciascun cambiamento per tick
      // ALLEVARE: sotto PASCOLO_SOGLIA i pascoli più lontani dalle malghe si abbandonano
      // e diventano arbusteto; sopra, il pascolo si allarga attorno alle malghe
      PASCOLO_SOGLIA: 55,
      ABBANDONO_MAX: 0.7,           // quota di praterie abbandonate con allevare = 0
      ESPANSIONE_PASCOLO_MAX: 0.22, // praterie in più (rispetto alle esistenti) con allevare = 100
      // ABITARE: sopra ABITATO_SOGLIA i paesi crescono lungo le strade
      ABITATO_SOGLIA: 45,
      ABITATO_ESPANSIONE_MAX: 1.6,  // celle nuove = abitato reale × questo, con abitare = 100
      STRADE_LOCALI_MIN: 0.35,      // quota di strade locali aperte con abitare = 0
      // presenza del lupo: quota di territorio con lupi = 0 e lupi = 100
      PRESENZA_AREA_MIN: 0.05,
      PRESENZA_AREA_MAX: 0.48,
      EVITA_PAESI_CELLE: 7,         // distanza a cui il lupo evita i paesi (con confinare = 0)
      EVITA_STRADE_CELLE: 2.5,
      SOGLIA_CONFLITTO: 0.12        // intensità minima per disegnare una zona di conflitto
    },

    /* ---------------------------------------------------------------
       Corridoi
       --------------------------------------------------------------- */
    CORRIDOI: {
      MAX_PERCORSI: 8,
      MIN_MISURA: 3,
      INTERVALLO_MS: 500,
      SOGLIA_CAMBIO: 1.5,
      COSTO: { vuoto: 2, bosco: 1, prateria: 3, arbusto: 1.4, roccia: 3, abitato: 16, acqua: 8 },
      COSTO_STRADA: [0, 26, 18, 7],   // per rango: 1 principale, 2 secondaria, 3 locale
      COSTO_PASSAGGIO: 1.5,
      SOGLIA_PASSAGGI: 58,
      SOGLIA_TOLLERATO: 56,
      SOGLIA_CONTESO_ALLEVARE: 55,
      SOGLIA_CONTESO_PRESIDIARE: 46,
      SOGLIA_TRAPPOLA: 0.52,
      RAGGIO_PRESSIONE: 5,
      PENALITA_INTERRUZIONE: 0.8
    },

    /* ---------------------------------------------------------------
       Eventi della seduta (pannello CONFLITTI)
       Il calendario è simulato: parte dalla data di apertura della pagina.
       --------------------------------------------------------------- */
    EVENTI: {
      SECONDI_PER_GIORNO: 1.5,      // un giorno simulato ogni 1,5 s
      FINESTRA_GIORNI: 56,          // ampiezza dell'asse del tempo nel grafico
      MAX: 120
    },

    /* ---------------------------------------------------------------
       Livelli della mappa (tasti 1–8)
       --------------------------------------------------------------- */
    LIVELLI: [
      { id: 'suolo',       nome: 'Matrice del suolo',        on: true },
      { id: 'umano',       nome: 'Presenza di Homo sapiens', on: true },
      { id: 'lupo',        nome: 'Presenza di Canis lupus',  on: true },
      { id: 'conflitti',   nome: 'Zone di conflitto',        on: true },
      { id: 'corridoi',    nome: 'Corridoi e attraversamenti', on: true },
      { id: 'viabilita',   nome: 'Strade e sentieri',        on: true },
      { id: 'documentati', nome: 'Uccisioni documentate',    on: true },
      { id: 'rilievo',     nome: 'Isoipse, acque, nomi',     on: true }
    ]
  };

})(window.DN = window.DN || {});
