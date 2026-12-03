/* =====================================================================
   SEDUTA — il percorso del visitatore davanti alla console fisica.
     attesa        schermata di standby: invita a premere il tasto DEBUG
                   (MIDI.TASTI.AVVIA). I fader di Homo sapiens non entrano
                   nel sistema: al rilascio i motori li riportano indietro.
     allineamento  finto riallineamento: i fader si muovono a onda, da
                   sinistra a destra, e si fermano a 50. La seduta è azzerata.
     negoziazione  i fader muovono il sistema. Il tasto di chiusura
                   (MIDI.TASTI.CONCLUDI) chiude la seduta.
     conclusa      avviso "in stampa"; dopo SEDUTA.RITORNO_MS si azzera
                   la seduta e si torna in attesa.
   I tasti della BCF2000 sono on/off: ogni messaggio vale come una
   pressione, e la spia la decide la tavola (accesa = tasto da premere).
   La console a schermo (console.html) resta sempre attiva: serve per gli
   esperimenti. Da tastiera, sulla tavola: A apre, X chiude.
   ===================================================================== */
(function (DN) {
  'use strict';

  const TESTI = {
    attesa: {
      titolo: 'IN ATTESA',
      righe: ['La console è in attesa di una seduta.', 'Premi il tasto DEBUG per allinearla e aprire la negoziazione.'],
      pallino: true
    },
    // allineamento: nessun avviso, le barre a tacche del pannello fanno l'onda (ui.js, allinea)
    conclusa: {
      titolo: 'IN STAMPA',
      righe: ['La negoziazione è chiusa ed è in stato di stampa.', 'Grazie per aver partecipato alla seduta.'],
      pallino: true
    }
  };

  class Seduta {
    constructor(app, cfg) {
      this.app = app;
      this.C = Object.assign({ ONDA_SFALSAMENTO_MS: 70, ONDA_PERIODO_MS: 600, ONDA_CICLI: 2, ONDA_AMPIEZZA: 45, RITORNO_MS: 4000, ATTIVA: true }, cfg.SEDUTA || {});
      this.el = document.getElementById('seduta');
      this.titolo = this.el.querySelector('.seduta-t');
      this.righe = this.el.querySelectorAll('.seduta-r');
      this.timer = null;
      this.stato = null;
      this._vai(this.C.ATTIVA ? 'attesa' : 'negoziazione');
    }

    get aperta() { return this.stato === 'negoziazione'; }

    /* tasto DEBUG: dall'attesa parte l'allineamento */
    avvia() {
      if (this.stato !== 'attesa') { this._luci(); return; }
      this.app.reset();
      this._vai('allineamento');
      const midi = this.app.midi, C = this.C;
      const t0 = performance.now();
      const n = midi ? midi.ordine.length : 8;
      const corsa = C.ONDA_CICLI * C.ONDA_PERIODO_MS;
      const durata = (n - 1) * C.ONDA_SFALSAMENTO_MS + corsa;
      // sinusoide attorno a 50: parte e finisce a 50 senza scatti (cicli interi);
      // i motori ricevono la posizione a ogni passo degli slider (60 al secondo)
      if (midi) midi.onda = (k) => {
        const tau = performance.now() - t0 - k * C.ONDA_SFALSAMENTO_MS;
        if (tau <= 0 || tau >= corsa) return 50;
        return 50 + C.ONDA_AMPIEZZA * Math.sin(2 * Math.PI * tau / C.ONDA_PERIODO_MS);
      };
      if (this.app.ui) this.app.ui.allinea(durata + 300);
      this._dopo(durata + 300, () => {
        if (midi) midi.fineOnda();
        this._vai('negoziazione');
      });
    }

    /* tasto di chiusura: avviso, poi di nuovo in attesa */
    concludi() {
      if (this.stato !== 'negoziazione') { this._luci(); return; }
      this._vai('conclusa');
      this._dopo(this.C.RITORNO_MS, () => {
        this.app.reset();
        this._vai('attesa');
      });
    }

    _dopo(ms, fn) { clearTimeout(this.timer); this.timer = setTimeout(fn, ms); }

    _vai(stato) {
      this.stato = stato;
      const t = TESTI[stato];
      this.el.classList.toggle('visibile', !!t);
      this.el.dataset.stato = stato;
      document.body.dataset.seduta = stato;   // il CSS toglie la dissolvenza delle tacche nell'allineamento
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
