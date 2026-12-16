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
                   [Pezzo 1: i passi sono segnaposto, solo testi e tempi:
                   niente motori, niente attese di gesti, niente evidenze.]
     negoziazione  i fader muovono il sistema. Il tasto di chiusura
                   (MIDI.TASTI.CONCLUDI) chiude la seduta.
     conclusa      avviso "in stampa"; dopo SEDUTA.RITORNO_MS si azzera
                   la seduta e si torna in attesa.
   I tasti della BCF2000 sono on/off: ogni messaggio vale come una
   pressione, e la spia la decide la tavola (accesa = tasto da premere).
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
    { titolo: 'APPELLO DELLE PARTI',
      righe: ['Sono convocati: Homo sapiens, Canis lupus.', 'Presenti alla seduta: due specie.'] },
    { titolo: 'CHI MUOVE',
      righe: ['Spostare ALLEVARE.', 'Canis lupus risponde. Ogni risposta è registrata.'],
      attesa: { 0: 'ATTESA_GESTO_MS' } },
    { titolo: 'LE NECESSITÀ',
      righe: ['Ogni gesto sposta le necessità delle due specie.'] },
    { titolo: 'I TRE FOGLI DELLA TAVOLA',
      righe: ['Ruotare la manopola.', 'Il territorio, come lo lasciano le azioni.', 'Dove passano le due specie.', 'Dove le presenze si toccano.'],
      attesa: { 0: 'ATTESA_FOGLIO_MS', 1: 'ATTESA_FOGLIO_MS', 2: 'ATTESA_FOGLIO_MS' } },
    { titolo: 'CHIUSURA DEL PROTOCOLLO',
      righe: ['La seduta si conclude con il tasto STAMPA: le scelte della seduta sono consegnate in un verbale stampato.', 'La seduta è aperta.'] }
  ];

  class Seduta {
    constructor(app, cfg) {
      this.app = app;
      this.C = Object.assign({ ONDA_SFALSAMENTO_MS: 70, ONDA_PERIODO_MS: 600, ONDA_CICLI: 2, ONDA_AMPIEZZA: 45, RITORNO_MS: 4000, ATTIVA: true }, cfg.SEDUTA || {});
      this.O = Object.assign({ TESTO_MIN_MS: 2500, TESTO_BASE_MS: 1000, TESTO_MS_CARATTERE: 55, ATTESA_GESTO_MS: 8000, ATTESA_FOGLIO_MS: 3500,
        PASSI_MS: [4000, 3000, 5000, 6000, 3000] }, cfg.ONBOARDING || {});
      this.el = document.getElementById('seduta');
      this.titolo = this.el.querySelector('.seduta-t');
      this.righe = this.el.querySelectorAll('.seduta-r');
      this.timer = null;
      this.stato = null;
      this.passo = 0;           // passo dell'onboarding (1–5), 0 fuori dall'onboarding
      this._vai(this.C.ATTIVA ? 'attesa' : 'negoziazione');
    }

    get aperta() { return this.stato === 'negoziazione'; }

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

    /* tempo di ogni riga di un passo (testo più eventuale attesa) */
    _tempi(P) {
      return P.righe.map((t, i) => this.durataRiga(t) + (P.attesa && P.attesa[i] ? this.O[P.attesa[i]] || 0 : 0));
    }

    /* durata dei passi 1–5, in ms */
    durate() {
      return PASSI.map((P, k) => Math.max(this._tempi(P).reduce((a, b) => a + b, 0), this.O.PASSI_MS[k] || 0));
    }

    /* un passo dell'onboarding: le righe una alla volta, poi il passo dopo */
    _passo(k) {
      this.passo = k;
      const P = PASSI[k - 1], tempi = this._tempi(P);
      this.titolo.textContent = P.titolo;
      const resto = this.durate()[k - 1] - tempi.reduce((a, b) => a + b, 0);   // fino alla durata minima del passo
      const riga = (i) => {
        this.righe[0].textContent = P.righe[i];
        this.righe.forEach((r, j) => { if (j > 0) r.textContent = ''; });
        if (i + 1 < P.righe.length) this._dopo(tempi[i], () => riga(i + 1));
        else this._dopo(tempi[i] + resto, () => (k < PASSI.length ? this._passo(k + 1) : this._apri()));
      };
      riga(0);
    }

    /* fine dell'onboarding (o salto con DEBUG): fader a 50, seduta azzerata,
       negoziazione aperta */
    _apri() {
      clearTimeout(this.timer);
      if (this.app.midi && this.app.midi.onda) this.app.midi.fineOnda();
      this.app.reset();
      this._vai('negoziazione');
    }

    _dopo(ms, fn) { clearTimeout(this.timer); this.timer = setTimeout(fn, ms); }

    _vai(stato) {
      this.stato = stato;
      if (stato !== 'onboarding') this.passo = 0;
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
    }
  }

  DN.seduta = { Seduta };

})(window.DN = window.DN || {});
