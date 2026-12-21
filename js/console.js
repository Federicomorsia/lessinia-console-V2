/* =====================================================================
   DASHBOARD (console.html) — ramo Doppia-interfaccia, 18/12/2026.
   Figma "Lab Sintesi - Design Interfaccia", sezione DUE INTERFACCE,
   frame "Interfaccia - Dashboard Territorio / Presenze / Conflitti"
   (1512 × 982). Le coordinate qui sotto sono quelle del Figma.

   Non calcola niente: la tavola (index.html) fa girare simulazione e MIDI
   e manda il messaggio 'stato' (main.js) con i valori degli slider e il
   pacchetto 'pannello' (ui.js, pacchetto): necessità, numeri, conflitto,
   azione in corso. Qui si disegna e si mandano i gesti (set / release /
   reset / livello / avvia / concludi), come la console di prima.
   - in alto a sinistra la sezione del livello (1 TERRITORIO, 2 PRESENZE,
     3 CONFLITTI), in alto a destra NECESSITÀ con il radar;
   - in basso la manopola del livello, gli 8 slider con le linee fisse
     delle coppie e ULTIMA AZIONE.
   NOTA COPY: i "Lorem ipsum" del Figma sono sostituiti da didascalie di
   lavoro (TESTI, più sotto, 20/12/2026), da rivedere con l'autrice.
   [19/12/2026, onboarding-narrato] Racconto della seduta: attesa,
   onboarding (scene o1–o8) e "in stampa" si raccontano qui, non più sulla
   tavola. La scena arriva dalla tavola (messaggio 'stato', scena;
   seduta.js); i testi sono in RACCONTO (Figma, section ONBOARDING, frame
   ONBOARDING 0–8) e compaiono e spariscono in dissolvenza. Le parti della
   dashboard (classi p-…, fader .umano / .lupo) si accendono scena per
   scena: css/console.css, "racconto della seduta". In negoziazione la
   scena è vuota e la dashboard è tutta accesa.
   ===================================================================== */
(function (DN) {
  'use strict';
  const U = DN.util;
  const NS = 'http://www.w3.org/2000/svg';
  const ECO_LIVELLO_MS = 400;   // dopo un gesto, lo stato in arrivo può essere ancora quello vecchio
  const PASSO_PX = 26;          // manopola: trascinamento per uno scatto

  /* ---------------- testi ---------------------------------------------- */
  // [20/12/2026] didascalie al posto dei "Lorem ipsum" del Figma: proposta
  // di Claude da rivedere con l'autrice, lunghe circa quanto i segnaposto
  // (livelli ~125 caratteri, Presenze e Conflitti su due righe, NECESSITÀ ~95, ULTIMA AZIONE ~130)
  const TESTI = {
    livello: {   // sotto TERRITORIO / PRESENZE / CONFLITTI
      1: 'Boschi, pascoli e praterie dell’altopiano simulato, e la rete delle strade. Le superfici cambiano a ogni azione della seduta.',
      2: 'Nuclei sociali e spazio occupato da ciascuna specie<br>sulla mappa: stime del modello, non censimenti.',
      3: 'L’ultimo conflitto tra le due specie nella seduta.<br>Nasce da un’azione e compare anche sulla mappa.'
    },
    necessita: 'Il grado di soddisfazione delle necessità di ciascuna specie. Sotto quota 30 il valore è critico.',
    azioneVuota: 'Nessuna azione registrata. Muovendo uno slider di Homo sapiens, qui compaiono l’azione e il verso scelto, fino al gesto successivo.',
    // ULTIMA AZIONE durante un gesto: didascalia breve di cosa avviene, per
    // slider e verso ({ allevare: { su: '…', giu: '…' } }). Vuota: si scrive
    // soltanto lo slider e il polo verso cui va (config.SLIDERS, sx / dx)
    azione: {}
  };
  const NOMI_LIVELLO = { 1: 'Territorio', 2: 'Presenze', 3: 'Conflitti' };

  /* racconto della seduta: per scena, [y, testo] di ogni riga (Figma, frame
     ONBOARDING 0–16: y è il bordo alto del testo; centrato a x 756, o a x se
     c'è il terzo valore). sopra e sotto 18, titolo 30 maiuscolo, piede 18 più
     in basso */
  const RACCONTO_X = 756;
  const RACCONTO = {
    attesa: {
      titolo: [398, '“CONSOLE D.N.I. 2000” IN ATTESA'],
      // [19/12/2026] nel Figma "Le parti sono state convocate": corretto con l'autrice
      sotto: [446, 'Seduta non aperta.<br>Le parti non sono state convocate.'],
      piede: [606, 'Premere DEBUG sulla console per iniziare.']
    },
    o1: {
      titolo: [398, 'BENVENUTI ALLA SEDUTA'],
      sotto: [446, 'Le parti sono state convocate.'],
      piede: [579, 'Avvio introduzione al dispositivo.']
    },
    o2: { titolo: [259, 'DUE SPECIE PRESENTI ALLA SEDUTA'] },
    o4: { sopra: [229, 'Convocata la parte'], titolo: [281, 'HOMO SAPIENS'] },
    o6: { sopra: [229, 'Convocata la parte'], titolo: [281, 'CANIS LUPUS'] },
    o8: { sopra: [358, 'Territorio simulato per la negoziazione'], titolo: [396, 'ALTOPIANO DELLA LESSINIA,<br>VENETO (ITALIA)'] },
    // [19/12/2026] frame 9–16. Refusi del Figma corretti con l'autrice
    // ("Impostre", "un'effetto", "NECESSITA'", "Homo Sapiens / Canis Lupus").
    // 9–11: "fanno delle scelte" diventa "agiscono", per non attribuire ai
    // lupi una scelta deliberata (CLAUDE.md §0.3); deciso con l'autrice
    o9: { titolo: [259, 'LE DUE SPECIE AGISCONO'] },
    o10: { titolo: [259, 'LE DUE SPECIE AGISCONO'], sotto: [346, 'Ogni azione ha delle conseguenze sul territorio e sulle altre specie che lo abitano.'] },
    o11: {
      titolo: [259, 'LE DUE SPECIE AGISCONO'],
      sotto: [346, 'Ogni azione ha delle conseguenze sul territorio e sulle altre specie che lo abitano.'],
      piede: [437, 'Ma Homo sapiens non può intervenire sulle azioni<br>dell’altra specie presente al tavolo, Canis lupus.']
    },
    o12: { titolo: [259, 'INTERAZIONE CON IL DISPOSITIVO'], sotto: [346, 'Imposta quanto Homo sapiens va ad ALLEVARE sul territorio.'] },
    o13: { titolo: [259, 'DOPO L’AZIONE DELL’UTENTE'], sotto: [346, 'Il dispositivo elabora la risposta dell’altra specie e, dove necessario, della propria.'] },
    // 14–16: a sinistra, il pannello NECESSITÀ occupa la metà destra (centro 432)
    o14: { titolo: [259, 'LE NECESSITÀ DELLE SPECIE', 432], sotto: [346, 'A ogni azione corrisponde un effetto sulla soddisfazione di entrambe le specie.', 432] },
    // [20/12/2026] 14.1–14.4 (Figma ONBOARDING 14.1): una necessità alla volta,
    // evidenziata nel radar e nel collegamento degli slider (NEC_SCENA). Didascalie
    // di Claude da rivedere con l'autrice
    'o14.1': { titolo: [259, 'LE NECESSITÀ DELLE SPECIE', 432], sotto: [346, 'RISORSE: il nutrimento e ciò che serve materialmente<br>a ciascuna specie per vivere.', 432] },
    'o14.2': { titolo: [259, 'LE NECESSITÀ DELLE SPECIE', 432], sotto: [346, 'SPAZI: il territorio che ciascuna specie abita<br>e attraversa, e la libertà di muoversi al suo interno.', 432] },
    'o14.3': { titolo: [259, 'LE NECESSITÀ DELLE SPECIE', 432], sotto: [346, 'LIMITI: le distanze tra le due specie, tra custodia<br>dei capi allevati e zone lontane dalla presenza dell’altra.', 432] },
    'o14.4': { titolo: [259, 'LE NECESSITÀ DELLE SPECIE', 432], sotto: [346, 'CONTINUITÀ: la possibilità di durare nel tempo:<br>presenza in quota e nuclei sociali che si rinnovano.', 432] },
    o15: {
      titolo: [259, 'LE NECESSITÀ DELLE SPECIE', 432],
      sotto: [346, 'A ogni azione corrisponde un effetto sulla soddisfazione di entrambe le specie.', 432],
      piede: [439, 'Compiere una scelta per ABITARE e osservare il radar.', 432]
    },
    o16: { titolo: [259, 'LE NECESSITÀ DELLE SPECIE', 432], sotto: [346, 'Se un valore raggiunge una quota critica, il sistema la segnala.', 432] },
    // [19/12/2026] frame 17–20 (refusi del Figma corretti: "cambienti",
    // punto finale, "ruotare il fader" → la manopola). La 21 è in LIVELLI
    o17: { titolo: [259, 'TRE LIVELLI DI LETTURA'], sotto: [346, 'Anche la mappa cambia con le interazioni dell’utente.'] },
    o18: {
      titolo: [259, 'TRE LIVELLI DI LETTURA'],
      sotto: [346, 'Anche la mappa cambia con le interazioni dell’utente.'],
      piede: [398, 'Per rappresentare al meglio il territorio e i suoi cambiamenti,<br>la mappa è esplorabile su tre gradi di approfondimento.']
    },
    // [19/12/2026] 22–23: prima della negoziazione, sulla dashboard intera
    // attenuata (dal passo 5 del vecchio onboarding, "Chiusura del protocollo")
    o22: {
      titolo: [360, 'LA NEGOZIAZIONE STA PER INIZIARE'],
      sotto: [420, 'Gli slider tornano a 50: la seduta parte da una situazione di stallo.'],
      piede: [500, 'Per concludere la seduta, premere STAMPA sulla console.<br>Le scelte della seduta sono consegnate in un verbale stampato.']
    },
    o23: { titolo: [398, 'LA SEDUTA È APERTA'] },
    o20: { titolo: [259, 'TRE LIVELLI DI LETTURA'], sotto: [346, 'Sulla console, ruotare la manopola verso sinistra<br>fino al LIVELLO 1: TERRITORIO.'] },   // [21/12/2026] di solito i testi vengono da testiLivelli
    conclusa: {
      titolo: [398, 'IN STAMPA'],
      sotto: [446, 'La negoziazione è chiusa ed è in stato di stampa.<br>Grazie per aver partecipato alla seduta.']
    }
  };
  // scena 19: come la 18, più i nomi dei tre livelli, equidistanti attorno a 756
  RACCONTO.o19 = Object.assign({
    liv1: [545, 'TERRITORIO', 380], liv2: [545, 'PRESENZE', 756], liv3: [545, 'CONFLITTI', 1132]
  }, RACCONTO.o18);
  /* scena 21 (Figma ONBOARDING 21, modello): scheda del livello visualizzato,
     a destra sopra il radar (centro 1082); a sinistra compare la sua sezione
     della dashboard. [21/12/2026] sotto, l'istruzione del percorso guidato (testiLivelli).
     [19/12/2026] testi dalle indicazioni dell'autrice, accorciati */
  const LIVELLI_X = 1082;
  const LIVELLI = {
    1: { titolo: 'LIVELLO 1: TERRITORIO', testo: 'Il territorio e ciò che lo compone: l’estensione<br>dei pascoli usati da Homo sapiens, i boschi,<br>le infrastrutture diffuse nel paesaggio.' },
    2: { titolo: 'LIVELLO 2: PRESENZE', testo: 'Quanta area occupano le due specie, secondo<br>territorio, spostamenti e riproduzione. Le presenze<br>possono essere più o meno diffuse e frammentate.' },
    3: { titolo: 'LIVELLO 3: CONFLITTI', testo: 'I conflitti tra le due specie: aree di sovrapposizione<br>e di attrito, e singoli eventi di crisi<br>divisi in quattro categorie.' }
  };
  /* [21/12/2026] scene 20–21, percorso guidato (seduta.js, guida =
     { meta, fase, ora }): i testi dicono dove portare la manopola, quale
     slider muovere, e se la manopola è ferma sul livello sbagliato.
     Testi di Claude da rivedere con l'autrice */
  const nomeLiv = (n) => 'LIVELLO ' + n + ': ' + NOMI_LIVELLO[n].toUpperCase();
  const verso = (da, a) => (a < da ? 'verso sinistra' : 'verso destra');
  function testiLivelli(scena, g, nomeSlider) {
    if (!g) return {};
    const { meta, fase, ora } = g, X = LIVELLI_X;
    if (fase === 'sbagliato') return {
      titolo: [259, 'LIVELLO NON CORRETTO', scena === 'o20' ? RACCONTO_X : X],
      sotto: [346, 'La manopola è sul ' + nomeLiv(ora) + '.<br>Riprovare ruotandola ' + verso(ora, meta) + ', un livello<br>alla volta, fino al ' + nomeLiv(meta) + '.', scena === 'o20' ? RACCONTO_X : X]
    };
    if (scena === 'o20') return {
      titolo: [259, 'TRE LIVELLI DI LETTURA'],
      sotto: [346, ora === meta ? 'Sulla console, tenere la manopola sul ' + nomeLiv(meta) + '.'
        : 'Sulla console, ruotare la manopola ' + verso(ora, meta) + '<br>fino al ' + nomeLiv(meta) + '.']
    };
    // o21: la scheda del livello in lettura (meta; nella fase 'ruota', quello lasciato)
    const n = fase === 'ruota' ? Math.min(ora, 3) : meta, L = LIVELLI[n] || LIVELLI[3];
    const piede = {
      gesto: 'Spostare ' + (nomeSlider || 'lo slider aperto') + ' e osservare<br>come cambia la mappa.',
      fatto: meta >= 3 ? 'Azione registrata sulla mappa.<br>I tre livelli sono stati letti.' : 'Azione registrata sulla mappa.',
      ruota: 'Ora ruotare la manopola ' + verso(ora, meta) + '<br>fino al ' + nomeLiv(meta) + '.'
    }[fase];
    return { titolo: [259, L.titolo, X], sotto: [346, L.testo, X], piede: [470, piede || '', X] };
  }
  // scene 14.1–14.4: la necessità evidenziata; per la dashboard sono la scena 14
  const NEC_SCENA = { 'o14.1': 'risorse', 'o14.2': 'spazi', 'o14.3': 'limiti', 'o14.4': 'continuita' };
  RACCONTO.o2v = RACCONTO.o3 = RACCONTO.o2; RACCONTO.o5 = RACCONTO.o4; RACCONTO.o7 = RACCONTO.o6;   // stesso testo, si muovono i fader
  const DISSOLVENZA_MS = 500;
  const FORZATI_MS = 70;
  const RISPONDE_MS = 1200;   // onboarding: quanto resta acceso un fader dopo essersi fermato
  const AZZERA_MS = 550;      // ritorno a 50 dopo un reset: corsa rapida del cursore, non uno scatto
  // scene in cui una fila sale e torna (seduta.js, _impulso): la dashboard la anima
  // da sé, con i tempi di config.ONBOARDING, dal momento in cui arriva la scena
  const IMPULSI = { o5: 'umano', o7: 'lupo' };        // fader comandati dalla seduta: costante della curva che insegue le posizioni   // come .r-riga in css/console.css

  /* ---------------- misure del Figma ------------------------------------ */
  // slider: binari verticali, uno ogni 108,576 (Frame 114 a 279, 629)
  const FADER = { x0: 391.82, passo: 108.576, alto: 696, basso: 814.59, capW: 14.86, capH: 22.37, presa: 44, nomeY: 659.28 };
  // radar: assi a croce (Group 467: 933, 177 → 492 × 410); vertici sulle diagonali
  const RADAR = { cx: 1179, cy: 391, r0: 8, r: 140, lato: 7.4 };
  // quadranti come nel Figma [18/12/2026]: Risorse e Continuità in alto, Limiti e Spazi in basso
  const QUADRANTI = [
    { id: 'risorse',    dir: [-1, -1], x: 883.9, y: 177, righe: 216, val: 1032, dida: [883, 263] },
    { id: 'continuita', dir: [+1, -1], x: 1483,  y: 177, righe: 216, val: 1483, dida: [1480, 266], dx: true, nomeX: 1342 },
    { id: 'limiti',     dir: [-1, +1], x: 883.5, y: 512, righe: 551, val: 1032, dida: [883, 498], sopra: true },
    { id: 'spazi',      dir: [+1, +1], x: 1480.5, y: 512, righe: 551, val: 1483, dida: [1480, 498], dx: true, sopra: true, nomeX: 1342 }
  ];
  // il poligono gira intorno al centro: alto sinistra, alto destra, basso destra, basso sinistra
  const GIRO = ['risorse', 'continuita', 'spazi', 'limiti'].map((id) => QUADRANTI.findIndex((Q) => Q.id === id));
  const NOME_SPECIE = { umano: 'Homo sapiens', lupo: 'Canis lupus' };

  /* ---------------- aiuti per costruire --------------------------------- */
  const UN = (n) => `calc(${(+n).toFixed(2)} * var(--u))`;
  function testo(parent, cls, x, y, html, w) {
    const e = document.createElement('div');
    e.className = 't ' + cls;
    e.style.left = UN(x); e.style.top = UN(y);
    if (w !== undefined) { e.style.width = UN(w); e.classList.add('a-capo'); }
    if (html !== undefined) e.innerHTML = html;
    parent.appendChild(e);
    return e;
  }
  function box(parent, cls, x, y, w, h) {
    const e = document.createElement('div');
    e.className = cls;
    e.style.left = UN(x); e.style.top = UN(y);
    if (w !== undefined) e.style.width = UN(w);
    if (h !== undefined) e.style.height = UN(h);
    parent.appendChild(e);
    return e;
  }
  const mk = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  // classe cls a tutto ciò che fn aggiunge al palco (parti accese scena per scena)
  function segna(P, cls, fn) {
    const n0 = P.children.length;
    fn();
    [...P.children].slice(n0).forEach((e) => e.classList.add(cls));
  }
  const strato = (parent, cls) => mk('svg', { class: 'strato ' + (cls || ''), viewBox: '0 0 1512 982' }, parent);
  // scarto dal passaggio precedente: '+37 km²', '−1'; a scarto zero niente
  const scarto = (d, unita) => (d ? (d > 0 ? '+' : '−') + Math.abs(d) + (unita ? ' ' + unita : '') : '');
  // icone dei casi (stessi segni della legenda), in un quadrato di 56
  const ICONE = {
    bestiame: '<rect x="2.5" y="2.5" width="51" height="51"/>',
    ucciso: '<path d="M10 4L46 52M46 4L10 52"/>',
    trappola: '<path d="M4 9H52L28 49Z"/>',
    conteso: '<path d="M8 52L30 4M26 52L48 4"/>'
  };

  class Console {
    constructor(cfg) {
      this.cfg = cfg;
      this.slider = {}; cfg.SLIDERS.forEach((s) => { this.slider[s.id] = s; });
      this.nomiNec = {}; cfg.NECESSITA.forEach((n) => { this.nomiNec[n.id] = n.nome; });
      // ordine dei fader come sulla BCF2000 e nel Figma: Homo sapiens (COPPIE al contrario), poi Canis lupus
      this.ordine = cfg.COPPIE.map((c) => c.umano).reverse().concat(cfg.COPPIE.map((c) => c.lupo));
      this.faders = {};
      // stato ricevuto dalla tavola
      this.values = {}; this.targets = {}; this.mete = {}; this.held = {}; this.motion = {};
      this.ordine.forEach((id) => { this.values[id] = 50; });
      this.mano = {};          // slider tenuti da questa dashboard: id -> valore locale
      // slider non manovrabili (Canis lupus): si afferrano e si trascinano, ma il
      // gesto non parte verso la tavola. Al rilascio tornano dove il sistema li vuole.
      this.bloccati = new Set(cfg.SLIDERS.filter((s) => s.manovrabile === false).map((s) => s.id));
      this.finto = {};         // id -> posizione sotto il dito (solo qui, mai inviata)
      this.ritorno = {};       // id -> { da, t0 }: animazione di ritorno in corso
      this.ultimoStato = 0;
      this.livello = 3;
      this.livelloGesto = -1e9;

      this.palco = document.getElementById('palco');
      this.canale = new DN.link.Canale((m) => this._ricevi(m));
      this._build();
      this._bindKeys();
      this.stato = document.getElementById('collegamento');
      this.canale.send({ t: 'ciao' });
      setInterval(() => { if (performance.now() - this.ultimoStato > 1500) this.canale.send({ t: 'ciao' }); }, 1500);
      window.addEventListener('beforeunload', () => { Object.keys(this.mano).forEach((id) => this.canale.send({ t: 'release', id })); });

      const loop = (now) => { this.frame(now); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }

    _ricevi(m) {
      if (!m || m.t !== 'stato') return;
      this.ultimoStato = performance.now();
      Object.assign(this.values, m.values);
      this.targets = m.targets || {};
      this.mete = m.mete || this.targets;   // dove va adesso ogni slider (al suo turno)
      this.held = m.held || {};
      this.midi = m.midi || '';
      this.seduta = m.seduta || '';
      this.forzati = m.forzati || null;     // fader comandati dalla seduta (onboarding: onda, appello)
      this.chiusi = new Set(m.chiusi || []);    // onboarding: fader di Homo sapiens che non entrano nel sistema
      this.evidenza = new Set(m.evidenza || []); // onboarding: fader evidenziati
      this.esplorati = m.esplorati || [];        // onboarding, scena 21: livelli esplorati
      this.guida = m.guida || null;              // onboarding, scene 20–21: percorso dei livelli (seduta.js)
      // [19/12/2026] reset della tavola (bus.reset, contato in main.js): gli
      // slider della dashboard vanno a 50 di scatto, senza corsa
      if (m.azzerati !== undefined && m.azzerati !== this.azzerati) { if (this.azzerati !== undefined) this._scatta = true; this.azzerati = m.azzerati; }
      // il livello cambiato altrove (encoder, tasti sulla tavola, seriale): la manopola si gira da sola
      if (m.livello && !this.trascinaLivello && performance.now() - this.livelloGesto > ECO_LIVELLO_MS) this._mostraLivello(m.livello);
      this._racconto(m.scena || null);   // attesa, o1–o21, conclusa; null in negoziazione (dopo il livello: scena 21)
      if (m.pannello) this._pannello(m.pannello);
    }

    /* =================================================================
       Costruzione
       ================================================================= */
    _build() {
      const P = this.palco;
      P.textContent = '';
      // tratteggi delle presenze, come sulla mappa e in legenda (index.html)
      const defs = strato(P);
      defs.innerHTML = '<defs>' +
        '<pattern id="tr-lupo" patternUnits="userSpaceOnUse" width="5.2" height="5.2" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5.2" stroke="#FFFFFF" stroke-width="0.82"/></pattern>' +
        '<pattern id="tr-umano" patternUnits="userSpaceOnUse" width="5.2" height="5.2" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="5.2" stroke="#9A9A9A" stroke-width="0.82"/></pattern>' +
        '</defs><path class="p-filo" d="M-32 629.37H1544" stroke="#979494" stroke-width="0.745"/>';   // linea tra le due metà

      segna(P, 'p-alto', () => this._buildLivelli(P));
      segna(P, 'p-nec', () => this._buildNecessita(P));   // onboarding: si accende da sola (scene 14–16)
      this._buildBasso(P);
      this._buildRacconto(P);

      document.getElementById('btn-reset').addEventListener('click', () => this.canale.send({ t: 'reset' }));
      // tasti della seduta, come quelli della console fisica (seduta.js)
      this.btnAvvia = document.getElementById('btn-avvia');
      this.btnConcludi = document.getElementById('btn-concludi');
      this.btnAvvia.addEventListener('click', () => this.canale.send({ t: 'avvia' }));
      this.btnConcludi.addEventListener('click', () => this.canale.send({ t: 'concludi' }));
      this._mostraLivello(this.livello, true);
    }

    /* ---------------- sezioni del livello (in alto a sinistra) ----------- */
    _buildLivelli(P) {
      const sez = (n) => {
        const g = box(P, 'sezione l' + n);
        testo(g, 't-titolo', 23, 22.65, NOMI_LIVELLO[n]);
        testo(g, 't-base', 24, 112, TESTI.livello[n], 480);
        return g;
      };
      // numero grande con unità, etichetta sopra e scarto sotto
      const numero = (g, etichetta, x, yEt, yN, yD, unita) => {
        testo(g, 't-sotto', x, yEt, etichetta);
        return { n: testo(g, 't-numero', x, yN, '–'), d: testo(g, 't-base', x, yD, ''), unita };
      };

      // 1 · TERRITORIO: km² e km [18/12/2026]
      const g1 = sez(1);
      this.terr = {
        boschi: numero(g1, 'BOSCHI', 66, 235.94, 264.65, 364, 'km²'),
        pascoli: numero(g1, 'PASCOLI', 449, 232, 260.72, 364, 'km²'),
        praterie: numero(g1, 'PRATERIE', 66, 420, 448.72, 552, 'km²'),
        strade: numero(g1, 'STRADE', 449, 420, 448.72, 552, 'km')
      };

      // 2 · PRESENZE: nuclei sociali (contatore provvisorio, ui.js) e spazio occupato
      const g2 = sez(2);
      this.pres = {};
      [['umano', 'HOMO SAPIENS', 237], ['lupo', 'CANIS LUPUS', 421]].forEach(([chi, nome, y]) => {
        testo(g2, 't-sotto', 66, y, nome);
        const nuc = box(g2, 'coppia', 66, y + 27);
        nuc.innerHTML = '<span class="t-numero">–</span><span class="t-base">Nuclei sociali<br>sul territorio</span>';
        const spa = box(g2, 'coppia', 398, y + 27);
        spa.innerHTML = '<span class="t-numero">–</span><span class="t-base">Spazio sulla<br>mappa occupato</span>';
        this.pres[chi] = {
          nuclei: nuc.querySelector('.t-numero'), spazio: spa.querySelector('.t-numero'),
          d: testo(g2, 't-base', 67, y + 127, '')
        };
      });

      // 3 · CONFLITTI: il caso in corso (la coda e i tempi restano nella tavola, ui.js)
      const g3 = sez(3);
      testo(g3, 't-sotto', 66, 238, 'CONFLITTO REGISTRATO IN CORSO');
      this.caso = {
        icona: mk('svg', { class: 'icona-caso', viewBox: '0 0 56 56' }, g3),
        box: box(g3, 'notizia', 0, 0)
      };
      Object.assign(this.caso.icona.style, { left: UN(69), top: UN(323), width: UN(56), height: UN(56), position: 'absolute' });
      this.caso.titolo = testo(this.caso.box, 't-base', 191, 324, '');
      this.caso.meta = testo(this.caso.box, 't-base', 191, 351, '');
      this.caso.testo = testo(this.caso.box, 't-notizia', 191, 402, '', 578);
      this.casoId = null;
    }

    /* ---------------- NECESSITÀ e radar (in alto a destra) --------------- */
    _buildNecessita(P) {
      testo(P, 't-titolo', 883.87, 22.65, 'Necessità');
      testo(P, 't-base p-nec-testo', 886, 112, TESTI.necessita, 422);

      const R = strato(P);
      mk('path', { class: 'asse', d: 'M933 391H1425' }, R);
      mk('path', { class: 'asse', d: 'M1179 177V587' }, R);
      this.poligoni = {};
      ['umano', 'lupo'].forEach((chi) => {   // Canis lupus sopra
        const g = mk('g', { class: 'specie-radar ' + chi }, R);
        const traccia = mk('polygon', { class: 'traccia' }, g);   // passaggio precedente, solo contorno
        const poli = mk('polygon', { class: 'poli' }, g);
        const vertici = QUADRANTI.map((Q) => mk('rect', { width: RADAR.lato, height: RADAR.lato, class: 'vertice q-' + Q.id }, g));
        mk('title', {}, g).textContent = NOME_SPECIE[chi] + ': necessità soddisfatte (simulato)';
        this.poligoni[chi] = { poli, vertici, traccia, chiave: '', chiaveTraccia: '' };
      });

      this.quadranti = {};
      QUADRANTI.forEach((Q) => {
        const nec = this.cfg.NECESSITA.find((n) => n.id === Q.id) || {};
        testo(P, 't-sotto q-' + Q.id + (Q.dx ? ' dx' : ''), Q.x, Q.y, nec.nome.toUpperCase());
        const q = { val: {}, frase: {} };
        const xNome = Q.nomeX !== undefined ? Q.nomeX : Q.x;
        [['umano', 0], ['lupo', 21]].forEach(([chi, dy]) => {
          testo(P, 't-dida q-' + Q.id, xNome, Q.righe + dy, NOME_SPECIE[chi]);
          q.val[chi] = testo(P, 't-dida dx q-' + Q.id, Q.val, Q.righe + dy, '–');
        });
        // didascalia: le frasi delle necessità critiche (config.NECESSITA[].critica),
        // in grigio; nei quadranti in basso crescono verso l'alto
        const cr = box(P, 'critiche' + (Q.dx ? ' dx' : '') + (Q.sopra ? ' sopra' : ''), Q.dx ? Q.dida[0] - 160 : Q.dida[0], Q.dida[1]);
        ['umano', 'lupo'].forEach((chi) => {
          const f = document.createElement('div');
          f.className = 't-dida grigio critica';
          // ultime due parole legate: l'ultima riga non resta di una parola sola
          f.textContent = ((nec.critica && nec.critica[chi]) || '').replace(/ (\S+)$/, String.fromCharCode(160) + '$1');
          cr.appendChild(f);
          q.frase[chi] = f;
        });
        this.quadranti[Q.id] = q;
      });
    }

    /* ---------------- metà in basso -------------------------------------- */
    _buildBasso(P) {
      // LIVELLO ATTIVATO e manopola
      segna(P, 'p-livtesti', () => {
        testo(P, 't-sotto', 32, 658, 'LIVELLO ATTIVATO');
        testo(P, 't-dida', 32, 705, 'Ruota il fader per modificare la visualizzazione delle dashboard', 263);
      });
      segna(P, 'p-manopola', () => this._manopola(P));

      // ULTIMA AZIONE [21/12/2026: era AZIONE IN CORSO, la didascalia ora resta a gesto finito]
      segna(P, 'p-azione', () => {
        testo(P, 't-azione', 1251.78, 659, 'ULTIMA AZIONE');
        this.azioneEl = testo(P, 't-15', 1251.78, 705, TESTI.azioneVuota, 208.42);
      });
      this.azioneChiave = '';

      // slider: nomi, binari, tacche a metà corsa, cursori
      const tacche = strato(P, 'tacche p-tacche');
      this.ordine.forEach((id, k) => {
        const s = this.slider[id], x = FADER.x0 + k * FADER.passo;
        const chi = s.manovrabile === false ? 'lupo' : 'umano';
        const nome = testo(P, 't-base cx p-nome ' + chi + (s.coppia ? ' c-' + s.coppia : ''), x, FADER.nomeY, s.nome.charAt(0) + s.nome.slice(1).toLowerCase());
        const ym = (FADER.alto + FADER.basso) / 2 + 0.7;
        mk('path', { d: `M${x - 24} ${ym}H${x - 16}M${x + 16} ${ym}H${x + 24}`, class: chi }, tacche);   // classe: onboarding, scena 2
        this._fader(P, s, x);
        this.faders[s.id].nome = nome;   // onboarding: il nome si accende col suo fader
      });

      // linee fisse delle coppie verso Risorse, Spazi, Limiti, Continuità
      // (Figma, Group 455 e Vector 518: stesso ordine dei livelli, così le
      // maschere nere interrompono le linee dove passano sotto un'altra coppia)
      const L = strato(P, 'linee-coppie p-coppie');
      L.innerHTML =
        '<path class="c-risorse" transform="translate(718 839)" d="M0.375 0V15H108.375M108.375 15V0M108.375 15H522.875"/>' +
        '<rect x="928" y="843" width="14" height="26"/>' +
        '<path class="c-spazi" transform="translate(609 839)" d="M0.375 0V37.0568H326.375M326.375 37.0568V0M326.375 37.0568H631.875"/>' +
        '<rect x="1034" y="843" width="20" height="42"/>' +
        '<path class="c-limiti" transform="translate(502 839)" d="M0.375 0V61H541.875M541.875 61V0M541.875 61H739.375"/>' +
        '<rect x="1142" y="843" width="20" height="63"/>' +
        '<path class="c-continuita" transform="translate(392 843)" d="M0.375 0V76H760.375M760.375 76V0M760.375 76H849.375"/>';
      [['risorse', 846], ['spazi', 866], ['limiti', 890], ['continuita', 911]].forEach(([id, y]) => testo(P, 't-dida p-coppie c-' + id, 1252, y, this.nomiNec[id]));
    }

    /* ---------------- racconto della seduta -------------------------------
       quattro righe centrate (sopra, titolo, sotto, piede): ognuna cambia in
       dissolvenza, e solo se cambia il suo testo o la sua altezza */
    _buildRacconto(P) {
      const R = box(P, 'racconto');
      this.righeRacconto = {};
      [['sopra', 't-base'], ['titolo', 't-sotto'], ['sotto', 't-base'], ['piede', 't-base'],
        ['liv1', 't-sotto'], ['liv2', 't-sotto'], ['liv3', 't-sotto']].forEach(([nome, cls]) => {
        const e = testo(R, cls + ' cx r-riga via r-' + nome, RACCONTO_X, 0, '');
        this.righeRacconto[nome] = { el: e, chiave: '', timer: null };
      });
    }
    _racconto(scena) {
      // scene 20–21: i testi dipendono dal percorso dei livelli (guida)
      const guidata = scena === 'o20' || scena === 'o21';
      const chiave = guidata ? scena + '|' + JSON.stringify(this.guida) : scena;
      if (chiave === this.chiaveRacconto) return;
      this.chiaveRacconto = chiave;
      if (scena !== this.scenaMostrata) {
        this.scenaMostrata = scena;
        this.impulso = IMPULSI[scena] ? { fila: IMPULSI[scena], t0: performance.now() } : null;
        const vista = NEC_SCENA[scena] ? 'o14' : scena;
        if (vista) this.palco.dataset.scena = vista; else delete this.palco.dataset.scena;
        if (NEC_SCENA[scena]) this.palco.dataset.nec = NEC_SCENA[scena]; else delete this.palco.dataset.nec;
      }
      const testi = guidata && this.guida ? testiLivelli(scena, this.guida, this.guida.slider && this.slider[this.guida.slider] ? this.slider[this.guida.slider].nome : '') : RACCONTO[scena] || {};
      for (const nome in this.righeRacconto) {
        const r = this.righeRacconto[nome], t = testi[nome], chiave = t ? t.join('|') : '';
        if (chiave === r.chiave) continue;
        r.chiave = chiave;
        const e = r.el, piena = e.innerHTML !== '' && !e.classList.contains('via');
        e.classList.add('via');
        clearTimeout(r.timer);
        r.timer = setTimeout(() => {
          e.innerHTML = t ? t[1] : '';
          if (!t) return;
          e.style.top = UN(t[0]);
          e.style.left = UN(t[2] || RACCONTO_X);
          requestAnimationFrame(() => requestAnimationFrame(() => e.classList.remove('via')));
        }, piena ? DISSOLVENZA_MS : 0);
      }
    }

    _fader(P, s, x) {
      const f = box(P, 'fader ' + (s.manovrabile === false ? 'lupo' : 'umano'), x - FADER.presa / 2, FADER.alto, FADER.presa, FADER.basso - FADER.alto);
      f.tabIndex = 0;
      f.setAttribute('role', 'slider');
      f.setAttribute('aria-label', s.nome.charAt(0) + s.nome.slice(1).toLowerCase() + ': 0 = ' + s.sx + ', 100 = ' + s.dx);
      f.setAttribute('aria-valuemin', '0'); f.setAttribute('aria-valuemax', '100');
      if (s.manovrabile === false) f.setAttribute('aria-readonly', 'true');
      f.innerHTML = '<i class="binario"></i><i class="cappa"></i>';
      const cap = f.querySelector('.cappa');
      const corsa = FADER.basso - FADER.alto - FADER.capH;
      const valFromY = (cy) => {
        const r = f.getBoundingClientRect(), k = r.height / (FADER.basso - FADER.alto);
        return U.clamp((1 - (cy - r.top - FADER.capH / 2 * k) / (corsa * k)) * 100, 0, 100);
      };
      let presa = 0;
      f.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        f.setPointerCapture(e.pointerId);
        f.focus({ preventScroll: true });
        const c = cap.getBoundingClientRect();
        presa = (e.clientY >= c.top && e.clientY <= c.bottom) ? e.clientY - (c.top + c.height / 2) : 0;
        this._set(s.id, valFromY(e.clientY - presa));
      });
      f.addEventListener('pointermove', (e) => {
        if (!f.hasPointerCapture(e.pointerId)) return;
        this._set(s.id, valFromY(e.clientY - presa));
      });
      const su = (e) => {
        if (f.hasPointerCapture && f.hasPointerCapture(e.pointerId)) f.releasePointerCapture(e.pointerId);
        this._release(s.id);
      };
      f.addEventListener('pointerup', su);
      f.addEventListener('pointercancel', su);
      f.addEventListener('lostpointercapture', () => this._release(s.id));
      let kt = null;
      f.addEventListener('keydown', (e) => {
        const passo = e.shiftKey ? 10 : 2;
        let d = 0;
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') d = passo;
        else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') d = -passo;
        else return;
        e.preventDefault(); e.stopPropagation();
        this._set(s.id, this._mostrato(s.id) + d);
        clearTimeout(kt);
        kt = setTimeout(() => this._release(s.id), 700);
      });
      this.faders[s.id] = { root: f, cap, corsa, last: -1 };
    }

    /* ---------------- manopola del livello -------------------------------- */
    _manopola(P) {
      // etichette (Figma, Group 436): attiva in bianco, le altre in #3A3A3A
      this.livelloEl = { etichette: {} };
      [[1, 68.5, 826], [2, 173, 760], [3, 270, 826]].forEach(([n, x, y]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 't t-base cx etichetta-livello';
        b.style.left = UN(x); b.style.top = UN(y);
        b.innerHTML = `Livello ${n}:<br>${NOMI_LIVELLO[n]}`;
        b.addEventListener('click', () => this._livelloA(n));
        P.appendChild(b);
        this.livelloEl.etichette[n] = b;
      });
      const m = box(P, 'manopola', 124, 814, 92.57, 92.57);
      m.tabIndex = 0;
      m.setAttribute('role', 'slider'); m.setAttribute('aria-label', 'Livello della tavola');
      m.setAttribute('aria-valuemin', '1'); m.setAttribute('aria-valuemax', '3');
      m.innerHTML = '<svg viewBox="0 0 92.5652 92.5652" fill="none">' +
        '<path class="tacca" data-n="1" d="M9 46L25 46"/><path class="tacca" data-n="2" d="M46 9L46 25"/><path class="tacca" data-n="3" d="M83 46L67 46"/>' +
        '<circle class="giro" cx="46.2826" cy="46.2826" r="45.7826"/>' +
        '<circle class="pomello" cx="46.2826" cy="46.2826" r="20.7826"/></svg>';   // colori in css/console.css
      this.livelloEl.manopola = m;
      this.livelloEl.tacche = [...m.querySelectorAll('.tacca')];
      // trascinamento: destra o su gira in avanti, uno scatto ogni PASSO_PX
      let acc = 0, px = 0, py = 0;
      m.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        m.setPointerCapture(e.pointerId);
        m.focus({ preventScroll: true });
        this.trascinaLivello = true;
        acc = 0; px = e.clientX; py = e.clientY;
      });
      m.addEventListener('pointermove', (e) => {
        if (!m.hasPointerCapture(e.pointerId)) return;
        acc += (e.clientX - px) - (e.clientY - py);
        px = e.clientX; py = e.clientY;
        while (acc >= PASSO_PX) { acc -= PASSO_PX; this._livelloA(this.livello + 1); }
        while (acc <= -PASSO_PX) { acc += PASSO_PX; this._livelloA(this.livello - 1); }
        if ((this.livello === 3 && acc > 0) || (this.livello === 1 && acc < 0)) acc = 0;
      });
      const fine = () => { this.trascinaLivello = false; };
      m.addEventListener('pointerup', fine);
      m.addEventListener('pointercancel', fine);
      m.addEventListener('lostpointercapture', fine);
      m.addEventListener('keydown', (e) => {
        let d = 0;
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') d = 1;
        else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') d = -1;
        else return;
        e.preventDefault(); e.stopPropagation();
        this._livelloA(this.livello + d);
      });
    }

    _livelloA(n) {
      n = U.clamp(n, 1, 3);
      this.livelloGesto = performance.now();
      if (n === this.livello) return;
      this._mostraLivello(n);
      this.canale.send({ t: 'livello', n });
    }
    _mostraLivello(n, forza) {
      if (n === this.livello && !forza) return;
      this.livello = n;
      this.palco.dataset.livello = n;   // sezione visibile (css/console.css)
      const L = this.livelloEl;
      L.manopola.setAttribute('aria-valuenow', n);
      L.manopola.setAttribute('aria-valuetext', n + ' · ' + NOMI_LIVELLO[n]);
      L.tacche.forEach((t) => t.classList.toggle('attiva', +t.dataset.n === n));
      Object.keys(L.etichette).forEach((k) => L.etichette[k].classList.toggle('attiva', +k === n));
    }

    /* =================================================================
       Dati dalla tavola (ui.js, pacchetto)
       ================================================================= */
    _pannello(p) {
      // quadranti e radar
      if (p.nec) this._radar(p);

      // numeri di TERRITORIO e PRESENZE (arrotondati e con lo scarto, già calcolati)
      const N = p.numeri;
      if (N) {
        const scrivi = (el, txt) => { if (el.textContent !== txt) el.textContent = txt; };
        Object.keys(this.terr).forEach((k) => {
          const o = this.terr[k], v = N[k];
          if (!v) return;
          scrivi(o.n, v.v + ' ' + o.unita);
          scrivi(o.d, scarto(v.d, o.unita));
        });
        [['umano', 'Umano'], ['lupo', 'Lupo']].forEach(([chi, K]) => {
          const o = this.pres[chi], nu = N['nuclei' + K], sp = N['spazio' + K];
          if (nu) { scrivi(o.nuclei, String(nu.v).padStart(2, '0')); scrivi(o.d, scarto(nu.d)); }
          if (sp) scrivi(o.spazio, String(sp.v).padStart(2, '0') + '%');
        });
      }

      // CONFLITTI: il caso scelto dalla tavola; cambia con una breve dissolvenza
      const c = p.conflitto;
      if (c && c.id !== this.casoId) {
        this.casoId = c.id;
        this.caso.icona.innerHTML = c.icona ? (ICONE[c.icona] || '') : '';
        this.caso.titolo.innerHTML = c.titolo;
        this.caso.meta.textContent = c.meta;
        this.caso.testo.innerHTML = c.testo;
        const b = this.caso.box;
        b.classList.remove('entra'); void b.offsetWidth; b.classList.add('entra');
      }

      // ULTIMA AZIONE: lo slider mosso e il polo verso cui va.
      // [21/12/2026] a gesto finito la didascalia resta, per leggerla con calma:
      // cambia solo con il gesto dopo; torna vuota con il reset (azzerati)
      const az = (p.azione || []).filter((a) => a.verso);
      if (this.azzerati !== this.azioneAzzerati) { this.azioneAzzerati = this.azzerati; this.azioneChiave = null; }
      const chiave = az.length ? az.map((a) => a.id + a.verso).join(',') : this.azioneChiave === null ? '' : this.azioneChiave;
      if (chiave !== this.azioneChiave) {
        this.azioneChiave = chiave;
        this.azioneEl.innerHTML = az.length ? az.map((a) => {
          const s = this.slider[a.id], nome = s.nome.charAt(0) + s.nome.slice(1).toLowerCase();
          const t = TESTI.azione[a.id] && TESTI.azione[a.id][a.verso > 0 ? 'su' : 'giu'];
          return `${nome}: verso <i>${a.verso > 0 ? s.dx : s.sx}</i>` + (t ? `<br>${t}` : '');
        }).join('<br>') : TESTI.azioneVuota;
      }
    }

    _radar(p) {
      const critiche = p.critiche || { umano: [], lupo: [] };
      ['umano', 'lupo'].forEach((chi) => {
        const G = this.poligoni[chi], punti = [];
        QUADRANTI.forEach((Q, j) => {
          const n = p.nec[chi][Q.id], q = this.quadranti[Q.id];
          const t = String(Math.round(n)).padStart(2, '0');
          if (q.val[chi].textContent !== t) q.val[chi].textContent = t;
          const critica = critiche[chi].includes(Q.id);
          if (G.vertici[j].classList.contains('critico') !== critica) {
            G.vertici[j].classList.toggle('critico', critica);
            q.frase[chi].classList.toggle('visibile', critica);
          }
          const d = RADAR.r0 + U.clamp(n, 0, 100) / 100 * (RADAR.r - RADAR.r0);
          punti.push([RADAR.cx + Q.dir[0] * d, RADAR.cy + Q.dir[1] * d]);
        });
        const chiave = GIRO.map((j) => punti[j][0].toFixed(1) + ',' + punti[j][1].toFixed(1)).join(' ');
        if (chiave !== G.chiave) {
          G.chiave = chiave;
          G.poli.setAttribute('points', chiave);
          punti.forEach((q, j) => {
            G.vertici[j].setAttribute('x', (q[0] - RADAR.lato / 2).toFixed(1));
            G.vertici[j].setAttribute('y', (q[1] - RADAR.lato / 2).toFixed(1));
          });
        }
        // traccia del passaggio precedente (nascosta senza riferimento)
        const rif = p.rifNec ? p.rifNec[chi] : null;
        const ct = rif ? GIRO.map((j) => QUADRANTI[j]).map((Q) => {
          const d = RADAR.r0 + U.clamp(rif[Q.id], 0, 100) / 100 * (RADAR.r - RADAR.r0);
          return (RADAR.cx + Q.dir[0] * d).toFixed(1) + ',' + (RADAR.cy + Q.dir[1] * d).toFixed(1);
        }).join(' ') : '';
        if (ct !== G.chiaveTraccia) {
          G.chiaveTraccia = ct;
          if (ct) G.traccia.setAttribute('points', ct); else G.traccia.removeAttribute('points');
        }
      });
    }

    /* =================================================================
       Gesti verso la tavola
       ================================================================= */
    _set(id, v) {
      v = U.clamp(v, 0, 100);
      if (this.bloccati.has(id) || (this.chiusi && this.chiusi.has(id) && !(id in this.mano))) { this.finto[id] = v; delete this.ritorno[id]; return; }
      this.mano[id] = v;
      this.values[id] = v;
      this.canale.send({ t: 'set', id, v });
    }
    _release(id) {
      if (id in this.finto) {
        this.ritorno[id] = { da: this.finto[id], t0: performance.now() };
        delete this.finto[id];
        return;
      }
      if (!(id in this.mano)) return;
      delete this.mano[id];
      this.canale.send({ t: 'release', id });
    }
    _tenuto(id) { return id in this.mano || !!this.held[id]; }

    /* onboarding, scene 5 e 7: posizione del fader id nell'impulso della sua
       fila (stessa curva di seduta.js, _impulso), null se non c'è impulso */
    _impulso(id, now) {
      const I = this.impulso;
      if (!I || (this.slider[id].manovrabile === false ? 'lupo' : 'umano') !== I.fila) return null;
      const O = this.cfg.ONBOARDING || {}, S = O.IMPULSO_SCATTO_MS || 700, F = O.IMPULSO_MS || 2200, P = O.IMPULSO_PICCO || 100;
      const u = now - I.t0;
      if (u >= F) return null;
      const e = Math.max(0, Math.min(1, u / S, (F - u) / S));
      return 50 + (P - 50) * e * e * (3 - 2 * e);
    }

    /* posizione da disegnare: la mano, il dito su uno slider bloccato,
       il ritorno in corso, altrimenti il valore del sistema */
    _mostrato(id, now) {
      if (id in this.mano) return this.mano[id];
      if (this.forzati && id in this.forzati) return this.forzati[id];
      if (id in this.finto) return this.finto[id];
      const r = this.ritorno[id];
      if (r) {
        const p = ((now || performance.now()) - r.t0) / this.cfg.TEMPO.RITORNO_MS;
        if (p < 1) {
          const e = 1 - Math.pow(1 - p, 3);   // rallenta all'arrivo
          return r.da + (this.values[id] - r.da) * e;
        }
        delete this.ritorno[id];
      }
      return this.values[id];
    }

    _bindKeys() {
      window.addEventListener('keydown', (e) => {
        if (e.target && e.target.classList && (e.target.classList.contains('fader') || e.target.classList.contains('manopola')) && e.key.startsWith('Arrow')) return;
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const k = e.key.toLowerCase();
        if (k === 'r') this.canale.send({ t: 'reset' });
        else if (k === 'a') this.canale.send({ t: 'avvia' });      // come sulla tavola
        else if (k === 'x') this.canale.send({ t: 'concludi' });
        else if (k === '1' || k === '2' || k === '3') this._livelloA(+k);
        else if (k === 'f') {
          if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
          else document.exitFullscreen && document.exitFullscreen();
        }
      });
    }

    frame(now) {
      const collegata = performance.now() - this.ultimoStato < 4000;
      const bcf = collegata && /^collegato/.test(this.midi || '');
      const chiave = collegata + '|' + bcf;
      if (this.stato && this._collegata !== chiave) {
        this._collegata = chiave;
        this.stato.className = 'collegamento ' + (collegata ? 'attivo' : 'assente');
        this.stato.textContent = collegata ? 'tavola collegata' + (bcf ? ' · fader MIDI collegati' : '') : 'in attesa della tavola: apri index.html';
        this.stato.title = this.midi || '';
      }
      // spie dei tasti della seduta: acceso quello da premere
      const sed = collegata ? this.seduta : '';
      if (this.btnAvvia && this._sedutaVista !== sed) {
        this._sedutaVista = sed;
        this.btnAvvia.classList.toggle('acceso', sed === 'attesa');
        this.btnConcludi.classList.toggle('acceso', sed === 'negoziazione');
      }
      // gli slider spinti: la dashboard anima da sé verso la posizione d'arrivo
      // (mete) con la stessa curva della tavola, senza aspettare i valori a scatti
      const dtF = Math.min(100, now - (this._tPrec || now));
      const passo = 1 - Math.exp(-dtF / this.cfg.TEMPO.CORSA_MS);
      const passoForz = 1 - Math.exp(-dtF / FORZATI_MS);   // fader comandati dalla seduta
      this._tPrec = now;
      for (const id in this.faders) {
        const f = this.faders[id];
        let v = this._mostrato(id, now);
        if (this.forzati && id in this.forzati && id in this.finto) v = this.forzati[id];   // la mano sullo schermo non conta
        const imp = this._impulso(id, now);
        if (imp !== null) v = imp;
        const meta = this.mete && this.mete[id] !== undefined ? this.mete[id] : v;
        if (imp !== null) f.vis = v;
        else if (this.forzati && id in this.forzati && f.vis !== undefined && !(id in this.mano)) {
          // fader comandati dalla seduta (onboarding): le posizioni arrivano 25 volte
          // al secondo; qui si inseguono con una curva morbida, così il cursore scorre
          f.vis += (v - f.vis) * passoForz;
          v = f.vis;
        }
        else if (this._tenuto(id) || id in this.finto || this.ritorno[id] || f.vis === undefined) f.vis = v;
        else {
          f.vis += (meta - f.vis) * passo;
          if (Math.abs(meta - f.vis) < 0.05) f.vis = meta;
          v = f.vis;
        }
        f.root.classList.toggle('preso', id in this.finto);
        f.root.classList.toggle('evidenza', !!this.evidenza && this.evidenza.has(id));
        // onboarding (scene 12–16): il fader che si sta muovendo si accende e
        // resta acceso RISPONDE_MS dopo essersi fermato (css/console.css)
        // reset (tutti a 50): il cursore corre rapido verso la meta con una curva
        // che rallenta in arrivo, come il motore; durante la corsa non si accende
        if (this._scatta && !(id in this.mano) && f.last >= 0) { f.azz = { da: f.last, t0: now }; delete this.ritorno[id]; }
        if (f.azz && id in this.mano) delete f.azz;
        if (f.azz) {
          const k = Math.min(1, (now - f.azz.t0) / AZZERA_MS);
          v = f.vis = f.azz.da + (meta - f.azz.da) * (1 - Math.pow(1 - k, 3));
          f.mosso = -1e9;
          if (k >= 1) delete f.azz;
        }
        else if (f.last >= 0 && (Math.abs(v - f.last) > 0.05 || Math.abs(meta - v) > 0.3)) f.mosso = now;   // f.last −1: primo disegno
        const acceso = !!this.scenaMostrata && now - (f.mosso || -1e9) < RISPONDE_MS;
        f.root.classList.toggle('risponde', acceso);
        if (f.nome) f.nome.classList.toggle('acceso', acceso || (!!this.evidenza && this.evidenza.has(id)));
        if (Math.abs(v - f.last) > 0.01) {
          f.cap.style.top = UN(f.corsa * (1 - v / 100));
          f.root.setAttribute('aria-valuenow', Math.round(v));
          f.last = v;
        }
      }
      this._scatta = false;
    }
  }

  const avvia = () => { DN.console = new Console(DN.config); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia);
  else avvia();

})(window.DN = window.DN || {});
