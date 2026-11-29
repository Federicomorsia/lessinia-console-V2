/* =====================================================================
   SIMULATION — dinamica degli slider, stato del territorio, bisogni.
   Tutte le formule dello stato derivato e dei bisogni stanno qui, in
   calcolaStato(): è il punto unico da calibrare.
   ===================================================================== */
(function (DN) {
  'use strict';
  const U = DN.util;
  const c = (v) => U.clamp(v, 0, 100);

  /* -------------------------------------------------------------------
     Stato del territorio e bisogni, dai valori degli slider.
     v: valori degli 8 slider (0–100)
     corridoiAperti: quota (0–100) di corridoi aperti o tollerati,
                     misurata sulla mappa dal modulo corridors.
     ------------------------------------------------------------------- */
  function calcolaStato(v, corridoiAperti) {
    const { allevare, abitare, presidiare, monitorare, nutrirsi, attraversare, confinare, riprodursi } = v;
    const s = {};

    // --- territorio ---------------------------------------------------
    s.pascolo = c(15 + 0.70 * allevare);            // più bestiame, più pascolo
    s.infrastrutture = c(abitare);
    s.lupi = c(0.6 * riprodursi + 0.2 * attraversare - 0.5 * monitorare + 35);
    // Bonus opzionale: branchi stabili che cacciano il selvatico tengono
    // basso il carico di ungulati e il bosco si rinnova.
    s.bonusBosco = 8 * (s.lupi / 100) * (1 - nutrirsi / 100) * (riprodursi / 100);
    s.bosco = c(100 - 0.6 * s.pascolo - 0.35 * s.infrastrutture + s.bonusBosco);
    // il presidio non aumenta le greggi, ma le rende più al sicuro e quindi più durature
    s.greggi = c(allevare * (0.6 + 0.4 * presidiare / 100));
    // monitorare toglie lupi e quindi lascia crescere cervi, caprioli, cinghiali
    s.ungulati = c(40 + 0.4 * s.bosco - 0.5 * s.lupi * (1 - nutrirsi / 100) + 0.3 * monitorare);
    s.cani = c(0.5 * presidiare + 0.3 * abitare);  // guardiania + cani vaganti
    // lupi soli, vicini ai paesi, dove ci sono cani: aumenta l'ibridazione
    s.ibridazione = c(confinare * (s.cani / 100) * (1 - riprodursi / 100) * 1.5);

    // --- variabili di supporto ----------------------------------------
    s.corridoiAperti = c(corridoiAperti);
    s.conflitto = c(0.4 * nutrirsi * s.greggi / 100 + 0.3 * confinare + 0.3 * monitorare);
    s.mortalitaStradale = c(s.infrastrutture * attraversare / 100);
    s.dispersioneRiuscita = c(attraversare * s.corridoiAperti / 100);

    // --- bisogni dell'umano -------------------------------------------
    const um = {};
    um.cibo = c(0.5 * s.greggi + 0.3 * (100 - s.ungulati) + 0.2 * (100 - nutrirsi * allevare / 100));
    um.spazio = c(0.6 * s.infrastrutture + 0.4 * s.pascolo);
    um.sicurezza = c(100 - (0.4 * nutrirsi * s.greggi / 100 + 0.3 * confinare + 0.3 * s.ungulati * s.infrastrutture / 100));
    // continuità delle comunità e del mestiere
    um.discendenza = c(0.4 * um.cibo + 0.3 * (100 - s.conflitto) + 0.3 * presidiare);

    // --- bisogni del lupo ---------------------------------------------
    // Calibrazione (vedi README): i pesi originali 0.6 / 0.4 tenevano il cibo
    // del lupo sempre sotto 60, rompendo la parità di scala con l'umano.
    // Qui: dieta = quota selvatica × disponibilità di ungulati
    //            + quota domestica × greggi accessibili (non presidiate).
    const lu = {};
    lu.cibo = c(1.0 * s.ungulati * (1 - nutrirsi / 100) + 1.2 * s.greggi * (nutrirsi / 100) * (1 - presidiare / 100));
    lu.spazio = c(0.5 * s.bosco + 0.5 * s.corridoiAperti - 0.3 * s.infrastrutture);
    lu.sicurezza = c(100 - (0.5 * monitorare + 0.3 * s.mortalitaStradale + 0.2 * confinare * monitorare / 100));
    // Calibrazione: 0.5 / 0.3 -> 0.6 / 0.4 per la stessa ragione di scala.
    lu.discendenza = c(0.6 * riprodursi + 0.4 * s.dispersioneRiuscita - 0.4 * s.ibridazione);

    return { territorio: s, umano: um, lupo: lu };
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
     Gli slider spinti vanno verso il target coprendo RESPONSE_RATE della
     distanza per tick (circa mezzo secondo per arrivare).
     Fine del gesto: lo slider viene lasciato, oppure FINE_GESTO_MS senza
     cambiamenti. Gli slider spinti finiscono la corsa e si fermano.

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
      this.lupi = cfg.SLIDERS.filter((s) => s.manovrabile === false).map((s) => s.id);
      this.motion = {};   // velocità del sistema per slider (unità/s), per l'alone
      this.contributi = {};
      this._targets = {};
      this.ids.forEach((id) => { this.motion[id] = 0; this.contributi[id] = []; this._targets[id] = bus.values[id]; });
      this.versione = 0;
      this.gesto = null;  // { partenza: {id: valore}, mossi: Set, ultimo: ms }
      this.corridoiAperti = 60;

      bus.on('set', (id) => this._cambio(id));
      bus.on('release', () => this._forseFine());
      bus.on('reset', () => {
        this.gesto = null;
        this.ids.forEach((id) => { this._targets[id] = bus.values[id]; this.contributi[id] = []; this.motion[id] = 0; });
        this.versione++;
      });
      this.result = calcolaStato(bus.values, this.corridoiAperti);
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
      this.gesto.mossi.add(id);
      this.gesto.ultimo = performance.now();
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
      this.lupi.forEach((j) => {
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

    tick() {
      const T = this.cfg.TEMPO, bus = this.bus, v = bus.values;
      const dt = 1 / T.TICK_HZ;
      if (this.gesto && performance.now() - this.gesto.ultimo > T.FINE_GESTO_MS) this.gesto = null;

      this.ids.forEach((j) => {
        if (bus.isHeld(j)) { this._targets[j] = v[j]; this.motion[j] *= 0.7; return; }
        if (this.gesto && this.gesto.mossi.has(j)) { this._targets[j] = v[j]; }
        const target = this._targets[j], d = target - v[j];
        // vicino al target si ferma del tutto: niente micro-movimenti infiniti
        const next = Math.abs(d) < T.SOGLIA_QUIETE ? target : v[j] + d * T.RESPONSE_RATE;
        const speed = Math.abs(next - v[j]) / dt;
        this.motion[j] = this.motion[j] * 0.85 + speed * 0.15;
        v[j] = next;
      });

      this.result = calcolaStato(v, this.corridoiAperti);
      return this.result;
    }
  }

  DN.simulation = { Simulation, calcolaStato };

})(window.DN = window.DN || {});
