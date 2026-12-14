/* =====================================================================
   CORRIDORS — corridoi e attraversamenti, effetti emergenti.
   Canis lupus traccia i corridoi muovendosi tra le sue aree di presenza e
   verso il bordo della tavola (cammini a costo minimo, che strade e
   paesi rendono più costosi).
   Ogni tratto è aperto o conteso (vedi STATI): il conteso porta le //
   rosse sul foglio 3, l'aperto resta una fila di punti.
   ===================================================================== */
(function (DN) {
  'use strict';
  const U = DN.util;

  // 8d: un tratto è conteso se passa a ≤ DIST_CONTESO celle da un pascolo
  // e l'attrito della tavola (livello 2) è ≥ ATTRITO_CONTESO; altrimenti è aperto
  const STATI = ['aperto', 'conteso'];
  const DIST_CONTESO = 2;       // celle (240 m)
  const ATTRITO_CONTESO = 0.5;

  // scheda del pascolo conteso: il costo per entrambe le specie
  const SCHEDA_PASCOLO_CONTESO = {
    titolo: 'Pascolo conteso',
    umano: 'bovini e ovicaprini uccisi lungo il passaggio',
    lupo: "Si nutre lungo il passaggio. Aumenta l'esposizione all'uccisione."
  };

  class Corridors {
    constructor(cfg, territory) {
      this.cfg = cfg;
      this.T = territory;
      this.ids = cfg.SLIDERS.map((s) => s.id);
      this.percorsi = [];
      this.nodi = [];        // schede sulla tavola (livello 3): pascolo conteso
      this.lastT = -Infinity;
      this.lastV = null;
      this.lastVer = -1;
      this.stats = {};
      this.version = 0;
      this.tempoCalcolo = 0;
    }

    maybeCompute(now, v, force) {
      const C = this.cfg.CORRIDOI;
      if (!force && now - this.lastT < C.INTERVALLO_MS) return false;
      const changed = force || !this.lastV || this.T.version !== this.lastVer ||
        this.ids.some((id) => Math.abs(v[id] - this.lastV[id]) >= C.SOGLIA_CAMBIO);
      if (!changed) return false;
      const t0 = performance.now();
      this.compute(v);
      this.tempoCalcolo = performance.now() - t0;
      this.lastT = now;
      this.lastV = Object.assign({}, v);
      this.lastVer = this.T.version;
      this.version++;
      return true;
    }

    compute(v) {
      const T = this.T, C = this.cfg.CORRIDOI, W = T.W, H = T.H, N = T.N;
      const cls = T.cls, sr = T.stradaRango;
      const chiavi = DN.territory.CHIAVI;

      // --- costo di base ---------------------------------------------------
      const base = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        let c = C.COSTO[chiavi[cls[i]]];
        if (sr[i]) c = Math.max(c, C.COSTO_STRADA[sr[i]]);
        base[i] = c * (1 + 0.6 * U.hash2(i, 0, 5));
      }

      // --- aree di presenza come sorgenti -----------------------------------
      const { gruppi, id: mem } = T.gruppi(10);
      const nDraw = gruppi.length ? Math.round((v.attraversare / 100) * C.MAX_PERCORSI) : 0;
      const nCalc = gruppi.length ? Math.max(nDraw, C.MIN_MISURA) : 0;
      const mete = gruppi.map((g) => ({ x: g.x, y: g.y, idx: g.idx, gruppo: g.id })).concat(T.meteBordo);
      const usate = new Set();
      const percorsi = [];
      for (let k = 0; k < nCalc; k++) {
        const g = gruppi[k % gruppi.length];
        let best = null, bs = -Infinity;
        mete.forEach((d, j) => {
          if (d.gruppo === g.id) return;
          const key = g.id + ':' + j;
          if (usate.has(key)) return;
          const dist = Math.hypot(d.x - g.x, d.y - g.y);
          if (dist < 12) return;
          const s = (d.gruppo !== undefined ? 1.6 : 1) * (0.5 + U.hash2(k, j, 77)) / Math.sqrt(dist + 10) * 10;
          if (s > bs) { bs = s; best = { d, key }; }
        });
        if (!best) continue;
        usate.add(best.key);
        const cost = (i) => { const m = mem[i]; return base[i] + (m >= 0 && m !== g.id && m !== best.d.gruppo ? 4 : 0); };
        const raw = U.findPath(W, H, cost, g.idx, best.d.idx, null, 1);
        if (!raw || raw.length < 4) continue;
        // 4-connesso: ogni attraversamento di strada viene registrato
        const cells = [raw[0]];
        for (let q = 1; q < raw.length; q++) {
          const a = raw[q - 1], b = raw[q];
          const ax = a % W, ay = (a / W) | 0, bx = b % W, by = (b / W) | 0;
          if (ax !== bx && ay !== by) {
            const o1 = ay * W + bx, o2 = by * W + ax;
            cells.push(cost(o1) <= cost(o2) ? o1 : o2);
          }
          cells.push(b);
        }
        // si disegna solo il tratto fuori dalle aree di presenza (dentro, il lupo è già "a casa")
        percorsi.push({ cells, disegna: k < nDraw, meta: best.d });
      }

      // --- classificazione dei tratti (8d) ------------------------------------
      const tensione = T.attrito >= ATTRITO_CONTESO;
      const stato = (i) => (tensione && T.dPascolo[i] <= DIST_CONTESO ? 'conteso' : 'aperto');
      percorsi.forEach((p) => {
        const st = p.cells.map(stato);
        for (let k = 1; k < st.length - 1; k++) {
          if (st[k - 1] === st[k + 1] && st[k] !== st[k - 1]) st[k] = st[k - 1];
        }
        p.stati = st;
        p.pts = p.cells.map((i, k) => {
          if (k === 0 || k === p.cells.length - 1) return [(i % W) + 0.5, ((i / W) | 0) + 0.5];
          let sx = 0, sy = 0, n = 0;
          for (let j = Math.max(0, k - 2); j <= Math.min(p.cells.length - 1, k + 2); j++) {
            sx += (p.cells[j] % W) + 0.5; sy += ((p.cells[j] / W) | 0) + 0.5; n++;
          }
          return [sx / n, sy / n];
        });
        p.tratti = [];
        let cur = null;
        st.forEach((s, k) => {
          if (!cur || cur.stato !== s) { cur = { stato: s, da: k, a: k }; p.tratti.push(cur); }
          else cur.a = k;
        });
      });
      this.percorsi = percorsi;

      // --- schede: un pascolo conteso al centro del tratto conteso più lungo di ogni corridoio
      const nodi = [];
      percorsi.filter((p) => p.disegna).forEach((p) => {
        const t = p.tratti.filter((t) => t.stato === 'conteso' && t.a - t.da >= 2).sort((a, b) => (b.a - b.da) - (a.a - a.da))[0];
        if (!t) return;
        const q = p.pts[Math.floor((t.da + t.a) / 2)];
        if (nodi.some((n) => Math.hypot(n.x - q[0], n.y - q[1]) < 8)) return;
        nodi.push(Object.assign({ tipo: 'pascolo', x: q[0], y: q[1] }, SCHEDA_PASCOLO_CONTESO));
      });
      this.nodi = nodi;

      // --- statistiche -------------------------------------------------------------
      const st = {};
      STATI.forEach((s) => { st[s] = 0; });
      let tot = 0;
      percorsi.forEach((p) => p.stati.forEach((s) => { st[s]++; tot++; }));
      STATI.forEach((s) => { st[s] = tot ? (100 * st[s] / tot) : 0; });
      st.aree = gruppi.length;
      st.percorsiDisegnati = percorsi.filter((p) => p.disegna).length;
      st.percorsiMisurati = percorsi.length;
      this.stats = st;
    }
  }

  DN.corridors = { Corridors, STATI };

})(window.DN = window.DN || {});
