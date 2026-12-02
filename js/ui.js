/* =====================================================================
   UI — pannello destro della tavola (NECESSITÀ, CONFLITTI),
   schede sulla mappa, tasti, debug.
   Tutto il pannello è disegnato nell'SVG #carta sulle coordinate del
   riferimento (2576 × 1449): i numeri qui sotto sono misurati sull'immagine.
   Gli slider sono in console.html: qui si leggono soltanto.
   ===================================================================== */
(function (DN) {
  'use strict';
  const U = DN.util;
  const NS = 'http://www.w3.org/2000/svg';

  /* ---------------- geometria del pannello (unità del riferimento) ------- */
  // elementi del territorio (calcolaElementi) in alto: lato Homo sapiens.
  // Su ogni fila la prima scatola parte da sinistra e l'ultima finisce a 2102;
  // s = attacco del filo: i fili della prima fila passano tra le scatole della seconda.
  const TAG_SU = [
    { t: 'Cani da guardiania', v: 'cani',           x: 1724, y: 227, w: 177, s: 1841 },
    { t: 'Infrastrutture',     v: 'infrastrutture', x: 1931, y: 227, w: 171, s: 1969 },
    { t: 'Animali',            v: 'animali',        x: 1724, y: 275, w: 107, s: 1777 },
    { t: 'Incontri',           v: 'incontri',       x: 1986, y: 275, w: 116, s: 2044 }
  ];
  // in basso: lato Canis lupus (il filo di Uccisioni passa tra Corridoi e Branchi)
  const TAG_GIU = [
    { t: 'Selvaggina', v: 'selvaggina', x: 1724, y: 681, w: 106, s: 1769 },
    { t: 'Corridoi',   v: 'corridoi',   x: 1872, y: 681, w: 100, s: 1922 },
    { t: 'Branchi',    v: 'branchi',    x: 2014, y: 681, w: 88,  s: 2058 },
    { t: 'Uccisioni',  v: 'uccisioni',  x: 1943, y: 729, w: 100, s: 1993 }
  ];
  const VERBI = [
    { id: 'monitorare',  x: 2136, y: 228, alto: true },
    { id: 'presidiare',  x: 2342, y: 227, alto: true },
    { id: 'abitare',     x: 2136, y: 275, alto: true },
    { id: 'allevare',    x: 2342, y: 275, alto: true },
    { id: 'nutrirsi',    x: 2136, y: 682, alto: false },
    { id: 'attraversare', x: 2342, y: 681, alto: false },
    { id: 'confinare', x: 2136, y: 729, alto: false },
    { id: 'riprodursi',  x: 2342, y: 729, alto: false }
  ];
  const H_SCATOLA = 35;
  // quadranti delle necessità: i nomi sono in config.NECESSITA
  const QUADRANTI = [
    { id: 'risorse',    cx: 1808 },
    { id: 'spazi',      cx: 2015 },
    { id: 'limiti',     cx: 2221 },
    { id: 'continuita', cx: 2428 }
  ];
  const CY = 496, R_IN = 61, R_OUT = 81, TACCHE = 15;
  // fili dello schema: [x1, y1, x2, y2]
  // (tolti quelli delle scatole eliminate; il ridisegno secondo le formule è un lavoro a parte)
  const FILI = [
    [1901, 244.6, 1931, 244.6], [2307, 244.6, 2342, 244.6], [2325, 244.6, 2325, 375.5],
    [1777, 332.3, 2430, 332.3], [2430, 310, 2430, 332.3],
    [1777, 310, 1777, 375.5], [1841, 262, 1841, 375.5], [2044, 310, 2044, 375.5],
    [1969, 262, 1969, 375.5], [2221, 310, 2221, 375.5],
    [1730, 375.5, 2350, 375.5],
    [1730, 375.5, 1730, 420.5], [1937, 375.5, 1937, 420.5], [2143, 375.5, 2143, 420.5], [2350, 375.5, 2350, 420.5],
    [1730, 572, 1730, 617], [1937, 572, 1937, 617], [2143, 572, 2143, 617], [2350, 572, 2350, 617],
    [1730, 617, 2350, 617],
    [1769, 617, 1769, 681], [1769, 660.6, 2433, 660.6], [2433, 660.6, 2433, 681],
    [1922, 617, 1922, 681], [1993, 617, 1993, 729], [2058, 617, 2058, 681],
    [2221, 617, 2221, 682], [2325, 617, 2325, 747], [2307, 747, 2342, 747]
  ];
  /* ---------------- CONFLITTI (Figma "Nuovo lato destro interfaccia") ------
     Quattro corsie, una per segno (□ // × ▽). Ogni caso nuovo (eventi.js)
     accende il pallino della sua corsia e parte come icona lungo la linea
     tratteggiata, illuminandola. A destra c'è una sola porta per tutte le
     corsie: un caso alla volta, il più vecchio fra quelli arrivati, passa
     dal cerchio, scende lungo la linea verticale e diventa la prima riga
     della tabella; il contatore della sua corsia sale di uno. Gli altri
     restano in coda sulla corsia. La tabella è lo storico dei casi: a ogni
     arrivo il caso della riga 1 scende in riga 2 e quello della riga 2 in
     riga 3. Contatori e tabella si azzerano con il reset. */
  const CF_BARRA = { x: 1726, y: 823.5, w: 370, h: 55, n: 18 };
  const CF_BOX = { x: 1853.5, y: 918, w: 477.5, h: 187 };
  const CF_ICONE = 1914.5;                       // bordo destro della colonna delle icone
  const CF_PALLINO = 1780;
  const CF_PORTA = 2422.5;                       // cerchi a destra e linea verso la tabella
  const CF_CONT = { x: 2446, w: 62, h: 33 };
  const CF_TAB = { x: 1731, y: 1120, w: 777, col: 2340.5, righe: [1120, 1231, 1310, 1383] };
  const CF_TESTO_X = 1751;
  const CORSIE = ['bestiame', 'conteso', 'ucciso', 'trappola'];
  const CF_PARTENZA = CF_ICONE + 14, CF_TESTA = CF_BOX.x + CF_BOX.w - 14, CF_PASSO = 19;
  const CF_SIMBOLO_Y = (CF_TAB.righe[0] + CF_TAB.righe[1]) / 2;
  const CF_V_CORSA = 420;     // unità al secondo sulla corsia
  const CF_V_PORTA = 480;     // unità al secondo dalla testa della coda alla tabella
  const CF_PAUSA_MS = 450;    // porta chiusa dopo ogni passaggio
  const CF_LUCE_MS = 900;     // dissolvenza della linea illuminata
  const CF_ACCESO_MS = 1400;  // dissolvenza del pallino acceso
  const CF_COMPARE_MS = 320;  // il segno grande della tabella cresce
  const SPENTO = '#F7C9C9', ROSSO = '#EE4747';
  // stato del conflitto: ultimi CF_MOMENTI gesti
  const CF_MOMENTI = 6;
  const TESTO_VUOTO = 'Nessun conflitto registrato nella seduta. L\'assenza di registrazioni non dimostra l\'assenza di <i>Canis lupus</i>.';


  const mk = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const lerpColore = (a, b, t) => {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const A = p(a), B = p(b);
    return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')';
  };

  /* segni dei conflitti, centrati in 0,0: s = mezzo lato, sw = spessore */
  function segno(parent, tipo, s, sw) {
    const g = mk('g', {}, parent);
    const st = { stroke: ROSSO, 'stroke-width': sw, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    const f = (n) => +n.toFixed(2);
    if (tipo === 'bestiame') mk('rect', Object.assign(st, { x: -s, y: -s, width: 2 * s, height: 2 * s, fill: '#fff', 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter' }), g);
    else if (tipo === 'conteso') mk('path', Object.assign(st, { d: `M${f(-s)} ${f(0.85 * s)}L${f(-0.15 * s)} ${f(-0.85 * s)}M${f(0.15 * s)} ${f(0.85 * s)}L${f(s)} ${f(-0.85 * s)}` }), g);
    else if (tipo === 'ucciso') mk('path', Object.assign(st, { d: `M${-s} ${-s}L${s} ${s}M${s} ${-s}L${-s} ${s}` }), g);
    else mk('path', Object.assign(st, { d: `M${-s} ${f(-0.7 * s)}H${s}L0 ${f(0.95 * s)}Z`, fill: '#fff' }), g);
    return g;
  }
  const sposta = (g, x, y, k) => g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})` + (k !== undefined ? ` scale(${k.toFixed(3)})` : ''));

  /* testo con <i>…</i> → righe di frammenti {t, it}, a capo per numero di caratteri */
  function righe(html, max, maxRighe) {
    const parti = String(html).split(/(<i>|<\/i>)/);
    const parole = [];
    let it = false;
    parti.forEach((p) => {
      if (p === '<i>') { it = true; return; }
      if (p === '</i>') { it = false; return; }
      p.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').split(/(\s+)/).forEach((w) => {
        if (!w) return;
        if (/^\s+$/.test(w)) parole.push({ sp: true });
        else parole.push({ t: w, it });
      });
    });
    const out = [];
    let riga = [], n = 0, spazio = false;
    parole.forEach((w) => {
      if (w.sp) { spazio = n > 0; return; }
      const add = (spazio ? 1 : 0) + w.t.length;
      if (n + add > max && n > 0) { out.push(riga); riga = []; n = 0; spazio = false; }
      if (spazio && n > 0) { riga.push({ t: ' ', it: false }); n += 1; }
      riga.push({ t: w.t, it: w.it }); n += w.t.length; spazio = false;
    });
    if (riga.length) out.push(riga);
    if (maxRighe && out.length > maxRighe) {
      out.length = maxRighe;
      const ultima = out[maxRighe - 1];
      ultima[ultima.length - 1] = Object.assign({}, ultima[ultima.length - 1], { t: ultima[ultima.length - 1].t.replace(/[.,:;]?$/, '…') });
    }
    return out;
  }
  function scriviRiga(textEl, frammenti) {
    textEl.textContent = '';
    frammenti.forEach((f) => {
      const ts = mk('tspan', f.it ? { class: 'it' } : {}, textEl);
      ts.textContent = f.t;
    });
  }

  class UI {
    constructor(app) {
      this.app = app;
      this.cfg = app.cfg;
      this.bus = app.bus;
      this.debug = false;
      this._fps = { n: 0, t: performance.now(), v: 0 };
      this.nomi = {}; this.slider = {};
      this.cfg.SLIDERS.forEach((s) => { this.nomi[s.id] = s.nome; this.slider[s.id] = s; });
      this.ultimoGesto = {};
      this.dir = {}; this.prec = {};
      this.cfg.SLIDERS.forEach((s) => { this.dir[s.id] = 1; this.prec[s.id] = 50; });
      this.inst = 0; this.conf = 0;

      this._buildPannello();
      this._bindMap();
      this._bindKeys();
      this._bindButtons();

      this.bus.on('set', (id) => { this.ultimoGesto[id] = performance.now(); });
      this.bus.on('reset', () => {
        if (this.app.eventi) this.app.eventi.reset();
        this._resetConflitti();
      });
    }

    /* ---------------------------------------------------------------
       Pannello: NECESSITÀ (stato della convivenza, schema, quadranti)
       e CONFLITTI (stato, corsie, storico dei casi)
       --------------------------------------------------------------- */
    _buildPannello() {
      const P = document.getElementById('pannello');
      const txt = (x, y, cls, s, extra) => { const t = mk('text', Object.assign({ x, y, class: cls }, extra || {}), P); t.textContent = s; return t; };

      // --- NECESSITÀ -----------------------------------------------------
      txt(1722, 120, 'titolo', 'NECESSITÀ');
      txt(2195, 97, 'etichetta', 'Stato della', { 'text-anchor': 'end' });
      txt(2195, 119, 'etichetta', 'convivenza', { 'text-anchor': 'end' });
      this.convLinee = mk('path', { fill: 'none', stroke: '#8C8C8C', 'stroke-width': 1, 'stroke-linejoin': 'round' }, P);
      this.convPunti = mk('path', { fill: 'none', stroke: '#8C8C8C', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, P);
      mk('circle', { cx: 2226, cy: 102, r: 11.5, fill: '#fff', stroke: '#3B3534', 'stroke-width': 5 }, P);
      mk('circle', { cx: 2497, cy: 102, r: 11.5, fill: '#fff', stroke: '#A89287', 'stroke-width': 5 }, P);
      this.convTesto = txt(2361, 108.5, 'stato-conv', 'STABILE');

      FILI.forEach(([x1, y1, x2, y2]) => mk('path', { d: `M${x1} ${y1}L${x2} ${y2}`, class: 'filo' }, P));

      // elementi del territorio
      this.tags = [];
      const tag = (d, lupo) => {
        const g = mk('g', { class: 'tag' }, P);
        mk('rect', { x: d.x, y: d.y, width: d.w, height: H_SCATOLA, class: 'scatola' }, g);
        mk('text', { x: d.x + d.w / 2, y: d.y + 23.2, class: 'scatola-t' }, g).textContent = d.t;
        const sy = lupo ? d.y - 1.5 : d.y + H_SCATOLA - 1.5;
        const piolo = mk('rect', { x: d.s - 9, y: sy, width: 18, height: 3, class: 'piolo' + (lupo ? ' lupo' : '') }, g);
        const title = mk('title', {}, g);
        this.tags.push({ d, piolo, title, prec: null, t: -1e9 });
      };
      TAG_SU.forEach((d) => tag(d, false));
      TAG_GIU.forEach((d) => tag(d, true));

      // verbi (gli slider della console, letti qui)
      this.verbi = {};
      VERBI.forEach((v) => {
        const w = v.x === 2136 ? 171 : 172;
        const g = mk('g', {}, P);
        mk('rect', { x: v.x, y: v.y, width: w, height: H_SCATOLA, class: 'scatola' }, g);
        const num = mk('text', { x: v.x + 24, y: v.y + 24.5, class: 'verbo-n' }, g);
        const freccia = mk('path', { class: 'verbo-f' }, g);
        mk('text', { x: v.x + 66, y: v.y + 23.5, class: 'verbo-t' }, g).textContent = this.nomi[v.id][0] + this.nomi[v.id].slice(1).toLowerCase();
        const sx = v.x + w / 2 - 7;
        mk('rect', { x: sx - 9, y: v.alto ? v.y + H_SCATOLA - 1.5 : v.y - 1.5, width: 18, height: 3, class: 'piolo' }, g);
        const s = this.slider[v.id];
        mk('title', {}, g).textContent = `${this.nomi[v.id]}: 0 = ${s.sx}, 100 = ${s.dx}`;
        this.verbi[v.id] = { num, freccia, fx: v.x + 55, fy: v.y + 16.5, ultimo: null };
      });

      // quadranti: sopra Homo sapiens (nero), sotto Canis lupus (bruno)
      this.quadranti = {};
      QUADRANTI.forEach((q) => {
        const nome = this.cfg.NECESSITA.find((n) => n.id === q.id).nome;
        const g = mk('g', {}, P);
        mk('circle', { cx: q.cx - 78, cy: CY - 75.5, r: 7, fill: '#3B3534' }, g);
        mk('circle', { cx: q.cx - 78, cy: CY + 76, r: 7, fill: '#A89287' }, g);
        const tacche = { umano: [], lupo: [] };
        for (let k = 0; k < TACCHE; k++) {
          const a = (169.5 - k * 159 / (TACCHE - 1)) * Math.PI / 180;
          ['umano', 'lupo'].forEach((who) => {
            const s = who === 'umano' ? -1 : 1;
            const c = Math.cos(a), sn = Math.sin(a) * s;
            tacche[who].push(mk('line', {
              x1: (q.cx + c * R_IN).toFixed(2), y1: (CY + sn * R_IN).toFixed(2),
              x2: (q.cx + c * R_OUT).toFixed(2), y2: (CY + sn * R_OUT).toFixed(2),
              class: 'tacca', stroke: '#F3F0EE'
            }, g));
          });
        }
        const vu = mk('text', { x: q.cx, y: CY - 37.5, class: 'quadrante-v' }, g); vu.textContent = 'XX';
        mk('text', { x: q.cx, y: CY + 9, class: 'quadrante-nome' }, g).textContent = nome;
        const vl = mk('text', { x: q.cx, y: CY + 50.5, class: 'quadrante-v lupo' }, g); vl.textContent = 'XX';
        mk('title', {}, g).textContent = `${nome}: sopra Homo sapiens, sotto Canis lupus (0–100, simulati)`;
        this.quadranti[q.id] = { tacche, vu, vl, nu: -1, nl: -1 };
      });

      // --- CONFLITTI -------------------------------------------------------
      txt(1727, 816, 'titolo-s', 'STATO CONFLITTO');
      const gb = mk('g', {}, P);
      mk('rect', { x: CF_BARRA.x, y: CF_BARRA.y, width: CF_BARRA.w, height: CF_BARRA.h, class: 'cornice' }, gb);
      this.barre = [];
      const pb = (CF_BARRA.w - 16) / CF_BARRA.n;
      for (let i = 0; i < CF_BARRA.n; i++) {
        this.barre.push(mk('rect', { x: (CF_BARRA.x + 8 + i * pb + 1.5).toFixed(1), y: CF_BARRA.y + 9, width: (pb - 4).toFixed(1), height: CF_BARRA.h - 18, class: 'tacca-c' }, gb));
      }
      this.barraTitolo = mk('title', {}, gb);
      txt(2508, 873, 'titolo', 'CONFLITTI', { 'text-anchor': 'end' });

      const ys = CORSIE.map((_, k) => CF_BOX.y + CF_BOX.h * (k + 0.5) / CORSIE.length);
      // cornice delle corsie, colonna delle icone, linea verso la tabella
      mk('rect', { x: CF_BOX.x, y: CF_BOX.y, width: CF_BOX.w, height: CF_BOX.h, class: 'cornice' }, P);
      mk('path', { d: `M${CF_ICONE} ${CF_BOX.y}V${CF_BOX.y + CF_BOX.h}`, class: 'cornice' }, P);
      mk('path', { d: `M${CF_PORTA} ${ys[0]}V${CF_TAB.y}`, class: 'filo' }, P);

      // tabella: storico dei casi, l'ultimo in alto
      const TB = CF_TAB, fondo = TB.righe[3];
      mk('rect', { x: TB.x, y: TB.y, width: TB.w, height: fondo - TB.y, class: 'tabella' }, P);
      mk('path', { d: `M${TB.col} ${TB.y}V${fondo}`, class: 'tabella' }, P);
      [1, 2].forEach((k) => mk('path', { d: `M${TB.x} ${TB.righe[k]}H${TB.x + TB.w}`, class: 'tabella' }, P));
      this.evTitolo = mk('text', { x: CF_TESTO_X, y: 1150, class: 'ev-titolo' }, P);
      this.evTesto = [0, 1, 2].map((k) => mk('text', { x: CF_TESTO_X, y: 1176 + k * 20, class: 'ev-testo' }, P));
      this.evSegno = mk('g', {}, P);
      this.storicoG = mk('g', {}, P);

      // linea illuminata del caso che passa dalla porta
      this.discesa = mk('path', { class: 'luce', opacity: 0 }, P);

      this.corsie = {};
      CORSIE.forEach((tipo, k) => {
        const y = ys[k];
        const nome = DN.eventi.TIPI[tipo].titolo.replace(/<[^>]+>/g, '');
        mk('path', { d: `M${CF_PALLINO} ${y}H${CF_BOX.x}`, class: 'filo-rosso' }, P);
        mk('path', { d: `M${CF_ICONE} ${y}H${CF_BOX.x + CF_BOX.w}`, class: 'tratteggio' }, P);
        mk('path', { d: `M${CF_BOX.x + CF_BOX.w} ${y}H${CF_CONT.x}`, class: 'filo' }, P);
        const luce = mk('path', { class: 'luce', opacity: 0 }, P);
        const pallino = mk('circle', { cx: CF_PALLINO, cy: y, r: 7.5, fill: SPENTO }, P);
        mk('title', {}, pallino).textContent = nome + ': si accende a ogni caso nuovo';
        sposta(segno(P, tipo, 8.5, 2.4), (CF_BOX.x + CF_ICONE) / 2, y);
        const porta = mk('circle', { cx: CF_PORTA, cy: y, r: 8, class: 'porta' }, P);
        const g = mk('g', {}, P);
        mk('rect', { x: CF_CONT.x, y: y - CF_CONT.h / 2, width: CF_CONT.w, height: CF_CONT.h, class: 'scatola' }, g);
        const num = mk('text', { x: CF_CONT.x + CF_CONT.w / 2, y: y + 6.5, class: 'conta' }, g);
        num.textContent = '00';
        mk('title', {}, g).textContent = nome + ': casi registrati nella seduta (fino al reset)';
        const resto = mk('text', { x: CF_PARTENZA - 5, y: y - 10, class: 'coda-n' }, P);
        this.corsie[tipo] = { y, luce, pallino, porta, num, resto, coda: [], n: 0, acceso: -1e9, luceT: -1e9, qa: -1, nascosti: 0 };
      });
      this.gettoni = mk('g', {}, P);

      this.porta = null; this.portaLibera = 0; this.discesaT = -1e9;
      this.registrati = []; this.registratoT = -1e9; this._evSimbolo = null;   // più recente per primo
      this.visto = this.app.eventi ? this.app.eventi.seq : 0;
      this._confEventi = 0;
      this._evVer = -1;
      this._disegnaEvento();
    }

    /* righe 2 e 3 della tabella: i due casi arrivati prima dell'ultimo */
    _disegnaStorico() {
      const G = this.storicoG;
      G.textContent = '';
      this.registrati.slice(1, 3).forEach((e, n) => {
        const c = (CF_TAB.righe[n + 1] + CF_TAB.righe[n + 2]) / 2;
        const rr = righe(e.testo, 66, 3);
        const y0 = c - (rr.length - 1) * 17 / 2 + 4.5;
        rr.forEach((r, k) => {
          const t = mk('text', { x: CF_TESTO_X, y: (y0 + k * 17).toFixed(1), class: 'storico' + (n === 0 ? ' recente' : '') }, G);
          scriviRiga(t, r);
        });
        sposta(segno(G, e.tipo, 10, 2.6), CF_PORTA, c);
      });
    }

    /* riga 1 della tabella: l'ultimo caso passato dalla porta */
    _disegnaEvento() {
      this._disegnaStorico();
      const e = this.registrati[0];
      this.evSegno.textContent = '';
      this._evSimbolo = null;
      if (!e) {
        scriviRiga(this.evTitolo, []);
        const r = righe(TESTO_VUOTO, 58, 3);
        this.evTesto.forEach((t, k) => scriviRiga(t, r[k] || []));
        return;
      }
      scriviRiga(this.evTitolo, righe(e.titolo, 70, 1)[0]);
      const r = righe(e.testo, 58, 3);
      this.evTesto.forEach((t, k) => scriviRiga(t, r[k] || []));
      this._evSimbolo = segno(this.evSegno, e.tipo, 17, 3.4);
      sposta(this._evSimbolo, CF_PORTA, CF_SIMBOLO_Y, 0.35);
      this._evFermo = false;
    }

    _resetConflitti() {
      this.gettoni.textContent = '';
      CORSIE.forEach((tipo) => {
        const c = this.corsie[tipo];
        c.coda = []; c.n = 0; c.num.textContent = '00'; c.resto.textContent = ''; c.nascosti = 0;
        c.luceT = -1e9; c.acceso = -1e9; c.porta.classList.remove('attiva');
      });
      this.porta = null; this.portaLibera = 0; this.discesaT = -1e9;
      this.discesa.setAttribute('opacity', 0);
      this.registrati = [];
      this.visto = this.app.eventi.seq;
      this._disegnaEvento();
    }

    /* corsie, coda e porta: a ogni frame */
    _corsie(now) {
      // passo di tempo mai negativo (tempi di frame fuori ordine)
      const dt = U.clamp((now - (this._cfT || now)) / 1000, 0, 0.1);
      this._cfT = Math.max(now, this._cfT || now);
      const E = this.app.eventi;

      // casi nuovi: un'icona all'inizio della corsia, il pallino si accende
      if (E.seq > this.visto) {
        E.lista.forEach((e) => {
          if (e.id <= this.visto) return;
          const c = this.corsie[e.tipo];
          if (!c) return;
          const tok = { e, x: CF_PARTENZA, el: segno(this.gettoni, e.tipo, 5, 1.8) };
          sposta(tok.el, tok.x, c.y);
          c.coda.push(tok);
          c.acceso = now;
        });
        this.visto = E.seq;
      }

      CORSIE.forEach((tipo) => {
        const c = this.corsie[tipo];
        let testa = -Infinity, nascosti = 0;
        c.coda.forEach((tok, k) => {
          let meta = CF_TESTA - k * CF_PASSO;
          if (meta < CF_PARTENZA) { meta = CF_PARTENZA; nascosti++; }
          if (tok.x < meta) {
            tok.x = Math.min(meta, tok.x + CF_V_CORSA * dt);
            sposta(tok.el, tok.x, c.y);
            testa = Math.max(testa, tok.x);
          }
        });
        // icone ferme all'inizio, una sopra l'altra: "+n" ne dice quante sotto la prima
        if (nascosti !== c.nascosti) { c.nascosti = nascosti; c.resto.textContent = nascosti > 1 ? '+' + (nascosti - 1) : ''; }
        if (testa > -Infinity) { c.luceT = now; c.luce.setAttribute('d', `M${CF_PARTENZA} ${c.y}H${testa.toFixed(1)}`); }
        c.luce.setAttribute('opacity', U.clamp(1 - (now - c.luceT) / CF_LUCE_MS, 0, 1).toFixed(2));
        const qa = Math.round(U.clamp(1 - (now - c.acceso) / CF_ACCESO_MS, 0, 1) * 30);
        if (qa !== c.qa) { c.qa = qa; c.pallino.setAttribute('fill', lerpColore(SPENTO, ROSSO, Math.sqrt(qa / 30))); }
      });

      // porta: passa il caso più vecchio fra le teste di coda arrivate
      if (!this.porta && now >= this.portaLibera) {
        let best = null, bc = null;
        CORSIE.forEach((tipo) => {
          const c = this.corsie[tipo], t = c.coda[0];
          if (t && t.x >= CF_TESTA - 0.5 && (!best || t.e.id < best.e.id)) { best = t; bc = c; }
        });
        if (best) {
          bc.coda.shift();
          bc.porta.classList.add('attiva');
          this.porta = { tok: best, c: bc, t0: now };
        }
      }
      if (this.porta) {
        const Po = this.porta, y0 = Po.c.y;
        const l1 = CF_PORTA - CF_TESTA, l2 = CF_SIMBOLO_Y - y0;
        const d = (now - Po.t0) / 1000 * CF_V_PORTA;
        const x = Math.min(CF_PORTA, CF_TESTA + d), y = y0 + U.clamp(d - l1, 0, l2);
        sposta(Po.tok.el, x, y);
        this.discesa.setAttribute('d', `M${CF_TESTA} ${y0}H${x.toFixed(1)}` + (d > l1 ? `V${y.toFixed(1)}` : ''));
        this.discesa.setAttribute('opacity', 1);
        this.discesaT = now;
        if (d >= l1 + l2) {
          Po.c.n++;
          Po.c.num.textContent = String(Po.c.n).padStart(2, '0');
          Po.c.porta.classList.remove('attiva');
          Po.tok.el.remove();
          this.registrati.unshift(Po.tok.e);
          this.registrati.length = Math.min(this.registrati.length, 3);
          this.registratoT = now;
          this._disegnaEvento();
          this.porta = null;
          this.portaLibera = now + CF_PAUSA_MS;
        }
      } else {
        this.discesa.setAttribute('opacity', U.clamp(1 - (now - this.discesaT) / CF_LUCE_MS, 0, 1).toFixed(2));
      }

      // il segno grande della tabella cresce dall'icona che arriva
      if (this._evSimbolo && !this._evFermo) {
        const t = U.clamp((now - this.registratoT) / CF_COMPARE_MS, 0, 1);
        sposta(this._evSimbolo, CF_PORTA, CF_SIMBOLO_Y, 0.35 + 0.65 * (1 - Math.pow(1 - t, 3)));
        this._evFermo = t >= 1;
      }
    }

    /* ---------------------------------------------------------------
       Schede sulla tavola (vista fissa: niente zoom né trascinamento)
       --------------------------------------------------------------- */
    _bindMap() {
      const canvas = this.app.renderer.canvas;
      const tip = document.getElementById('tooltip');
      const R = this.app.renderer, T = this.app.territory;
      const pct = (x) => Math.round(x * 100) + '%';
      // scheda dell'area di conflitto (rosso del livello 2): costo per entrambe le specie
      const COSTI = {
        pascolo: ['Bovini e ovicaprini esposti alla predazione. Ogni animale ucciso apre un debito.', 'Si nutre al pascolo. Esposizione all\'uccisione.'],
        abitato: ['presenze vicino alle case, paura', 'Attraversamento tra cani e luci. Esposizione all\'uccisione.']
      };
      // scala grafica: "1 KM" sopra la barra
      const barra = document.querySelector('.map-scala-barra'), etichetta = document.querySelector('.map-scala-km');
      const cellaKm = DN.datiLessinia.meta.cella_m / 1000;
      R.onView = () => {
        const kmPx = cellaKm / R.k;
        const passi = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10];
        let km = passi[0];
        passi.forEach((p) => { if (p / kmPx <= 140 * R.u) km = p; });
        barra.style.width = (km / kmPx).toFixed(1) + 'px';
        etichetta.textContent = km < 1 ? Math.round(km * 1000) + ' M' : km + ' KM';
      };
      R.onView();

      canvas.addEventListener('mousemove', (e) => {
        const r = canvas.getBoundingClientRect();
        const mx = e.clientX - r.left, my = e.clientY - r.top;
        const h = R.hit(mx, my);
        R.hover = h;
        if (!h) { tip.hidden = true; return; }
        let html = '', cls = 'tooltip';
        if (h.tipo === 'evento') {
          const n = h.n;
          cls += ' conflitto';
          html = `<div class="tt-title">${n.titolo} [momento ${n.momento}]</div><div class="tt-sub">evento simulato della seduta${n.causa ? ' · causa: ' + n.causa : ''}</div><div>${n.testo}</div>`;
        } else if (h.tipo === 'nodo') {
          const n = h.n;
          cls += ' conflitto';
          html = `<div class="tt-title">${n.titolo}</div><div class="tt-row"><b class="specie">Homo sapiens</b><span>${n.umano}</span></div><div class="tt-row"><b class="specie">Canis lupus</b><span>${n.lupo}</span></div>`;
        } else {
          const d = T.descriviCella(h.i);
          const dove = h.malga ? 'Malga · ' + (h.malga.nome || '') : h.luogo ? 'presso ' + h.luogo.nome : '';
          html = `<div class="tt-title">${d.uso}${d.strada ? ' · strada' : ''}</div>${dove ? `<div class="tt-sub">${dove}</div>` : ''}
            <div class="tt-row"><b class="specie">Canis lupus</b><span>presenza ${pct(d.lupo)}</span></div>
            <div class="tt-row"><b class="specie">Homo sapiens</b><span>presenza ${pct(d.umano)}</span></div>`;
          if (R.livello >= 2 && d.conflitto >= DN.territory.SOGLIA_SINTESI) {
            const c = COSTI[d.pascolo ? 'pascolo' : 'abitato'];
            cls += ' conflitto';
            html += `<div class="tt-sep">Area di conflitto · intensità ${pct(d.conflitto)}</div>
              <div class="tt-row"><b class="specie">Homo sapiens</b><span>${c[0]}</span></div><div class="tt-row"><b class="specie">Canis lupus</b><span>${c[1]}</span></div>`;
          }
        }
        tip.hidden = false;
        tip.className = cls;
        tip.innerHTML = html;
        const tw = tip.offsetWidth, th = tip.offsetHeight;
        let x = mx + 16, y = my - th - 12;
        if (x + tw > r.width - 6) x = mx - tw - 16;
        if (y < 6) y = my + 16;
        tip.style.left = x + 'px'; tip.style.top = y + 'px';
      });
      canvas.addEventListener('mouseleave', () => { tip.hidden = true; R.hover = null; });
    }

    apriConsole() { window.open('console.html', 'dn-console', 'popup,width=1400,height=760'); }

    _bindKeys() {
      window.addEventListener('keydown', (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const k = e.key.toLowerCase();
        if (k === 'd') this.toggleDebug();
        else if (k === 'r') this.app.reset();
        else if (k === 'c') this.apriConsole();
        else if (k === 't') window.open('trattato.html', 'dn-trattato', 'popup,width=1500,height=1000');
        else if (k === '1' || k === '2' || k === '3') this.app.setLivello(+k);
        else if (k === 'f') {
          if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
          else document.exitFullscreen && document.exitFullscreen();
        }
      });
    }

    _bindButtons() {
      document.getElementById('btn-console').addEventListener('click', () => this.apriConsole());
      document.getElementById('btn-midi').addEventListener('click', async () => {
        const a = new DN.input.MidiAdapter(this.bus);
        try { await a.connect(); } catch (e) { a.status = 'errore: ' + e.message; }
        document.getElementById('dev-status').textContent = 'MIDI — ' + a.status;
      });
      document.getElementById('btn-serial').addEventListener('click', async () => {
        const a = new DN.input.SerialAdapter(this.bus, { livello: (n) => this.app.setLivello(n) });
        try { await a.connect(); } catch (e) { a.status = 'errore: ' + e.message; }
        document.getElementById('dev-status').textContent = 'Seriale — ' + a.status;
      });
    }

    toggleDebug() {
      this.debug = !this.debug;
      document.getElementById('debug').hidden = !this.debug;
    }

    /* ---------------------------------------------------------------
       Aggiornamento a ogni frame
       --------------------------------------------------------------- */
    frame(now) {
      const sim = this.app.sim, bus = this.bus, res = sim.result;

      // verbi: valore e direzione dell'ultimo movimento (pieno mentre si muove)
      for (const id in this.verbi) {
        const v = bus.values[id], o = this.verbi[id];
        const d = v - this.prec[id];
        const muove = Math.abs(d) > 0.01;
        if (muove) this.dir[id] = d > 0 ? 1 : -1;
        this.prec[id] = v;
        const n = String(Math.round(v)).padStart(2, '0');
        const chiave = n + this.dir[id] + muove;
        if (o.ultimo === chiave) continue;
        o.ultimo = chiave;
        o.num.textContent = n;
        const x = o.fx, y = o.fy;
        o.freccia.setAttribute('d', this.dir[id] > 0 ? `M${x - 3.6} ${y + 3}L${x} ${y - 3.6}L${x + 3.6} ${y + 3}Z` : `M${x - 3.6} ${y - 3}L${x} ${y + 3.6}L${x + 3.6} ${y - 3}Z`);
        o.freccia.setAttribute('class', 'verbo-f' + (muove ? ' muove' : ''));
      }

      // quadranti
      QUADRANTI.forEach((q) => {
        const o = this.quadranti[q.id];
        const vu = res.umano[q.id], vl = res.lupo[q.id];
        const nu = Math.round(vu / 100 * TACCHE), nl = Math.round(vl / 100 * TACCHE);
        if (nu !== o.nu) { o.tacche.umano.forEach((t, k) => t.setAttribute('stroke', k < nu ? '#3B3534' : '#F3F0EE')); o.nu = nu; }
        if (nl !== o.nl) { o.tacche.lupo.forEach((t, k) => t.setAttribute('stroke', k < nl ? '#A89287' : '#F3F0EE')); o.nl = nl; }
        const tu = String(Math.round(vu)), tl = String(Math.round(vl));
        if (o.vu.textContent !== tu) o.vu.textContent = tu;
        if (o.vl.textContent !== tl) o.vl.textContent = tl;
      });

      // elementi: il piolo diventa rosso mentre il valore cambia
      if (!this._tagT || now - this._tagT > 250) {
        this._tagT = now;
        this.tags.forEach((g) => {
          const v = res.elementi[g.d.v];
          if (g.prec !== null && Math.abs(v - g.prec) > 0.15) g.t = now;
          g.prec = v;
          g.piolo.classList.toggle('cambia', now - g.t < 1200);
          const s = `${g.d.t}: ${Math.round(v)} (simulato)`;
          if (g.title.textContent !== s) g.title.textContent = s;
        });
      }

      // stato del conflitto (0–100): legge quello che mostrano le corsie
      //   0,5 × eventi:    Σ intensità di □ e × negli ultimi CF_MOMENTI gesti / (1,5 × CF_MOMENTI)
      //   0,3 × corridoi:  quota della lunghezza dei corridoi contesa / 40%
      //   0,2 × trappole:  numero di ▽ / 10
      // (ogni termine tagliato a 1)
      const E = this.app.eventi;
      if (E.versione !== this._evVer) {
        this._evVer = E.versione;
        this._confEventi = E.ultimi(CF_MOMENTI).reduce((t, e) => t + (e.tipo === 'bestiame' || e.tipo === 'ucciso' ? e.intensita : 0), 0);
      }
      const cEv = U.clamp(this._confEventi / (1.5 * CF_MOMENTI), 0, 1);
      const cCo = U.clamp((this.app.corridors.stats.conteso || 0) / 40, 0, 1);
      const cTr = U.clamp(this.app.territory.trappole.length / 10, 0, 1);
      const conf = 100 * (0.5 * cEv + 0.3 * cCo + 0.2 * cTr);
      this._confParti = [cEv, cCo, cTr];

      // stato della convivenza: squilibrio tra le necessità e conflitto
      const media = (o) => (o.risorse + o.spazi + o.limiti + o.continuita) / 4;
      const squilibrio = Math.abs(media(res.umano) - media(res.lupo));
      const target = U.clamp((squilibrio - 6) / 30, 0, 1) * 0.6 + U.clamp((conf - 20) / 50, 0, 1) * 0.4;
      this.inst += (target - this.inst) * 0.05;
      const instabile = this.inst >= 0.35;
      const etichetta = instabile ? 'INSTABILE' : 'STABILE';
      const qi = Math.round(this.inst * 40);
      if (this._convKey !== etichetta + qi) {
        this._convKey = etichetta + qi;
        this.convTesto.textContent = etichetta;
        this.convTesto.style.fill = lerpColore('#3B3534', '#D6D6D6', U.clamp(this.inst / 0.8, 0, 1));
        const meta = (etichetta.length * 0.6 * 18 + (etichetta.length - 1) * 1.5) / 2;
        const a = 2361 - meta - 8, b = 2361 + meta + 8;
        const amp = this.inst * 7;
        const zig = (x0, x1) => {
          if (amp < 0.3) return `M${x0} 102H${x1}`;
          const n = Math.max(2, Math.round((x1 - x0) / 7));
          let d = `M${x0} 102`;
          for (let i = 1; i <= n; i++) d += `L${(x0 + (x1 - x0) * i / n).toFixed(1)} ${i === n ? 102 : (102 + (i % 2 ? -amp : amp)).toFixed(1)}`;
          return d;
        };
        this.convLinee.setAttribute('d', zig(2241, a) + zig(b, 2482));
        this.convPunti.setAttribute('d', `M${a} 102h0M${b} 102h0`);
      }

      // stato del conflitto: barra a tacche
      this.conf += (conf - this.conf) * 0.08;
      const nb = Math.round(this.conf / 100 * CF_BARRA.n);
      if (nb !== this._nb) {
        this._nb = nb;
        this.barre.forEach((b, i) => b.classList.toggle('piena', i < nb));
        this.barraTitolo.textContent = `Stato del conflitto: ${Math.round(this.conf)} su 100 (simulato)`;
      }

      // corsie dei conflitti e tabella
      this._corsie(now);

      const Fp = this._fps;
      Fp.n++;
      if (now - Fp.t > 1000) { Fp.v = Fp.n * 1000 / (now - Fp.t); Fp.n = 0; Fp.t = now; }
      if (this.debug && (!this._dbgT || now - this._dbgT > 250)) { this._dbgT = now; this._renderDebug(); }
    }

    _renderDebug() {
      const app = this.app, sim = app.sim, bus = this.bus, res = sim.result;
      const f = (x) => (x === undefined ? '  -  ' : x.toFixed(1).padStart(5));
      let s = 'SLIDER         valore target  moto  presa\n';
      this.cfg.SLIDERS.forEach((sl) => {
        s += sl.id.padEnd(14) + f(bus.values[sl.id]) + '  ' + f(sim.targets[sl.id]) + ' ' + f(sim.motion[sl.id]) + '  ' + (bus.isHeld(sl.id) ? Array.from(bus.holds[sl.id]).join(',') : '') + '\n';
      });
      s += '\nTERRITORIO\n';
      Object.entries(res.elementi).forEach(([k, v]) => { s += k.padEnd(20) + f(v) + '\n'; });
      s += '\nNECESSITÀ       umano  lupo\n';
      this.cfg.NECESSITA.forEach(({ id: b }) => { s += b.padEnd(14) + f(res.umano[b]) + '  ' + f(res.lupo[b]) + '\n'; });
      s += '\nattrito (conflitto, livello 2) ' + app.territory.attrito.toFixed(2) + '\n';
      s += 'convivenza (instabilità) ' + this.inst.toFixed(2) + '\n';
      const cp = this._confParti || [0, 0, 0];
      s += 'conflitto ' + this.conf.toFixed(1) + '  (eventi ' + cp[0].toFixed(2) + '  corridoi ' + cp[1].toFixed(2) + '  trappole ' + cp[2].toFixed(2) + ')\n';
      s += 'in coda  ' + CORSIE.map((t) => t + ' ' + this.corsie[t].coda.length).join('  ') + '\n';
      const st = app.corridors.stats;
      s += '\nCORRIDOI (% lunghezza)\n';
      DN.corridors.STATI.forEach((k) => { s += k.padEnd(14) + f(st[k]) + '\n'; });
      const md = app.eventi.medie(res);
      s += '\nLIVELLO 3  media □ ' + md.bestiame.toFixed(2) + '  media × ' + md.ucciso.toFixed(2) + '  trappole ' + app.territory.trappole.length + '\n';
      s += '\nTAVOLA\n';
      Object.entries(app.territory.stats).forEach(([k, v]) => { s += k.padEnd(16) + (typeof v === 'number' ? f(v) : v) + '\n'; });
      s += '\nEVENTI  momento ' + app.eventi.momento + '  (gesti conclusi ' + sim.gestiConclusi + ')  totale ' + app.eventi.lista.length + '\n';
      s += 'console ' + (performance.now() - (app.consoleVista || -1e9) < 3000 ? 'collegata' : 'non collegata') + '\n';
      s += '\nfps ' + this._fps.v.toFixed(0) + '\n';
      document.getElementById('debug-text').textContent = s;
    }
  }

  DN.ui = { UI };

})(window.DN = window.DN || {});
