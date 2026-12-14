/* =====================================================================
   RENDER — la tavola (Canvas 2D), nello stile di "reference interfaccia.png".
   Tre fogli sovrapposti, ognuno ridisegnato solo quando cambia ciò che
   contiene, poi composti nell'ordine sulla tavola:
     1. territorio (T.version): come il compositore dell'atlante
        (reference-mappa-nuova.png) — aree piene di bosco, prateria non
        pascolata, roccia, abitato (vettori OSM, in cache: si ridisegnano
        solo al ridimensionamento); sopra, ciò che gli slider cambiano
        (pascolo attorno alle malghe, margini di bosco resi pascolo, case
        sparse); isoipse, strade principali e locali aperte, malghe (■ solo
        se c'è pascolo attorno), nomi dei centri abitati;
     2. presenze (T.presVersion, Co.version): presenza di Canis lupus
        (beige con contorno) e di Homo sapiens (grigio su tutta
        l'occupazione umana, pascoli compresi; più scuro dove si abita),
        semitrasparenti sopra il foglio 1; aree di conflitto (rosso con
        alone, dal conflitto di sintesi contatto × attrito); corridoi
        (file di punti);
     3. conflitti (anche eventi.versione): segni fissi (// rosse sui
        tratti contesi, ▽ trappole) ed
        eventi della seduta (□ animale da allevamento ucciso, × Canis lupus ucciso):
        quelli dell'ultimo gesto in evidenza, dei due precedenti attenuati.
   Il livello (1, 2, 3: manopola della console, tasti 1/2/3, seriale
   "livello:n") sceglie fino a quale foglio si vede la tavola; un foglio
   nascosto non si ridisegna, la simulazione continua.

   Vista fissa (lo schermo dell'installazione non si tocca): la tavola sta
   tutta nel riquadro, centrata, con la proporzione 4:3 dell'atlante (nessun
   taglio, nessuna deformazione); si adatta al ridimensionamento.
   Gli spessori del foglio 1 sono quelli del compositore, in mm del foglio
   di riferimento (180 mm): 1 mm = meta.mm_m metri a terra.
   Schermo = (ox, oy) + mappa × k, con k in px per cella.
   I segni hanno una grandezza costante sullo schermo, misurata in "u":
   l'unità di disegno della pagina (1 u = 1 px del riferimento 2576×1449).
   ===================================================================== */
(function (DN) {
  'use strict';
  const U = DN.util;
  const K = DN.territory.K;

  const PAL = {
    carta: '#FFFFFF',
    inchiostro: '#2E2A29',
    rosso: '#EE4747',
    rossoChiaro: '#F5A3A3',
    corridoio: 'rgb(120,98,86)'
  };
  /* foglio 2: aree delle specie, posate con trasparenza sopra il foglio 1.
     Homo sapiens in due passi: un grigio deciso su tutta l'occupazione umana
     (pascoli compresi: il pascolo diventa grigio-giallo, distinto dal beige
     di Canis lupus), poi un secondo grigio dove si abita (paesi, case,
     strade, malghe): sommati danno circa il 50%. */
  const SPECIE = {
    lupo:          { fill: 'rgba(214,190,168,0.55)', bordo: 'rgb(160,128,104)' },
    umano:         { fill: 'rgba(108,114,124,0.32)', bordo: 'rgb(90,84,82)' },
    umanoAbitato:  { fill: 'rgba(108,114,124,0.26)' }
  };
  /* foglio 1: colori, opacità e spessori del compositore dell'atlante
     (Atlante-Lessinia/src/compositore.js), nell'ordine di disegno */
  const TERRA = {
    foglio: '#FBFBF8',
    // aree di base (dati OSM), in cache. La prateria qui è quella non pascolata:
    // la stessa tinta dell'atlante, più chiara. L'arbusteto non si disegna
    // (come nel riferimento: resta il foglio).
    aree: [                                  // [chiave in dati.aree, colore, opacità]
      ['bosco', '#B9CDAE', 0.7],
      ['prateria', '#EEE7C8', 0.35],
      ['roccia', '#E3E1DC', 0.8],
      ['abitato', '#E2DEDA', 0.8]
    ],
    // pascolo: la prateria usata attorno alle malghe, con il colore pieno
    // della prateria dell'atlante (cambia con ALLEVARE, si ridisegna sopra)
    pascolo: ['#EEE7C8', 0.8],
    isoipse: ['#A8957C', 0.12, 0.4],         // colore, mm, opacità
    locali: ['#9A938C', 0.22],
    principali: ['#8C7F73', 0.5],
    malga: ['#1D2226', 1.1]                  // colore, lato del quadrato in mm
  };
  const FONT = '"JetBrains Mono", "IBM Plex Mono", Menlo, monospace';
  const SOGLIA_UMANO = 0.3;
  const SOGLIA_LUPO = 0.5;
  const ALFA_EVENTI_PRECEDENTI = 0.35;
  const ALFA_FOGLIO2_LIVELLO3 = 0.65;    // foglio 2 sotto i segni del livello 3
  const SCHEDA_TRAPPOLA = {
    titolo: 'Trappola',
    umano: 'pressione di abbattimento vicino a paesi e pascoli',
    lupo: 'Mortalità ricorrente nei passaggi vicini.'
  };   // eventi dei due gesti prima dell'ultimo
  const SOGLIA_SINTESI = DN.territory.SOGLIA_SINTESI;   // oltre: rosso pieno (definita in territory.js)
  const PASSO_CORRIDOIO = 1.2; // distanza tra i punti dei corridoi, in celle
  const SOGLIA_EMERGE = 0.26;   // macchia chiara: conflitto vicino alla soglia (e bordo del rosso)
  function rgba(c) {
    if (c[0] === '#') return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 1];
    const v = c.match(/[\d.]+/g).map(Number);
    return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1];
  }

  /* --------------------------------------------------------------------
     Aree piene da un campo per celle: marching squares su una griglia
     ricampionata (passo mezza cella, interpolazione bilineare).
     Restituisce il riempimento e il contorno come Path2D in coordinate
     di mappa (celle). Le selle sono trattate come collegate.
     -------------------------------------------------------------------- */
  function aree(F, W, H, L, passo) {
    const s = passo || 0.5;
    const NX = Math.round((W + 1) / s) + 1, NY = Math.round((H + 1) / s) + 1;
    const G = new Float32Array(NX * NY);
    for (let b = 0; b < NY; b++) {
      const fy = b * s - 1, j0 = Math.floor(fy), ty = fy - j0;
      const ja = U.clamp(j0, 0, H - 1), jb = U.clamp(j0 + 1, 0, H - 1);
      for (let a = 0; a < NX; a++) {
        const fx = a * s - 1, i0 = Math.floor(fx), tx = fx - i0;
        const ia = U.clamp(i0, 0, W - 1), ib = U.clamp(i0 + 1, 0, W - 1);
        const v0 = F[ja * W + ia] + (F[ja * W + ib] - F[ja * W + ia]) * tx;
        const v1 = F[jb * W + ia] + (F[jb * W + ib] - F[jb * W + ia]) * tx;
        G[b * NX + a] = v0 + (v1 - v0) * ty;
      }
    }
    const fill = new Path2D(), line = new Path2D();
    const X = (a) => a * s - 0.5, Y = (b) => b * s - 0.5;
    const cx = [0, 1, 1, 0], cy = [0, 0, 1, 1];
    const val = [0, 0, 0, 0], dentro = [false, false, false, false];
    const pts = [];
    // le celle piene consecutive di una riga diventano un solo rettangolo
    // (migliaia di sottotracciati in meno: è il costo maggiore del riempimento)
    let run = -1;
    const chiudi = (b, a) => { if (run >= 0) { fill.rect(X(run), Y(b), (a - run) * s, s); run = -1; } };
    for (let b = 0; b < NY - 1; b++) {
      chiudi(b - 1, NX - 1);
      for (let a = 0; a < NX - 1; a++) {
        val[0] = G[b * NX + a]; val[1] = G[b * NX + a + 1];
        val[2] = G[(b + 1) * NX + a + 1]; val[3] = G[(b + 1) * NX + a];
        let n = 0;
        for (let c = 0; c < 4; c++) { dentro[c] = val[c] >= L; if (dentro[c]) n++; }
        if (n === 4) { if (run < 0) run = a; continue; }
        chiudi(b, a);
        if (!n) continue;
        const x0 = X(a), y0 = Y(b);
        pts.length = 0;
        for (let c = 0; c < 4; c++) {
          const d = (c + 1) % 4;
          if (dentro[c]) pts.push(x0 + cx[c] * s, y0 + cy[c] * s, 0);
          if (dentro[c] !== dentro[d]) {
            const t = (L - val[c]) / (val[d] - val[c]);
            pts.push(x0 + (cx[c] + (cx[d] - cx[c]) * t) * s, y0 + (cy[c] + (cy[d] - cy[c]) * t) * s, 1);
          }
        }
        fill.moveTo(pts[0], pts[1]);
        for (let k = 3; k < pts.length; k += 3) fill.lineTo(pts[k], pts[k + 1]);
        fill.closePath();
        const m = pts.length;
        for (let k = 0; k < m; k += 3) {
          const q = (k + 3) % m;
          if (pts[k + 2] && pts[q + 2]) { line.moveTo(pts[k], pts[k + 1]); line.lineTo(pts[q], pts[q + 1]); }
        }
      }
      chiudi(b, NX - 1);
    }
    return { fill, line };
  }

  function boxBlur(src, W, H, r) {
    const out = new Float32Array(src.length), tmp = new Float32Array(src.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let d = -r; d <= r; d++) { const xx = x + d; if (xx >= 0 && xx < W) { s += src[y * W + xx]; n++; } }
      tmp[y * W + x] = s / n;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let d = -r; d <= r; d++) { const yy = y + d; if (yy >= 0 && yy < H) { s += tmp[yy * W + x]; n++; } }
      out[y * W + x] = s / n;
    }
    return out;
  }

  /* ---------------- segni (in unità u, centrati in 0,0) ------------------ */
  const SEGNI = {
    // doppio chevron del bosco
    bosco(p, x, y, u) {
      const a = 2.4 * u, h = 2 * u;
      for (const dy of [-1.6 * u, 1.6 * u]) { p.moveTo(x - a, y + dy + h / 2); p.lineTo(x, y + dy - h / 2); p.lineTo(x + a, y + dy + h / 2); }
    },
    // due barre oblique della prateria
    prateria(p, x, y, u) {
      for (const dx of [-1.6 * u, 1.6 * u]) { p.moveTo(x + dx - 1.2 * u, y + 2.2 * u); p.lineTo(x + dx + 1.2 * u, y - 2.2 * u); }
    },
    casetta(p, x, y, u) {
      p.moveTo(x - 5.6 * u, y - 0.6 * u); p.lineTo(x, y - 6 * u); p.lineTo(x + 5.6 * u, y - 0.6 * u);
      p.lineTo(x + 5.6 * u, y + 5.6 * u); p.lineTo(x - 5.6 * u, y + 5.6 * u); p.closePath();
    },
    croce(p, x, y, u) {
      p.moveTo(x - 5 * u, y - 6 * u); p.lineTo(x + 5 * u, y + 6 * u);
      p.moveTo(x + 5 * u, y - 6 * u); p.lineTo(x - 5 * u, y + 6 * u);
    }
  };

  class Renderer {
    constructor(canvas, territory, corridors, cfg) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.T = territory;
      this.Co = corridors;
      this.cfg = cfg;
      this.D = territory.dati;
      this.eventi = null;           // impostato da main: eventi della seduta sulla tavola
      this.hover = null;
      this.onView = null;
      this.u = 1;                   // px per unità del riferimento (vedi main)
      this.livello = 3;             // fogli visibili: 1 territorio, 2 + presenze, 3 + conflitti
      this._livelloMostrato = 0;
      // tre fogli di cache (territorio, presenze, conflitti)
      this.fogli = [0, 1, 2].map(() => document.createElement('canvas'));
      this.chiavi = ['', '', ''];
      this.geomKey = '';
      this.k = 1; this.ox = 0; this.oy = 0;
      // isoipse in coordinate di mappa (fisse)
      this.isoipse = new Path2D();
      this.D.isoipse.forEach((l) => {
        const p = l.p;
        this.isoipse.moveTo(p[0], p[1]);
        for (let i = 2; i < p.length; i += 2) this.isoipse.lineTo(p[i], p[i + 1]);
      });
      // aree di copertura: un Path2D per poligono (riempito evenodd, così i buchi
      // restano buchi e poligoni sovrapposti dello stesso strato non si annullano)
      this.mm = this.D.meta.mm_m / this.D.meta.cella_m;     // 1 mm del foglio, in celle
      this.areeVet = {};
      TERRA.aree.forEach(([key]) => {
        this.areeVet[key] = (this.D.aree[key] || []).map((poly) => {
          const p = new Path2D();
          poly.forEach((r) => { this._linea(r, p); p.closePath(); });
          return p;
        });
      });
      // colori delle aree già posati sul foglio (per le celle cambiate, dipinte piene)
      const foglio = rgba(TERRA.foglio);
      this.pieno = {};
      TERRA.aree.concat([['pascolo'].concat(TERRA.pascolo)]).forEach(([key, col, a]) => {
        const c = rgba(col);
        this.pieno[key] = 'rgb(' + [0, 1, 2].map((i) => Math.round(a * c[i] + (1 - a) * foglio[i])).join(',') + ')';
      });
      this.fondo = document.createElement('canvas');   // aree di base, in cache
      this.lavoro = document.createElement('canvas');  // foglio di lavoro per le opacità
      this.fondoKey = '';
      this.resize();
    }

    /* ---------------- vista fissa ---------------------------------------- */
    // la tavola sta tutta nel riquadro (4:3 come nell'atlante), centrata;
    // ogni ridimensionamento ridisegna i fogli e le aree di base
    resize() {
      const c = this.canvas, parent = c.parentElement;
      const r = parent.getBoundingClientRect();
      // risoluzione della tela: su schermi Retina il doppio dei pixel costa
      // circa 4 volte il disegno. Limite in config (RENDER.DPR_MAX)
      const dmax = (this.cfg.RENDER && this.cfg.RENDER.DPR_MAX) || 1;
      const dpr = Math.min(window.devicePixelRatio || 1, dmax);
      const W = this.T.W, H = this.T.H;
      this.dpr = dpr;
      this.cw = Math.max(200, r.width); this.ch = Math.max(120, r.height);
      c.width = Math.round(this.cw * dpr); c.height = Math.round(this.ch * dpr);
      c.style.width = this.cw + 'px'; c.style.height = this.ch + 'px';
      this.fogli.concat(this.fondo, this.lavoro).forEach((f) => { f.width = c.width; f.height = c.height; });
      this.chiavi = ['', '', ''];
      this.fondoKey = '';
      this.k = Math.min(this.cw / W, this.ch / H);
      this.ox = (this.cw - W * this.k) / 2;
      this.oy = (this.ch - H * this.k) / 2;
      if (this.onView) this.onView(this);
    }

    toMap(mx, my) { return [(mx - this.ox) / this.k, (my - this.oy) / this.k]; }

    /* ---------------- aree (cambiano con le presenze) ---------------------- */
    _geometrie() {
      const T = this.T, W = T.W, H = T.H;
      this.gLupo = aree(T.presenza, W, H, SOGLIA_LUPO);
      this.gUmano = aree(T.umano, W, H, SOGLIA_UMANO);
      this.gUmanoAbitato = aree(T.umanoAbitato, W, H, SOGLIA_UMANO);
      // conflitto (livello 2): dal conflitto di sintesi (contatto × attrito), sfumato in
      // macchie; rosso pieno oltre SOGLIA_SINTESI. Sotto, una macchia chiara solo
      // appena prima della soglia (SOGLIA_EMERGE): il conflitto che sta per emergere
      const cb = T.conflittoMorbido;
      this.gConflitto = aree(cb, W, H, SOGLIA_SINTESI);
      this.gAlone = aree(cb, W, H, SOGLIA_EMERGE);
    }

    hit(mx, my) {
      const [x, y] = this.toMap(mx, my);
      const T = this.T, r = (px) => px / this.k;
      if (x < 0 || y < 0 || x >= T.W || y >= T.H) return null;
      const vicino = (lista, raggio) => {
        let best = null, bd = Math.max(r(raggio), 0.6);
        lista.forEach((n) => { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = n; } });
        return best;
      };
      // schede solo sui segni dei fogli visibili
      if (this.eventi && this.livello >= 3) {
        const e = vicino(this.eventi.visibili(), 10 * this.u);
        if (e) return { tipo: 'evento', n: e };
      }
      if (this.livello >= 3) {
        if (vicino(T.trappole || [], 10 * this.u)) return { tipo: 'nodo', n: SCHEDA_TRAPPOLA };
        const nodo = vicino(this.Co.nodi || [], 10 * this.u);
        if (nodo) return { tipo: 'nodo', n: nodo };
      }
      const malga = vicino(T.malghe, 9 * this.u);
      let luogo = null, ld = Math.max(r(26), 1.5);
      this.D.luoghi.forEach((l) => { const d = Math.hypot(l.x - x, l.y - y); if (d < ld) { ld = d; luogo = l; } });
      return { tipo: 'cella', i: Math.floor(y) * T.W + Math.floor(x), malga, luogo };
    }

    /* ---------------------------------------------------------------- */
    draw() {
      const T = this.T, ctx = this.ctx, liv = this.livello;
      const ev = this.eventi ? this.eventi.versione : 0;
      const chiavi = [
        String(T.version),
        T.presVersion + ':' + this.Co.version,
        T.presVersion + ':' + this.Co.version + ':' + ev
      ];
      // un foglio nascosto non si ridisegna: la sua chiave resta vecchia e
      // lo si ridisegna quando torna visibile
      // al massimo un foglio per fotogramma: il lavoro si spezza e il thread
      // resta libero per slider e motori tra un foglio e l'altro
      const mis = this.misura || ((n, fn) => fn());
      let cambiato = liv !== this._livelloMostrato;
      if (chiavi[0] !== this.chiavi[0]) { mis('foglio 1', () => this._disegnaTerritorio()); this.chiavi[0] = chiavi[0]; cambiato = true; }
      else if (liv >= 2 && chiavi[1] !== this.chiavi[1]) {
        const gk = T.version + ':' + T.presVersion;
        if (gk !== this.geomKey) { mis('geometrie', () => this._geometrie()); this.geomKey = gk; }
        mis('foglio 2', () => this._disegnaPresenze()); this.chiavi[1] = chiavi[1]; cambiato = true;
      }
      else if (liv >= 3 && chiavi[2] !== this.chiavi[2]) { mis('foglio 3', () => this._disegnaConflitti()); this.chiavi[2] = chiavi[2]; cambiato = true; }
      if (!cambiato) return;
      this._livelloMostrato = liv;

      // composizione dei fogli del livello attivo, nell'ordine
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      // al livello 3 il foglio 2 si attenua, così emergono i segni del foglio 3 (8e)
      for (let i = 0; i < liv; i++) {
        ctx.globalAlpha = liv === 3 && i === 1 ? ALFA_FOGLIO2_LIVELLO3 : 1;
        ctx.drawImage(this.fogli[i], 0, 0);
      }
      ctx.globalAlpha = 1;
    }

    /* trasformazioni: coordinate di mappa (celle) o di schermo (px CSS) */
    _mappa(g) { const d = this.dpr, k = this.k; g.setTransform(d * k, 0, 0, d * k, d * this.ox, d * this.oy); }
    _schermo(g) { const d = this.dpr; g.setTransform(d, 0, 0, d, 0, 0); }

    /* un foglio pulito, con il clip alla tavola (da chiudere con g.restore()) */
    _apri(foglio) {
      const g = foglio.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, foglio.width, foglio.height);
      g.lineCap = 'round'; g.lineJoin = 'round';
      this._schermo(g);
      g.save();
      g.beginPath(); g.rect(this.ox, this.oy, this.T.W * this.k, this.T.H * this.k); g.clip();
      return g;
    }

    /* isoipse del foglio 1 */
    _suolo(g, colIso) {
      this._mappa(g);
      g.strokeStyle = colIso; g.lineWidth = this._mm(TERRA.isoipse[1]);
      g.globalAlpha = TERRA.isoipse[2]; g.stroke(this.isoipse); g.globalAlpha = 1;
    }

    /* spessore in mm del foglio di riferimento → celle (mai sotto mezzo pixel) */
    _mm(v) { return Math.max(v * this.mm, 0.5 / this.k); }

    /* un insieme di tracciati riempiti su un foglio di lavoro, poi posati con
       opacità a: come il compositore (sovrapposizioni dello stesso strato non si sommano) */
    _posa(g, paths, colore, a, maschera) {
      const w = this.lavoro.getContext('2d');
      w.setTransform(1, 0, 0, 1, 0, 0); w.clearRect(0, 0, this.lavoro.width, this.lavoro.height);
      this._mappa(w);
      w.fillStyle = colore;
      paths.forEach((p) => w.fill(p, 'evenodd'));
      if (maschera) { w.globalCompositeOperation = 'destination-in'; w.fill(maschera); w.globalCompositeOperation = 'source-over'; }
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = a; g.drawImage(this.lavoro, 0, 0);
      g.restore();
    }

    /* aree di base (dati OSM): si ridisegnano solo quando cambia la scala */
    _disegnaFondo() {
      const key = this.k + ':' + this.dpr + ':' + this.ox + ':' + this.oy;
      if (key === this.fondoKey) return;
      this.fondoKey = key;
      const g = this._apri(this.fondo);
      g.fillStyle = TERRA.foglio; g.fillRect(0, 0, this.cw, this.ch);
      TERRA.aree.forEach(([key, col, a]) => this._posa(g, this.areeVet[key], col, a));
      g.restore();
    }

    /* foglio 1 — territorio */
    _disegnaTerritorio() {
      const T = this.T, q = this.u / this.k;   // un'unità u in celle
      this._disegnaFondo();
      const g = this._apri(this.fogli[0]);
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.fondo, 0, 0); this._schermo(g);
      this._cambiamenti(g);
      this._suolo(g, TERRA.isoipse[0]);
      this._viabilita(g, q);
      this._malghe(g, q);
      this._luoghi(g, q);
      g.restore();
    }

    /* ciò che gli slider cambiano sopra le aree di base:
       - pascolo dentro le praterie: colore pieno del pascolo, solo dentro i
         poligoni reali di prateria (il contorno delle celle è ammorbidito);
       - margini di bosco resi pascolo: celle ammorbidite, colore del pascolo;
       - case sparse: celle singole di abitato (quadrate, come le celle) */
    _cambiamenti(g) {
      const T = this.T, N = T.N, W = T.W, H = T.H;
      const pasPrat = new Float32Array(N), pasNuovo = new Float32Array(N), case_ = new Path2D();
      const n = [0, 0, 0];
      for (let i = 0; i < N; i++) {
        const c = T.cls[i], b = T.base[i];
        if (T.pascolo[i] && b === K.PRATERIA) { pasPrat[i] = 1; n[0]++; }
        else if (T.pascolo[i]) { pasNuovo[i] = 1; n[1]++; }
        else if (c === K.ABITATO && b !== K.ABITATO) { case_.rect(i % W, (i / W) | 0, 1, 1); n[2]++; }
      }
      if (n[0]) this._posa(g, this.areeVet.prateria, this.pieno.pascolo, 1, aree(pasPrat, W, H, 0.5).fill);
      if (n[1]) this._posa(g, [aree(pasNuovo, W, H, 0.5).fill], this.pieno.pascolo, 1);
      // la cella di abitato da sola sparirebbe sul pascolo: un filo del grigio delle strade
      if (n[2]) {
        this._mappa(g); g.fillStyle = this.pieno.abitato; g.fill(case_);
        g.strokeStyle = TERRA.locali[0]; g.lineWidth = this._mm(0.15); g.stroke(case_);
      }
    }

    /* foglio 2 — presenze: aree delle specie, aree di conflitto, corridoi */
    _disegnaPresenze() {
      const u = this.u, dpr = this.dpr, q = u / this.k;
      const g = this._apri(this.fogli[1]);
      this._mappa(g);

      // presenza di Canis lupus: area piena con contorno
      g.fillStyle = SPECIE.lupo.fill; g.fill(this.gLupo.fill);
      g.strokeStyle = SPECIE.lupo.bordo; g.lineWidth = 1.4 * q; g.stroke(this.gLupo.line);
      // presenza di Homo sapiens: occupazione (pascoli compresi), poi più scuro dove si abita
      g.fillStyle = SPECIE.umano.fill; g.fill(this.gUmano.fill);
      g.strokeStyle = SPECIE.umano.bordo; g.lineWidth = 0.8 * q; g.stroke(this.gUmano.line);
      g.fillStyle = SPECIE.umanoAbitato.fill; g.fill(this.gUmanoAbitato.fill);

      // aree di conflitto: macchia chiara dove il conflitto sta per emergere
      // (senza alone), poi il rosso pieno con una sfumatura stretta attorno
      g.fillStyle = 'rgba(240,120,110,0.35)'; g.fill(this.gAlone.fill);
      // sfumatura stretta attorno al rosso: due bordi larghi e trasparenti
      // (al posto di shadowBlur, che su tutta la tela costava centinaia di ms)
      g.strokeStyle = 'rgba(238,71,71,0.18)'; g.lineWidth = 7 * q; g.stroke(this.gConflitto.line);
      g.strokeStyle = 'rgba(238,71,71,0.28)'; g.lineWidth = 3.5 * q; g.stroke(this.gConflitto.line);
      g.fillStyle = PAL.rosso; g.fill(this.gConflitto.fill);
      g.strokeStyle = 'rgba(214,52,52,0.7)'; g.lineWidth = 1 * q; g.stroke(this.gConflitto.line);

      this._corridoi(g, q);
      g.restore();
    }

    /* foglio 3 — conflitti: quadrati e croci degli eventi della seduta */
    _disegnaConflitti() {
      const g = this._apri(this.fogli[2]);
      this._mappa(g);
      this._segniCorridoi(g, this.u / this.k);
      this._marcatori(g, this.u / this.k);
      g.restore();
    }

    _linea(p, path) {
      path.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) path.lineTo(p[i], p[i + 1]);
    }

    /* strade come nel compositore: locali (rango 2 e 3) sottili, principali
       (rango 1) più spesse; una strada locale chiusa da ABITARE non si disegna */
    _viabilita(g, q) {
      const T = this.T;
      this._mappa(g);
      const locali = new Path2D(), principali = new Path2D();
      T.strade.forEach((s) => {
        if (!s.aperta) return;
        if (s.r === 1) this._linea(s.p, principali);
        else this._linea(s.p, locali);
      });
      const [cl, wl] = TERRA.locali, [cp, wp] = TERRA.principali;
      g.strokeStyle = cl; g.lineWidth = this._mm(wl); g.stroke(locali);
      g.strokeStyle = cp; g.lineWidth = this._mm(wp); g.stroke(principali);
    }

    /* lunghezze progressive di un percorso e punto alla distanza s (in celle) */
    _lungo(pts) {
      const lung = [0];
      for (let i = 1; i < pts.length; i++) lung.push(lung[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const punto = (s) => {
        let i = 1;
        while (i < pts.length - 1 && lung[i] < s) i++;
        const t = (s - lung[i - 1]) / Math.max(1e-6, lung[i] - lung[i - 1]);
        const a = pts[i - 1], b = pts[i];
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])];
      };
      return { lung, punto };
    }

    /* foglio 2 — corridoi come tracce: una fila fitta di punti (uno ogni
       PASSO_CORRIDOIO celle); visibili, ma non devono sembrare strade */
    _corridoi(g, q) {
      const punti = new Path2D(), r = 2.6 * q;
      this.Co.percorsi.forEach((p) => {
        if (!p.disegna) return;
        const { lung, punto } = this._lungo(p.pts);
        const tot = lung[lung.length - 1];
        for (let s = 0.6; s < tot; s += PASSO_CORRIDOIO) {
          const [x, y] = punto(s);
          punti.moveTo(x + r, y); punti.arc(x, y, r, 0, 2 * Math.PI);
        }
      });
      g.fillStyle = PAL.corridoio; g.fill(punti);
    }

    /* foglio 3 — segni fissi: // rosse sui tratti contesi, una coppia ogni
       passo celle, passo = max(4, round(10 − 6 × (attrito − 0,5)/0,5)):
       rade con attrito 0,5, fitte con attrito 1 (8d); ▽ trappole sulle
       celle di pressione più alta (territory.trappole, 8c) */
    _segniCorridoi(g, q) {
      const passo = Math.max(4, Math.round(10 - 6 * (this.T.attrito - 0.5) / 0.5));
      const barre = new Path2D();
      this.Co.percorsi.forEach((p) => {
        if (!p.disegna) return;
        const { lung, punto } = this._lungo(p.pts);
        p.tratti.forEach((t) => {
          if (t.stato !== 'conteso') return;
          const s0 = lung[t.da], s1 = lung[t.a];
          const n = Math.max(1, Math.floor((s1 - s0) / passo));
          for (let m = 0; m < n; m++) {
            const [x, y, ang] = punto(s0 + (s1 - s0) * (m + 0.5) / n);
            // due barre oblique rosse attraverso il corridoio
            const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
            for (const o of [-2.3, 2.3]) {
              const bx = x + dx * o * q, by = y + dy * o * q;
              barre.moveTo(bx - nx * 6 * q - dx * 3 * q, by - ny * 6 * q - dy * 3 * q);
              barre.lineTo(bx + nx * 6 * q + dx * 3 * q, by + ny * 6 * q + dy * 3 * q);
            }
          }
        });
      });
      g.strokeStyle = PAL.rosso; g.lineWidth = 1.9 * q; g.stroke(barre);

      const triangoli = new Path2D(), r = 7 * q;
      (this.T.trappole || []).forEach(({ x, y }) => {
        triangoli.moveTo(x - r, y - r * 0.6); triangoli.lineTo(x + r, y - r * 0.6); triangoli.lineTo(x, y + r * 0.95); triangoli.closePath();
      });
      g.fillStyle = PAL.carta; g.fill(triangoli);
      g.lineJoin = 'round'; g.lineWidth = 2.2 * q; g.stroke(triangoli);
    }

    /* malghe: si disegnano solo se c'è pascolo attorno; senza pascolo non compaiono */
    _malghe(g, q) {
      const T = this.T, attive = new Path2D();
      const r = this._mm(TERRA.malga[1]) / 2;
      T.malghe.forEach((m) => {
        if (T.dPascolo && T.dPascolo[m.idx] <= 1.5) attive.rect(m.x - r, m.y - r, 2 * r, 2 * r);
      });
      this._mappa(g);
      g.fillStyle = TERRA.malga[0]; g.fill(attive);
    }

    /* eventi della seduta sulla tavola: l'ultimo gesto in evidenza, i due
       precedenti attenuati (prima i vecchi, sotto); i più vecchi non si disegnano */
    _marcatori(g, q) {
      if (!this.eventi) return;
      const E = this.eventi, r = 7 * q;
      const strati = [{ eta: (m) => m < E.momento, alfa: ALFA_EVENTI_PRECEDENTI }, { eta: (m) => m === E.momento, alfa: 1 }];
      strati.forEach(({ eta, alfa }) => {
        const quadrati = new Path2D(), croci = new Path2D();
        E.visibili().forEach((e) => {
          if (!eta(e.momento)) return;
          if (e.icona === 'bestiame') quadrati.rect(e.x - r, e.y - r, 2 * r, 2 * r);
          else if (e.icona === 'ucciso') SEGNI.croce(croci, e.x, e.y, q * 0.8);
        });
        g.globalAlpha = alfa;
        g.fillStyle = PAL.carta; g.fill(quadrati);
        g.strokeStyle = PAL.rosso; g.lineWidth = 2.6 * q; g.stroke(quadrati); g.stroke(croci);
      });
      g.globalAlpha = 1;
    }

    _luoghi(g, q) {
      // solo i centri abitati (town, village), come nel compositore; le frazioni
      // restano nei dati per i nomi degli eventi
      this._mappa(g);
      g.textBaseline = 'middle'; g.textAlign = 'center';
      const sp = 'letterSpacing' in g;
      g.font = `600 ${14 * q}px ${FONT}`;
      if (sp) g.letterSpacing = (1.1 * q) + 'px';
      this.D.luoghi.forEach((l) => {
        if (l.tipo === 'hamlet') return;
        const txt = l.nome.toUpperCase();
        g.lineWidth = 3.5 * q; g.strokeStyle = 'rgba(255,255,255,0.85)';
        g.strokeText(txt, l.x, l.y - 14 * q);
        g.fillStyle = PAL.inchiostro; g.fillText(txt, l.x, l.y - 14 * q);
      });
      if (sp) g.letterSpacing = '0px';
    }
  }

  DN.render = { Renderer, PAL, SEGNI, FONT };

})(window.DN = window.DN || {});
