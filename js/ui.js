/* =====================================================================
   UI — pannello destro della tavola, radar, schede sulla mappa, tasti, debug.
   Redesign dic 2026 (Figma "Interfaccia nuova - Territorio / Presenze /
   Conflitti", frame 1920 × 1080). Le misure qui sotto sono quelle del
   Figma, in px del frame: FK le riporta sul palco di 2576 × 1449 unità.
   Ingombri verticali dal frame Territorio; barre e dettagli dai frame
   Presenze e Conflitti.
   - NECESSITÀ: gli 8 verbi in 4 colonne (sopra Homo sapiens, sotto
     Canis lupus; ogni colonna è una coppia di config.COPPIE), con valore
     dello slider e barra; poi i quattro quadranti con il radar.
   - Radar: due quadrilateri, uno per specie. Ogni vertice sta sulla
     diagonale del suo quadrante (Risorse in alto a sinistra, Spazi in alto
     a destra, Limiti in basso a sinistra, Continuità in basso a destra) e
     si allontana dal centro quanto più quella necessità è soddisfatta.
   - Sotto, la sezione del livello della mappa: TERRITORIO (1),
     PRESENZE (2), CONFLITTI (3, l'ultimo caso della seduta come notizia).
   Gli slider sono in console.html: qui si leggono soltanto.
   ===================================================================== */
(function (DN) {
  'use strict';
  const U = DN.util;
  const NS = 'http://www.w3.org/2000/svg';

  const FK = 2576 / 1920;                                     // Figma → palco
  const UN = (n) => `calc(${(n * FK).toFixed(2)} * var(--u))`;

  /* ---------------- NECESSITÀ: verbi -------------------------------------- */
  const COL_X = [1284, 1441, 1597, 1754];      // colonne (Figma)
  const RIGA_Y = { umano: 102, lupo: 174 };    // testa del verbo (Figma)
  const VAL_DX = 135, VAL_DY = 31.5;           // valore: allineato a destra
  const BARRA = { dy: 40, w: 95 };             // barra: binario 20% e riempimento, 2 px
  // colonne = coppie: verbo di Homo sapiens sopra, di Canis lupus sotto.
  // Ordine dei fader di Homo sapiens sulla BCF2000 (main.js: COPPIE al contrario)
  const COLONNE = [
    { nec: 'continuita', umano: 'monitorare', lupo: 'riprodursi' },
    { nec: 'limiti',     umano: 'presidiare', lupo: 'confinare' },
    { nec: 'spazi',      umano: 'abitare',    lupo: 'attraversare' },
    { nec: 'risorse',    umano: 'allevare',   lupo: 'nutrirsi' }
  ];
  const NOME_SPECIE = { umano: 'Homo sapiens', lupo: 'Canis lupus' };

  /* ---------------- NECESSITÀ: quadranti e radar -------------------------- */
  const QUADRANTI = [
    { id: 'risorse',    x: 1284, y: 264, dir: [-1, -1], fine: 1419 },
    { id: 'spazi',      x: 1754, y: 264, dir: [+1, -1], fine: 1889 },
    { id: 'continuita', x: 1754, y: 639, dir: [+1, +1], fine: 1889 },
    { id: 'limiti',     x: 1284, y: 639, dir: [-1, +1], fine: 1419 }
  ];
  const RADAR = { cx: 1586, cy: 538, r0: 8, r: 160, lato: 10 };   // r: scarto massimo per asse a 100
  // necessità critica: sotto questo valore (quello scritto nel quadrante) il
  // vertice del radar diventa rosso, come le aree di conflitto
  const CRITICA = 30;
  // frase della necessità critica (config.NECESSITA[].critica): nel quadrante,
  // sotto le righe delle specie nei quadranti in alto, sopra il nome in quelli
  // in basso; testo grigio, senza fondo né cornice
  const FRASE = { dy: 92, sopra: 14, w: 235 };

  /* ---------------- sezione del livello ----------------------------------- */
  const LIV_TITOLO = { x: 1282, y: 761 };
  // righe di TERRITORIO e PRESENZE (Figma, testa del testo). Rispetto al Figma
  // le cifre scendono un po' (grandi 809 → 821, piccole 999,1 → 1009) e
  // le etichette piccole di poco (982,7 → 986): etichette e cifre erano attaccate
  const RIGHE = { etichetta: 819.9, grande: 821, etichettaPiccola: 986, piccolo: 1009 };
  // ogni caso resta almeno questo tempo: il tempo per leggerlo e trovarlo sulla
  // mappa. I casi in attesa restano tutti in coda, in ordine [16/12/2026: erano
  // 3500 ms e una coda di al massimo 3 casi, i più recenti; poi 7000 ms]
  const CF_PAUSA_MS = 5000;
  const NUCLEO_MIN_KM2 = 1;   // nuclei di Canis lupus (provvisorio): area di presenza minima per contare
  const NE_PASSO_MS = 400;    // ogni quanto si ricalcolano i numeri di territorio e presenze
  const MESI = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
  const VUOTO = {
    titolo: 'Nessun conflitto registrato',
    testo: 'L\'assenza di registrazioni non dimostra l\'assenza di <i>Canis lupus</i>.'
  };

  // allineamento della seduta (seduta.js): barre e radar fanno l'onda, colonna per colonna
  const ONDA_COLONNA_MS = 120, ONDA_LUPO_MS = 60, ONDA_BARRA_MS = 1100, ONDA_INIZIO_MS = 250;

  const mk = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  /* testo del pannello: x, y = angolo in alto a sinistra (Figma); destra: x è il bordo destro */
  function testo(parent, cls, x, y, html, destra) {
    const e = document.createElement('div');
    e.className = 't ' + cls + (destra ? ' dx' : '');
    e.style.left = UN(x); e.style.top = UN(y);
    if (html !== undefined) e.innerHTML = html;
    parent.appendChild(e);
    return e;
  }
  function blocco(parent, cls, x, y, w, h) {
    const e = document.createElement('div');
    e.className = cls;
    e.style.left = UN(x); e.style.top = UN(y);
    if (w !== undefined) e.style.width = UN(w);
    if (h !== undefined) e.style.height = UN(h);
    parent.appendChild(e);
    return e;
  }
  const dataBreve = (d) => d.getDate() + ' ' + MESI[d.getMonth()] + ' ' + d.getFullYear();
  const titolo1 = (s) => s[0] + s.slice(1).toLowerCase();

  class UI {
    constructor(app) {
      this.app = app;
      this.cfg = app.cfg;
      this.bus = app.bus;
      this.debug = false;
      this._fps = { n: 0, t: performance.now(), v: 0 };
      this.slider = {};
      this.cfg.SLIDERS.forEach((s) => { this.slider[s.id] = s; });

      this._buildPannello();
      this._bindMap();
      this._bindKeys();
      this._bindButtons();

      this.bus.on('reset', () => {
        if (this.app.eventi) this.app.eventi.reset();
        this._resetConflitti();
        this._rifNum = this._rifNec = null;   // dopo il reset non c'è un passaggio precedente
      });
    }

    /* ---------------------------------------------------------------
       Pannello
       --------------------------------------------------------------- */
    _buildPannello() {
      const P = document.getElementById('pannello');
      P.textContent = '';

      // --- NECESSITÀ: titolo e verbi ---------------------------------------
      testo(P, 't-titolo', 1283, 31.4, 'NECESSITÀ');
      this.colonne = COLONNE.map((C, k) => {
        const x = COL_X[k], col = { nec: C.nec };
        ['umano', 'lupo'].forEach((chi) => {
          const y = RIGA_Y[chi], sl = this.slider[C[chi]];
          const nome = testo(P, 't-verbo', x, y, titolo1(sl.nome));
          nome.title = `${titolo1(sl.nome)} (${NOME_SPECIE[chi]}): 0 = ${sl.sx}, 100 = ${sl.dx}`;
          const val = testo(P, 't-p', x + VAL_DX, y + VAL_DY, '50', true);
          const barra = blocco(P, 'barra', x, y + BARRA.dy, BARRA.w, 2);
          const pieno = blocco(P, 'barra pieno', x, y + BARRA.dy, BARRA.w, 2);
          col[chi] = { id: C[chi], nome, val, barra, pieno, v: -1 };   // nome e barra: evidenza dell'onboarding
        });
        return col;
      });

      // --- NECESSITÀ: quadranti -------------------------------------------
      const nomeN = {};
      this.cfg.NECESSITA.forEach((n) => { nomeN[n.id] = n.nome; });
      this.quadranti = {};
      QUADRANTI.forEach((Q) => {
        testo(P, 't-verbo', Q.x - 1, Q.y, nomeN[Q.id].toUpperCase());
        const q = {};
        [['umano', 30.4], ['lupo', 54.4]].forEach(([chi, dy]) => {
          testo(P, 't-p specie', Q.x, Q.y + dy, NOME_SPECIE[chi]);
          q[chi] = testo(P, 't-p', Q.fine, Q.y + dy, '50', true);
        });
        // frasi della necessità critica: una per specie, compaiono col vertice rosso
        const nec = this.cfg.NECESSITA.find((n) => n.id === Q.id) || {};
        const destra = Q.dir[0] > 0, alto = Q.dir[1] < 0;
        const box = blocco(P, 'critiche' + (destra ? ' dx' : '') + (alto ? '' : ' sopra'),
          destra ? Q.fine - FRASE.w : Q.x, alto ? Q.y + FRASE.dy : Q.y - FRASE.sopra, FRASE.w);
        q.frase = {};
        ['umano', 'lupo'].forEach((chi) => {
          const f = document.createElement('div');
          f.className = 't-p critica';
          // ultime due parole legate (spazio unificatore): l'ultima riga non resta di una parola sola
          f.textContent = ((nec.critica && nec.critica[chi]) || '').replace(/ (\S+)$/, String.fromCharCode(160) + '$1');
          box.appendChild(f);
          q.frase[chi] = f;
        });
        this.quadranti[Q.id] = q;
      });

      // --- radar ------------------------------------------------------------
      const R = document.getElementById('radar');
      R.textContent = '';
      mk('rect', { x: 1326, y: RADAR.cy - 1, width: 522, height: 2, class: 'asse' }, R);
      mk('rect', { x: RADAR.cx - 1, y: 317, width: 2, height: 440, class: 'asse' }, R);
      this.poligoni = {};
      ['umano', 'lupo'].forEach((chi) => {   // Canis lupus sopra
        const g = mk('g', { class: 'specie-radar ' + chi }, R);
        // traccia: solo il contorno del poligono al passaggio precedente
        const traccia = mk('polygon', { class: 'traccia' }, g);
        const poli = mk('polygon', { class: 'poli' }, g);
        const vertici = QUADRANTI.map(() => mk('rect', { width: RADAR.lato, height: RADAR.lato, class: 'vertice' }, g));
        mk('title', {}, g).textContent = NOME_SPECIE[chi] + ': necessità soddisfatte (simulato)';
        this.poligoni[chi] = { poli, vertici, chiave: '', traccia, chiaveTraccia: '' };
      });

      // --- sezione del livello -------------------------------------------------
      this.livelli = {};
      const sezione = (n, titolo) => {
        const g = document.createElement('div');
        g.className = 'livello';
        P.appendChild(g);
        testo(g, 't-titolo', LIV_TITOLO.x, LIV_TITOLO.y, titolo);
        this.livelli[n] = g;
        return g;
      };
      // numero grande, unità e scarto dall'inizio della seduta ("+2 punti")
      const numero = (g, cls, x, y, unita) => {
        const e = testo(g, cls, x, y);
        e.innerHTML = '<span class="n">–</span>' + (unita ? `<span class="u">&nbsp;${unita}</span>` : '') + '<span class="d"></span>';
        return { n: e.querySelector('.n'), d: e.querySelector('.d') };
      };

      // 1 · TERRITORIO
      const g1 = sezione(1, 'TERRITORIO');
      testo(g1, 't-p', 1283.4, RIGHE.etichetta, 'BOSCHI');
      testo(g1, 't-p', 1597.4, RIGHE.etichetta, 'PASCOLI');
      this.terr = {
        boschi: numero(g1, 't-grande', 1284, RIGHE.grande, '%'),
        pascoli: numero(g1, 't-grande', 1592, RIGHE.grande, '%')
      };
      // sotto, sulle stesse due colonne dei numeri grandi
      // praterie in % della tavola; strade in % delle strade aperte sul totale
      [['praterie', 'PRATERIE', 1283.4, '%'], ['strade', 'STRADE', 1597.4, '% aperte']]
        .forEach(([id, nome, x, u]) => {
          testo(g1, 't-p', x, RIGHE.etichettaPiccola, nome);
          this.terr[id] = numero(g1, 't-medio', x, RIGHE.piccolo, u);
        });

      // 2 · PRESENZE
      const g2 = sezione(2, 'PRESENZE');
      testo(g2, 't-p', 1283.4, RIGHE.etichetta, 'CANIS LUPUS');
      testo(g2, 't-p', 1597.4, RIGHE.etichetta, 'HOMO SAPIENS');
      this.pres = {
        lupo: numero(g2, 't-grande', 1284, RIGHE.grande, '%'),
        umano: numero(g2, 't-grande', 1592, RIGHE.grande, '%')
      };

      // 3 · CONFLITTI: l'ultimo caso della seduta, come notizia
      const g3 = sezione(3, 'CONFLITTI');
      const N = this.notizia = blocco(g3, 'notizia', 1283, 811, 606);
      this.nTitolo = document.createElement('div'); this.nTitolo.className = 't-titolo';
      this.nMeta = document.createElement('div'); this.nMeta.className = 't-p n-meta';
      this.nTesto = document.createElement('div'); this.nTesto.className = 't-notizia';
      N.append(this.nTitolo, this.nMeta, this.nTesto);

      this.cfVisto = this.app.eventi ? this.app.eventi.seq : 0;
      this.cfCoda = [];
      this.cfT = -1e9;
      this.cfMostrato = null;
      this._scriviNotizia(null);
      this._livello = null;
      this._neT = -1e9;
    }

    /* notizia: un caso { e, data } oppure null (nessun caso nella seduta) */
    _scriviNotizia(n) {
      this.cfMostrato = n;
      if (!n) {
        this.nTitolo.innerHTML = VUOTO.titolo;
        this.nMeta.textContent = 'Lessinia, ' + dataBreve(new Date());
        this.nTesto.innerHTML = VUOTO.testo;
      } else {
        const e = n.e;
        this.nTitolo.innerHTML = e.titolo;
        this.nMeta.textContent = `${e.luogo || 'Lessinia'}, ${dataBreve(n.data)} / Momento ${e.momento}`;
        this.nTesto.innerHTML = e.testo;
      }
      // il segno del caso sulla mappa: anello di evidenza (render.js, ANELLO)
      if (this.app.renderer) this.app.renderer.evidenzia(n ? n.e : null);
      // la notizia nuova entra con una breve dissolvenza
      this.notizia.classList.remove('entra');
      void this.notizia.offsetWidth;
      this.notizia.classList.add('entra');
    }

    _resetConflitti() {
      this.cfCoda = [];
      this.cfT = -1e9;
      this.cfVisto = this.app.eventi.seq;
      this._scriviNotizia(null);
    }

    /* casi nuovi in coda; uno alla volta diventa la notizia */
    _conflitti(now) {
      const E = this.app.eventi;
      if (E.seq > this.cfVisto) {
        const ora = new Date();
        E.lista.forEach((e) => { if (e.id > this.cfVisto) this.cfCoda.push({ e, data: ora }); });
        this.cfVisto = E.seq;
      }
      // la notizia cambia dopo CF_PAUSA_MS, oppure subito se il suo segno
      // non è più sulla mappa (gli slider l'hanno tolto) e ce n'è un'altra.
      // Le notizie il cui segno non c'è più si saltano: sulla mappa non
      // resterebbe nulla da evidenziare (render.js, segnoDi)
      const R = this.app.renderer;
      const perso = this.cfMostrato && R && !R.segnoDi(this.cfMostrato.e);
      if (this.cfCoda.length && (now - this.cfT >= CF_PAUSA_MS || perso)) {
        while (this.cfCoda.length && R && !R.segnoDi(this.cfCoda[0].e)) this.cfCoda.shift();
        if (this.cfCoda.length) {
          this._scriviNotizia(this.cfCoda.shift());
          this.cfT = now;
        }
      }
    }

    /* numeri di TERRITORIO e PRESENZE, dal modello del territorio.
       [18/12/2026, Figma DUE INTERFACCE: di nuovo km² e km; dal 16/12 erano %]
       - TERRITORIO: boschi, pascoli, praterie in km²; strade aperte in km
       - PRESENZE: nuclei sociali per specie (contatore PROVVISORIO, vedi
         _nuclei) e spazio della tavola occupato, in % */
    _numeri() {
      const T = this.app.territory, K = DN.territory.K;
      const cellaKm = DN.datiLessinia.meta.cella_m / 1000, km2 = cellaKm * cellaKm;
      let bosco = 0, pascolo = 0, prateria = 0;
      for (let i = 0; i < T.N; i++) {
        if (T.pascolo[i]) pascolo++;
        else if (T.cls[i] === K.PRATERIA) prateria++;
        if (T.cls[i] === K.BOSCO) bosco++;
      }
      // strade aperte: lunghezza dei tratti (in celle, poi in km)
      if (!this._lungStrade) {
        this._lungStrade = T.strade.map((s) => {
          let l = 0;
          for (let j = 2; j < s.p.length; j += 2) l += Math.hypot(s.p[j] - s.p[j - 2], s.p[j + 1] - s.p[j - 1]);
          return l;
        });
      }
      let strade = 0;
      T.strade.forEach((s, j) => { if (s.aperta) strade += this._lungStrade[j]; });
      const st = T.stats || {}, nuc = this._nuclei();
      return {
        boschi: bosco * km2, pascoli: pascolo * km2, praterie: prateria * km2,
        strade: strade * cellaKm,
        nucleiLupo: nuc.lupo, nucleiUmano: nuc.umano,
        spazioLupo: st.presenzaLupo || 0, spazioUmano: st.presenzaUmana || 0
      };
    }

    /* NUCLEI SOCIALI sul territorio — contatore PROVVISORIO [18/12/2026]:
       il modello non ha ancora un dato dei nuclei, va creato più avanti.
       - Canis lupus: aree distinte di presenza sulla tavola (maskLupo,
         celle contigue) di almeno NUCLEO_MIN_KM2; un'area è letta come un branco
       - Homo sapiens: malghe attive (le stesse disegnate sulla mappa, render.js) */
    _nuclei() {
      const T = this.app.territory, W = T.W, H = T.H, N = T.N, M = T.maskLupo;
      const cella = DN.datiLessinia.meta.cella_m;
      const min = Math.round(NUCLEO_MIN_KM2 * 1e6 / (cella * cella));
      if (!this._visto || this._visto.length !== N) { this._visto = new Uint8Array(N); this._pila = new Int32Array(N); }
      const visto = this._visto, pila = this._pila;
      visto.fill(0);
      let lupo = 0;
      for (let i0 = 0; i0 < N; i0++) {
        if (!M[i0] || visto[i0]) continue;
        let n = 0, top = 0;
        pila[top++] = i0; visto[i0] = 1;
        while (top) {
          const i = pila[--top]; n++;
          const x = i % W, y = (i / W) | 0;
          if (x > 0 && M[i - 1] && !visto[i - 1]) { visto[i - 1] = 1; pila[top++] = i - 1; }
          if (x < W - 1 && M[i + 1] && !visto[i + 1]) { visto[i + 1] = 1; pila[top++] = i + 1; }
          if (y > 0 && M[i - W] && !visto[i - W]) { visto[i - W] = 1; pila[top++] = i - W; }
          if (y < H - 1 && M[i + W] && !visto[i + W]) { visto[i + W] = 1; pila[top++] = i + W; }
        }
        if (n >= min) lupo++;
      }
      let umano = 0;
      (T.malghe || []).forEach((m) => { if (T.dPascolo && T.dPascolo[m.idx] <= 1.5) umano++; });
      return { lupo, umano };
    }

    /* ---------------------------------------------------------------
       PACCHETTO per la dashboard (console.html), ramo Doppia-interfaccia.
       I calcoli restano qui: la dashboard riceve valori già pronti dentro il
       messaggio 'stato' (main.js) e li disegna soltanto.
       --------------------------------------------------------------- */
    pacchetto(now) {
      const res = this.app.sim.result, sim = this.app.sim, bus = this.bus;
      const r1 = (x) => Math.round(x * 10) / 10;
      // necessità soddisfatte (0–100), traccia del passaggio precedente, necessità critiche
      const nec = {}, critiche = {};
      ['umano', 'lupo'].forEach((chi) => {
        nec[chi] = {}; critiche[chi] = [];
        this.cfg.NECESSITA.forEach(({ id }) => {
          nec[chi][id] = r1(res[chi][id]);
          if (Math.round(res[chi][id]) < CRITICA) critiche[chi].push(id);
        });
      });
      // azione in corso: gli slider mossi nel gesto e il verso rispetto alla partenza
      let azione = null;
      if (sim.gesto) {
        azione = [...sim.gesto.mossi].map((id) => {
          const d = bus.values[id] - (sim.gesto.partenza[id] !== undefined ? sim.gesto.partenza[id] : bus.values[id]);
          return { id, verso: d > 0.5 ? 1 : d < -0.5 ? -1 : 0 };
        });
      }
      const c = this.cfMostrato;
      return {
        nec, critiche, rifNec: this._rifNec || null,
        numeri: this._pack || null,      // valori arrotondati e scarti (frame, ogni NE_PASSO_MS)
        conflitto: c
          ? { id: c.e.id, icona: c.e.icona, titolo: c.e.titolo,
              meta: `${c.e.luogo || 'Lessinia'}, ${dataBreve(c.data)} / Momento ${c.e.momento}`, testo: c.e.testo }
          : { id: 0, icona: null, titolo: VUOTO.titolo, meta: 'Lessinia, ' + dataBreve(new Date()), testo: VUOTO.testo },
        azione,
        // onda dell'allineamento (seduta.js): ms all'inizio e alla fine, da adesso
        onda: this._allinea ? { inizio: Math.round(this._allinea.t0 - now), fine: Math.round(this._allinea.fine - now) } : null
      };
    }

    /* ---------------------------------------------------------------
       Schede sulla tavola (vista fissa: niente zoom né trascinamento)
       --------------------------------------------------------------- */
    _bindMap() {
      const canvas = this.app.renderer.canvas;
      const tip = document.getElementById('tooltip');
      const R = this.app.renderer, T = this.app.territory;
      const pct = (x) => Math.round(x * 100) + '%';
      // scheda dell'area di conflitto (rosso, livello 3): costo per entrambe le specie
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
          if (R.livello >= 3 && d.conflitto >= DN.territory.SOGLIA_SINTESI) {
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
        else if (k === 's') this.app.seduta.staff();       // come il tasto staff (Gruppo 4 · staff only)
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

    /* valore mostrato in fase p dell'onda, verso il valore reale:
       0 → 100 (fino a 0,4), 100 → 0 (fino a 0,8), 0 → valore reale (fino a 1).
       Prima della sua finestra è 0, dopo è il valore reale. */
    _riavvio(p, n, reale) {
      if (p <= 0) return 0;
      if (p < 0.4) return p / 0.4 * n;
      if (p < 0.8) return (0.8 - p) / 0.4 * n;
      if (p < 1) return (p - 0.8) / 0.2 * reale;
      return reale;
    }

    /* fase dell'onda per un ritardo: 0 prima, 0–1 durante, oltre 1 dopo */
    _onda(now, ritardo) { return (now - this._allinea.t0 - ritardo) / ONDA_BARRA_MS; }

    frame(now) {
      const bus = this.bus, res = this.app.sim.result;
      const onda = !!this._allinea && now < this._allinea.fine;
      if (this._allinea && !onda) this._allinea = null;

      // passaggio precedente: lo stato in cui ci si era fermati prima
      // dell'ultimo gesto. Finché non c'è un gesto, _ultNec e _ultNum seguono
      // lo stato fermo; quando un gesto comincia diventano il riferimento
      // (_rifNec per il radar, _rifNum per i numeri di TERRITORIO e PRESENZE)
      // e lo restano fino al gesto dopo
      const sim = this.app.sim, inCorso = !!sim.gesto || !!sim._inCorso;
      if (inCorso && !this._inCorsoPrima) { this._rifNec = this._ultNec || null; this._rifNum = this._ultNum || null; }
      this._inCorsoPrima = inCorso;
      if (!inCorso && !onda) {
        const c = {};
        ['umano', 'lupo'].forEach((chi) => { c[chi] = {}; QUADRANTI.forEach((Q) => { c[chi][Q.id] = res[chi][Q.id]; }); });
        this._ultNec = c;
      }
      const fase = (k, chi) => this._onda(now, k * ONDA_COLONNA_MS + (chi === 'lupo' ? ONDA_LUPO_MS : 0));

      // NECESSITÀ: verbi (valore dello slider e barra)
      this.colonne.forEach((col, k) => {
        ['umano', 'lupo'].forEach((chi) => {
          const o = col[chi];
          let v = bus.values[o.id];
          if (onda) v = this._riavvio(fase(k, chi), 100, v);
          const vi = Math.round(v);
          if (vi !== o.v) {
            o.v = vi;
            o.val.textContent = String(vi).padStart(2, '0');
            o.pieno.style.width = UN(BARRA.w * U.clamp(vi, 0, 100) / 100);
          }
        });
      });

      // quadranti e radar: necessità soddisfatte (0–100)
      ['umano', 'lupo'].forEach((chi) => {
        const P = this.poligoni[chi], punti = [];
        QUADRANTI.forEach((Q, j) => {
          let n = res[chi][Q.id];
          const t = String(Math.round(n)).padStart(2, '0');
          if (this.quadranti[Q.id][chi].textContent !== t) this.quadranti[Q.id][chi].textContent = t;
          const critica = !onda && Math.round(n) < CRITICA;
          if (P.vertici[j].classList.contains('critico') !== critica) {
            P.vertici[j].classList.toggle('critico', critica);
            this.quadranti[Q.id].frase[chi].classList.toggle('visibile', critica);
          }
          if (onda) n = this._riavvio(fase(COLONNE.findIndex((c) => c.nec === Q.id), chi), 100, n);
          const d = RADAR.r0 + U.clamp(n, 0, 100) / 100 * (RADAR.r - RADAR.r0);
          punti.push([RADAR.cx + Q.dir[0] * d, RADAR.cy + Q.dir[1] * d]);
        });
        const chiave = punti.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
        // traccia del passaggio precedente (nascosta senza riferimento e durante l'onda)
        const rif = !onda && this._rifNec ? this._rifNec[chi] : null;
        const ct = rif ? QUADRANTI.map((Q) => {
          const d = RADAR.r0 + U.clamp(rif[Q.id], 0, 100) / 100 * (RADAR.r - RADAR.r0);
          return (RADAR.cx + Q.dir[0] * d).toFixed(1) + ',' + (RADAR.cy + Q.dir[1] * d).toFixed(1);
        }).join(' ') : '';
        if (ct !== P.chiaveTraccia) {
          P.chiaveTraccia = ct;
          if (ct) P.traccia.setAttribute('points', ct); else P.traccia.removeAttribute('points');
        }
        if (chiave !== P.chiave) {
          P.chiave = chiave;
          P.poli.setAttribute('points', chiave);
          punti.forEach((p, j) => {
            P.vertici[j].setAttribute('x', (p[0] - RADAR.lato / 2).toFixed(1));
            P.vertici[j].setAttribute('y', (p[1] - RADAR.lato / 2).toFixed(1));
          });
        }
      });

      // sezione del livello della mappa
      const liv = this.app.renderer.livello || 3;
      if (liv !== this._livello) {
        this._livello = liv;
        Object.keys(this.livelli).forEach((n) => this.livelli[n].classList.toggle('visibile', +n === liv));
      }
      if (now - this._neT >= NE_PASSO_MS) {
        this._neT = now;
        const N = this._numeri();
        // passaggio precedente (vedi in testa a frame): lo stato fermo prima
        // dell'ultimo gesto. Lo stato fermo vale solo a territorio fermo
        // [16/12/2026: prima il riferimento era l'inizio della seduta]
        if (!inCorso && this.app.territory.fermo) this._ultNum = N;
        const B = this._rifNum;
        // numero arrotondato; lo scarto è tra i numeri arrotondati, così torna
        // con quello che si legge. A scarto zero non si scrive nulla
        const scrivi = (el, k) => {
          const v = Math.round(N[k]), t = String(v);
          if (el.n.textContent !== t) el.n.textContent = t;
          const d = B ? v - Math.round(B[k]) : 0;
          const td = d ? (d > 0 ? '+' : '−') + Math.abs(d) + (Math.abs(d) === 1 ? ' punto' : ' punti') : '';
          if (el.d.textContent !== td) el.d.textContent = td;
        };
        Object.keys(this.terr).forEach((k) => scrivi(this.terr[k], k));
        scrivi(this.pres.lupo, 'spazioLupo');
        scrivi(this.pres.umano, 'spazioUmano');
        // per la dashboard: numeri arrotondati e scarto dal passaggio precedente
        // (stessa regola di scrivi: lo scarto è tra numeri arrotondati)
        const pk = {};
        Object.keys(N).forEach((k) => {
          const v = Math.round(N[k]);
          pk[k] = { v, d: B && B[k] !== undefined ? v - Math.round(B[k]) : 0 };
        });
        this._pack = pk;
      }

      // CONFLITTI: i casi si accumulano anche ai livelli 1 e 2
      this._conflitti(now);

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
      s += 'notizie in coda ' + this.cfCoda.length + '\n';
      const st = app.corridors.stats;
      s += '\nCORRIDOI (% lunghezza)\n';
      DN.corridors.STATI.forEach((k) => { s += k.padEnd(14) + f(st[k]) + '\n'; });
      const md = app.eventi.medie(res);
      s += '\nLIVELLO 3  media □ ' + md.bestiame.toFixed(2) + '  media × ' + md.ucciso.toFixed(2) + '  trappole ' + app.territory.trappole.length + '\n';
      s += '\nTAVOLA\n';
      Object.entries(app.territory.stats).forEach(([k, v]) => { s += k.padEnd(16) + (typeof v === 'number' ? f(v) : v) + '\n'; });
      s += '\nEVENTI  momento ' + app.eventi.momento + '  (gesti conclusi ' + sim.gestiConclusi + ')  totale ' + app.eventi.lista.length + '\n';
      s += 'MIDI ' + (app.midi ? app.midi.status : '-') + '\n';
      if (app.midi && app.midi.enc) {
        const E = app.midi.enc, c = app.midi.ultimoCC;
        s += 'encoder livello: atteso CC ' + E.CC + ' canale ' + (E.CANALE || 'qualsiasi') + (app.midi.rilevato === 'mc' ? ' (modo mc: V-Pot 1, CC ' + E.MC_CC + ')' : '') + '\n';
        s += 'ultimo CC ricevuto: ' + (c ? 'canale ' + c[0] + ' CC ' + c[1] + ' valore ' + c[2] + ' · ' + ((performance.now() - c[3]) / 1000).toFixed(1) + ' s fa' + (c[4] ? ' · letto come encoder' : '') : 'nessuno') + '\n';
      }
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
