/* =====================================================================
   RENDER — la tavola (Canvas 2D).
   Redesign dic 2026 (Figma "Interfaccia nuova"): fondo nero, territorio in
   grigi, nomi in Silvana Text, presenze a tratteggio, conflitti in rosso
   #FF3F3F con i segni della legenda.
   Il foglio 1 è diviso in strati, composti con i fogli 2 e 3 così:
     coperture (solo livello 1) · isoipse (attenuate ai livelli 2 e 3) ·
     strade · [foglio 2] ·
     malghe (livelli 1 e 2) · [foglio 3] · nomi dei paesi.
   Tre fogli sovrapposti, ognuno ridisegnato solo quando cambia ciò che
   contiene, poi composti nell'ordine sulla tavola:
     1. territorio (T.version): come il compositore dell'atlante
        (reference-mappa-nuova.png) — aree piene di bosco, prateria non
        pascolata, roccia, abitato (vettori OSM, in cache: si ridisegnano
        solo al ridimensionamento); sopra, ciò che gli slider cambiano
        (pascolo attorno alle malghe, margini di bosco resi pascolo, case
        sparse); isoipse, strade principali e locali aperte, malghe (■ solo
        se c'è pascolo attorno), nomi dei centri abitati;
     2. presenze (T.presVersion, Co.version): tratteggi con contorno.
        Canis lupus bianco, linee "/"; Homo sapiens grigio, linee "\" su
        tutta l'occupazione umana (pascoli compresi), il doppio più fitto
        dove si abita. Dove le specie si sovrappongono il tratteggio si
        incrocia;
     3. conflitti (anche eventi.versione): aree di conflitto (rosso con
        alone, dal conflitto di sintesi contatto × attrito); corridoi
        (file di punti); segni fissi (// rosse sui tratti contesi, ▽ trappole) ed
        eventi della seduta (□ animale da allevamento ucciso, × Canis lupus ucciso):
        quelli dell'ultimo gesto in evidenza, del precedente attenuati.
   Il livello (1, 2, 3: manopola della console, tasti 1/2/3, seriale
   "livello:n") sceglie fino a quale foglio si vede la tavola; un foglio
   nascosto non si ridisegna, la simulazione continua.

   Vista fissa (lo schermo dell'installazione non si tocca): la tavola
   riempie il riquadro, centrata, senza deformazioni. Il riquadro è più
   largo del 4:3 dell'atlante: si taglia una fascia sopra e sotto (circa
   il 6% dell'altezza); si adatta al ridimensionamento.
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
    carta: '#000000',
    inchiostro: '#FFFFFF',
    rosso: '#FF3F3F',
    corridoio: '#868686'          // come "Corridoio" in legenda
  };
  /* foglio 3 (redesign): macchie rosse sfumate sul nero. Sfumatura fatta con
     bordi larghi e trasparenti (shadowBlur su tutta la tela costa troppo) */
  const ROSSO = {
    emerge: 'rgba(255,63,63,0.22)',                       // conflitto vicino alla soglia
    alone: [[12, 0.10], [7, 0.18], [3.5, 0.30]],          // [spessore in u, opacità], dal più largo
    tratto: { conteso: 2.4, trappola: 2.4, evento: 2.4 }, // spessori dei segni, in u
    puntoCorridoio: 1.9,                                  // raggio dei punti dei corridoi, in u
    // segni fissi ed eventi (//, ▽, □, ×): grandezza e spessore moltiplicati
    // per scalaSegni, con un contorno nero (bordoSegni, in u oltre il tratto)
    // che li stacca da tratteggi e macchie. [16/12/2026: prima 1 e nessun contorno]
    scalaSegni: 1.5,
    bordoSegni: 2.6
  };
  /* foglio 2: aree delle specie, posate con trasparenza sopra il foglio 1.
     Homo sapiens in due passi: un grigio deciso su tutta l'occupazione umana
     (pascoli compresi: il pascolo diventa grigio-giallo, distinto dal beige
     di Canis lupus), poi un secondo grigio dove si abita (paesi, case,
     strade, malghe): sommati danno circa il 50%. */
  /* foglio 2 (redesign): tratteggi. passo = distanza tra le linee, spessore
     e bordo in u; verso +1 = "/", −1 = "\". Colori come in legenda.
     [19/12/2026] passo 7 → 5, righe più fitte (legenda: index.html, #tr-lupo e #tr-umano) */
  const SPECIE = {
    lupo:  { colore: '#FFFFFF', verso: +1, passo: 5, spessore: 1.1, bordo: 1.3 },
    umano: { colore: '#9A9A9A', verso: -1, passo: 5, spessore: 1.1, bordo: 1.1 }
  };
  /* foglio 1: colori, opacità e spessori del compositore dell'atlante
     (Atlante-Lessinia/src/compositore.js), nell'ordine di disegno */
  /* Redesign: grigi su nero, a occhio sul Figma. Le tinte delle coperture
     sono più scure di quelle della legenda del Figma (#9C9C9C, #6C6C6C,
     #3A3A3A), che stese su metà della tavola la renderebbero chiara: la
     legenda (index.html) usa le stesse tinte della mappa. Stesso ordine:
     bosco il più chiaro, poi pascolo, poi prateria.
     [16/12/2026: grigi più distanti tra loro, per distinguere le coperture
     al livello 1 (le coperture non si vedono ai livelli 2 e 3). Erano:
     bosco #474747, prateria #1F1F1F, roccia #2A2A2A, abitato #5E5E5E,
     pascolo #333333; bosco poi #666666, troppo chiaro] */
  /* [19/12/2026, prova] coperture del livello 1 in due tavolozze: 'grigi'
     (quella di prima) e 'verdi', tinte appena spostate verso il verde, molto
     smorzate, con la stessa scala di chiari e scuri dei grigi (bosco il più
     chiaro, poi pascolo, poi prateria), così strade e malghe bianche restano
     staccate. Per tornare ai grigi: COPERTURA = 'grigi'. La legenda
     (index.html, data-terra) prende i colori da qui.
     [19/12/2026, prova 2] 'pastello': tinte chiare verso il verde. Su fondi
     così chiari strade principali e malghe bianche sparirebbero: hanno un
     contorno nero (bordo, in u per lato), che sul nero dei livelli 2 e 3 non
     si vede */
  const COPERTURA = 'spento';
  const COPERTURE = {
    grigi: { bosco: '#5A5A5A', prateria: '#181818', roccia: '#262626', abitato: '#8C8C8C', pascolo: '#3E3E3E' },
    verdi: { bosco: '#5C6B58', prateria: '#1A1F18', roccia: '#282B28', abitato: '#94958A', pascolo: '#4C5541' },
    pastello: { bosco: '#A3BB9C', prateria: '#C8D2C2', roccia: '#BEC1BA', abitato: '#E9E3D7', pascolo: '#D6DBB0', bordo: 1.6 },
    // [19/12/2026, prova 3] pastello meno saturo, coperture più distanti in chiaro/scuro:
    // bosco il più scuro, poi roccia, prateria, pascolo, abitato il più chiaro
    smorzato: { bosco: '#8C978A', prateria: '#B3B9B0', roccia: '#A3A5A1', abitato: '#E3E1DC', pascolo: '#CDCFC0', bordo: 1.6 },
    // [19/12/2026, prova 4] come 'smorzato' ma scuro, verso il grigio/nero; stesso
    // ordine. Strade e malghe bianche si staccano da sole: niente contorno
    spento: { bosco: '#3E463C', prateria: '#565C54', roccia: '#4A4C48', abitato: '#8C8B85', pascolo: '#77775F' }   // pascolo: era #6C6E62, poi un po' più chiaro e giallo
  };
  const COP = COPERTURE[COPERTURA];
  const TERRA = {
    foglio: '#000000',
    // aree di base (dati OSM), in cache. La prateria qui è quella non pascolata.
    // L'arbusteto non si disegna (resta il fondo).
    aree: [                                  // [chiave in dati.aree, colore, opacità]
      ['bosco', COP.bosco, 1],
      ['prateria', COP.prateria, 1],
      ['roccia', COP.roccia, 1],
      ['abitato', COP.abitato, 1]
    ],
    // pascolo: la prateria usata attorno alle malghe (cambia con ALLEVARE, si ridisegna sopra)
    pascolo: [COP.pascolo, 1],
    isoipse: ['#868686', 0.12, 0.34],        // colore, mm, opacità (legenda: Isoipse)
    locali: ['#868686', 1.3],                // colore, spessore in u (legenda: Strada locale)
    principali: ['#FFFFFF', 2.4],            // colore, spessore in u (legenda: Strada principale)
    malga: ['#FFFFFF', 11]                   // colore, lato del quadrato in u (legenda: Malga attiva)
  };
  // legenda della tavola: i campioni delle coperture con gli stessi colori della mappa
  const legendaTerra = () => document.querySelectorAll('#legenda [data-terra]').forEach((e) => {
    e.setAttribute('fill', COP[e.dataset.terra]);
    if (e.dataset.bordo) e.setAttribute('stroke', COP[e.dataset.bordo]);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', legendaTerra);
  else legendaTerra();
  const FONT = '"Silvana Text", Georgia, serif';
  const NOMI = { corpo: 21.5, alone: 'rgba(0,0,0,0.75)' };   // nomi dei paesi: Silvana Light, in u
  const SOGLIA_UMANO = 0.3;
  const SOGLIA_LUPO = 0.5;
  const ALFA_EVENTI_PRECEDENTI = 0.35;   // eventi del gesto precedente all'ultimo
  const ALFA_FOGLIO2_LIVELLO3 = 0.65;    // foglio 2 sotto i segni del livello 3
  const ALFA_ISOIPSE_LIVELLI_2_3 = 0.5;  // isoipse più scure sotto presenze e conflitti [16/12/2026]
  const SCHEDA_TRAPPOLA = {
    titolo: 'Trappola',
    umano: 'pressione di abbattimento vicino a paesi e pascoli',
    lupo: 'Mortalità ricorrente nei passaggi vicini.'
  };
  const SCHEDA_RECINTO = {
    titolo: 'Recinto',
    umano: 'custodia di bovini e ovicaprini sui pascoli più esposti',
    lupo: 'Passaggio deviato attorno al pascolo. La deviazione non costituisce accordo.'
  };
  /* anello di evidenza: attorno al segno del caso che il pannello CONFLITTI
     sta mostrando (ui.js, _scriviNotizia). Un anello fermo di raggio r e,
     finché c'è la notizia, un impulso ogni PERIODO_MS: un cerchio che parte
     dall'anello, si allarga fino a r × ALLARGA e svanisce in DURATA_MS.
     Misure in u, bianco con contorno nero come i segni. Solo al livello 3,
     su una tela sopra la mappa (map-evidenza). [16/12/2026: prima r 22 e
     impulsi fino a × 2,6, poi solo tre impulsi all'arrivo della notizia] */
  const ANELLO = { r: 18, tratto: 2.4, bordo: 2.6, PERIODO_MS: 1200, DURATA_MS: 1000, ALLARGA: 1.8 };
  const DISSOLVI_MS = 900;   // [20/12/2026] dissolvenza della tavola (dissolvi)
  const RIDUCI_MOTO = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);   // niente impulsi, solo l'anello fermo
  const SOGLIA_SINTESI = DN.territory.SOGLIA_SINTESI;   // oltre: rosso pieno (definita in territory.js)
  const PASSO_CORRIDOIO = 1.2; // distanza tra i punti dei corridoi, in celle
  const SOGLIA_EMERGE = 0.29;   // [16/12/2026: era 0,26] macchia chiara: conflitto vicino alla soglia (e bordo del rosso)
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

  /* --------------------------------------------------------------------
     Forme più morbide al livello 1 (16/12/2026): le coperture del livello 1
     erano spigolose rispetto alle macchie dei livelli 2 e 3.
     - poligoni OSM (bosco, prateria, roccia, abitato) e isoipse: tagli
       d'angolo di Chaikin, una volta sola all'avvio, quanti ne dice
       CHAIKIN_PASSI per strato. Ogni passo smussa gli angoli di un quarto
       del lato; i lati lunghi restano dove sono. Le isoipse aperte tengono
       i due estremi (arrivano al bordo della tavola).
     - pascoli (per celle): il campo 0/1 delle celle passa per una media
       [1 2 1] prima del contorno, così la scalinata delle celle diventa una
       curva. Il contorno resta sul bordo delle celle sui lati dritti; una
       cella isolata non sparisce (resta almeno ISOLATA del suo valore),
       diventa un tondo più piccolo.
     -------------------------------------------------------------------- */
  const CHAIKIN_PASSI = { bosco: 3, prateria: 3, roccia: 2, abitato: 2, arbusteto: 2, isoipse: 3 };
  const ISOLATA = 0.6;
  function chaikin(r, passi) {
    let p = r;
    for (let k = 0; k < passi; k++) {
      const n = p.length / 2, q = new Array(n * 4);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, x0 = p[2 * i], y0 = p[2 * i + 1], x1 = p[2 * j], y1 = p[2 * j + 1];
        q[4 * i] = 0.75 * x0 + 0.25 * x1; q[4 * i + 1] = 0.75 * y0 + 0.25 * y1;
        q[4 * i + 2] = 0.25 * x0 + 0.75 * x1; q[4 * i + 3] = 0.25 * y0 + 0.75 * y1;
      }
      p = q;
    }
    return p;
  }
  // linea aperta: come chaikin, ma il primo e l'ultimo punto restano fermi
  function chaikinAperta(r, passi) {
    let p = r;
    for (let k = 0; k < passi; k++) {
      const n = p.length / 2, q = [p[0], p[1]];
      for (let i = 0; i < n - 1; i++) {
        const x0 = p[2 * i], y0 = p[2 * i + 1], x1 = p[2 * i + 2], y1 = p[2 * i + 3];
        q.push(0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1, 0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1);
      }
      q.push(p[2 * n - 2], p[2 * n - 1]);
      p = q;
    }
    return p;
  }
  function morbido(F, W, H) {
    const tmp = new Float32Array(F.length), out = new Float32Array(F.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      tmp[i] = (F[x > 0 ? i - 1 : i] + 2 * F[i] + F[x < W - 1 ? i + 1 : i]) / 4;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      out[i] = Math.max(ISOLATA * F[i], (tmp[y > 0 ? i - W : i] + 2 * tmp[i] + tmp[y < H - 1 ? i + W : i]) / 4);
    }
    return out;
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
      this.base = false;            // onboarding (seduta.js, scena 8): solo isoipse, strade e nomi, nessun livello
      // tre fogli di cache (territorio, presenze, conflitti)
      this.fogli = [0, 1, 2].map(() => document.createElement('canvas'));
      this.chiavi = ['', '', ''];
      this.geomKey = '';
      this.k = 1; this.ox = 0; this.oy = 0;
      // isoipse in coordinate di mappa (fisse)
      this.isoipse = new Path2D();
      this.D.isoipse.forEach((l) => {
        const n = l.p.length;
        const chiusa = n >= 6 && l.p[0] === l.p[n - 2] && l.p[1] === l.p[n - 1];
        const p = chiusa ? chaikin(l.p.slice(0, n - 2), CHAIKIN_PASSI.isoipse) : n >= 6 ? chaikinAperta(l.p, CHAIKIN_PASSI.isoipse) : l.p;
        this.isoipse.moveTo(p[0], p[1]);
        for (let i = 2; i < p.length; i += 2) this.isoipse.lineTo(p[i], p[i + 1]);
        if (chiusa) this.isoipse.closePath();
      });
      // aree di copertura: un Path2D per poligono (riempito evenodd, così i buchi
      // restano buchi e poligoni sovrapposti dello stesso strato non si annullano)
      this.mm = this.D.meta.mm_m / this.D.meta.cella_m;     // 1 mm del foglio, in celle
      this.areeVet = {};
      TERRA.aree.forEach(([key]) => {
        this.areeVet[key] = (this.D.aree[key] || []).map((poly) => {
          const p = new Path2D();
          poly.forEach((r) => { this._linea(r.length >= 6 ? chaikin(r, CHAIKIN_PASSI[key] || 2) : r, p); p.closePath(); });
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
      // strati del foglio 1 composti a parte (vedi in testa): coperture, malghe, nomi
      this.coperture = document.createElement('canvas');
      this.strIsoipse = document.createElement('canvas');
      this.strMalghe = document.createElement('canvas');
      this.strNomi = document.createElement('canvas');
      this.fondoKey = '';
      // tela dell'anello di evidenza, sopra la mappa: si ridisegna a ogni
      // fotogramma solo mentre c'è un caso in evidenza
      this.evid = document.createElement('canvas');
      this.evid.className = 'map-evidenza';
      this.evid.setAttribute('aria-hidden', 'true');
      canvas.insertAdjacentElement('afterend', this.evid);
      // [20/12/2026] velo di dissolvenza: una copia della tavola com'era, sopra
      // la tela, che svanisce mentre sotto compare la nuova (dissolvi)
      this.velo = document.createElement('canvas');
      this.velo.className = 'map-evidenza';
      this.velo.setAttribute('aria-hidden', 'true');
      this.velo.style.opacity = '0';
      canvas.insertAdjacentElement('afterend', this.velo);
      this.dissolviLivelli = false;  // onboarding (seduta.js): anche i cambi di livello in dissolvenza
      this.evidenza = null;          // caso in evidenza (un evento di eventi.js)
      this._evidChiave = '';         // ultimo anello disegnato ('' = nessuno)
      this.resize();
      // i nomi sono in Silvana: quando il font è pronto si ridisegna il foglio 1
      if (document.fonts && document.fonts.load) {
        document.fonts.load(`300 20px ${FONT}`).then(() => { this.chiavi[0] = ''; this._livelloMostrato = 0; }).catch(() => {});
      }
    }

    /* ---------------- vista fissa ---------------------------------------- */
    // la tavola riempie il riquadro, centrata (taglio sopra e sotto);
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
      this.evid.width = c.width; this.evid.height = c.height;
      this.evid.style.width = c.style.width; this.evid.style.height = c.style.height;
      if (this.velo) { this.velo.style.width = c.style.width; this.velo.style.height = c.style.height; }
      this._evidChiave = null;      // da ridisegnare (la tela è stata svuotata)
      this.fogli.concat(this.fondo, this.lavoro, this.coperture, this.strIsoipse, this.strMalghe, this.strNomi).forEach((f) => { f.width = c.width; f.height = c.height; });
      this.chiavi = ['', '', ''];
      this.fondoKey = '';
      this.k = Math.max(this.cw / W, this.ch / H);   // riempie il riquadro: il di più si taglia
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
      if (this.eventi && this.livello >= 3 && !this.base) {
        const e = vicino(this.eventi.visibili(), 10 * this.u);
        if (e) return { tipo: 'evento', n: e };
      }
      if (this.livello >= 3 && !this.base) {
        if (vicino(T.recinti || [], 10 * this.u)) return { tipo: 'nodo', n: SCHEDA_RECINTO };
        if (vicino(T.trappole || [], 10 * this.u)) return { tipo: 'nodo', n: SCHEDA_TRAPPOLA };
        const nodo = vicino(this.Co.nodi || [], 10 * this.u);
        if (nodo) return { tipo: 'nodo', n: nodo };
      }
      const malga = vicino(T.malghe, 9 * this.u);
      let luogo = null, ld = Math.max(r(26), 1.5);
      this.D.luoghi.forEach((l) => { const d = Math.hypot(l.x - x, l.y - y); if (d < ld) { ld = d; luogo = l; } });
      return { tipo: 'cella', i: Math.floor(y) * T.W + Math.floor(x), malga, luogo };
    }

    /* caso in evidenza (un evento di eventi.js) o null */
    evidenzia(e) { this.evidenza = e || null; this._evidT0 = performance.now(); }

    /* dove sta ora sulla mappa il segno di un caso; null se non è più disegnato.
       □ e ×: solo se il caso è tra gli eventi visibili (ultimi MOMENTI_EVIDENTI
       gesti). ▽ e //: sono segni fissi che si spostano con gli slider; vale il
       segno di adesso più vicino al luogo del caso, con le distanze con cui
       eventi.js riconosce lo stesso segno (trappole 5 celle, pascoli contesi 4) */
    segnoDi(e) {
      if (!e) return null;
      if (e.tipo === 'bestiame' || e.tipo === 'ucciso') {
        return this.eventi && this.eventi.visibili().includes(e) ? { x: e.x, y: e.y } : null;
      }
      const lista = e.tipo === 'trappola' ? this.T.trappole : e.tipo === 'conteso' ? this.Co.nodi : null;
      let best = null, bd = e.tipo === 'trappola' ? 5 : 4;
      (lista || []).forEach((s) => { const d = Math.hypot(s.x - e.x, s.y - e.y); if (d < bd) { bd = d; best = s; } });
      return best ? { x: best.x, y: best.y } : null;
    }

    /* anello di evidenza (vedi ANELLO): tela a parte, il resto della mappa
       non si ridisegna; la tela stessa si ridisegna a ogni fotogramma mentre
       c'è un anello (impulsi), altrimenti una volta sola per toglierlo */
    _disegnaEvidenza() {
      // il segno del caso, se è ancora sulla mappa: altrimenti nessun anello
      // [20/12/2026] onboarding con la tavola di base (prima della scena 20): nessun anello
      const P = this.livello >= 3 && !this.base ? this.segnoDi(this.evidenza) : null, attiva = !!P;
      const x = attiva ? this.ox + P.x * this.k : 0, y = attiva ? this.oy + P.y * this.k : 0;
      const t = performance.now() - (this._evidT0 || 0);
      const impulsi = attiva && !RIDUCI_MOTO;
      const chiave = attiva ? x.toFixed(1) + ',' + y.toFixed(1) + ',' + this.u : '';
      if (!impulsi && chiave === this._evidChiave) return;
      this._evidChiave = impulsi ? null : chiave;   // con gli impulsi si ridisegna sempre
      const g = this.evid.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, this.evid.width, this.evid.height);
      if (!attiva) return;
      this._schermo(g);
      const u = this.u;
      const cerchio = (r, alfa) => {
        g.globalAlpha = alfa;
        g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI);
        g.strokeStyle = PAL.carta; g.lineWidth = (ANELLO.tratto + ANELLO.bordo) * u; g.stroke();
        g.strokeStyle = PAL.inchiostro; g.lineWidth = ANELLO.tratto * u; g.stroke();
      };
      if (impulsi) {
        // impulsi partiti ogni PERIODO_MS dall'arrivo della notizia, ancora in corso
        for (let n = Math.floor(t / ANELLO.PERIODO_MS); n >= 0; n--) {
          const f = (t - n * ANELLO.PERIODO_MS) / ANELLO.DURATA_MS;
          if (f >= 1) break;
          cerchio(ANELLO.r * u * (1 + (ANELLO.ALLARGA - 1) * f), 1 - f);
        }
      }
      cerchio(ANELLO.r * u, 1);
      g.globalAlpha = 1;
    }

    /* [20/12/2026] dissolvenza: la tavola di adesso resta sopra, ferma, e
       svanisce in ms mentre sotto si ridisegna la nuova (cambio di base o di
       livello nell'onboarding, reset fuori dalla negoziazione) */
    dissolvi(ms) {
      const v = this.velo, c = this.canvas;
      if (v.width !== c.width || v.height !== c.height) { v.width = c.width; v.height = c.height; }
      const g = v.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, v.width, v.height);
      g.drawImage(c, 0, 0);
      v.style.transition = 'none'; v.style.opacity = '1';
      void v.offsetWidth;
      v.style.transition = 'opacity ' + (ms || DISSOLVI_MS) + 'ms ease';
      v.style.opacity = '0';
    }

    /* ---------------------------------------------------------------- */
    draw() {
      this._disegnaEvidenza();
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
      if (this.base !== this._baseMostrata) cambiato = true;
      if (!cambiato) return;
      // [20/12/2026] la base che si accende o si spegne, e nell'onboarding il livello: in dissolvenza
      if ((this._baseMostrata !== undefined && this.base !== this._baseMostrata) ||
          (this.dissolviLivelli && this._livelloMostrato && liv !== this._livelloMostrato)) this.dissolvi();
      this._livelloMostrato = liv;
      this._baseMostrata = this.base;

      // composizione del livello attivo, nell'ordine (vedi in testa)
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = TERRA.foglio;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      const posa = (c, a) => { ctx.globalAlpha = a === undefined ? 1 : a; ctx.drawImage(c, 0, 0); };
      if (this.base) {   // onboarding: la tavola prima dei livelli
        posa(this.strIsoipse); posa(this.fogli[0]); posa(this.strNomi);
        ctx.globalAlpha = 1;
        return;
      }
      if (liv === 1) posa(this.coperture);
      posa(this.strIsoipse, liv === 1 ? 1 : ALFA_ISOIPSE_LIVELLI_2_3);
      posa(this.fogli[0]);
      // al livello 3 il foglio 2 si attenua, così emergono i segni del foglio 3 (8e)
      if (liv >= 2) posa(this.fogli[1], liv === 3 ? ALFA_FOGLIO2_LIVELLO3 : 1);
      if (liv <= 2) posa(this.strMalghe);
      if (liv >= 3) posa(this.fogli[2]);
      posa(this.strNomi);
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

    /* foglio 1 — territorio, in quattro strati */
    _disegnaTerritorio() {
      const q = this.u / this.k;   // un'unità u in celle
      this._disegnaFondo();
      // coperture del suolo (solo al livello 1)
      let g = this._apri(this.coperture);
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.fondo, 0, 0); this._schermo(g);
      this._cambiamenti(g);
      g.restore();
      // isoipse (tutti i livelli; attenuate ai livelli 2 e 3, vedi draw)
      g = this._apri(this.strIsoipse);
      this._suolo(g, TERRA.isoipse[0]);
      g.restore();
      // strade (tutti i livelli)
      g = this._apri(this.fogli[0]);
      this._viabilita(g, q);
      g.restore();
      // malghe attive (livelli 1 e 2)
      g = this._apri(this.strMalghe);
      this._malghe(g, q);
      g.restore();
      // nomi dei paesi (tutti i livelli, sopra a tutto)
      g = this._apri(this.strNomi);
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
      if (n[0]) this._posa(g, this.areeVet.prateria, this.pieno.pascolo, 1, aree(morbido(pasPrat, W, H), W, H, 0.5).fill);
      if (n[1]) this._posa(g, [aree(morbido(pasNuovo, W, H), W, H, 0.5).fill], this.pieno.pascolo, 1);
      // la cella di abitato da sola sparirebbe sul pascolo: un filo del grigio delle strade
      if (n[2]) {
        this._mappa(g); g.fillStyle = this.pieno.abitato; g.fill(case_);
        g.strokeStyle = TERRA.locali[0]; g.lineWidth = 0.6 * this.u / this.k; g.stroke(case_);
      }
    }

    /* motivo a linee parallele in pixel della tela: passo e spessore in u */
    _motivo(S, passoU) {
      const d = this.dpr, u = this.u;
      // la tessera quadrata di lato n ripete le diagonali a distanza n/√2
      const n = Math.max(3, Math.round(passoU * u * d * Math.SQRT2));
      const c = document.createElement('canvas');
      c.width = c.height = n;
      const t = c.getContext('2d');
      t.strokeStyle = S.colore; t.lineWidth = Math.max(0.6, S.spessore * u * d);
      t.beginPath();
      for (const o of [-n, 0, n]) {
        if (S.verso > 0) { t.moveTo(o, n); t.lineTo(o + n, 0); }
        else { t.moveTo(o, 0); t.lineTo(o + n, n); }
      }
      t.stroke();
      return this.ctx.createPattern(c, 'repeat');
    }

    /* riempie un'area (coordinate di mappa) con un motivo fisso sullo schermo */
    _tratteggia(g, area, motivo) {
      const w = this.lavoro.getContext('2d');
      w.setTransform(1, 0, 0, 1, 0, 0); w.clearRect(0, 0, this.lavoro.width, this.lavoro.height);
      this._mappa(w);
      w.fillStyle = '#000'; w.fill(area);
      w.setTransform(1, 0, 0, 1, 0, 0);
      w.globalCompositeOperation = 'source-in';
      w.fillStyle = motivo; w.fillRect(0, 0, this.lavoro.width, this.lavoro.height);
      w.globalCompositeOperation = 'source-over';
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.lavoro, 0, 0); g.restore();
    }

    /* foglio 2 — presenze: tratteggi delle due specie con il loro contorno */
    _disegnaPresenze() {
      const q = this.u / this.k;
      const mk = this.u + ':' + this.dpr;
      if (this._motiviKey !== mk) {
        this._motiviKey = mk;
        this.motivi = {
          lupo: this._motivo(SPECIE.lupo, SPECIE.lupo.passo),
          umano: this._motivo(SPECIE.umano, SPECIE.umano.passo),
          // dove si abita: una seconda serie di linee a metà passo, il tratteggio raddoppia
          umanoFitto: this._motivo(SPECIE.umano, SPECIE.umano.passo / 2)
        };
      }
      const g = this._apri(this.fogli[1]);
      // Homo sapiens sotto, Canis lupus sopra
      this._tratteggia(g, this.gUmano.fill, this.motivi.umano);
      this._tratteggia(g, this.gUmanoAbitato.fill, this.motivi.umanoFitto);
      this._tratteggia(g, this.gLupo.fill, this.motivi.lupo);
      this._mappa(g);
      g.strokeStyle = SPECIE.umano.colore; g.lineWidth = SPECIE.umano.bordo * q; g.stroke(this.gUmano.line);
      g.strokeStyle = SPECIE.lupo.colore; g.lineWidth = SPECIE.lupo.bordo * q; g.stroke(this.gLupo.line);
      g.restore();
    }

    /* foglio 3 — conflitti: aree di conflitto, corridoi, segni fissi, eventi */
    _disegnaConflitti() {
      const q = this.u / this.k;
      const g = this._apri(this.fogli[2]);
      this._mappa(g);

      // aree di conflitto: macchia tenue dove il conflitto sta per emergere,
      // poi il rosso pieno con una sfumatura attorno
      g.fillStyle = ROSSO.emerge; g.fill(this.gAlone.fill);
      ROSSO.alone.forEach(([w, a]) => {
        g.strokeStyle = `rgba(255,63,63,${a})`; g.lineWidth = w * q; g.stroke(this.gConflitto.line);
      });
      g.fillStyle = PAL.rosso; g.fill(this.gConflitto.fill);

      this._corridoi(g, q);
      this._segniCorridoi(g, q * ROSSO.scalaSegni);
      this._marcatori(g, q * ROSSO.scalaSegni);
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
      g.strokeStyle = cl; g.lineWidth = wl * q; g.stroke(locali);
      if (COP.bordo) { g.strokeStyle = PAL.carta; g.lineWidth = (wp + 2 * COP.bordo) * q; g.stroke(principali); }   // contorno sulle coperture chiare
      g.strokeStyle = cp; g.lineWidth = wp * q; g.stroke(principali);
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
      const punti = new Path2D(), r = ROSSO.puntoCorridoio * q;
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
       celle di pressione più alta (territory.trappole, 8c); recinti
       (territory.recinti, calibrazione PRESIDIARE C3): la stessa coppia //
       dei tratti contesi, fissa sul pascolo e non lungo un corridoio.
       In legenda le due cose sono una voce sola, "Corridoi ostacolati e recinti" */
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
      (this.T.recinti || []).forEach(({ x, y }) => {
        for (const o of [-2.3, 2.3]) {
          barre.moveTo(x + o * q + 3 * q, y - 6 * q);
          barre.lineTo(x + o * q - 3 * q, y + 6 * q);
        }
      });
      g.lineCap = 'butt';
      g.strokeStyle = PAL.carta; g.lineWidth = (ROSSO.tratto.conteso + ROSSO.bordoSegni) * q; g.stroke(barre);
      g.strokeStyle = PAL.rosso; g.lineWidth = ROSSO.tratto.conteso * q; g.stroke(barre);
      g.lineCap = 'round';

      const triangoli = new Path2D(), r = 7 * q;
      (this.T.trappole || []).forEach(({ x, y }) => {
        triangoli.moveTo(x - r, y - r * 0.6); triangoli.lineTo(x + r, y - r * 0.6); triangoli.lineTo(x, y + r * 0.95); triangoli.closePath();
      });
      g.lineJoin = 'round';
      g.strokeStyle = PAL.carta; g.lineWidth = (ROSSO.tratto.trappola + ROSSO.bordoSegni) * q; g.stroke(triangoli);
      g.fillStyle = PAL.carta; g.fill(triangoli);
      g.strokeStyle = PAL.rosso; g.lineWidth = ROSSO.tratto.trappola * q; g.stroke(triangoli);
    }

    /* malghe: si disegnano solo se c'è pascolo attorno; senza pascolo non compaiono */
    _malghe(g, q) {
      const T = this.T, attive = new Path2D();
      const r = TERRA.malga[1] * q / 2;
      T.malghe.forEach((m) => {
        if (T.dPascolo && T.dPascolo[m.idx] <= 1.5) attive.rect(m.x - r, m.y - r, 2 * r, 2 * r);
      });
      this._mappa(g);
      if (COP.bordo) { g.strokeStyle = PAL.carta; g.lineWidth = 2 * COP.bordo * q; g.lineJoin = 'miter'; g.stroke(attive); }   // contorno sulle coperture chiare
      g.fillStyle = TERRA.malga[0]; g.fill(attive);
    }

    /* eventi della seduta sulla tavola: l'ultimo gesto in evidenza, il
       precedente attenuato (sotto); i più vecchi non si disegnano (EVENTI.MOMENTI_EVIDENTI) */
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
        g.strokeStyle = PAL.carta; g.lineWidth = (ROSSO.tratto.evento + ROSSO.bordoSegni) * q; g.stroke(quadrati); g.stroke(croci);
        g.fillStyle = PAL.carta; g.fill(quadrati);
        g.strokeStyle = PAL.rosso; g.lineWidth = ROSSO.tratto.evento * q; g.stroke(quadrati); g.stroke(croci);
      });
      g.globalAlpha = 1;
    }

    _luoghi(g, q) {
      // solo i centri abitati (town, village), come nel compositore; le frazioni
      // restano nei dati per i nomi degli eventi. Silvana Light, bianco, con
      // un alone nero leggero che li stacca da strade e tratteggi
      this._mappa(g);
      g.textBaseline = 'middle'; g.textAlign = 'center';
      g.font = `300 ${NOMI.corpo * q}px ${FONT}`;
      g.lineJoin = 'round';
      this.D.luoghi.forEach((l) => {
        if (l.tipo === 'hamlet') return;
        g.lineWidth = 4 * q; g.strokeStyle = NOMI.alone;
        g.strokeText(l.nome, l.x, l.y);
        g.fillStyle = PAL.inchiostro; g.fillText(l.nome, l.x, l.y);
      });
    }
  }

  DN.render = { Renderer, PAL, SEGNI, FONT };

})(window.DN = window.DN || {});
