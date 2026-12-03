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

  /* ---------------- NECESSITÀ (Figma "Nuovo lato destro interfaccia") -----
     Quattro colonne, una per necessità. In ogni colonna, dall'alto: verbo
     di Homo sapiens (valore dello slider), elemento del territorio, pallino
     e barra della necessità di Homo sapiens, nome della necessità, barra e
     pallino di Canis lupus, elemento, verbo di Canis lupus.
     Ogni elemento sta sotto lo slider che lo muove di più (simulation.js,
     ELEMENTI). Quando uno slider si muove si accendono (bordo nero
     più spesso, pallino pieno di nero):
       - il riquadro del verbo;
       - gli elementi che cambiano, e il filo verbo → elemento se l'elemento
         dipende da quel verbo;
       - il pallino delle necessità che cambiano, e il filo elemento →
         pallino se l'elemento pesa su quella necessità (NECESSITA).
     Barre: 25 tacche fini; piene nel colore della specie (lo stesso della
     mappa e della legenda), vuote nello stesso colore al 15%.
     Stato della convivenza: STABILE / INSTABILE; con STABILE le due teste
     sono piene, con INSTABILE solo contorno. Misure in unità del riferimento (2576 × 1449). */
  const NE_COL = { x: 1725, passo: 203, w: 177 };
  const NE_Y = {
    umano: { verbo: 215, elem: 272.3, gomito: 321.2, pallino: 355.9, barra: 376 },
    lupo:  { verbo: 642.4, elem: 586.3, gomito: 568.8, pallino: 532.3, barra: 482.6 },
    nome: 451.1
  };
  const NE_H = 35, NE_BARRA_H = 30.4, NE_R = 7.9, NE_PX = 7.5;
  const NE_TACCHE = 25, NE_TACCA_W = 3.8;
  const NE_ACCESO_MS = 1200;   // quanto resta acceso dopo l'ultimo cambiamento
  const NE_PASSO_MS = 150;     // ogni quanto si confrontano i valori
  // allineamento della seduta (seduta.js): le colonne si accendono a onda,
  // da sinistra a destra; le barre si riempiono e si svuotano in ONDA_BARRA_MS
  const ONDA_COLONNA_MS = 120, ONDA_LUPO_MS = 60, ONDA_BARRA_MS = 1100, ONDA_INIZIO_MS = 250;
  const COLONNE = [
    { id: 'risorse',    umano: { verbo: 'allevare',   el: 'animali',        t: 'Greggi e pascoli' },
                        lupo:  { verbo: 'nutrirsi',     el: 'selvaggina', t: 'Selvaggina' } },
    { id: 'spazi',      umano: { verbo: 'abitare',    el: 'infrastrutture', t: 'Infrastrutture' },
                        lupo:  { verbo: 'attraversare', el: 'corridoi',   t: 'Corridoi' } },
    { id: 'limiti',     umano: { verbo: 'presidiare', el: 'cani',           t: 'Cani da guardiania' },
                        lupo:  { verbo: 'confinare',    el: 'incontri',   t: 'Incontri' } },
    { id: 'continuita', umano: { verbo: 'monitorare', el: 'uccisioni',      t: 'Uccisioni' },
                        lupo:  { verbo: 'riprodursi',   el: 'branchi',    t: 'Gruppi' } }
  ];
  const NOME_SPECIE = { umano: 'Homo sapiens', lupo: 'Canis lupus' };
  // stato della convivenza: riquadro, linea, testo
  const SC = { x: 1725.4, y: 106.4, w: 370.7, h: 53.5, linea: 135.9, testo: 1915.6, base: 143, a: 1785, b: 2030 };
  // teste delle due specie (unità del Figma, scala 1,1684), stesso colore della mappa
  const TESTE = {
    umano: { x: 1749.4, y: 112.8, d: 'M0 30V11C0 4.5 5 0 11.5 0C17 0 20.5 3.5 21.5 8L26 15L22.5 16V23H20V30Z', occhio: [17, 9.5, 1.8] },
    lupo:  { x: 2034.8, y: 114, d: 'M0 7.5H2.5L3 11L24.5 0L27 7.5L36 0V28.5H0Z', occhio: [26.3, 15.3, 2.6], denti: [3.5, 7.5, 11.5, 15.5] }
  };

  /* ---------------- CONFLITTI (Figma "Nuovo lato destro interfaccia") ------
     Quattro corsie, una per segno (□ // × ▽). Ogni caso nuovo (eventi.js)
     accende il pallino della sua corsia e parte come icona lungo la linea
     tratteggiata, illuminandola. A destra c'è una sola porta per tutte le
     corsie: un caso alla volta, il più vecchio fra quelli arrivati, passa
     dal cerchio, scende lungo la linea verticale e diventa la prima riga
     della tabella; il contatore della sua corsia sale di uno. Gli altri
     restano in coda sulla corsia. La tabella è lo storico dei casi: a ogni
     arrivo il caso della riga 1 scende in riga 2 e quello della riga 2 in
     riga 3. Contatori e tabella si azzerano con il reset.
     La sezione si vede solo al livello 3 della mappa. Ai livelli 1 e 2
     è spenta (quasi trasparente, in grigio) e un'etichetta invita ad
     attivare il livello 3; intanto gira lo stesso, e il pallino rosso
     dell'etichetta si accende a ogni caso nuovo. */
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
  const CF_V_CORSA = 220;     // unità al secondo sulla corsia
  const CF_V_PORTA = 240;     // unità al secondo dalla testa della coda alla tabella
  const CF_PAUSA_MS = 3500;   // porta chiusa dopo ogni passaggio: il tempo per leggere la riga 1
  const CF_LUCE_MS = 1500;    // dissolvenza della linea illuminata
  const CF_ACCESO_MS = 2000;  // dissolvenza del pallino acceso
  const CF_COMPARE_MS = 500;  // il segno grande della tabella cresce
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
  function testa(parent, chi) {
    const T = TESTE[chi], g = mk('g', { transform: `translate(${T.x} ${T.y}) scale(1.1684)`, class: 'testa ' + chi }, parent);
    mk('path', { d: T.d }, g);
    mk('circle', { cx: T.occhio[0], cy: T.occhio[1], r: T.occhio[2], class: 'buco' }, g);
    (T.denti || []).forEach((dx) => mk('path', { d: `M${dx - 1.8} 19.5L${dx} 17.7L${dx + 1.8} 19.5L${dx} 21.3Z`, class: 'buco' }, g));
    mk('title', {}, g).textContent = NOME_SPECIE[chi];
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
       Pannello: NECESSITÀ (stato della convivenza, quattro colonne)
       e CONFLITTI (stato, corsie, storico dei casi)
       --------------------------------------------------------------- */
    _buildPannello() {
      const P = document.getElementById('pannello');
      const txt = (x, y, cls, s, extra) => { const t = mk('text', Object.assign({ x, y, class: cls }, extra || {}), P); t.textContent = s; return t; };

      // --- NECESSITÀ -----------------------------------------------------
      txt(2508, 151, 'titolo', 'NECESSITÀ', { 'text-anchor': 'end' });
      txt(1727, 99, 'titolo-s', 'STATO CONVIVENZA');
      mk('rect', { x: SC.x, y: SC.y, width: SC.w, height: SC.h, class: 'cornice' }, P);
      this.convLinee = mk('path', { class: 'filo', 'stroke-linejoin': 'round' }, P);
      this.convPunti = mk('path', { fill: 'none', stroke: '#8C8C8C', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, P);
      this.teste = [testa(P, 'umano'), testa(P, 'lupo')];
      this.convTesto = txt(SC.testo, SC.base, 'stato-conv', 'STABILE');

      const SIM = DN.simulation;
      this.colonne = COLONNE.map((C, k) => {
        const x0 = NE_COL.x + k * NE_COL.passo, w = NE_COL.w, cx = x0 + w / 2, px = x0 + NE_PX;
        const nomeN = this.cfg.NECESSITA.find((n) => n.id === C.id).nome;
        const col = { id: C.id };
        txt(cx, NE_Y.nome, 'nec-nome', nomeN);
        ['umano', 'lupo'].forEach((chi) => {
          const D = C[chi], Y = NE_Y[chi], su = chi === 'umano';
          const filo = (d) => mk('path', { d, class: 'filo ' + chi }, P);
          // fili sotto le scatole
          const f1 = filo(su ? `M${cx} ${Y.verbo + NE_H}V${Y.elem}` : `M${cx} ${Y.verbo}V${Y.elem + NE_H}`);
          const f2 = filo(su ? `M${cx} ${Y.elem + NE_H}V${Y.gomito}H${px}V${Y.pallino - NE_R}`
            : `M${cx} ${Y.elem}V${Y.gomito}H${px}V${Y.pallino + NE_R}`);
          // verbo: valore dello slider e nome
          const gv = mk('g', { class: 'ne-scatola ' + chi }, P);
          mk('rect', { x: x0, y: Y.verbo, width: w, height: NE_H, class: 'scatola' }, gv);
          const num = mk('text', { x: x0 + 34, y: Y.verbo + 24.5, class: 'verbo-n' }, gv);
          num.textContent = '50';
          const nomeV = this.nomi[D.verbo];
          mk('text', { x: x0 + 62, y: Y.verbo + 23.2, class: 'verbo-t' }, gv).textContent = nomeV[0] + nomeV.slice(1).toLowerCase();
          const sl = this.slider[D.verbo];
          mk('title', {}, gv).textContent = `${nomeV}: 0 = ${sl.sx}, 100 = ${sl.dx}`;
          // elemento del territorio
          const ge = mk('g', { class: 'ne-scatola ' + chi }, P);
          mk('rect', { x: x0, y: Y.elem, width: w, height: NE_H, class: 'scatola' }, ge);
          mk('text', { x: cx, y: Y.elem + 23.2, class: 'scatola-t' }, ge).textContent = D.t;
          const te = mk('title', {}, ge);
          // pallino e barra della necessità
          const pallino = mk('circle', { cx: px, cy: Y.pallino, r: NE_R, class: 'ne-pallino ' + chi }, P);
          const gb = mk('g', {}, P);
          const tacche = [];
          const passo = (w - NE_TACCA_W) / (NE_TACCHE - 1);
          for (let i = 0; i < NE_TACCHE; i++) {
            tacche.push(mk('rect', { x: (x0 + i * passo).toFixed(2), y: Y.barra, width: NE_TACCA_W, height: NE_BARRA_H, class: 'ne-tacca ' + chi }, gb));
          }
          const tb = mk('title', {}, gb);
          col[chi] = {
            D, num, gv, ge, te, pallino, tacche, tb, f1, f2, nomeN,
            // legami del modello: l'elemento dipende dal verbo? pesa sulla necessità?
            lega1: !!(SIM.ELEMENTI[D.el] && SIM.ELEMENTI[D.el][D.verbo]),
            lega2: !!(SIM.NECESSITA[chi][C.id] && SIM.NECESSITA[chi][C.id][D.el]),
            vT: -1e9, eT: -1e9, nT: -1e9, vP: null, eP: null, nP: null, n: -1, testo: ''
          };
        });
        return col;
      });

      // --- CONFLITTI -------------------------------------------------------
      // tutta la sezione sta in un gruppo: ai livelli 1 e 2 della mappa è spenta
      // (gira lo stesso: i casi si accumulano e si vedono al livello 3)
      const PC = mk('g', { class: 'sez-conflitti' }, P);
      const txtC = (x, y, cls, t, extra) => { const e = mk('text', Object.assign({ x, y, class: cls }, extra || {}), PC); e.textContent = t; return e; };
      txtC(1727, 816, 'titolo-s', 'STATO CONFLITTO');
      const gb = mk('g', {}, PC);
      mk('rect', { x: CF_BARRA.x, y: CF_BARRA.y, width: CF_BARRA.w, height: CF_BARRA.h, class: 'cornice' }, gb);
      this.barre = [];
      const pb = (CF_BARRA.w - 16) / CF_BARRA.n;
      for (let i = 0; i < CF_BARRA.n; i++) {
        this.barre.push(mk('rect', { x: (CF_BARRA.x + 8 + i * pb + 1.5).toFixed(1), y: CF_BARRA.y + 9, width: (pb - 4).toFixed(1), height: CF_BARRA.h - 18, class: 'tacca-c' }, gb));
      }
      this.barraTitolo = mk('title', {}, gb);
      txtC(2508, 873, 'titolo', 'CONFLITTI', { 'text-anchor': 'end' });

      const ys = CORSIE.map((_, k) => CF_BOX.y + CF_BOX.h * (k + 0.5) / CORSIE.length);
      // cornice delle corsie, colonna delle icone, linea verso la tabella
      mk('rect', { x: CF_BOX.x, y: CF_BOX.y, width: CF_BOX.w, height: CF_BOX.h, class: 'cornice' }, PC);
      mk('path', { d: `M${CF_ICONE} ${CF_BOX.y}V${CF_BOX.y + CF_BOX.h}`, class: 'cornice' }, PC);
      mk('path', { d: `M${CF_PORTA} ${ys[0]}V${CF_TAB.y}`, class: 'filo' }, PC);

      // tabella: storico dei casi, l'ultimo in alto
      const TB = CF_TAB, fondo = TB.righe[3];
      mk('rect', { x: TB.x, y: TB.y, width: TB.w, height: fondo - TB.y, class: 'tabella' }, PC);
      mk('path', { d: `M${TB.col} ${TB.y}V${fondo}`, class: 'tabella' }, PC);
      [1, 2].forEach((k) => mk('path', { d: `M${TB.x} ${TB.righe[k]}H${TB.x + TB.w}`, class: 'tabella' }, PC));
      this.evTitolo = mk('text', { x: CF_TESTO_X, y: 1150, class: 'ev-titolo' }, PC);
      this.evTesto = [0, 1, 2].map((k) => mk('text', { x: CF_TESTO_X, y: 1176 + k * 20, class: 'ev-testo' }, PC));
      this.evSegno = mk('g', {}, PC);
      this.storicoG = mk('g', {}, PC);

      // linea illuminata del caso che passa dalla porta
      this.discesa = mk('path', { class: 'luce', opacity: 0 }, PC);

      this.corsie = {};
      CORSIE.forEach((tipo, k) => {
        const y = ys[k];
        const nome = DN.eventi.TIPI[tipo].titolo.replace(/<[^>]+>/g, '');
        mk('path', { d: `M${CF_PALLINO} ${y}H${CF_BOX.x}`, class: 'filo-rosso' }, PC);
        mk('path', { d: `M${CF_ICONE} ${y}H${CF_BOX.x + CF_BOX.w}`, class: 'tratteggio' }, PC);
        mk('path', { d: `M${CF_BOX.x + CF_BOX.w} ${y}H${CF_CONT.x}`, class: 'filo' }, PC);
        const luce = mk('path', { class: 'luce', opacity: 0 }, PC);
        const pallino = mk('circle', { cx: CF_PALLINO, cy: y, r: 7.5, fill: SPENTO }, PC);
        mk('title', {}, pallino).textContent = nome + ': si accende a ogni caso nuovo';
        sposta(segno(PC, tipo, 8.5, 2.4), (CF_BOX.x + CF_ICONE) / 2, y);
        const porta = mk('circle', { cx: CF_PORTA, cy: y, r: 8, class: 'porta' }, PC);
        const g = mk('g', {}, PC);
        mk('rect', { x: CF_CONT.x, y: y - CF_CONT.h / 2, width: CF_CONT.w, height: CF_CONT.h, class: 'scatola' }, g);
        const num = mk('text', { x: CF_CONT.x + CF_CONT.w / 2, y: y + 6.5, class: 'conta' }, g);
        num.textContent = '00';
        mk('title', {}, g).textContent = nome + ': casi registrati nella seduta (fino al reset)';
        const resto = mk('text', { x: CF_PARTENZA - 5, y: y - 10, class: 'coda-n' }, PC);
        this.corsie[tipo] = { y, luce, pallino, porta, num, resto, coda: [], n: 0, acceso: -1e9, luceT: -1e9, qa: -1, nascosti: 0 };
      });
      this.gettoni = mk('g', {}, PC);

      // etichetta in sovraimpressione quando la sezione è spenta
      this.cfSezione = PC;
      const GO = this.cfAvviso = mk('g', { class: 'avviso-conflitti' }, P);
      const AV = { x: 1898, y: 1020, w: 440, h: 132 };
      mk('rect', { x: AV.x, y: AV.y, width: AV.w, height: AV.h, class: 'avviso-box' }, GO);
      this.cfAvvisoPallino = mk('circle', { cx: AV.x + 30, cy: AV.y + 39, r: 7.5, class: 'avviso-pallino' }, GO);
      mk('text', { x: AV.x + 50, y: AV.y + 48, class: 'titolo-s avviso-t' }, GO).textContent = 'IN REGISTRAZIONE';
      mk('text', { x: AV.x + 22, y: AV.y + 82, class: 'avviso-r' }, GO).textContent = 'I casi della seduta si accumulano anche ora.';
      mk('text', { x: AV.x + 22, y: AV.y + 106, class: 'avviso-r' }, GO).textContent = 'Attiva il livello 3 per consultarli · tasto 3';
      this._cfVisibile = null;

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
        else if (k === 'a') this.app.seduta.avvia();       // come il tasto DEBUG della console
        else if (k === 'x') this.app.seduta.concludi();    // come il tasto di chiusura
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
        document.getElementById('dev-status').textContent = 'MIDI — ' + await this.app.collegaMidi();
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
    /* allineamento della seduta: per durata ms il pannello fa l'onda */
    allinea(durata) { this._allinea = { t0: performance.now() + ONDA_INIZIO_MS, fine: performance.now() + durata }; }

    /* tacche accese in fase p di una barra da n tacche, verso il valore reale:
       0 → 100 (fino a 0,4), 100 → 0 (fino a 0,8), 0 → valore reale (fino a 1),
       una tacca alla volta. Prima della sua finestra la barra è vuota, dopo
       mostra il valore reale. */
    _riavvio(p, n, reale) {
      if (p <= 0) return 0;
      if (p < 0.4) return Math.ceil(p / 0.4 * n);
      if (p < 0.8) return Math.floor((0.8 - p) / 0.4 * n);
      if (p < 1) return Math.round((p - 0.8) / 0.2 * reale);
      return reale;
    }

    /* fase dell'onda per un ritardo: 0 prima, 0–1 durante, oltre 1 dopo */
    _onda(now, ritardo) { return (now - this._allinea.t0 - ritardo) / ONDA_BARRA_MS; }

    frame(now) {
      const sim = this.app.sim, bus = this.bus, res = sim.result;
      // fine dell'allineamento: si torna ai valori veri (si ridisegna tutto)
      let onda = !!this._allinea && now < this._allinea.fine;
      if (this._allinea && !onda) {
        this._allinea = null;
        this.colonne.forEach((col) => ['umano', 'lupo'].forEach((chi) => { col[chi].n = -1; col[chi].acceso = null; }));
        this._nb = null; this._cfVisibile = null;
      }

      // NECESSITÀ: valori degli slider, barre, accensioni
      const campiona = !this._neT || now - this._neT >= NE_PASSO_MS;
      if (campiona) this._neT = now;
      this.colonne.forEach((col, c) => {
        ['umano', 'lupo'].forEach((chi) => {
          const o = col[chi], D = o.D;
          if (onda) {
            // solo la barra: 0 → 100 → 0 → valore della tavola; il resto è spento
            const p = this._onda(now, c * ONDA_COLONNA_MS + (chi === 'lupo' ? ONDA_LUPO_MS : 0));
            const nt = this._riavvio(p, NE_TACCHE, Math.round(res[chi][col.id] / 100 * NE_TACCHE));
            if (nt !== o.n) { o.n = nt; o.tacche.forEach((r, i) => r.classList.toggle('piena', i < nt)); }
            if (o.acceso !== 'onda') {
              o.acceso = 'onda';
              [o.gv, o.ge, o.pallino, o.f1, o.f2].forEach((e) => e.classList.remove('acceso'));
            }
            return;
          }
          const v = bus.values[D.verbo], e = res.elementi[D.el], n = res[chi][col.id];
          if (campiona) {
            if (o.vP !== null && Math.abs(v - o.vP) > 0.05) o.vT = now;
            if (o.eP !== null && Math.abs(e - o.eP) > 0.05) o.eT = now;
            if (o.nP !== null && Math.abs(n - o.nP) > 0.05) o.nT = now;
            o.vP = v; o.eP = e; o.nP = n;
          }
          const t = String(Math.round(v)).padStart(2, '0');
          if (o.num.textContent !== t) o.num.textContent = t;
          const vOn = now - o.vT < NE_ACCESO_MS, eOn = now - o.eT < NE_ACCESO_MS, nOn = now - o.nT < NE_ACCESO_MS;
          const chiave = '' + +vOn + +eOn + +nOn;
          if (o.acceso !== chiave) {
            o.acceso = chiave;
            o.gv.classList.toggle('acceso', vOn);
            o.ge.classList.toggle('acceso', eOn);
            o.pallino.classList.toggle('acceso', nOn);
            o.f1.classList.toggle('acceso', vOn && eOn && o.lega1);
            o.f2.classList.toggle('acceso', eOn && nOn && o.lega2);
          }
          const nt = Math.round(n / 100 * NE_TACCHE);
          if (nt !== o.n) { o.n = nt; o.tacche.forEach((r, i) => r.classList.toggle('piena', i < nt)); }
          if (campiona) {
            const s = `${o.nomeN} di ${NOME_SPECIE[chi]}: ${Math.round(n)} su 100 (simulato)`;
            if (o.tb.textContent !== s) o.tb.textContent = s;
            const se = `${o.D.t}: ${Math.round(e)} su 100 (simulato)`;
            if (o.te.textContent !== se) o.te.textContent = se;
          }
        });
      });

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
        this.teste.forEach((g) => g.classList.toggle('vuota', instabile));
        this.convTesto.style.fill = lerpColore('#3B3534', '#D6D6D6', U.clamp(this.inst / 0.8, 0, 1));
        const meta = (etichetta.length * 0.6 * 20 + (etichetta.length - 1) * 1.5) / 2;
        const a = SC.testo - meta - 8, b = SC.testo + meta + 8;
        const amp = this.inst * 7;
        const zig = (x0, x1) => {
          const Y = SC.linea;
          if (amp < 0.3) return `M${x0} ${Y}H${x1}`;
          const n = Math.max(2, Math.round((x1 - x0) / 7));
          let d = `M${x0} ${Y}`;
          for (let i = 1; i <= n; i++) d += `L${(x0 + (x1 - x0) * i / n).toFixed(1)} ${i === n ? Y : (Y + (i % 2 ? -amp : amp)).toFixed(1)}`;
          return d;
        };
        this.convLinee.setAttribute('d', zig(SC.a, a) + zig(b, SC.b));
        this.convPunti.setAttribute('d', `M${a} ${SC.linea}h0M${b} ${SC.linea}h0`);
      }

      // stato del conflitto: barra a tacche
      this.conf += (conf - this.conf) * 0.08;
      let nb = Math.round(this.conf / 100 * CF_BARRA.n);
      if (onda) {   // dopo le colonne, la barra del conflitto
        const p = this._onda(now, this.colonne.length * ONDA_COLONNA_MS);
        nb = this._riavvio(p, CF_BARRA.n, nb);
      }
      if (nb !== this._nb) {
        this._nb = nb;
        this.barre.forEach((b, i) => b.classList.toggle('piena', i < nb));
        this.barraTitolo.textContent = `Stato del conflitto: ${Math.round(this.conf)} su 100 (simulato)`;
      }

      // corsie dei conflitti e tabella
      this._corsie(now);

      // sezione CONFLITTI: visibile solo al livello 3 della mappa
      const cfVisibile = onda || (this.app.renderer.livello || 3) >= 3;
      if (cfVisibile !== this._cfVisibile) {
        this._cfVisibile = cfVisibile;
        this.cfSezione.classList.toggle('spenta', !cfVisibile);
        this.cfAvviso.classList.toggle('visibile', !cfVisibile);
      }
      if (!cfVisibile) {
        // il pallino dell'avviso si accende a ogni caso nuovo, anche a sezione spenta
        const acceso = CORSIE.some((t) => now - this.corsie[t].acceso < CF_ACCESO_MS);
        if (acceso !== this._cfAvvisoAcceso) { this._cfAvvisoAcceso = acceso; this.cfAvvisoPallino.classList.toggle('acceso', acceso); }
      }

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
      s += 'MIDI ' + (app.midi ? app.midi.status : '-') + '\n';
      if (app.midi && app.midi.access) s += 'MIDI ricevuti ' + (app.midi.ricevuti || 0) + ', ultimo ' + (app.midi.ultimoMsg ? ((performance.now() - app.midi.ultimoMsg) / 1000).toFixed(1) + ' s fa' : 'mai') + ', cambi di porta ' + (app.midi.cambiPorte - 1) + '\n';
      s += 'mappa ' + (app.tickHz || 0).toFixed(1) + ' tick/s (atteso ' + this.cfg.TEMPO.TICK_HZ + ')\n';
      s += 'console ' + (performance.now() - (app.consoleVista || -1e9) < 3000 ? 'collegata' : 'non collegata') + '\n';
      s += '\nfps ' + this._fps.v.toFixed(0) + '   risoluzione mappa ' + app.renderer.canvas.width + '×' + app.renderer.canvas.height + ' (dpr ' + app.renderer.dpr + ')\n';
      s += 'TEMPI (ms)       media    max 3 s\n';
      Object.entries(app.tempi || {}).forEach(([k, m]) => { s += k.padEnd(14) + f(m.media) + '  ' + f(m.max) + '\n'; });
      s += 'passi slider in ritardo (>50 ms) ' + (app.sliderRitardi || 0) + '\n';
      document.getElementById('debug-text').textContent = s;
    }
  }

  DN.ui = { UI };

})(window.DN = window.DN || {});
