/* =====================================================================
   SEDUTA — il percorso del visitatore davanti alla console fisica.
     attesa        passo 0 dell'onboarding, schermata di standby. Il tasto
                   DEBUG (MIDI.TASTI.AVVIA) avvia l'onboarding. I fader di
                   Homo sapiens non entrano nel sistema: al rilascio i
                   motori li riportano indietro.
     onboarding    apertura della seduta, passi 1–5 (documento "Onboarding:
                   apertura della seduta"; parametri in config.ONBOARDING).
                   I testi compaiono nel riquadro #seduta, una riga alla
                   volta; ogni riga resta max(TESTO_MIN_MS, TESTO_BASE_MS +
                   TESTO_MS_CARATTERE × caratteri). DEBUG premuto
                   durante l'onboarding lo salta. Alla fine tutto torna a 50,
                   la seduta si azzera e si apre la negoziazione.
                   Durante l'onboarding la tavola e il pannello sono
                   attenuati (CSS, body[data-seduta="onboarding"]); ciò che
                   il passo mostra prende la classe onb-luce.
                   Passo 1, appello: onda dei fader (ONBOARDING.ONDA_CICLI),
                   poi una fila alla volta scatta a APPELLO_PICCO, resta e
                   torna a 50: prima Homo sapiens, poi Canis lupus, ognuna
                   col suo riquadro e i suoi nomi accesi nel pannello. Le
                   posizioni vanno ai motori (midi.onda) e alla console a
                   schermo (main.js, "forzati"). "Presenti alla seduta"
                   compare a fader fermi, in un terzo riquadro.
                   Passo 2, chi muove: ALLEVARE è l'unico fader di Homo
                   sapiens che entra nel sistema (entra(id); gli altri, se
                   mossi, tornano indietro), evidenziato su pannello e console.
                   Gesto valido: almeno GESTO_MIN punti, poi rilascio. Senza
                   gesto valido entro ATTESA_GESTO_MS dalla fine del testo il
                   motore porta ALLEVARE a ALLEVARE_DEMO. Poi la cascata
                   normale di Canis lupus; il passo finisce quando è arrivata.
                   I fader restano dove sono.
                   Passo 3, le necessità: pannello NECESSITÀ e radar accesi.
                   Dopo RITORNO_ALLEVARE_MS il motore riporta ALLEVARE a 50;
                   barre e radar lo seguono, Canis lupus risponde con la
                   cascata normale. Il passo finisce quando è arrivata.
                   [Passi 4–5 ancora segnaposto: solo testi e tempi.]
     negoziazione  i fader muovono il sistema. Il tasto di chiusura
                   (MIDI.TASTI.CONCLUDI) chiude la seduta.
     conclusa      avviso "in stampa"; dopo SEDUTA.RITORNO_MS si azzera
                   la seduta e si torna in attesa.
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

  const TESTI = {
    // passo 0 dell'onboarding
    attesa: {
      titolo: 'IN ATTESA',
      righe: ['Seduta non aperta.', 'Le parti non sono state convocate.'],
      pallino: true
    },
    conclusa: {
      titolo: 'IN STAMPA',
      righe: ['La negoziazione è chiusa ed è in stato di stampa.', 'Grazie per aver partecipato alla seduta.'],
      pallino: true
    }
  };

  /* onboarding, passi 1–5: titolo e righe, una alla volta. Ogni passo dura
     almeno ONBOARDING.PASSI_MS[k] (l'ultima riga resta fino ad allora).
     attesa: { indice della riga: parametro di ONBOARDING }. Finito il testo
     di quella riga si aspetta ancora quel tempo: passo 2 il gesto su
     ALLEVARE (ATTESA_GESTO_MS), passo 4 la manopola (ATTESA_FOGLIO_MS).
     Per ora né il fader né la manopola si ascoltano: l'attesa scade sempre */
  const PASSI = [
    { titolo: 'APPELLO DELLE PARTI', appello: true,
      // un riquadro per riga; luce: i nomi accesi nel pannello
      righe: ['Convocata la parte: Homo sapiens.', 'Convocata la parte: Canis lupus.', 'Presenti alla seduta: due specie.'],
      luce: ['Homo sapiens', 'Canis lupus', null] },
    { titolo: 'CHI MUOVE', gesto: 'allevare',
      righe: ['Spostare ALLEVARE.', 'Canis lupus risponde. Ogni risposta è registrata.'],
      attesa: { 0: 'ATTESA_GESTO_MS' } },   // tempi massimi: il passo va avanti col gesto
    { titolo: 'LE NECESSITÀ', ritorno: 'allevare',
      righe: ['Ogni gesto sposta le necessità delle due specie.'] },
    { titolo: 'I TRE FOGLI DELLA TAVOLA',
      righe: ['Ruotare la manopola.', 'Il territorio, come lo lasciano le azioni.', 'Dove passano le due specie.', 'Dove le presenze si toccano.'],
      attesa: { 0: 'ATTESA_FOGLIO_MS', 1: 'ATTESA_FOGLIO_MS', 2: 'ATTESA_FOGLIO_MS' } },
    { titolo: 'CHIUSURA DEL PROTOCOLLO',
      righe: ['La seduta si conclude con il tasto STAMPA: le scelte della seduta sono consegnate in un verbale stampato.', 'La seduta è aperta.'] }
  ];

  const RIQUADRO_MS = 250;   // appello: un riquadro sparisce e compare il successivo

  class Seduta {
    constructor(app, cfg) {
      this.app = app;
      this.C = Object.assign({ ONDA_SFALSAMENTO_MS: 70, ONDA_PERIODO_MS: 600, ONDA_CICLI: 2, ONDA_AMPIEZZA: 45, RITORNO_MS: 4000, STAFF_AVVISO_MS: 5000, ATTIVA: true }, cfg.SEDUTA || {});
      this.O = Object.assign({ TESTO_MIN_MS: 2500, TESTO_BASE_MS: 1000, TESTO_MS_CARATTERE: 55, ATTESA_GESTO_MS: 8000, ATTESA_FOGLIO_MS: 3500,
        ONDA_CICLI: 1, APPELLO_PICCO: 75, APPELLO_FILA_MS: 2000, APPELLO_PAUSA_MS: 500, APPELLO_SCATTO_MS: 400,
        GESTO_MIN: 15, ALLEVARE_DEMO: 75, DEMO_MS: 900, RITORNO_ALLEVARE_MS: 2000,
        PASSI_MS: [4000, 3000, 5000, 6000, 3000] }, cfg.ONBOARDING || {});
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
      this.passo = 0;           // passo dell'onboarding (1–5), 0 fuori dall'onboarding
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
        this._passo(1);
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

    /* tempo di ogni riga di un passo (testo più eventuale attesa). Appello:
       ogni riquadro dura almeno quanto il movimento della sua fila */
    _tempi(P) {
      const t = P.righe.map((r, i) => this.durataRiga(r) + (P.attesa && P.attesa[i] ? this.O[P.attesa[i]] || 0 : 0));
      if (P.appello) {
        const O = this.O, F = O.APPELLO_FILA_MS, p = O.APPELLO_PAUSA_MS;
        t[0] = Math.max(t[0], this._ondaMS() + p + F + p);   // onda, poi Homo sapiens
        t[1] = Math.max(t[1], RIQUADRO_MS + F + p);           // Canis lupus
      }
      return t;
    }

    /* durata dei passi 1–5, in ms */
    durate() {
      return PASSI.map((P, k) => Math.max(this._tempi(P).reduce((a, b) => a + b, 0), this.O.PASSI_MS[k] || 0));
    }

    /* ---- passo 1, appello: tempi e posizioni dei fader ---------------------
       ordine dei fader come sulla BCF2000 (midi.ordine); fila 0 = Homo
       sapiens, 1 = Canis lupus */
    _ordine() { return this.app.midi ? this.app.midi.ordine : this.app.bus.ids; }
    _ondaMS() { return (this._ordine().length - 1) * this.C.ONDA_SFALSAMENTO_MS + this.O.ONDA_CICLI * this.C.ONDA_PERIODO_MS; }
    /* partenza delle due file: Homo sapiens dopo l'onda, Canis lupus quando
       compare il suo riquadro */
    _fileDa(P) {
      const tempi = this._tempi(P);
      return [this._ondaMS() + this.O.APPELLO_PAUSA_MS, tempi[0] + RIQUADRO_MS];
    }

    _appello(P) {
      const C = this.C, O = this.O, ordine = this._ordine(), bus = this.app.bus;
      const corsa = O.ONDA_CICLI * C.ONDA_PERIODO_MS, t0 = performance.now();
      const da = this._fileDa(P), S = O.APPELLO_SCATTO_MS, F = O.APPELLO_FILA_MS;
      // posizione del fader k all'istante: onda (sinusoide attorno a 50, cicli
      // interi: parte e finisce a 50), poi lo scatto della sua fila: sale in
      // S ms, resta in alto, torna in S ms (APPELLO_SCATTO_MS)
      this._comanda((k) => {
        const t = performance.now() - t0, tau = t - k * C.ONDA_SFALSAMENTO_MS;
        if (tau > 0 && tau < corsa) return 50 + C.ONDA_AMPIEZZA * Math.sin(2 * Math.PI * tau / C.ONDA_PERIODO_MS);
        const u = t - da[bus.manovrabile(ordine[k]) ? 0 : 1];
        if (u <= 0 || u >= F) return 50;
        const e = Math.min(1, u / S, (F - u) / S);
        return 50 + (O.APPELLO_PICCO - 50) * e * e * (3 - 2 * e);   // parte e arriva piano
      }, da[1] + F);
    }

    /* cambio di riquadro: quello vecchio sparisce, compare il nuovo */
    _riquadro(fn) {
      const box = this.el.querySelector('.seduta-box');
      box.classList.add('cambio');
      clearTimeout(this.timerRiquadro);
      this.timerRiquadro = setTimeout(() => { fn(); box.classList.remove('cambio'); }, RIQUADRO_MS);
    }

    /* fader comandati dalla seduta per ms: posizione(k) va ai motori
       (midi.onda) e, attraverso main.js, alla console a schermo */
    _comanda(posizione, ms) {
      this.posizione = posizione;
      if (this.app.midi) this.app.midi.onda = posizione;
      clearTimeout(this.timerFader);
      this.timerFader = setTimeout(() => this._rilascia(), ms);
    }
    _rilascia() {
      clearTimeout(this.timerFader);
      if (this.posizione && this.app.midi && this.app.midi.onda === this.posizione) this.app.midi.fineOnda();
      this.posizione = null;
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

    /* un passo dell'onboarding: le righe una alla volta, poi il passo dopo */
    _passo(k) {
      this.passo = k;
      const P = PASSI[k - 1], tempi = this._tempi(P);
      this.titolo.textContent = P.titolo;
      this._luce(null);
      const scrivi = (i) => {
        this.righe[0].textContent = P.righe[i];
        this.righe.forEach((r, j) => { if (j > 0) r.textContent = ''; });
        if (P.luce) this._luce('#pannello .specie', P.luce[i]);   // nomi delle specie accesi
      };
      const dopo = () => (k < PASSI.length ? this._passo(k + 1) : this._apri());
      if (P.gesto) { this._chiMuove(P, scrivi, dopo); return; }
      if (P.ritorno) { this._necessita(P, scrivi, dopo); return; }
      if (P.appello) this._appello(P);
      const resto = this.durate()[k - 1] - tempi.reduce((a, b) => a + b, 0);   // fino alla durata minima del passo
      const riga = (i) => {
        if (P.appello && i > 0) this._riquadro(() => scrivi(i)); else scrivi(i);
        if (i + 1 < P.righe.length) this._dopo(tempi[i], () => riga(i + 1));
        else this._dopo(tempi[i] + resto, dopo);
      };
      riga(0);
    }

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
      clearTimeout(this.timerRiquadro);
      this._ferma();
      this.el.querySelector('.seduta-box').classList.remove('cambio');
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
      if (stato !== 'onboarding') { this.passo = 0; this._luce(null); this._ferma(); }
      if (stato !== 'negoziazione' && this.lavoro) {      // la modalità di lavoro finisce con la seduta
        this.lavoro = false;
        clearTimeout(this.timerAvviso);
        if (this.avviso) this.avviso.classList.remove('visibile');
      }
      const t = TESTI[stato];
      this.el.classList.toggle('visibile', !!t || stato === 'onboarding');
      this.el.dataset.stato = stato;
      document.body.dataset.seduta = stato;
      if (t) {
        this.titolo.textContent = t.titolo;
        this.righe.forEach((r, i) => { r.textContent = t.righe[i] || ''; });
      }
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
