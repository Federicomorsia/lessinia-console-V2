/* =====================================================================
   TERRITORY — la tavola a matrice della Lessinia e le presenze.
   Base: griglia reale (data/lessinia.js) con la classe di copertura di
   ogni cella (OpenStreetMap). Sopra, il territorio cambia con gli slider:
   - ALLEVARE: quale prateria è pascolo (campo `pascolo`, 0/1 per cella).
     A 50 le praterie entro circa 1 km da una malga; sotto 50 la quota cala
     dalle più lontane (a 0 solo prateria, nessun pascolo); sopra 50 il
     pascolo si allarga alle praterie più lontane e ai margini di bosco
     vicini alle malghe (l'unico caso in cui il bosco arretra). Non c'è
     abbandono in arbusteto: la prateria non pascolata resta prateria;
   - ABITARE: Homo sapiens decide strade e case sparse, non la crescita dei
     paesi (l'abitato reale resta quello dei dati). Sotto 50 le strade locali
     più lontane dai paesi si chiudono; sopra 50 compaiono case sparse lungo
     le strade; le case esistenti restano sempre;
   - presenza del lupo: un campo continuo (bosco, quiete, distanza da paesi
     e strade, richiamo dei pascoli) di cui si mostra la parte più alta;
   - presenza umana: paesi, strade aperte, pascoli attivi;
   - zone di conflitto: dove le due presenze si sovrappongono.
   Gli animali non sono disegnati: si vedono solo le loro presenze.
   ===================================================================== */
(function (DN) {
  'use strict';
  const U = DN.util;

  const K = { VUOTO: 0, BOSCO: 1, PRATERIA: 2, ARBUSTO: 3, ROCCIA: 4, ABITATO: 5 };
  const NOMI = ['senza dato', 'bosco', 'prateria', 'arbusteto', 'roccia', 'paesi e contrade'];
  const CHIAVI = ['vuoto', 'bosco', 'prateria', 'arbusto', 'roccia', 'abitato'];
  // idoneità per il lupo per classe: bosco e arbusteto offrono rifugio
  const IDONEITA = [0.55, 1.0, 0.35, 0.85, 0.4, 0, 0.2];
  // tipi di conflitto

  function boxBlur(src, W, H, r) {
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
    for (let y = 0; y < H; y++) {
      let s = 0, n = 0;
      for (let x = -r; x <= r; x++) if (x >= 0 && x < W) { s += src[y * W + x]; n++; }
      for (let x = 0; x < W; x++) {
        tmp[y * W + x] = s / n;
        const a = x - r, b = x + r + 1;
        if (a >= 0) { s -= src[y * W + a]; n--; }
        if (b < W) { s += src[y * W + b]; n++; }
      }
    }
    for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let y = -r; y <= r; y++) if (y >= 0 && y < H) { s += tmp[y * W + x]; n++; }
      for (let y = 0; y < H; y++) {
        out[y * W + x] = s / n;
        const a = y - r, b = y + r + 1;
        if (a >= 0) { s -= tmp[a * W + x]; n--; }
        if (b < H) { s += tmp[b * W + x]; n++; }
      }
    }
    return out;
  }

  class Territory {
    constructor(cfg, dati) {
      this.cfg = cfg;
      this.dati = dati;
      const m = dati.meta;
      const W = this.W = m.nx, H = this.H = m.ny, N = this.N = W * H;
      this.cellaM = m.cella_m;
      this.base = new Uint8Array(N);
      for (let i = 0; i < N; i++) this.base[i] = dati.classi.charCodeAt(i) - 48;
      this.cls = new Uint8Array(this.base);
      this.cambio = new Float32Array(N).fill(-1e9);   // istante dell'ultimo cambio di classe
      this.noise = U.makeNoise2D(4242);

      // --- strade: celle toccate da ciascun tratto -------------------------
      this.strade = dati.strade.map((s) => ({ r: s.r, p: s.p, celle: this._rasterLinea(s.p), aperta: true }));
      const isAb = (i) => this.base[i] === K.ABITATO;
      const dAbBase = U.distanceField(W, H, isAb, 999);
      // le strade locali più lontane dai paesi sono le prime a chiudersi
      const locali = this.strade.filter((s) => s.r === 3);
      locali.forEach((s) => { s.dist = Math.min.apply(null, s.celle.map((i) => dAbBase[i]).concat([999])); });
      locali.sort((a, b) => a.dist - b.dist).forEach((s, k) => { s.ordine = k; });
      this.localiTot = locali.length;

      // --- malghe ---------------------------------------------------------
      const malgaCella = new Uint8Array(N);
      this.malghe = dati.malghe.map((q) => {
        const i = this._idx(q.x, q.y);
        if (i >= 0) malgaCella[i] = 1;
        return Object.assign({ idx: i }, q);
      }).filter((q) => q.idx >= 0);
      this.dMalga = U.distanceField(W, H, (i) => malgaCella[i] === 1, 999);

      // --- ordine del pascolo: prima le praterie più vicine alle malghe -----
      // (è l'ordine di abbandono di prima, letto al contrario: sotto 50 il
      // pascolo si ritira partendo dalle praterie più lontane)
      const prat = [];
      for (let i = 0; i < N; i++) if (this.base[i] === K.PRATERIA) prat.push(i);
      const nz = (i) => U.fbm(this.noise, (i % W) * 0.15, ((i / W) | 0) * 0.15, 3);
      prat.sort((a, b) => (this.dMalga[a] + 6 * nz(a)) - (this.dMalga[b] + 6 * nz(b)));
      this.rankPascolo = new Float32Array(N).fill(Infinity);
      prat.forEach((i, k) => { this.rankPascolo[i] = k; });
      this.prateriaTot = prat.length;
      // pascolo con allevare = 50: le praterie entro PASCOLO_RAGGIO_CELLE da una malga
      this.pascolo50 = prat.filter((i) => this.dMalga[i] <= cfg.TERRITORIO.PASCOLO_RAGGIO_CELLE).length;

      // --- ordine di espansione del pascolo: attorno alle malghe ------------
      const esp = [];
      for (let i = 0; i < N; i++) {
        const c = this.base[i];
        if ((c === K.ARBUSTO || c === K.VUOTO || c === K.BOSCO) && this.dMalga[i] < 16) {
          esp.push({ i, s: this.dMalga[i] + (c === K.BOSCO ? 5 : 0) + 4 * nz(i) });
        }
      }
      esp.sort((a, b) => a.s - b.s);
      this.rankEspansione = new Float32Array(N).fill(Infinity);
      esp.forEach((o, k) => { this.rankEspansione[o.i] = k; });
      this.espMax = Math.min(esp.length, Math.round(this.prateriaTot * cfg.TERRITORIO.ESPANSIONE_PASCOLO_MAX));

      // --- case sparse: celle singole lungo le strade, lontane dai paesi -----
      // Compaiono sopra 50, quando tutte le strade sono aperte: l'elenco è fisso.
      // Candidate: non bosco, non abitato, entro CASE_DIST_STRADA da una strada,
      // almeno CASE_DIST_ABITATO da qualunque abitato. Ordine fisso (rumore con
      // seme), almeno CASE_DIST_TRA celle tra una casa nuova e l'altra.
      const CT = cfg.TERRITORIO;
      const suStrada = new Uint8Array(N);
      this.strade.forEach((s) => s.celle.forEach((i) => { suStrada[i] = 1; }));
      const dStr = U.distanceField(W, H, (i) => suStrada[i] === 1, 999);
      const cand = [];
      for (let i = 0; i < N; i++) {
        const c = this.base[i];
        if (c === K.BOSCO || c === K.ABITATO) continue;
        if (dStr[i] > CT.CASE_DIST_STRADA || dAbBase[i] < CT.CASE_DIST_ABITATO) continue;
        cand.push({ i, s: U.hash2(i % W, (i / W) | 0, 17) });
      }
      cand.sort((a, b) => a.s - b.s);
      this.caseOrdine = [];
      for (const o of cand) {
        if (this.caseOrdine.length >= CT.CASE_SPARSE_MAX) break;
        const x = o.i % W, y = (o.i / W) | 0;
        if (this.caseOrdine.some((j) => Math.hypot((j % W) - x, ((j / W) | 0) - y) < CT.CASE_DIST_TRA)) continue;
        this.caseOrdine.push(o.i);
      }

      // --- mete per i corridoi: punti sul bordo della mappa --------------------
      this.meteBordo = [];
      const pushBordo = (x, y) => { const i = y * W + x; if (this.base[i] !== K.ABITATO) this.meteBordo.push({ x: x + 0.5, y: y + 0.5, idx: i, bordo: true }); };
      for (let x = 6; x < W - 6; x += 16) { pushBordo(x, 0); pushBordo(x, H - 1); }
      for (let y = 8; y < H - 8; y += 16) { pushBordo(0, y); pushBordo(W - 1, y); }

      // --- campi che cambiano ----------------------------------------------
      this.pascolo = new Uint8Array(N);         // 1 = prateria usata come pascolo
      this.stradaRango = new Uint8Array(N);
      this.presenza = new Float32Array(N);      // presenza del lupo 0..1 (morbida)
      this.maskLupo = new Uint8Array(N);
      this.zonaLupo = new Float32Array(N);      // presenza allargata (raggio d'azione)
      this.umano = new Float32Array(N);         // presenza umana 0..1 (pascoli compresi)
      this.umanoAbitato = new Float32Array(N);  // presenza umana senza i pascoli
      this.conflittoSintesi = new Float32Array(N);  // contatto modulato dall'attrito: aree rosse del livello 3
      this.attrito = 0.5;
      this.predazione = new Float32Array(N);        // □ (livello 3): solo sulle celle di pascolo
      this.sommaPredazione = 0;
      this.pressione = new Float32Array(N);         // ▽ (livello 3): dove si colloca una trappola
      this.trappole = [];                           // ▽ segni fissi: [{ i, x, y }]
      this.recinti = [];                            // recinti, segni fissi: [{ i, x, y }]
      this.counts = { pascolo: -1, espansione: -1, case: -1, locali: -1 };
      this.version = 0;
      this.presVersion = 0;
      this.t = 0;
      this.stats = {};
    }

    _idx(x, y) {
      const i = Math.floor(x), j = Math.floor(y);
      return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : j * this.W + i;
    }

    _rasterLinea(p) {
      const set = new Set();
      for (let k = 0; k < p.length - 2; k += 2) {
        const x0 = p[k], y0 = p[k + 1], x1 = p[k + 2], y1 = p[k + 3];
        const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.3));
        for (let s = 0; s <= n; s++) {
          const i = this._idx(x0 + (x1 - x0) * s / n, y0 + (y1 - y0) * s / n);
          if (i >= 0) set.add(i);
        }
      }
      return Array.from(set);
    }

    /* ----------------------------------------------------------------
       Aggiornamento per tick
       ---------------------------------------------------------------- */
    update(stato, v, dt) {
      const C = this.cfg.TERRITORIO;
      this.t += dt;
      const a = v.allevare, c = v.abitare;
      const P50 = this.pascolo50, sopraA = Math.max(0, a - 50) / 50, sopraC = Math.max(0, c - 50) / 50;
      const target = {
        // praterie pascolate: 0 → P50 fino a 50, poi fino a tutte le praterie a 100
        pascolo: a <= 50 ? P50 * a / 50 : P50 + (this.prateriaTot - P50) * sopraA,
        // margini di bosco vicini alle malghe resi pascolo, insieme alle praterie lontane
        espansione: this.espMax * sopraA,
        case: this.caseOrdine.length * sopraC,
        // strade locali aperte: 40% + 60% · abitare / 50, tutte da 50 in su
        locali: this.localiTot * (C.STRADE_LOCALI_MIN + (1 - C.STRADE_LOCALI_MIN) * Math.min(1, c / 50))
      };
      const maxes = { pascolo: this.prateriaTot, espansione: this.espMax, case: this.caseOrdine.length, locali: this.localiTot };
      let changed = false;
      this.fermo = true;   // tutte le trasformazioni del suolo sono arrivate
      for (const k in target) {
        if (this.counts[k] < 0) { this.counts[k] = target[k]; changed = true; continue; }
        const step = Math.max(0.5, maxes[k] * C.VELOCITA_TRANSIZIONE);
        const d = target[k] - this.counts[k];
        const nv = Math.abs(d) <= step ? target[k] : this.counts[k] + Math.sign(d) * step;
        if (nv !== target[k]) this.fermo = false;
        if (Math.floor(nv) !== Math.floor(this.counts[k])) changed = true;
        this.counts[k] = nv;
      }
      if (changed) this._ricostruisci();
      // le presenze si ricalcolano solo quando cambia qualcosa che le muove
      const q = (x) => Math.round(x * 4);
      const pk = this.version + '|' + q(stato.elementi.branchi) + '|' + q(stato.elementi.incontri) + '|' + q(stato.elementi.cani) + '|' +
        ['confinare', 'nutrirsi', 'presidiare', 'monitorare', 'riprodursi'].map((k) => q(v[k])).join(',');
      if (pk !== this._presKey) {
        this._presKey = pk;
        this._presenze(stato, v);
        this.presVersion++;
      }
    }

    _ricostruisci() {
      const N = this.N, W = this.W, H = this.H, cls = this.cls, base = this.base;
      const cPas = Math.floor(this.counts.pascolo), cEsp = Math.floor(this.counts.espansione);
      const cCase = Math.floor(this.counts.case), cLoc = Math.floor(this.counts.locali);
      const pas = this.pascolo;
      const casa = new Uint8Array(N);
      for (let k = 0; k < cCase; k++) casa[this.caseOrdine[k]] = 1;
      for (let i = 0; i < N; i++) {
        let k = base[i], p = 0;
        if (k === K.PRATERIA && this.rankPascolo[i] < cPas) p = 1;            // prateria pascolata
        if (this.rankEspansione[i] < cEsp) { k = K.PRATERIA; p = 1; }          // margine reso pascolo
        if (casa[i]) { k = K.ABITATO; p = 0; }                                 // casa sparsa
        if (k !== cls[i] || p !== pas[i]) { cls[i] = k; pas[i] = p; this.cambio[i] = this.t; }
      }
      const sr = this.stradaRango;
      sr.fill(0);
      this.strade.forEach((s) => {
        s.aperta = s.r < 3 || s.ordine < cLoc;
        if (s.aperta) s.celle.forEach((i) => { if (!sr[i] || s.r < sr[i]) sr[i] = s.r; });
      });
      this.dAb = U.distanceField(W, H, (i) => cls[i] === K.ABITATO, 60);
      this.dStrada = U.distanceField(W, H, (i) => sr[i] > 0 && sr[i] <= 2, 60);
      this.dStradaTutte = U.distanceField(W, H, (i) => sr[i] > 0, 60);
      this.dPascolo = U.distanceField(W, H, (i) => pas[i] === 1, 60);
      const suit = new Float32Array(N);
      for (let i = 0; i < N; i++) suit[i] = IDONEITA[cls[i]];
      this.idoneita = boxBlur(suit, W, H, 2);
      this.version++;
    }

    /* presenza umana, presenza del lupo, conflitti */
    _presenze(stato, v) {
      const C = this.cfg.TERRITORIO, W = this.W, H = this.H, N = this.N, cls = this.cls;
      const avv = v.confinare / 100, pr = v.nutrirsi / 100, prot = v.presidiare / 100;
      const fb = v.riprodursi / 100;

      // presenza umana (prima: respinge il lupo), due campi sfumati di una cella:
      // - umanoAbitato: paesi e case sparse 1; strade aperte 0,55 / 0,45 / 0,35
      //   (principali, secondarie, locali); malghe attive 0,6
      // - umano: come sopra, più i pascoli a 0,6
      const ab = new Float32Array(N), um = new Float32Array(N), sr = this.stradaRango;
      for (let i = 0; i < N; i++) {
        let u = 0;
        if (cls[i] === K.ABITATO) u = 1;
        if (sr[i]) u = Math.max(u, sr[i] === 1 ? 0.55 : sr[i] === 2 ? 0.45 : 0.35);
        ab[i] = u;
      }
      this.malghe.forEach((m) => { if (this.dPascolo[m.idx] <= 1.5) ab[m.idx] = Math.max(ab[m.idx], 0.6); });
      for (let i = 0; i < N; i++) um[i] = this.pascolo[i] ? Math.max(ab[i], 0.6) : ab[i];
      this.umanoAbitato = boxBlur(ab, W, H, 1);
      this.umano = boxBlur(um, W, H, 1);
      const Um = this.umano;

      // gli slider di Canis lupus restano quasi sempre tra 35 e 65 (pesi della
      // matrice ≤ 0,4): per la posizione sulla mappa lo scarto da 50 è raddoppiato.
      // Le formule dei conflitti usano i valori veri.
      const amp = (x) => U.clamp(0.5 + C.AMPLIFICA_LUPO * (x - 0.5), 0, 1);
      const aC = amp(avv), aN = amp(pr);
      const Ra = C.EVITA_PAESI_CELLE * (1 - 0.75 * aC) + 0.6;
      const Rr = C.EVITA_STRADE_CELLE * (1 - 0.6 * aC) + 0.4;
      // l'occupazione umana (pascoli compresi) respinge: meno se CONFINARE è alto
      const spinta = C.SPINTA_UMANA * (1 - 0.6 * aC);
      // il richiamo dei pascoli: forte se NUTRIRSI è alto e le greggi sono scoperte;
      // la custodia lo attenua ma non lo rende negativo. [Rifinitura 14/12/2026]
      // tolto il termine −0,25 × prot: PRESIDIARE agisce già su NUTRIRSI dalla
      // matrice W, e qui lo si contava due volte rendendo i pascoli zone evitate.
      // [16/12/2026] (1 − 0,8 × prot) → (0,7 − 0,2 × prot): uguale a PRESIDIARE 50
      // (0,6), la custodia attenua meno il richiamo e il conflitto non crolla a 100
      const richiamo = C.RICHIAMO_PASCOLI * aN * (0.7 - 0.2 * prot);
      // RIPRODURSI basso: presenza frammentata (rumore fisso: la mappa non si muove da sola)
      const frag = (1 - fb) * 0.5;
      const campo = new Float32Array(N);
      const vals = [];
      for (let i = 0; i < N; i++) {
        const k = cls[i];
        if (k === K.ABITATO) { campo[i] = -1; continue; }
        const x = i % W, y = (i / W) | 0;
        let f = this.idoneita[i]
          * (1 - Math.exp(-this.dAb[i] / Ra))
          * (1 - 0.55 * Math.exp(-this.dStrada[i] / Rr))
          * (1 - spinta * Um[i]);
        f += richiamo * Math.exp(-this.dPascolo[i] / 2.5);
        if (frag > 0) f += frag * (this.noise(x * 0.32, y * 0.32) - 0.5) * 2;
        campo[i] = f;
        vals.push(f);
      }
      // l'area mostrata dipende dall'elemento Branchi (stato.elementi.branchi),
      // misurata sul territorio non occupato da Homo sapiens: con più pascoli,
      // case e strade lo spazio dei lupi si stringe (a 50/50 resta la quota di Branchi)
      let libere = 0;
      for (let i = 0; i < N; i++) if (Um[i] <= 0.3) libere++;
      const frac = (C.PRESENZA_AREA_MIN + (C.PRESENZA_AREA_MAX - C.PRESENZA_AREA_MIN) * stato.elementi.branchi / 100)
        * (libere / N) / C.LIBERO_RIFERIMENTO * N / vals.length;
      vals.sort((a, b) => a - b);
      const thr = vals[Math.max(0, Math.min(vals.length - 1, Math.floor(vals.length * (1 - frac))))];
      this.soglia = thr;
      this.campo = campo;
      const P = this.presenza, M = this.maskLupo;
      for (let i = 0; i < N; i++) {
        P[i] = campo[i] < 0 ? 0 : U.smoothstep(thr - 0.06, thr + 0.12, campo[i]);
        M[i] = campo[i] >= thr ? 1 : 0;
      }
      this.zonaLupo = boxBlur(P, W, H, 1);

      // conflitto di sintesi (livello 3): contatto, modulato dall'attrito
      // - contatto, per cella: √(presenza del lupo × max(umanoAbitato, 0,7 se pascolo))
      // - attrito, uno per la tavola: Incontri lo alza, Cani da guardiania lo abbassa.
      //   [Rifinitura 14/12/2026] peso dei cani 0,4 → 0,2: PRESIDIARE abbassa già
      //   NUTRIRSI dalla matrice, qui entrava una seconda volta
      // - [Rifinitura 14/12/2026] prima contatto × attrito × 1,3: l'attrito poteva
      //   azzerare il contatto e la soglia netta faceva da interruttore. Ora
      //   contatto × (0,6 + 0,4 × attrito) × 0,8125: l'attrito cambia l'intensità
      //   ma non cancella il contatto (il conflitto comprende impatti percepiti e
      //   disaccordi tra umani, che la custodia non annulla). 0,8125 tiene uguale
      //   il valore con tutti gli slider a 50 (attrito 0,5: 0,8 × 0,8125 = 0,5 × 1,3)
      // - [16/12/2026] (0,6 + 0,4 × attrito) × 0,8125 → (0,3 + 0,7 × attrito): stesso
      //   valore ad attrito 0,5 (0,65), ma l'attrito pesa di più, così Incontri,
      //   Cani e Uccisioni spostano davvero il rosso; il minimo (0,25) lo tiene acceso
      // [Calibrazione MONITORARE C1, 16/12/2026] + 0,4 × ucc: gli abbattimenti
      // (elemento Uccisioni) alzano l'attrito
      const inc = (stato.elementi.incontri - 50) / 50, cani = (stato.elementi.cani - 50) / 50;
      const ucc = (stato.elementi.uccisioni - 50) / 50;
      const attrito = this.attrito = U.clamp(0.5 + 0.5 * inc - 0.2 * cani + 0.4 * ucc, 0.25, 1);   // minimo 0,1 → 0,25 (16/12/2026)
      const Ab = this.umanoAbitato, CS = this.conflittoSintesi;
      let sintesiCelle = 0;
      for (let i = 0; i < N; i++) {
        const umano = Math.max(Ab[i], this.pascolo[i] ? 0.7 : 0);
        CS[i] = Math.min(1, Math.sqrt(P[i] * umano) * (0.3 + 0.7 * attrito));
        if (CS[i] > SOGLIA_SINTESI) sintesiCelle++;   // 0,3 → 0,33 (calibrazione MONITORARE C2, 16/12/2026)
      }
      // la stessa sfumatura che la tavola disegna: rosso pieno oltre SOGLIA_SINTESI.
      // La leggono il foglio 3 (aree rosse) e gli eventi (luoghi di □ e ×)
      this.conflittoMorbido = boxBlur(CS, W, H, 1);
      this._conflittoMinimo(P, Ab);

      this._livello3(stato, v);

      let lupoCelle = 0, umanoCelle = 0;
      for (let i = 0; i < N; i++) { lupoCelle += M[i]; if (Um[i] > 0.3) umanoCelle++; }
      this.stats = {
        presenzaLupo: 100 * lupoCelle / N, presenzaUmana: 100 * umanoCelle / N,
        attrito, conflittoSintesi: sintesiCelle, conflittoPercepito: this.conflittoPercepito ? 'sì (soglia minima)' : 'no',
        pascolo: Math.floor(this.counts.pascolo) + '/' + this.prateriaTot, pascoloNuovo: Math.floor(this.counts.espansione),
        caseSparse: Math.floor(this.counts.case), stradeLocali: Math.floor(this.counts.locali) + '/' + this.localiTot
      };
    }

    /* -------------------------------------------------------------------
       Soglia minima del conflitto [decisione del 14/12/2026]: un conflitto
       c'è sempre, anche quando le due presenze non si sovrappongono (per
       esempio con PRESIDIARE al massimo). Il conflitto comprende impatti
       percepiti, non solo il contatto (CLAUDE.md §3.3, IUCN F37).
       Se le celle rosse sono meno di CONFLITTO_MIN_CELLE, si aggiunge un
       conflitto percepito: vicinanza di Canis lupus (presenza allargata di
       PERCEPITO_RAGGIO celle) × presenza umana, √ come il contatto,
       riscalato perché esattamente CONFLITTO_MIN_CELLE celle arrivino al
       rosso pieno. Si somma come massimo: dove il conflitto c'è già non
       cambia. Sopra il minimo non fa niente (con tutto a 50 non interviene).
       ------------------------------------------------------------------- */
    _conflittoMinimo(P, Ab) {
      const C = this.cfg.TERRITORIO, N = this.N, W = this.W, H = this.H;
      const S = SOGLIA_SINTESI, min = C.CONFLITTO_MIN_CELLE || 0, M = this.conflittoMorbido;
      let rosse = 0;
      for (let i = 0; i < N; i++) if (M[i] >= S) rosse++;
      this.conflittoPercepito = false;
      if (!min || rosse >= min) return;
      const Pv = boxBlur(P, W, H, C.PERCEPITO_RAGGIO || 3);
      const perc = new Float32Array(N);
      for (let i = 0; i < N; i++) perc[i] = Math.sqrt(Pv[i] * Math.max(Ab[i], this.pascolo[i] ? 0.7 : 0));
      const pm = boxBlur(perc, W, H, 1);
      const ord = Array.from(pm).sort((a, b) => b - a);
      const t = ord[Math.min(min, N) - 1];
      if (!(t > 0)) return;                       // nessuna vicinanza sulla tavola
      const f = S * 1.001 / t;
      for (let i = 0; i < N; i++) M[i] = Math.max(M[i], Math.min(1, pm[i] * f));
      this.conflittoPercepito = true;
    }

    /* -------------------------------------------------------------------
       Livello 3: di che tipo è il conflitto
       - predazione (□), solo su pascolo:
           √(presenza lupo × 0,7) × NUTRIRSI/100 × max(0, 1,2 − Cani/100)
       - vicinanza a paesi o pascoli: max(e^(−d paese/3), e^(−d pascolo/2))
       - pressione (▽) = zonaLupo × vicinanza
       - trappole (▽): round(max(0, MONITORARE − 50)/50 × 10) segni fissi
         sulle celle di pressione più alta, ad almeno 5 celle l'una
         dall'altra; scelte per classifica, non a caso, così non saltano
         mentre lo slider si muove
       - recinti: round(max(0, PRESIDIARE − 50)/50 × 10) segni fissi sulle
         celle di pascolo con predazione potenziale più alta,
         √(presenza del lupo × 0,7), cioè la predazione senza i fattori
         NUTRIRSI e Cani: dove la custodia serve, non dove già funziona.
         Ad almeno 5 celle l'uno dall'altro, scelti per classifica come
         le trappole. [Calibrazione PRESIDIARE C3, 16/12/2026]
       ------------------------------------------------------------------- */
    vicinanza(i) { return Math.max(Math.exp(-this.dAb[i] / 3), Math.exp(-this.dPascolo[i] / 2)); }

    _livello3(stato, v) {
      const N = this.N, W = this.W, P = this.presenza, Z = this.zonaLupo;
      const nutr = v.nutrirsi / 100, cani = Math.max(0, 1.2 - stato.elementi.cani / 100);
      const Pr = this.predazione, Ps = this.pressione;
      let somma = 0;
      const cand = [];
      for (let i = 0; i < N; i++) {
        Pr[i] = this.pascolo[i] ? Math.sqrt(P[i] * 0.7) * nutr * cani : 0;
        somma += Pr[i];
        Ps[i] = Z[i] * this.vicinanza(i);
        if (Ps[i] > 0.01) cand.push(i);
      }
      this.sommaPredazione = somma;

      const n = Math.round(Math.max(0, v.monitorare - 50) / 50 * 10);
      const trappole = [];
      if (n > 0) {
        cand.sort((a, b) => Ps[b] - Ps[a] || a - b);
        for (const i of cand) {
          const x = (i % W) + 0.5, y = ((i / W) | 0) + 0.5;
          if (trappole.some((t) => Math.hypot(t.x - x, t.y - y) < 5)) continue;
          trappole.push({ i, x, y });
          if (trappole.length >= n) break;
        }
      }
      this.trappole = trappole;

      const nR = Math.round(Math.max(0, v.presidiare - 50) / 50 * 10);
      const recinti = [];
      if (nR > 0) {
        const pot = [];
        for (let i = 0; i < N; i++) {
          if (!this.pascolo[i]) continue;
          const p = Math.sqrt(P[i] * 0.7);
          if (p > 0.01) pot.push([i, p]);
        }
        pot.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
        for (const [i] of pot) {
          const x = (i % W) + 0.5, y = ((i / W) | 0) + 0.5;
          if (recinti.some((t) => Math.hypot(t.x - x, t.y - y) < 5)) continue;
          recinti.push({ i, x, y });
          if (recinti.length >= nR) break;
        }
      }
      this.recinti = recinti;
    }

    /* aree di presenza del lupo come gruppi connessi (per i corridoi) */
    gruppi(minCelle) {
      const W = this.W, H = this.H, N = this.N, M = this.maskLupo;
      const id = new Int16Array(N).fill(-1);
      const out = [];
      const stack = [];
      for (let s = 0; s < N; s++) {
        if (!M[s] || id[s] >= 0) continue;
        const g = out.length, celle = [];
        id[s] = g; stack.push(s);
        while (stack.length) {
          const c = stack.pop(); celle.push(c);
          const x = c % W, y = (c / W) | 0;
          if (x > 0 && M[c - 1] && id[c - 1] < 0) { id[c - 1] = g; stack.push(c - 1); }
          if (x < W - 1 && M[c + 1] && id[c + 1] < 0) { id[c + 1] = g; stack.push(c + 1); }
          if (y > 0 && M[c - W] && id[c - W] < 0) { id[c - W] = g; stack.push(c - W); }
          if (y < H - 1 && M[c + W] && id[c + W] < 0) { id[c + W] = g; stack.push(c + W); }
        }
        let sx = 0, sy = 0;
        celle.forEach((c) => { sx += c % W; sy += (c / W) | 0; });
        out.push({ id: g, celle, n: celle.length, x: sx / celle.length + 0.5, y: sy / celle.length + 0.5 });
      }
      const grandi = out.filter((g) => g.n >= (minCelle || 8)).sort((a, b) => b.n - a.n);
      // il centro del gruppo deve cadere dentro il gruppo: si usa la cella più vicina al baricentro
      grandi.forEach((g) => {
        let best = g.celle[0], bd = Infinity;
        g.celle.forEach((c) => { const d = Math.hypot((c % W) + 0.5 - g.x, ((c / W) | 0) + 0.5 - g.y); if (d < bd) { bd = d; best = c; } });
        g.idx = best; g.x = (best % W) + 0.5; g.y = ((best / W) | 0) + 0.5;
      });
      return { gruppi: grandi, id };
    }

    descriviCella(i) {
      const k = this.cls[i];
      const nomeBase = NOMI[k];
      let uso = nomeBase;
      if (k === K.PRATERIA && this.base[i] !== K.PRATERIA) uso = 'pascolo nuovo';
      else if (k === K.PRATERIA && this.pascolo[i]) uso = 'pascolo';
      else if (k === K.ABITATO && this.base[i] !== K.ABITATO) uso = 'case sparse';
      return { uso, lupo: this.presenza[i], umano: this.umano[i], conflitto: this.conflittoMorbido[i], pascolo: this.pascolo[i] === 1, strada: this.stradaRango[i] };
    }
  }

  const SOGLIA_SINTESI = 0.3;   // conflitto di sintesi oltre cui l'area è rosso pieno [16/12/2026: provata 0,33, tornata 0,3 con la nuova formula di CS]

  DN.territory = { Territory, K, NOMI, CHIAVI, SOGLIA_SINTESI };

})(window.DN = window.DN || {});
