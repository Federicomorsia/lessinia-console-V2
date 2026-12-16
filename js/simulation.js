/* =====================================================================
   SIMULATION — dinamica degli slider, elementi del territorio, necessità.
   Gli elementi si calcolano solo in calcolaElementi(), in
   calcolaStato() le necessità: sono i due punti da calibrare.
   ===================================================================== */
(function (DN) {
  'use strict';
  const U = DN.util;
  const c = (v) => U.clamp(v, 0, 100);

  // 50 + Σ peso × (x − 50), tra 0 e 100: la forma comune di elementi e necessità
  const combina = (pesi, x) => {
    const out = {};
    for (const k in pesi) {
      let t = 50;
      for (const id in pesi[k]) t += pesi[k][id] * (x[id] - 50);
      out[k] = c(t);
    }
    return out;
  };

  /* -------------------------------------------------------------------
     Gli elementi del territorio che servono alla mappa e agli eventi:
       branchi, incontri, cani   → territory.js (presenze e trappole)
       uccisioni                 → eventi.js (× morte di Canis lupus)
     Tutti con la stessa forma:
       elemento = 50 + Σ peso × (slider − 50), tra 0 e 100.
     Leggono solo gli slider (Homo sapiens e Canis lupus), mai altri
     elementi né la mappa: la catena va dagli slider alla mappa.
     (Fino al 16/12/2026 c'erano anche selvaggina, infrastrutture,
     corridoi e animali: servivano solo alle necessità, che ora leggono
     direttamente gli slider.)
     ------------------------------------------------------------------- */
  const ELEMENTI = {
    cani:           { presidiare: +0.70, allevare: +0.20, confinare: +0.10 },
    incontri:       { confinare: +0.60, abitare: +0.20, allevare: +0.10 },
    uccisioni:      { monitorare: +0.60, abitare: +0.20, confinare: +0.20 },
    branchi:        { riprodursi: +0.60, monitorare: -0.30, abitare: -0.10 }
  };

  function calcolaElementi(v) { return combina(ELEMENTI, v); }

  /* -------------------------------------------------------------------
     Necessità: quattro per specie (risorse, spazi, limiti, continuita).
     Stessa forma degli elementi, direttamente sugli 8 slider:
       necessità = 50 + Σ peso × (slider − 50), tra 0 e 100.
     Con tutto a 50 le due specie sono a 50: la parità di scala viene
     dalla forma. Ogni peso dice da solo quanto uno slider sposta una
     necessità (prima passava per gli elementi e i contributi si
     compensavano: PRESIDIARE → Risorse di Homo sapiens valeva −0,02).
     I pesi del 16/12/2026 sono quelli equivalenti alla vecchia catena
     slider → elementi → necessità (identici a parte i limiti 0–100
     sugli elementi): la tavola si comporta come prima. Il punto di
     partenza per la ricalibrazione.
     I pesi verso gli slider di Canis lupus si sommano all'effetto
     della matrice W (config.js), che li muove durante un gesto.
     ------------------------------------------------------------------- */
  const NECESSITA = {
    umano: {
      risorse:    { allevare: +0.50, abitare: +0.20, presidiare: -0.15, nutrirsi: -0.12, confinare: -0.02 },   // 16/12/2026: erano +0.40 e +0.16 (Risorse non scendeva sotto 30)
      spazi:      { allevare: +0.45, abitare: +0.48, presidiare: +0.08, monitorare: +0.10, nutrirsi: -0.08 },
      limiti:     { allevare: +0.07, abitare: -0.04, presidiare: +0.35, monitorare: +0.06, confinare: -0.13, riprodursi: -0.12 },
      continuita: { allevare: +0.38, abitare: +0.26, presidiare: +0.10, monitorare: +0.06, nutrirsi: -0.10, riprodursi: -0.12 }
    },
    lupo: {
      risorse:    { allevare: +0.10, abitare: -0.12, presidiare: -0.17, monitorare: +0.12, nutrirsi: +0.26, confinare: -0.02 },
      spazi:      { allevare: -0.30, abitare: -0.39, presidiare: -0.09, monitorare: -0.20, nutrirsi: +0.04, attraversare: +0.30 },
      limiti:     { allevare: -0.05, abitare: -0.32, monitorare: -0.30, confinare: -0.28 },
      continuita: { abitare: -0.17, presidiare: -0.15, monitorare: -0.33, attraversare: +0.12, confinare: -0.06, riprodursi: +0.30 }
    }
  };

  function calcolaStato(v) {
    return { elementi: calcolaElementi(v), umano: combina(NECESSITA.umano, v), lupo: combina(NECESSITA.lupo, v) };
  }

  /* -------------------------------------------------------------------
     Dinamica per gesti. Il sistema si muove solo dentro un gesto e
     subito dopo; poi resta fermo fino al gesto successivo.

     Inizio del gesto: il primo cambiamento di uno slider di Homo sapiens
     fatto da una sorgente (console, MIDI, seriale). Si salvano le
     posizioni di partenza di tutti gli slider di Homo sapiens.
     Durante il gesto, a ogni cambiamento:
       - Homo sapiens spinto (non mosso dal gesto):
           target = partenza + Σ_i W[i][j] · (v_i − partenza_i)
         (le catene, es. ABITARE → ALLEVARE → PRESIDIARE, si risolvono qui);
       - Canis lupus, formula assoluta, sulle posizioni d'arrivo:
           target = 50 + Σ_i W[i][j] · (v_i − 50).
     Risposta uno alla volta: durante il gesto gli slider spinti restano
     fermi (i target si calcolano, ma nessuno si muove). Quando la mano è
     ferma da RISPOSTA_ATTESA_MS (o lascia lo slider), gli slider da
     spostare partono uno alla volta, a catena, la spinta più grande per
     prima: il successivo parte quando il precedente è arrivato
     (RISPOSTA_ARRIVO della sua corsa) e sono passati almeno
     RISPOSTA_SFALSAMENTO_MS dalla sua partenza. Al suo turno ognuno va
     dritto alla posizione d'arrivo (costante di tempo CORSA_MS). Se la
     mano riprende a muoversi, chi non è ancora partito resta fermo e
     aspetta la pausa successiva. mete[j] è dove lo slider va adesso:
     il target se è libero, la posizione attuale se aspetta il turno
     (la leggono i motori e la console).
     Fine del gesto: lo slider viene lasciato, oppure FINE_GESTO_MS senza
     cambiamenti. Gli slider spinti finiscono la corsa e si fermano.
     Gesto concluso: finito, nessuno slider tenuto e tutti gli slider fermi
     sul target. A ogni gesto concluso cresce gestiConclusi (lo legge main
     per estrarre gli eventi di quel momento).

     contributi[j] = [{ da: i, c }]: spostamento (punti) che il legame i → j
     produce nel gesto corrente. Li leggono la console (frecce, aloni) e il
     verbale; restano fermi a fine gesto. versione cresce a ogni ricalcolo.
     ------------------------------------------------------------------- */
  class Simulation {
    constructor(cfg, bus) {
      this.cfg = cfg;
      this.bus = bus;
      this.ids = cfg.SLIDERS.map((s) => s.id);
      this.umani = cfg.SLIDERS.filter((s) => s.manovrabile !== false).map((s) => s.id);
      this.delLupo = cfg.SLIDERS.filter((s) => s.manovrabile === false).map((s) => s.id);
      this.motion = {};   // velocità del sistema per slider (unità/s), per l'alone
      this.contributi = {};
      this._targets = {};
      this.ids.forEach((id) => { this.motion[id] = 0; this.contributi[id] = []; this._targets[id] = bus.values[id]; });
      this.versione = 0;
      this.gesto = null;  // { partenza: {id: valore}, mossi: Set, ultimo: ms }
      this.gestiConclusi = 0;
      this._inCorso = false;  // un gesto è iniziato e non è ancora concluso
      this._ultimoCambio = -Infinity;
      this._coda = null;      // { t0, turni: {id: ms di partenza} }
      this._liberi = new Set(this.ids);   // slider che possono andare verso il target
      this.mete = Object.assign({}, this._targets);

      bus.on('set', (id) => this._cambio(id));
      bus.on('release', () => this._forseFine());
      bus.on('reset', () => {
        this.gesto = null; this._inCorso = false; this.gestiConclusi = 0;
        this.ids.forEach((id) => { this._targets[id] = bus.values[id]; this.contributi[id] = []; this.motion[id] = 0; });
        this._coda = null; this._liberi = new Set(this.ids); this._ultimoCambio = -Infinity;
        Object.assign(this.mete, this._targets);
        this.versione++;
      });
      this.result = calcolaStato(bus.values);
    }

    peso(i, j) {
      const e = this.cfg.W[i] && this.cfg.W[i][j];
      return !e ? 0 : typeof e === 'number' ? e : e.w;
    }

    get targets() { return this._targets; }

    /* uno slider di Homo sapiens cambia per mano di una sorgente */
    _cambio(id) {
      if (!this.gesto) {
        // chi è ancora in corsa dal gesto precedente parte da dove si sarebbe fermato
        const partenza = {};
        // (anche lo slider afferrato: _targets non è ancora aggiornato, vale la posizione di prima)
        this.umani.forEach((h) => { partenza[h] = this._targets[h]; });
        this.gesto = { partenza, mossi: new Set(), ultimo: 0 };
      }
      this._inCorso = true;
      this.gesto.mossi.add(id);
      this.gesto.ultimo = this._ultimoCambio = performance.now();
      // la mano si muove: chi non è ancora arrivato si ferma e aspetta la pausa
      this._coda = null;
      this._liberi.clear();
      this._calcola();
    }

    /* lo slider viene lasciato: il gesto finisce se nessuno slider del gesto è ancora tenuto */
    _forseFine() {
      const g = this.gesto;
      if (g && ![...g.mossi].some((id) => this.bus.isHeld(id))) this.gesto = null;
    }

    _calcola() {
      const v = this.bus.values, g = this.gesto, p = g.partenza;
      const fine = {};
      this.umani.forEach((h) => { fine[h] = g.mossi.has(h) ? v[h] : p[h]; });
      // Homo sapiens spinto: partenza + spostamenti delle sorgenti (iterato per le catene)
      const spinti = this.umani.filter((h) => !g.mossi.has(h));
      for (let n = 0; n < 12; n++) {
        let delta = 0;
        spinti.forEach((j) => {
          let t = p[j];
          this.umani.forEach((i) => { if (i !== j) t += this.peso(i, j) * (fine[i] - p[i]); });
          t = U.clamp(t, 0, 100);
          delta = Math.max(delta, Math.abs(t - fine[j]));
          fine[j] = t;
        });
        if (delta < 0.01) break;
      }
      const contributi = {};
      this.ids.forEach((j) => { contributi[j] = []; });
      spinti.forEach((j) => {
        this.umani.forEach((i) => {
          const w = i !== j && this.peso(i, j);
          if (w) contributi[j].push({ da: i, c: w * (fine[i] - p[i]) });
        });
      });
      // Canis lupus: formula assoluta sulle posizioni d'arrivo di Homo sapiens
      this.delLupo.forEach((j) => {
        let t = 50;
        this.umani.forEach((i) => {
          const w = this.peso(i, j);
          if (!w) return;
          t += w * (fine[i] - 50);
          contributi[j].push({ da: i, c: w * (fine[i] - p[i]) });
        });
        fine[j] = U.clamp(t, 0, 100);
      });
      Object.assign(this._targets, fine);
      this.contributi = contributi;
      this.versione++;
    }

    /* passo degli slider: dt in secondi (chiamato SLIDER_HZ volte al secondo) */
    tick(dt) {
      const T = this.cfg.TEMPO, bus = this.bus, v = bus.values;
      dt = dt || 1 / T.SLIDER_HZ;
      const k = 1 - Math.exp(-dt * 1000 / T.CORSA_MS);
      const smorza = Math.pow(0.85, dt * 10), lascia = Math.pow(0.7, dt * 10);
      const ora = performance.now();
      if (this.gesto && ora - this.gesto.ultimo > T.FINE_GESTO_MS) this.gesto = null;

      // in mano o mossi dal gesto: seguono la mano, il target è la loro posizione
      this.ids.forEach((j) => {
        if (bus.isHeld(j) || (this.gesto && this.gesto.mossi.has(j))) { this._targets[j] = v[j]; this._liberi.add(j); }
      });
      // la mano è ferma (o ha lasciato): si prepara la coda delle risposte
      if (!this._coda && ora - this._ultimoCambio > (T.RISPOSTA_ATTESA_MS || 0)) {
        const attesa = this.ids.filter((j) => !this._liberi.has(j))
          .sort((a, b) => Math.abs(this._targets[b] - v[b]) - Math.abs(this._targets[a] - v[a]));
        const fila = [];
        attesa.forEach((j) => {
          if (Math.abs(this._targets[j] - v[j]) < T.SOGLIA_QUIETE) this._liberi.add(j);
          else fila.push({ id: j, da: v[j] });
        });
        this._coda = { fila, n: 0, t: -Infinity };
      }
      // a catena: parte il primo; il successivo quando il precedente è arrivato
      const q = this._coda;
      while (q && q.n < q.fila.length) {
        const prec = q.n > 0 ? q.fila[q.n - 1] : null;
        if (prec) {
          const corsa = Math.abs(this._targets[prec.id] - prec.da) || 1;
          const fatto = 1 - Math.abs(this._targets[prec.id] - v[prec.id]) / corsa;
          if (fatto < (T.RISPOSTA_ARRIVO || 1) || ora - q.t < (T.RISPOSTA_SFALSAMENTO_MS || 0)) break;
        }
        this._liberi.add(q.fila[q.n].id);
        q.t = ora; q.n++;
        break;   // al massimo una partenza per passo
      }

      this.ids.forEach((j) => {
        this.mete[j] = this._liberi.has(j) ? this._targets[j] : v[j];
        if (bus.isHeld(j)) { this.motion[j] *= lascia; return; }
        if (!this._liberi.has(j)) { this.motion[j] *= smorza; return; }   // aspetta il suo turno
        const target = this._targets[j], d = target - v[j];
        // vicino al target si ferma del tutto: niente micro-movimenti infiniti
        const next = Math.abs(d) < T.SOGLIA_QUIETE ? target : v[j] + d * k;
        const speed = Math.abs(next - v[j]) / dt;
        this.motion[j] = this.motion[j] * smorza + speed * (1 - smorza);
        v[j] = next;
      });

      // gesto concluso: finito, niente in mano, tutti gli slider arrivati
      if (this._inCorso && !this.gesto && this.ids.every((j) => !bus.isHeld(j) && v[j] === this._targets[j])) {
        this._inCorso = false;
        this.gestiConclusi++;
      }

      this.result = calcolaStato(v);
      return this.result;
    }
  }

  DN.simulation = { Simulation, calcolaStato, calcolaElementi, ELEMENTI, NECESSITA };

})(window.DN = window.DN || {});
