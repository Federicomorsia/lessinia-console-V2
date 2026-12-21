/* =====================================================================
   SEDUTA — il percorso del visitatore davanti alla console fisica.
   [19/12/2026, ramo onboarding-narrato] Il racconto passa dalla tavola
   (index.html) alla dashboard (console.html): qui si decide la scena e
   si comandano i motori; la dashboard (js/console.js, _racconto) scrive
   i testi e compone la dashboard pezzo per pezzo, la tavola resta nera
   fino alla scena 8. Figma "Lab Sintesi - Design Interfaccia", section
   ONBOARDING, frame ONBOARDING 0–8 (1512 × 982).
     attesa        scena 0, standby. Il tasto DEBUG (MIDI.TASTI.AVVIA)
                   avvia l'onboarding. I fader di Homo sapiens non entrano
                   nel sistema: al rilascio i motori li riportano indietro.
     onboarding    scene 1–8, a tempo (ONBOARDING.SCENE_MS). Per tutta la
                   durata i fader li comanda la seduta (midi.onda e, per la
                   dashboard, forzati()): restano a 50 e si muovono solo
                   quando la scena lo dice (SCENE[].fader); se una mano li
                   sposta, i motori li riportano dove li vuole la seduta.
                     1 benvenuto e onda dei fader · 2–3 compaiono i binari, poi le cappe di
                     Homo sapiens e di Canis lupus · 4–5 Homo sapiens: nomi,
                     poi i suoi fader salgono · 6–7 Canis lupus, idem ·
                     8 Lessinia: la tavola si accende (solo base e legenda)
                   DEBUG durante l'onboarding lo salta. Finita la scena 8,
                   per ora si apre la negoziazione (i passi successivi del
                   Figma non ci sono ancora).
     negoziazione  i fader muovono il sistema. Il tasto di chiusura
                   (MIDI.TASTI.CONCLUDI) chiude la seduta.
     conclusa      avviso "in stampa" sulla dashboard; dopo SEDUTA.RITORNO_MS
                   si azzera la seduta e si torna in attesa.
   I tasti della BCF2000 sono on/off: ogni messaggio vale come una
   pressione, e la spia la decide la tavola (accesa = tasto da premere).
   Modalità di lavoro per staff (tasto MIDI.TASTI.STAFF, "Gruppo 4 · staff
   only"; da tastiera S): da qualunque stato salta l'onboarding, azzera la
   seduta e apre la negoziazione. Un avviso a video (#staff) resta per
   SEDUTA.STAFF_AVVISO_MS, la spia del tasto finché la seduta non si chiude.
   La console a schermo (console.html) resta sempre attiva: serve per gli
   esperimenti. Da tastiera, sulla tavola: A come DEBUG, X chiude.
   ===================================================================== */
(function (DN) {
  'use strict';

  /* scene dell'onboarding (i testi stanno nella dashboard, console.js).
     fader: dove vanno i fader all'inizio della scena, per fila (umano =
     Homo sapiens, lupo = Canis lupus); senza, restano dove sono.
     impulso: la fila sale a IMPULSO_PICCO, resta e torna a 50 dentro la
     scena [19/12/2026: prima saliva a 100 e tornava alla scena dopo, troppo
     netto e troppo lungo] */
  const SCENE = {
    o1: { onda: true, fader: { umano: 50, lupo: 50 } },   // onda dei fader (come all'avvio della prima versione), poi da qui i fader li tiene la seduta
    o2v: {},              // [19/12/2026] prima della scena 2: solo i binari, vuoti (ONBOARDING.BINARI_VUOTI_MS)
    o2: {},
    o3: {},
    o4: {},
    o5: { impulso: 'umano' },
    o6: {},
    o7: { impulso: 'lupo' },
    o8: {},               // la tavola si accende: base e legenda (resta accesa fino alla fine)
    // [19/12/2026] frame ONBOARDING 9–16: due interazioni. Da o9 i fader non
    // li comanda più la seduta ma il sistema, come in negoziazione; di Homo
    // sapiens entra solo quello aperto dalla scena
    o9: { libera: true },
    o10: {},
    o11: {},
    o12: { gesto: 'allevare' },      // aspetta il gesto (o lo fa il motore), poi subito o13
    o13: { quiete: true, torna: true },   // la risposta delle altre specie; poi tutti gli slider a 50, di scatto (reset)
    o14: {},                         // compaiono NECESSITÀ e radar, "in stallo" a 50 (nota nel Figma)
    // [20/12/2026] Figma ONBOARDING 14.1: una necessità alla volta, evidenziata
    // nel radar e nel collegamento degli slider, con la sua didascalia (console.js)
    'o14.1': { nec: 'risorse' },
    'o14.2': { nec: 'spazi' },
    'o14.3': { nec: 'limiti' },
    'o14.4': { nec: 'continuita' },
    o15: { gesto: 'abitare', dopoGesto: true },   // gesto su ABITARE, poi si guarda il radar [19/12/2026: era PRESIDIARE]
    o16: { critica: true },          // una necessità critica: se non c'è, la provoca il motore
    // [19/12/2026] frame 17–21: i tre livelli della mappa. Da o20 la tavola è
    // tutta accesa (non più solo la base). [21/12/2026] percorso guidato:
    // o20 porta la manopola sul livello 1, o21 passa i tre livelli uno alla
    // volta, con un gesto su uno slider per livello (_ruota, _livelli)
    o17: { azzera: true },           // gli slider tornano a 50 di scatto (reset): la mappa si esplora da lì
    o18: {},
    o19: {},
    // 20–21: di Homo sapiens si apre solo lo slider del livello (_gesto); la
    // mappa tiene le risposte fino alla 22, che riporta tutto a 50
    o20: { ruota: 1 },
    o21: { livelli: true },
    // [19/12/2026] prima della negoziazione (dal passo 5 del vecchio
    // onboarding, "Chiusura del protocollo"): la dashboard intera, attenuata;
    // avviso dell'inizio e del tasto STAMPA (spia accesa), poi si apre la negoziazione.
    // [20/12/2026] il reset all'inizio della 22 (il testo dice che gli slider
    // tornano a 50), l'onda nella 23: così i motori hanno tutta la 22 per
    // arrivare a 50 e l'onda non si sovrappone al ritorno
    o22: { chiudi: true, stampa: true, azzera: true },
    o23: { stampa: true, onda: true }
  };
  const SEQUENZA = Object.keys(SCENE);
  const CRITICA = 30;   // necessità critica sotto questo valore (come ui.js, CRITICA)

  class Seduta {
    constructor(app, cfg) {
      this.app = app;
      this.C = Object.assign({ ONDA_SFALSAMENTO_MS: 70, ONDA_PERIODO_MS: 600, ONDA_CICLI: 2, ONDA_AMPIEZZA: 45, RITORNO_MS: 4000, STAFF_AVVISO_MS: 5000, ATTIVA: true }, cfg.SEDUTA || {});
      this.O = Object.assign({ TESTO_MIN_MS: 2500, TESTO_BASE_MS: 1000, TESTO_MS_CARATTERE: 55, ATTESA_GESTO_MS: 8000, ATTESA_FOGLIO_MS: 3500,
        ONDA_CICLI: 1, APPELLO_PICCO: 75, APPELLO_FILA_MS: 2000, APPELLO_PAUSA_MS: 500, APPELLO_SCATTO_MS: 400,
        GESTO_MIN: 15, DEMO_VALORE: 75, DEMO_MS: 900,
        SCENE_MS: [0, 3500, 1500, 2500, 2000, 2700, 2000, 2700, 6000, 3000, 3500, 5000, 0, 4000, 4000, 2500, 6000], FADER_SU: 100, FADER_CORSA_MS: 900,
        IMPULSO_PICCO: 100, IMPULSO_SCATTO_MS: 700, IMPULSO_MS: 2200, BINARI_VUOTI_MS: 900, NECESSITA_MS: 5500, LIVELLO_FERMO_MS: 1000, LIVELLO_FATTO_MS: 2500, LIVELLI_FINE_MS: 3000, ATTESA_LIVELLO_MS: 10000,
        LIVELLI_SLIDER: { 1: 'allevare', 2: 'abitare', 3: 'presidiare' } }, cfg.ONBOARDING || {});
      this.el = document.getElementById('seduta');
      this.titolo = this.el.querySelector('.seduta-t');
      this.righe = this.el.querySelectorAll('.seduta-r');
      this.timer = null;
      this.timerFader = null;   // fine dei movimenti comandati (appello)
      this.timerRiquadro = null; // cambio di riquadro (appello)
      this.timerPasso = null;   // passo 2: controllo del gesto e della cascata
      this.timerDemo = null;    // passi 2 e 3: il motore muove ALLEVARE
      this.demoIds = [];        // gli slider che il motore sta muovendo (_motori)
      this.esplorati = [];      // scena 21: livelli della mappa già passati (1–3)
      this.guida = null;        // scene 20–21: { meta, fase, ora } per la dashboard (_ruota, _livelli)
      this.timerLivello = null; // scena 21: controllo della manopola durante il gesto
      this.gestoFatto = null;   // ultimo gesto delle scene interattive: { id, v }
      this.aperti = null;       // onboarding: fader di Homo sapiens che entrano nel sistema
      this.evidenza = [];       // onboarding: fader evidenziati sulla console a schermo
      this._ascolta = null;     // passo 2: { hold(id), release(id) } dal bus
      const bus = app.bus;
      bus.on('hold', (id) => { if (this._ascolta) this._ascolta.hold(id); });
      bus.on('release', (id) => { if (this._ascolta) this._ascolta.release(id); });
      this.stato = null;
      this.passo = 0;           // passi dopo la scena 8 (da ricollegare), 0 fuori
      this.scenaId = null;      // scena dell'onboarding ('o1'…'o8', SCENE), null fuori dall'onboarding
      this.fila = null;         // fader comandati: { da: [], a: [], t0 } per posizione sulla console
      this.lavoro = false;      // modalità di lavoro per staff (seduta aperta senza onboarding)
      this.avviso = document.getElementById('staff');
      this.timerAvviso = null;
      this._vai(this.C.ATTIVA ? 'attesa' : 'negoziazione');
    }

    get aperta() { return this.stato === 'negoziazione'; }

    /* un fader di Homo sapiens entra nel sistema? In negoziazione sempre;
       nell'onboarding solo quelli aperti dal passo (passo 2: ALLEVARE) */
    entra(id) {
      return this.stato === 'negoziazione' || (this.stato === 'onboarding' && !!this.aperti && this.aperti.has(id));
    }
    /* fader di Homo sapiens chiusi per la console a schermo: solo durante
       l'onboarding (fuori, la console resta libera per gli esperimenti) */
    chiusi() {
      if (this.stato !== 'onboarding') return null;
      const bus = this.app.bus;
      return bus.ids.filter((id) => bus.manovrabile(id) && !this.entra(id));
    }

    /* tasto DEBUG: dall'attesa avvia l'onboarding; durante l'onboarding lo salta */
    avvia() {
      if (this.stato === 'attesa') {
        this.app.reset();
        this._vai('onboarding');
        this._scena(0);
      } else if (this.stato === 'onboarding') {
        this._apri();
      } else this._luci();
    }

    /* tasto staff: salta l'onboarding e apre subito la negoziazione, in
       modalità di lavoro (avviso a video per STAFF_AVVISO_MS, spia accesa
       fino alla chiusura). Premuto di nuovo, l'avviso ricompare */
    staff() {
      if (!(this.lavoro && this.stato === 'negoziazione')) { this.lavoro = true; this._apri(); }
      else this._luci();
      if (!this.avviso) return;
      this.avviso.classList.add('visibile');
      clearTimeout(this.timerAvviso);
      this.timerAvviso = setTimeout(() => this.avviso.classList.remove('visibile'), this.C.STAFF_AVVISO_MS);
    }

    /* tasto di chiusura: avviso, poi di nuovo in attesa. Durante
       l'onboarding non ha effetto */
    concludi() {
      if (this.stato !== 'negoziazione') { this._luci(); return; }
      this._vai('conclusa');
      this._dopo(this.C.RITORNO_MS, () => {
        this.app.reset();
        this._vai('attesa');
      });
    }

    /* durata di una riga di testo: cresce con la lunghezza */
    durataRiga(t) {
      const O = this.O;
      return Math.max(O.TESTO_MIN_MS, O.TESTO_BASE_MS + O.TESTO_MS_CARATTERE * t.length);
    }

    /* scena attuale per la dashboard e la tavola: 'attesa', 'o1'…'o8',
       'conclusa', null in negoziazione */
    get scena() {
      if (this.stato === 'onboarding') return this.scenaId;
      return this.stato === 'attesa' || this.stato === 'conclusa' ? this.stato : null;
    }

    /* una scena (i = posizione in SEQUENZA): fader, tavola, poi la scena dopo
       a tempo. Durate: SCENE_MS[numero della scena]; o2v: BINARI_VUOTI_MS */
    _scena(i) {
      const id = SEQUENZA[i];
      this.scenaId = id;
      const S = SCENE[id];
      if (S.libera) this._rilascia();
      if (S.azzera) { this._ferma(); this.app.reset(); }
      if (S.chiudi) { this.aperti = null; this.evidenza = []; }
      if (S.apri) { const bus = this.app.bus; this.aperti = new Set(bus.ids.filter((id) => bus.manovrabile(id))); this.evidenza = []; }
      const onda = S.onda ? this._onda(() => { if (this.scenaId === id && S.fader) this._fila(S.fader); }) : 0;
      if (!S.onda && S.fader) this._fila(S.fader);
      if (S.impulso) this._impulso(S.impulso);
      this._tavola(i >= SEQUENZA.indexOf('o8'));
      document.body.dataset.scena = this.scena || '';
      this._luci();   // scene 22–23: spia di STAMPA
      let ms = id === 'o2v' ? this.O.BINARI_VUOTI_MS : S.nec ? this.O.NECESSITA_MS : this.O.SCENE_MS[+id.slice(1)] || 3000;
      if (id === 'o23') ms = Math.max(ms, onda + 500);   // la seduta si apre a onda finita
      const dopo = () => (i + 1 < SEQUENZA.length ? this._scena(i + 1) : this._apri());
      // scene interattive: finiscono quando il gesto e la risposta sono finiti
      if (S.gesto) this._gesto(S.gesto, () => (S.dopoGesto ? this._quiete(ms, dopo) : dopo()));
      else if (S.quiete && S.torna) this._quiete(ms, () => { this._ferma(); this.app.reset(); this._quiete(0, dopo); });   // ritorno a 50 di scatto
      else if (S.quiete) this._quiete(ms, dopo);
      else if (S.critica) this._critica(ms, dopo);
      else if (S.ruota) { this.esplorati = []; this._ruota(S.ruota, dopo); }
      else if (S.livelli) this._livelli(1, dopo);
      else this._dopo(ms, dopo);
    }

    /* la tavola durante l'onboarding: spenta, poi (scena 8) solo base e legenda */
    _tavola(accesa) {
      const R = this.app.renderer;
      // [19/12/2026] da o20 la tavola è quella di sempre: livelli compresi
      const piena = this.stato !== 'onboarding' || SEQUENZA.indexOf(this.scenaId) >= SEQUENZA.indexOf('o20');
      if (R && R.base !== !piena) R.base = !piena;   // draw() se ne accorge e ridisegna in dissolvenza
      if (R) R.dissolviLivelli = this.stato === 'onboarding';
      document.body.classList.toggle('tavola-accesa', accesa);
      document.body.classList.toggle('tavola-piena', this.stato === 'onboarding' && piena);
    }

    /* ---- fader comandati dalla seduta --------------------------------------
       ordine dei fader come sulla BCF2000 (midi.ordine). meta: { umano, lupo }
       con 'SU' (FADER_SU) o un valore; gli altri restano dove sono. La corsa
       dura FADER_CORSA_MS, parte e arriva piano */
    _ordine() { return this.app.midi ? this.app.midi.ordine : this.app.bus.ids; }
    _fila(meta) {
      const O = this.O, bus = this.app.bus, ordine = this._ordine(), now = performance.now();
      const ora = ordine.map((id, k) => (this.posizione ? this.posizione(k) : 50));
      const a = ordine.map((id, k) => {
        const v = meta[bus.manovrabile(id) ? 'umano' : 'lupo'];
        return v === undefined ? ora[k] : v === 'SU' ? O.FADER_SU : v;
      });
      this.fila = { da: ora, a, t0: now };
      const F = this.fila;
      this._comanda((k) => {
        const e = Math.min(1, (performance.now() - F.t0) / O.FADER_CORSA_MS);
        return F.da[k] + (F.a[k] - F.da[k]) * e * e * (3 - 2 * e);
      }, 0, (k) => F.a[k]);   // ai motori solo l'arrivo
    }

    /* [19/12/2026] onda all'avvio della seduta, identica a quella della prima
       versione (commit 380a494, Console MIDI: nuovo avvio negoziazione): ogni
       fader oscilla attorno a 50 come una sinusoide (SEDUTA.ONDA_AMPIEZZA,
       ONDA_PERIODO_MS, ONDA_CICLI cicli interi: parte e finisce a 50) e parte
       ONDA_SFALSAMENTO_MS dopo quello alla sua sinistra. Ai motori va la
       posizione a ogni passo, come allora; la dashboard la riceve da forzati() */
    _onda(fatto) {
      const C = this.C, t0 = performance.now(), n = this._ordine().length;
      const corsa = C.ONDA_CICLI * C.ONDA_PERIODO_MS;
      const durata = (n - 1) * C.ONDA_SFALSAMENTO_MS + corsa;
      this.fila = null;
      this._comanda((k) => {
        const tau = performance.now() - t0 - k * C.ONDA_SFALSAMENTO_MS;
        if (tau <= 0 || tau >= corsa) return 50;
        return 50 + C.ONDA_AMPIEZZA * Math.sin(2 * Math.PI * tau / C.ONDA_PERIODO_MS);
      }, 0);
      clearTimeout(this.timerOnda);
      this.timerOnda = setTimeout(fatto, durata);
      return durata;
    }

    /* impulso di una fila (umano o lupo): sale a IMPULSO_PICCO, resta, torna
       a 50; tutto in IMPULSO_MS. Le altre file restano a 50.
       [19/12/2026] Ai motori va solo la meta (PICCO, poi 50 quando inizia la
       discesa): il motore ci arriva con la sua corsa, continua. Mandargli la
       corsa animata, 60 posizioni al secondo, lo faceva avanzare a scatti
       minimi (vedi anche input.js, send). La dashboard invece riceve la corsa
       animata (salita e discesa in IMPULSO_SCATTO_MS, partono e arrivano piano) */
    _impulso(fila) {
      const O = this.O, bus = this.app.bus, ordine = this._ordine(), t0 = performance.now();
      const S = O.IMPULSO_SCATTO_MS, F = O.IMPULSO_MS;
      const sua = (k) => (bus.manovrabile(ordine[k]) ? 'umano' : 'lupo') === fila;
      this.fila = null;
      this._comanda((k) => {
        if (!sua(k)) return 50;
        const u = performance.now() - t0;
        const e = Math.max(0, Math.min(1, u / S, (F - u) / S));
        return 50 + (O.IMPULSO_PICCO - 50) * e * e * (3 - 2 * e);
      }, 0, (k) => (sua(k) && performance.now() - t0 < F - S ? O.IMPULSO_PICCO : 50));
    }

    /* fader comandati dalla seduta: posizione(k) va alla dashboard (main.js,
       forzati), meta(k) ai motori (midi.onda; senza, anche ai motori la
       posizione). Con ms se ne rilasciano dopo ms */
    _comanda(posizione, ms, meta) {
      this.posizione = posizione;
      this.meta = meta || posizione;
      if (this.app.midi) this.app.midi.onda = this.meta;
      clearTimeout(this.timerFader);
      if (ms) this.timerFader = setTimeout(() => this._rilascia(), ms);
    }
    _rilascia() {
      clearTimeout(this.timerFader);
      if (this.posizione && this.app.midi && this.app.midi.onda === this.meta) this.app.midi.fineOnda();
      this.posizione = null; this.meta = null; this.fila = null;
    }
    /* posizioni comandate in questo momento, per la console a schermo (null se nessuna) */
    forzati() {
      if (!this.posizione) return null;
      const out = {};
      this._ordine().forEach((id, k) => { out[id] = +this.posizione(k).toFixed(2); });
      return out;
    }

    /* evidenza: gli elementi del selettore restano accesi sulla tavola
       attenuata; testo: solo quelli con questo testo */
    _luce(selettore, testo) {
      document.querySelectorAll('.onb-luce').forEach((e) => e.classList.remove('onb-luce'));
      if (selettore) document.querySelectorAll(selettore).forEach((e) => {
        if (!testo || e.textContent.trim() === testo) e.classList.add('onb-luce');
      });
    }

    /* ---- interazioni (scene 12–16) ------------------------------------------
       _gesto: apre lo slider id (solo lui di Homo sapiens entra nel sistema),
       evidenziato sulla dashboard. Gesto valido: dalla presa al rilascio si
       sposta di almeno GESTO_MIN. Senza gesto entro ATTESA_GESTO_MS lo sposta
       il motore a DEMO_VALORE. Poi lo slider si richiude e fatto() */
    _gesto(id, fatto) {
      const O = this.O, bus = this.app.bus;
      this.aperti = new Set([id]);
      this.evidenza = [id];
      const scadenza = performance.now() + O.ATTESA_GESTO_MS;
      let presa = null, finito = false;
      const risponde = () => {
        if (finito) return;
        finito = true;
        this.aperti = new Set();          // da qui lo slider resta dov'è: risponde il sistema
        this.evidenza = [];               // sulla dashboard si accendono gli slider che rispondono
        this._ascolta = null;
        clearInterval(this.timerPasso); this.timerPasso = null; clearTimeout(this.timerOnda);
        this.gestoFatto = { id, v: bus.values[id] };
        fatto();
      };
      this._ascolta = {
        hold: (h) => { if (h === id && !finito) presa = bus.values[id]; },
        release: (r) => {
          if (r !== id || presa == null || finito) return;
          const valido = Math.abs(bus.values[id] - presa) >= O.GESTO_MIN;
          presa = null;
          if (valido) risponde();
        }
      };
      clearInterval(this.timerPasso);
      this.timerPasso = setInterval(() => {
        // tempo scaduto e nessuna mano sullo slider: lo sposta il motore
        if (!finito && performance.now() >= scadenza && !bus.isHeld(id) && !this.timerDemo) this._motori({ [id]: O.DEMO_VALORE }, risponde);
      }, 100);
    }

    /* aspetta che il sistema sia fermo (nessuna cascata, nessuna mano, nessun
       motore della seduta) e che siano passati almeno minMs; poi fatto() */
    _quiete(minMs, fatto) {
      const bus = this.app.bus, sim = this.app.sim, t0 = performance.now();
      clearInterval(this.timerPasso);
      this.timerPasso = setInterval(() => {
        const fermo = !this.timerDemo && !sim._inCorso && !bus.ids.some((j) => bus.isHeld(j));
        if (fermo && performance.now() - t0 >= minMs) {
          clearInterval(this.timerPasso); this.timerPasso = null; clearTimeout(this.timerOnda);
          fatto();
        }
      }, 100);
    }

    /* scena 16: c'è una necessità critica (sotto CRITICA, come ui.js)? Se no,
       la provoca il motore partendo dal gesto su ABITARE (scena 15): ABITARE
       va all'estremo nella direzione scelta [19/12/2026, prova in Node: in su
       Spazi di Canis lupus 25 e Limiti 29, in giù Spazi di Homo sapiens 24].
       Poi si aspetta la risposta e fatto() */
    _critica(minMs, fatto) {
      const r = this.app.sim.result;
      const critica = ['umano', 'lupo'].some((chi) => Object.values(r[chi]).some((n) => Math.round(n) < CRITICA));
      this.evidenza = [];
      if (!critica) {
        const g = this.gestoFatto, su = !g || g.v >= 50, estremo = su ? 100 : 0;
        this.evidenza = ['abitare'];
        this._motori({ abitare: estremo });
      }
      this._quiete(minMs, fatto);
    }

    /* ---- livelli della mappa (scene 20–21) ----------------------------------
       [21/12/2026] percorso guidato, un livello alla volta (prima l'esplorazione
       era libera e non si capiva). guida va alla dashboard (main.js), che ne
       ricava i testi (console.js, _testiLivelli):
         { meta, fase, ora }  meta = livello da raggiungere o in lettura;
         fase 'ruota' (portare la manopola su meta), 'gesto' (muovere lo
         slider del livello, ONBOARDING.LIVELLI_SLIDER), 'fatto' (azione
         registrata, si invita al livello dopo), 'sbagliato' (manopola ferma
         su un livello che non è sulla strada verso meta: riprovare); ora =
         livello visualizzato.
       o20: 'ruota' verso il livello 1. o21: per ogni livello 'gesto', poi
       'ruota' verso il successivo; dopo il gesto sul 3 si va alla 22.
       La manopola fisica è sensibile: un livello conta solo se resta fermo
       LIVELLO_FERMO_MS; passarci sopra non conta. Senza la mano per
       ATTESA_LIVELLO_MS il livello lo porta il sistema; lo slider, se nessuno
       lo tocca per ATTESA_GESTO_MS, lo muove il motore (come in o12) */
    _livelloOra() { return (this.app.renderer && this.app.renderer.livello) || 3; }
    _cambiaLivello(n) { if (this.app.setLivello) this.app.setLivello(n); }
    /* aspetta che la manopola resti ferma su meta; i livelli tra la partenza e
       meta sono di passaggio, gli altri sono sbagliati */
    _ruota(meta, fatto) {
      const O = this.O, da = this._livelloOra();
      let liv = da, t0 = performance.now(), cambio = t0;
      const strada = (n) => n >= Math.min(da, meta) && n <= Math.max(da, meta);
      this.guida = { meta, fase: 'ruota', ora: liv };
      clearInterval(this.timerPasso);
      this.timerPasso = setInterval(() => {
        const ora = performance.now(), n = this._livelloOra();
        if (n !== liv) { liv = n; cambio = ora; t0 = ora; this.guida = { meta, fase: strada(n) ? 'ruota' : this.guida.fase, ora: n }; return; }
        const fermo = ora - cambio >= O.LIVELLO_FERMO_MS;
        if (fermo && n === meta) {
          clearInterval(this.timerPasso); this.timerPasso = null;
          this.guida = { meta, fase: 'gesto', ora: n };
          fatto();
          return;
        }
        if (fermo) this.guida = { meta, fase: strada(n) ? 'ruota' : 'sbagliato', ora: n };
        // nessun cambio da ATTESA_LIVELLO_MS: il livello lo porta il sistema
        if (ora - t0 >= O.ATTESA_LIVELLO_MS) { t0 = ora; this._cambiaLivello(meta); }
      }, 100);
    }
    /* o21: sul livello n, gesto sullo slider del livello; poi verso n + 1 */
    _livelli(n, fatto) {
      const O = this.O, id = (O.LIVELLI_SLIDER || {})[n] || 'allevare';
      this.esplorati = this.esplorati.filter((k) => k < n);
      this.guida = { meta: n, fase: 'gesto', ora: this._livelloOra(), slider: id };
      // gesto fatto: il testo cambia subito; si aspetta la risposta del sistema
      // (almeno LIVELLO_FATTO_MS, o LIVELLI_FINE_MS dopo il terzo), poi il livello dopo
      this._gesto(id, () => {
        this.esplorati = this.esplorati.concat(n);
        this.guida = { meta: n, fase: 'fatto', ora: this._livelloOra(), slider: id };
        this._quiete(n >= 3 ? O.LIVELLI_FINE_MS : O.LIVELLO_FATTO_MS, () => (n >= 3 ? fatto() : this._ruota(n + 1, () => this._livelli(n + 1, fatto))));
      });
      // durante il gesto la manopola può scivolare: se resta su un altro
      // livello si invita a tornare (e dopo ATTESA_LIVELLO_MS ci torna il sistema)
      let liv = this.guida.ora, cambio = performance.now();
      clearInterval(this.timerLivello);
      this.timerLivello = setInterval(() => {
        if (this.scenaId !== 'o21' || !this.guida || this.guida.meta !== n || this.guida.fase !== 'gesto' && this.guida.fase !== 'sbagliato') return;
        const ora = performance.now(), k = this._livelloOra();
        if (k !== liv) { liv = k; cambio = ora; this.guida = Object.assign({}, this.guida, { ora: k }, k === n ? { fase: 'gesto' } : {}); }
        if (ora - cambio < O.LIVELLO_FERMO_MS) return;
        this.guida = Object.assign({}, this.guida, { fase: k === n ? 'gesto' : 'sbagliato', ora: k });
        if (k !== n && ora - cambio >= O.ATTESA_LIVELLO_MS) { cambio = ora; this._cambiaLivello(n); }
      }, 100);
    }

    /* i motori portano gli slider (mete: { id: valore }) dove indicato in
       DEMO_MS, come una mano (sorgente "seduta"): la simulazione risponde
       come a un gesto. Tutti insieme: un gesto solo */
    _motori(mete, fatto) {
      const O = this.O, bus = this.app.bus, t0 = performance.now();
      const da = {}; for (const id in mete) da[id] = bus.values[id];
      this.aperti = new Set();            // la mano non interferisce col motore
      this._ascolta = null;
      clearInterval(this.timerDemo);
      this.demoIds = Object.keys(mete);
      this.timerDemo = setInterval(() => {
        const e = Math.min(1, (performance.now() - t0) / O.DEMO_MS);
        for (const id in mete) bus.set(id, da[id] + (mete[id] - da[id]) * e * e * (3 - 2 * e), 'seduta');
        if (e < 1) return;
        clearInterval(this.timerDemo); this.timerDemo = null;
        this.demoIds.forEach((id) => bus.release(id, 'seduta'));
        this.demoIds = [];
        if (fatto) fatto();
      }, 20);
    }

    /* fine dell'onboarding (o salto con DEBUG): fader a 50, seduta azzerata,
       negoziazione aperta */
    _apri() {
      clearTimeout(this.timer);
      this._ferma();
      this._rilascia();
      if (this.app.midi && this.app.midi.onda) this.app.midi.fineOnda();
      this.app.reset();
      this._vai('negoziazione');
    }

    /* passo 2 interrotto (DEBUG, fine): niente più ascolto né motore */
    _ferma() {
      clearInterval(this.timerPasso); this.timerPasso = null; clearTimeout(this.timerOnda);
      clearInterval(this.timerLivello); this.timerLivello = null; this.guida = null;
      if (this.timerDemo) { clearInterval(this.timerDemo); this.timerDemo = null; (this.demoIds || []).forEach((id) => this.app.bus.release(id, 'seduta')); this.demoIds = []; }
      this._ascolta = null; this.aperti = null; this.evidenza = []; this.esplorati = [];
    }

    _dopo(ms, fn) { clearTimeout(this.timer); this.timer = setTimeout(fn, ms); }

    _vai(stato) {
      this.stato = stato;
      if (stato !== 'onboarding') { this.passo = 0; this.scenaId = null; this._luce(null); this._ferma(); this._tavola(false); }
      if (stato !== 'negoziazione' && this.lavoro) {      // la modalità di lavoro finisce con la seduta
        this.lavoro = false;
        clearTimeout(this.timerAvviso);
        if (this.avviso) this.avviso.classList.remove('visibile');
      }
      // i testi della seduta sono sulla dashboard (console.js): il riquadro
      // della tavola (#seduta) resta spento
      this.el.classList.remove('visibile');
      this.el.dataset.stato = stato;
      document.body.dataset.seduta = stato;
      document.body.dataset.scena = this.scena || '';
      this._luci();
    }

    /* spie dei tasti: accesa quella da premere */
    _luci() {
      const midi = this.app.midi;
      if (!midi) return;
      midi.luce('AVVIA', this.stato === 'attesa');
      const avviso = this.stato === 'onboarding' && !!this.scenaId && !!SCENE[this.scenaId] && !!SCENE[this.scenaId].stampa;
      midi.luce('CONCLUDI', this.stato === 'negoziazione' || avviso);
      midi.luce('STAFF', this.lavoro);
    }
  }

  DN.seduta = { Seduta };

})(window.DN = window.DN || {});
