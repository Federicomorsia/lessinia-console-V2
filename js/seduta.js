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
                     1 benvenuto · 2–3 compaiono i binari, poi le cappe di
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
    o1: { fader: { umano: 50, lupo: 50 } },   // da qui i fader li tiene la seduta
    o2v: {},              // [19/12/2026] prima della scena 2: solo i binari, vuoti (ONBOARDING.BINARI_VUOTI_MS)
    o2: {},
    o3: {},
    o4: {},
    o5: { impulso: 'umano' },
    o6: {},
    o7: { impulso: 'lupo' },
    o8: { tavola: true }   // la tavola si accende: base e legenda
  };
  const SEQUENZA = Object.keys(SCENE);

  class Seduta {
    constructor(app, cfg) {
      this.app = app;
      this.C = Object.assign({ ONDA_SFALSAMENTO_MS: 70, ONDA_PERIODO_MS: 600, ONDA_CICLI: 2, ONDA_AMPIEZZA: 45, RITORNO_MS: 4000, STAFF_AVVISO_MS: 5000, ATTIVA: true }, cfg.SEDUTA || {});
      this.O = Object.assign({ TESTO_MIN_MS: 2500, TESTO_BASE_MS: 1000, TESTO_MS_CARATTERE: 55, ATTESA_GESTO_MS: 8000, ATTESA_FOGLIO_MS: 3500,
        ONDA_CICLI: 1, APPELLO_PICCO: 75, APPELLO_FILA_MS: 2000, APPELLO_PAUSA_MS: 500, APPELLO_SCATTO_MS: 400,
        GESTO_MIN: 15, ALLEVARE_DEMO: 75, DEMO_MS: 900, RITORNO_ALLEVARE_MS: 2000,
        SCENE_MS: [0, 3500, 1500, 2500, 2000, 2700, 2000, 2700, 6000], FADER_SU: 100, FADER_CORSA_MS: 900,
        IMPULSO_PICCO: 100, IMPULSO_SCATTO_MS: 700, IMPULSO_MS: 2200, BINARI_VUOTI_MS: 900 }, cfg.ONBOARDING || {});
      this.el = document.getElementById('seduta');
      this.titolo = this.el.querySelector('.seduta-t');
      this.righe = this.el.querySelectorAll('.seduta-r');
      this.timer = null;
      this.timerFader = null;   // fine dei movimenti comandati (appello)
      this.timerRiquadro = null; // cambio di riquadro (appello)
      this.timerPasso = null;   // passo 2: controllo del gesto e della cascata
      this.timerDemo = null;    // passi 2 e 3: il motore muove ALLEVARE
      this.demoId = null;       // lo slider che il motore sta muovendo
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
      if (S.fader) this._fila(S.fader);
      if (S.impulso) this._impulso(S.impulso);
      this._tavola(!!S.tavola);
      document.body.dataset.scena = this.scena || '';
      const ms = id === 'o2v' ? this.O.BINARI_VUOTI_MS : this.O.SCENE_MS[+id.slice(1)] || 3000;
      this._dopo(ms, () => (i + 1 < SEQUENZA.length ? this._scena(i + 1) : this._apri()));
    }

    /* la tavola durante l'onboarding: spenta, poi (scena 8) solo base e legenda */
    _tavola(accesa) {
      const R = this.app.renderer;
      if (R && R.base !== (this.stato === 'onboarding')) { R.base = this.stato === 'onboarding'; R._livelloMostrato = 0; }
      document.body.classList.toggle('tavola-accesa', accesa);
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

    /* [19/12/2026] I due passi qui sotto (gesto su ALLEVARE, necessità) vengono
       dall'onboarding di prima e scrivevano nel riquadro della tavola: non sono
       nella sequenza. Restano da ricollegare alle scene dopo la 8 */
    /* ---- passo 2, chi muove ------------------------------------------------
       attesa del gesto su ALLEVARE, oppure il motore lo sposta; poi la
       cascata normale dei fader di Canis lupus (simulation.js) */
    _chiMuove(P, scrivi, dopo) {
      const O = this.O, id = P.gesto, bus = this.app.bus, sim = this.app.sim;
      this.aperti = new Set([id]);
      this.evidenza = [id];
      this._luceVerbo(id);
      scrivi(0);
      const scadenza = performance.now() + this.durataRiga(P.righe[0]) + O.ATTESA_GESTO_MS;
      let presa = null, risposta = 0;
      // gesto valido: dalla presa al rilascio ALLEVARE si sposta di almeno GESTO_MIN
      this._ascolta = {
        hold: (h) => { if (h === id && !risposta && this.aperti.has(id)) presa = bus.values[id]; },
        release: (r) => {
          if (r !== id || presa == null || risposta) return;
          const valido = Math.abs(bus.values[id] - presa) >= O.GESTO_MIN;
          presa = null;
          if (valido) risponde();
        }
      };
      const risponde = () => {
        risposta = performance.now();
        this.aperti = new Set();          // da qui ALLEVARE resta fermo: risponde Canis lupus
        this._ascolta = null;
        scrivi(1);
      };
      clearInterval(this.timerPasso);
      this.timerPasso = setInterval(() => {
        const ora = performance.now();
        if (!risposta) {
          // tempo scaduto (e nessuna mano su ALLEVARE): lo sposta il motore
          if (ora >= scadenza && !bus.isHeld(id) && !this.timerDemo) this._motore(id, O.ALLEVARE_DEMO, risponde);
          return;
        }
        // fine: la cascata è arrivata e il testo è rimasto il tempo di leggerlo
        const ferma = !sim._inCorso && !bus.ids.some((j) => bus.isHeld(j));
        if (ferma && ora - risposta >= this.durataRiga(P.righe[1])) {
          clearInterval(this.timerPasso); this.timerPasso = null;
          this.aperti = null; this.evidenza = [];
          dopo();
        }
      }, 100);
    }

    /* ---- passo 3, le necessità ---------------------------------------------
       pannello NECESSITÀ e radar accesi; dopo RITORNO_ALLEVARE_MS il motore
       riporta ALLEVARE a 50 e Canis lupus risponde con la cascata normale */
    _necessita(P, scrivi, dopo) {
      const O = this.O, id = P.ritorno, bus = this.app.bus, sim = this.app.sim, t0 = performance.now();
      // tutto il pannello tranne le sezioni dei livelli (TERRITORIO, PRESENZE,
      // CONFLITTI), più il radar
      this._luce('#pannello > :not(.livello), #carta');
      scrivi(0);
      let tornato = false;
      this._dopo(O.RITORNO_ALLEVARE_MS, () => this._motore(id, 50, () => { tornato = true; }));
      clearInterval(this.timerPasso);
      this.timerPasso = setInterval(() => {
        if (!tornato) return;
        const ferma = !sim._inCorso && !bus.ids.some((j) => bus.isHeld(j));
        if (ferma && performance.now() - t0 >= this.durataRiga(P.righe[0])) {
          clearInterval(this.timerPasso); this.timerPasso = null;
          dopo();
        }
      }, 100);
    }

    /* il motore porta lo slider id a meta in DEMO_MS, come una mano
       (sorgente "seduta"): la simulazione risponde come a un gesto */
    _motore(id, meta, fatto) {
      const O = this.O, bus = this.app.bus, da = bus.values[id], t0 = performance.now();
      this.aperti = new Set();            // la mano non interferisce col motore
      this._ascolta = null;
      this.demoId = id;
      this.timerDemo = setInterval(() => {
        const e = Math.min(1, (performance.now() - t0) / O.DEMO_MS);
        bus.set(id, da + (meta - da) * e * e * (3 - 2 * e), 'seduta');
        if (e < 1) return;
        clearInterval(this.timerDemo); this.timerDemo = null; this.demoId = null;
        bus.release(id, 'seduta');
        fatto();
      }, 20);
    }

    /* evidenza del verbo di uno slider nel pannello NECESSITÀ: nome, valore, barra */
    _luceVerbo(id) {
      this._luce(null);
      const ui = this.app.ui;
      if (!ui || !ui.colonne) return;
      ui.colonne.forEach((col) => ['umano', 'lupo'].forEach((chi) => {
        const o = col[chi];
        if (o.id === id) [o.nome, o.val, o.barra, o.pieno].forEach((e) => e && e.classList.add('onb-luce'));
      }));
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
      clearInterval(this.timerPasso); this.timerPasso = null;
      if (this.timerDemo) { clearInterval(this.timerDemo); this.timerDemo = null; this.app.bus.release(this.demoId, 'seduta'); this.demoId = null; }
      this._ascolta = null; this.aperti = null; this.evidenza = [];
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
      midi.luce('CONCLUDI', this.stato === 'negoziazione');
      midi.luce('STAFF', this.lavoro);
    }
  }

  DN.seduta = { Seduta };

})(window.DN = window.DN || {});
