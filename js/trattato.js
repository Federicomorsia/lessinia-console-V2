/* =====================================================================
   TRATTATO — Atto I, Disposizioni in materia di alimentazione.
   Nuova struttura (dicembre 2026). Due modifiche, ognuna con le sue cause:
   - VOCE: il peso del carattere variabile. Un fronte di nero pieno
     scorre in ogni blocco. La muovono ATTRAVERSARE, CONFINARE e RIPRODURSI.
   - RIFORMULAZIONE: nove punti del testo vengono riscritti a favore delle
     attività di Homo sapiens. La formulazione originale resta al suo posto,
     coperta dall'ink bleed ma ancora visibile; la nuova si scrive subito
     dopo. Ogni atto è legato a una coppia di slider: l'Atto I alla coppia
     dell'alimentazione, NUTRIRSI (Canis lupus) e ALLEVARE (Homo sapiens).
     È reversibile: se l'indice cala, l'originale torna pieno e la
     formulazione ritirata resta accanto, piccola e barrata.
   Gli slider arrivano dalla tavola (index.html), che li riceve dalla
   console (console.html), attraverso DN.link. Questa pagina li legge soltanto.
   ===================================================================== */
(function (DN) {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NOMI = {};
  DN.config.SLIDERS.forEach((s) => { NOMI[s.id] = s.nome; });

  /* ---------- filtri ink bleed (come nel prototipo) ---------- */
  (function () {
    let h = '';
    for (let i = 1; i <= 8; i++) for (let v = 0; v < 3; v++) {
      const rx = (0.08 + i * 0.17).toFixed(2), ry = (0.08 + i * 0.19).toFixed(2), sb = (0.55 + i * 0.14).toFixed(2);
      h += `<filter id="k${i}_${v}" x="-70%" y="-50%" width="240%" height="200%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.03 0.05" numOctaves="2" seed="${i * 11 + v * 5}" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="${(0.8 + i * 0.8).toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feMorphology in="d" operator="dilate" radius="${rx} ${ry}" result="f"/>
        <feGaussianBlur in="f" stdDeviation="${sb}" result="b"/>
        <feColorMatrix in="b" type="matrix" values="0 0 0 0 0.180  0 0 0 0 0.165  0 0 0 0 0.161  0 0 0 26 -11"/>
      </filter>`;
    }
    $('#fdefs').innerHTML = h;
  })();

  /* ---------- testo marcato ----------
     Ogni blocco è un fronte di voce (front: motore da −1 a 1; dir: 1 dall'inizio, −1 dalla fine).
     {i|..}                corsivo
     {r:id|vecchio|nuovo}  punto riformulabile: il vecchio (tra virgolette nella copia dell'autore)
                           si inchiostra, il nuovo si scrive subito dopo. Più segmenti con lo stesso
                           id cambiano insieme. Vecchio vuoto = aggiunta; nuovo vuoto = cancellazione.
     {q:id|vecchio|nuovo}  sostituzione senza barratura (solo la maiuscola: «L'» → «In mancanza di
                           tali misure, l'»): il nuovo va prima, il vecchio sparisce.
     +id:                  in testa a un comma: il comma esiste solo nella riformulazione del punto id.
     Il testo è quello dell'autore, parola per parola. */
  const TITOLO = 'Atto I';
  const RUBRICA = 'Disposizioni in materia di alimentazione della specie del lupo <span class="nw">(<i>Canis lupus</i>)</span> nel territorio della Lessinia';
  const BLOCCHI = [
    { dir: 1, front: (s) => s.v + 0.05, commi: [
      'Il presente capitolo disciplina le condizioni di sostentamento della specie del lupo ({i|Canis lupus}) nella Lessinia e {r:pre|nelle aree contigue|, nei limiti compatibili con le attività della specie umana}.'
    ] },
    { h: ['Articolo 1', 'Fonti di nutrimento'], dir: -1, front: (s) => s.v - 0.08, commi: [
      'È riconosciuto alla specie del lupo l\'accesso alle risorse alimentari{r:a1|, selvatiche e domestiche, disponibili nel territorio di riferimento|selvatiche, purché tale accesso non interferisca con le attività di allevamento e con la disponibilità delle risorse destinate al consumo umano}.'
    ] },
    { h: ['Articolo 2', 'Libertà di movimento'], dir: 1, front: (s) => s.v, commi: [
      'È garantita alla specie del lupo la libertà di movimento {r:a2c1|finalizzata alla ricerca delle risorse alimentari, quale condizione essenziale per il sostentamento e la continuità del nucleo sociale|nei limiti delle aree non interessate da insediamenti, infrastrutture e attività produttive di interesse umano}.',
      '{r:a2c2|È riconosciuta la legittimità dell\'accesso|È escluso l\'accesso} della specie del lupo alle aree di pascolo, {r:a2c2|in quanto conforme al suo naturale comportamento alimentare, estraneo a ogni distinzione tra le due fonti di sostentamento|in quanto destinate alle attività di allevamento della specie umana}.',
      'La realizzazione di infrastrutture, insediamenti e altre modifiche del paesaggio {r:a2c3|non può compromettere la|tiene conto, ove possibile, della} percorribilità degli ambienti frequentati dalla specie del lupo{r:a2c3||, compatibilmente con le esigenze di sviluppo del territorio}.',
      'Gli spostamenti e l\'attività alimentare degli adulti del nucleo sociale sono {r:a2c4|garantiti, in quanto determinati dall\'istinto e dall\'esigenza prioritaria di assicurare il nutrimento e il benessere dei nuovi nati, che ne giustifica il ricorso alle fonti di cibo di volta in volta disponibili|consentiti esclusivamente nei confronti delle fonti di cibo selvatiche, anche nel periodo di allevamento dei nuovi nati}.'
    ] },
    { h: ['Articolo 3', 'Tutela delle specie selvatiche'], dir: -1, front: (s) => s.v - 0.04, commi: [
      'È riconosciuto il mantenimento di popolazioni di ungulati selvatici {r:a3c1|in consistenza adeguata al sostentamento della specie del lupo|in quantità compatibile con le esigenze di gestione faunistica, venatoria e di utilizzo del territorio}{r:a3c1|, quale condizione necessaria alla permanenza della specie|}.',
      'Le attività di prelievo venatorio e di gestione faunistica {r:a3c2|devono essere esercitate nel rispetto della disponibilità delle risorse alimentari della specie|sono esercitate secondo le esigenze della specie umana, indipendentemente dalla disponibilità delle risorse alimentari della specie del lupo}.'
    ] },
    { h: ['Articolo 4', 'Protezione dei pascoli e responsabilità'], dir: 1, front: (s) => s.v + 0.08, commi: [
      '+a4:{r:a4||La protezione degli individui di specie domestiche spetta alla specie umana, mediante sistemi di prevenzione limitati alle aree di pascolo e, ove ritenuto necessario, mediante interventi diretti sulla presenza della specie del lupo.}',
      '{q:a4|L\'|In mancanza di tali misure, l\'}accesso della specie del lupo agli individui privi di custodia{r:a4|, in quanto comportamento istintivo, non le è imputabile e non costituisce|è imputabile alla specie del lupo e può costituire} motivo di allontanamento, abbattimento o eradicamento.'
    ] }
  ];
  // i punti, nell'ordine in cui vengono riformulati (l'ordine del testo) e con la loro soglia sull'indice r
  const PUNTI = [
    ['pre', 'Preambolo'], ['a1', 'Art. 1'], ['a2c1', 'Art. 2, c. 1'], ['a2c2', 'Art. 2, c. 2'], ['a2c3', 'Art. 2, c. 3'],
    ['a2c4', 'Art. 2, c. 4'], ['a3c1', 'Art. 3, c. 1'], ['a3c2', 'Art. 3, c. 2'], ['a4', 'Art. 4']
  ].map(([id, nome], k) => ({ id, nome, k, th: +(0.05 + k * 0.07).toFixed(2), segs: [], paras: [], st: 'orig', pend: null, pendT: 0, changedAt: -999 }));
  const P = {}; PUNTI.forEach((p) => { P[p.id] = p; });
  const ISTERESI = 0.03, ATTESA = 2.5, PASSO = 0.8, INK_RIF = 0.8;

  /* ---------- costruzione del testo ---------- */
  const body = $('#body'), words = [], blocchi = [];
  const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  function addWords(p, text, kind, blocco, punto) {
    text.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { p.appendChild(document.createTextNode(' ')); return; }
      const e = mk('span', 'wd k-' + kind); e.textContent = part; p.appendChild(e);
      const w = { el: e, kind, text: part, ink: 0, punto: punto || null,
        seed: Math.floor(Math.random() * part.length), vr: Math.floor(Math.random() * 3), sig: '', wt: 0 };
      words.push(w); blocco.words.push(w);
    });
  }
  function segmento(p, tipo, id, vecchio, nuovo, blocco) {
    const pt = P[id], q = tipo === 'q', base = q ? 'rf rf-q' : 'rf';
    const e = mk('span', base + ' st-orig'), o = mk('span', 'rf-old'), n = mk('span', 'rf-new');
    e.dataset.p = id; if (q) e.append(n, o); else e.append(o, n); p.appendChild(e);
    // nella sostituzione senza barratura il vecchio non si inchiostra: sparisce
    if (vecchio) addWords(o, vecchio, 'p', blocco, q ? null : id);
    // la riscrittura va tra parentesi quadre (in CSS); lo spazio dopo l'originale è un margine, fuori dalle parentesi
    if (!q && vecchio && nuovo && !/^[,.;:]/.test(nuovo)) n.classList.add('sp');
    pt.segs.push({ el: e, base, nw: n, vecchio: q ? '' : vecchio, nuovo, testo: nuovo, busy: 0, scrive: false });
  }
  const head = mk('div', 'blk testa-atto');
  head.appendChild(mk('h1', 'ttl', TITOLO));
  head.appendChild(mk('p', 'rub', RUBRICA));
  body.appendChild(head);
  BLOCCHI.forEach((b) => {
    const blocco = Object.assign({}, b, { words: [], f: 0.5 }); blocchi.push(blocco);
    const div = mk('div', 'blk');
    if (b.h) div.appendChild(mk('h2', 'ah', `${b.h[0]} — ${b.h[1]}`));
    b.commi.forEach((src) => {
      const p = mk('p', 'comma');
      const ins = src.match(/^\+(\w+):/);
      if (ins) { p.classList.add('ins', 'vuoto'); P[ins[1]].paras.push(p); src = src.slice(ins[0].length); }
      const re = /\{i\|([^}]+)\}|\{([rq]):(\w+)\|([^|}]*)\|([^}]*)\}/g; let last = 0, m;
      while ((m = re.exec(src))) {
        addWords(p, src.slice(last, m.index), 'p', blocco);
        if (m[1]) addWords(p, m[1], 'i', blocco);
        else segmento(p, m[2], m[3], m[4], m[5], blocco);
        last = re.lastIndex;
      }
      addWords(p, src.slice(last), 'p', blocco);
      div.appendChild(p);
    });
    body.appendChild(div);
  });

  /* ---------- slider: dal dispositivo ---------- */
  // stessi id della console (js/config.js SLIDERS)
  const vals = { allevare: 50, abitare: 50, presidiare: 50, monitorare: 50, nutrirsi: 50, attraversare: 50, confinare: 50, riprodursi: 50 };
  let ultimoStato = -1e9;
  const canale = new DN.link.Canale((m) => {
    if (!m || m.t !== 'stato' || !m.values) return;
    ultimoStato = performance.now();
    for (const id in m.values) vals[id] = m.values[id];
  });

  /* Le due modifiche, ognuna con le sue cause */
  function derive(v) {
    const d = (k) => (v[k] - 50) / 50;
    return {
      v: clamp((d('attraversare') + d('confinare') + d('riprodursi')) / 3, -1, 1), // voce: presenza di Canis lupus
      r: clamp((d('nutrirsi') + d('allevare')) / 2, 0, 1)                         // riformulazione: coppia dell'alimentazione
    };
  }
  const fmt = (v, sign = 1) => { const s = Math.abs(v).toFixed(2).replace('.', ','); return sign ? (v >= 0 ? '+' : '−') + s : s; };

  /* ---------- riformulazione: stati di un punto ----------
     orig: originale pieno, niente di nuovo
     rif:  originale inchiostrato, la nuova formulazione si scrive subito dopo
     rit:  originale di nuovo pieno, la formulazione ritirata resta piccola e barrata */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function scriviSeg(s, attesa) {
    const tok = ++s.busy, c = s.nw;
    s.scrive = true; c.classList.add('fresh'); c.textContent = '';
    if (!reduce) {
      await sleep(attesa);
      for (let i = 1; i <= s.testo.length; i++) { if (tok !== s.busy) return; c.textContent = s.testo.slice(0, i); await sleep(30); }
    }
    c.textContent = s.testo; s.scrive = false;
    setTimeout(() => { if (tok === s.busy) c.classList.remove('fresh'); }, 2200);
  }
  function applica(pt, st, subito) {
    pt.st = st; pt.changedAt = T;
    pt.paras.forEach((p) => { p.classList.toggle('vuoto', st === 'orig'); p.classList.toggle('ritirato', st === 'rit'); });
    pt.segs.forEach((s) => {
      s.el.className = s.base + ' st-' + st;
      if (st === 'rif' && !subito) scriviSeg(s, s.vecchio ? 900 : 200);
      else { s.busy++; s.scrive = false; s.nw.classList.remove('fresh'); s.nw.textContent = st === 'orig' ? '' : s.testo; s.nw.style.opacity = ''; }
    });
  }

  /* ---------- stato iniziale ---------- */
  let S = derive(vals), T = 0;
  function setInitial() {
    PUNTI.forEach((pt) => applica(pt, S.r > pt.th ? 'rif' : 'orig', true));
    words.forEach((w) => { if (w.punto && P[w.punto].st === 'rif') w.ink = INK_RIF; });
    blocchi.forEach((b) => { b.f = clamp(0.5 + b.front(S) * 0.6, 0, 1); });
  }

  /* ---------- il corpo riempie la colonna ----------
     Si misura il caso più lungo: tutti i punti riformulati, con originale e nuova formulazione,
     e la nuova nel peso che ha mentre si scrive (fresh). */
  const frame = $('#frame'), col = $('#col'); let scaleK = 1;
  function fit() {
    const saved = [];
    PUNTI.forEach((pt) => {
      pt.paras.forEach((p) => { const c = p.className; saved.push(() => { p.className = c; }); p.classList.remove('vuoto'); });
      pt.segs.forEach((s) => { const c = s.el.className, t = s.nw.textContent, f = s.nw.className; saved.push(() => { s.el.className = c; s.nw.textContent = t; s.nw.className = f; }); s.el.className = s.base + ' st-rif'; s.nw.textContent = s.testo; s.nw.classList.add('fresh'); });
    });
    body.classList.add('fitting');
    const kids = [...body.children], avail = body.clientHeight;
    const used = () => { const a = kids[0].getBoundingClientRect(), b = kids[kids.length - 1].getBoundingClientRect(); return (b.bottom - a.top) / (scaleK || 1); };
    let lo = 14, hi = 90;
    for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; body.style.setProperty('--fs', m + 'px'); (used() <= avail * 0.985) ? lo = m : hi = m; }
    body.style.setProperty('--fs', (Math.floor(lo * 10) / 10) + 'px');
    body.classList.remove('fitting'); saved.forEach((f) => f());
  }
  function setFormat(Hpx) {
    col.style.setProperty('--H', Hpx + 'px');
    frame.style.setProperty('--arw', 1080); frame.style.setProperty('--arh', Hpx);
    scale(); fit();
  }
  function scale() { scaleK = frame.clientWidth / 1080; col.style.transform = `scale(${scaleK})`; }
  new ResizeObserver(scale).observe(frame);

  /* ---------- resa delle parole: fronte di voce + ink bleed ---------- */
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function renderWord(w, i, a) {
    const L = w.text.length;
    const N = a.words.length, pos = a.dir > 0 ? i : N - 1 - i, b = a.f * N;
    const cover = clamp(b - pos, 0, 1);
    const wt = cover >= 1 ? 740 : 220;
    if (wt !== w.wt) { w.wt = wt; w.el.style.fontWeight = wt; w.el.style.color = wt < 330 ? 'var(--ink3)' : 'var(--ink)'; w.el.classList.toggle('pieno', wt > 500); }
    let sig, html;
    if (w.ink >= 0.04) {
      const peak = Math.pow(w.ink, 1.25) * 8, R = 1 + w.ink * L * 1.1, lv = [];
      for (let j = 0; j < L; j++) { const d = Math.abs(j - w.seed) / R; lv.push(d >= 1 ? 0 : clamp(Math.round(peak * (1 - Math.pow(d, 1.4))), 0, 8)); }
      sig = 'i' + lv.join('');
      if (sig !== w.sig) {
        html = ''; let j = 0;
        while (j < L) { let k = j; while (k < L && lv[k] === lv[j]) k++; const t = esc(w.text.slice(j, k));
          html += lv[j] ? `<span class="bl" style="filter:url(#k${lv[j]}_${w.vr});font-weight:${Math.min(800, 480 + lv[j] * 40)}">${t}</span>` : t; j = k; }
      }
    } else if (cover > 0 && cover < 1 && L > 1) {
      const k = clamp(Math.round(cover * L), 1, L - 1);
      sig = 'f' + k + a.dir;
      if (sig !== w.sig) html = a.dir > 0 ? `<span class="hv">${esc(w.text.slice(0, k))}</span>${esc(w.text.slice(k))}`
        : `${esc(w.text.slice(0, L - k))}<span class="hv">${esc(w.text.slice(L - k))}</span>`;
    } else sig = '0';
    if (sig !== w.sig) { w.sig = sig; if (html != null) w.el.innerHTML = html; else w.el.textContent = w.text; }
  }

  /* ---------- banco: che cosa modifica il testo ---------- */
  const v2 = (id) => Math.round(vals[id]);
  const MODS = [
    { id: 'voce', nome: 'Voce',
      cosa: 'In ogni blocco una parte del testo è in nero pieno, il resto in grigio leggero. Il confine scorre lento e taglia anche le parole.',
      cause: [['attraversare', 'lupo'], ['confinare', 'lupo'], ['riprodursi', 'lupo']], op: 'media',
      regola: 'Più presenza di <i>Canis lupus</i> sul territorio, più testo in nero pieno. Quando la presenza cala, il testo arretra in grigio ma resta leggibile.',
      barra: 'div' },
    { id: 'riformulazione', nome: 'Riformulazione',
      cosa: 'Nove punti dell\'Atto vengono riscritti uno alla volta, nell\'ordine del testo. La formulazione originale resta al suo posto, coperta dall\'inchiostro; la nuova si scrive subito dopo.',
      cause: [['nutrirsi', 'lupo'], ['allevare', 'umano']], op: 'media sopra 50',
      regola: 'L\'Atto I riguarda l\'alimentazione: lo muove la coppia NUTRIRSI · ALLEVARE. Più <i>Canis lupus</i> si nutre di animali allevati e più si estende l\'alpeggio, più l\'Atto viene riscritto secondo le attività della specie umana. Quando l\'indice cala, l\'originale torna pieno e la formulazione ritirata resta accanto, piccola e barrata.',
      barra: 'soglie' }
  ];
  const UI = {};
  MODS.forEach((m) => {
    const e = mk('section', 'mod');
    e.dataset.mod = m.id;
    const cause = m.cause.map(([id, chi]) => `<span class="verbo ${chi}" data-v="${id}"><b>50</b>${NOMI[id]}</span>`).join('');
    const tacche = m.barra === 'soglie' ? PUNTI.map((pt) => `<span class="tacca" style="left:${pt.th * 100}%"></span>`).join('') : '';
    e.innerHTML = `
      <div class="mod-testa"><span class="mod-nome">${m.nome}</span><span class="mod-stato">ferma</span></div>
      <p class="mod-cosa">${m.cosa}</p>
      <div class="mod-causa">${cause}<span class="op">${m.op}</span></div>
      <div class="barra ${m.barra === 'div' ? 'div' : ''}"><i></i>${tacche}</div>
      <p class="mod-ora"></p>
      <p class="mod-regola">${m.regola}</p>`;
    $('#mods').appendChild(e);
    UI[m.id] = { el: e, stato: e.querySelector('.mod-stato'), ora: e.querySelector('.mod-ora'), barra: e.querySelector('.barra i'),
      tacche: [...e.querySelectorAll('.tacca')],
      verbi: [...e.querySelectorAll('.verbo')].map((x) => ({ id: x.dataset.v, b: x.querySelector('b') })), attivaT: -1e9, oraHtml: '' };
    // evidenzia nel testo le parole toccate
    e.addEventListener('mouseenter', () => body.classList.add('hl-' + m.id));
    e.addEventListener('mouseleave', () => { if (!e.classList.contains('fissa')) body.classList.remove('hl-' + m.id); });
    e.addEventListener('click', () => { const on = e.classList.toggle('fissa'); body.classList.toggle('hl-' + m.id, on); });
  });
  $('#nonagisce').innerHTML = `<b>${NOMI.abitare}</b>, <b>${NOMI.presidiare}</b> e <b>${NOMI.monitorare}</b> non agiscono direttamente su questo Atto.`;
  const attiva = (id) => { UI[id].attivaT = T; };

  // registro delle modifiche, la più recente in alto
  const registro = [];
  function scrivi(html, causa) {
    registro.unshift({ html, causa, t: T });
    registro.length = Math.min(registro.length, 12);
    $('#registro').innerHTML = registro.map((r) => `<li>${r.html}${r.causa ? ` <span>· ${r.causa}</span>` : ''}</li>`).join('');
  }
  const causa = (...ids) => ids.map((id) => `${NOMI[id]} ${v2(id)}`).join(', ');
  const breve = (t, n = 7) => { const p = t.replace(/^[,\s]+/, '').split(/\s+/); return p.slice(0, n).join(' ') + (p.length > n ? '…' : ''); };

  /* ---------- ciclo ---------- */
  let ultimaVoce = null, ultimoCambio = -999;
  function step(dt) {
    const raw = derive(vals), f = 1 - Math.exp(-dt / 1.2);
    for (const k in raw) S[k] += (raw[k] - S[k]) * f;
    // fronti di voce: scorrono lenti verso il loro bersaglio
    const ff = 1 - Math.exp(-dt / 6);
    let muove = false;
    blocchi.forEach((a) => { const t = clamp(0.5 + a.front(S) * 0.6, 0, 1); if (Math.abs(t - a.f) > 0.01) muove = true; a.f += (t - a.f) * ff; });
    if (muove) attiva('voce');
    // ink bleed sulle formulazioni originali dei punti riformulati: sale in ~2 s, asciuga in ~6 s
    let cambia = false;
    words.forEach((w) => {
      if (!w.punto) return;
      const target = P[w.punto].st === 'rif' ? INK_RIF : 0, prima = w.ink;
      if (w.ink < target) w.ink = Math.min(target, w.ink + dt / 2.5);
      else if (w.ink > target) w.ink = Math.max(target, w.ink - dt / 6);
      if (w.ink !== prima) cambia = true;
    });
    if (cambia) attiva('riformulazione');
    T += dt;
  }

  function tick() { // 10 Hz
    blocchi.forEach((a) => a.words.forEach((w, i) => renderWord(w, i, a)));

    // riformulazione: un punto alla volta, in avanti salendo e all'indietro scendendo
    const vuole = (pt) => {
      const on = pt.st === 'rif' ? S.r > pt.th - ISTERESI : S.r > pt.th + ISTERESI;
      return on ? 'rif' : (pt.st === 'orig' ? 'orig' : 'rit');
    };
    const candidati = PUNTI.filter((pt) => vuole(pt) !== pt.st);
    PUNTI.forEach((pt) => { if (!candidati.includes(pt)) pt.pend = null; });
    const sale = candidati.filter((pt) => vuole(pt) === 'rif'), scende = candidati.filter((pt) => vuole(pt) !== 'rif');
    const prossimo = sale.length ? sale[0] : scende[scende.length - 1];
    if (prossimo) {
      attiva('riformulazione');
      const want = vuole(prossimo);
      if (prossimo.pend !== want) { prossimo.pend = want; prossimo.pendT = T; }
      else if (T - prossimo.pendT >= ATTESA && T - ultimoCambio >= PASSO) {
        prossimo.pend = null; ultimoCambio = T; applica(prossimo, want);
        const s0 = prossimo.segs.find((s) => s.vecchio && s.nuovo) || prossimo.segs.find((s) => s.nuovo) || prossimo.segs[0];
        if (want === 'rif') scrivi(s0.vecchio && s0.nuovo
          ? `<b>${prossimo.nome}</b> riformulato: «${breve(s0.vecchio)}» → «${breve(s0.nuovo)}»`
          : s0.nuovo ? `<b>${prossimo.nome}</b> aggiunto: «${breve(s0.nuovo)}»`
          : `<b>${prossimo.nome}</b> cancellato: «${breve(s0.vecchio)}»`, causa('nutrirsi', 'allevare'));
        else scrivi(`<b>${prossimo.nome}</b> torna all'originale, la riformulazione resta barrata`, causa('nutrirsi', 'allevare'));
      }
    }
    PUNTI.forEach((pt) => {
      pt.segs.forEach((s) => {
        if (s.scrive) attiva('riformulazione');
        if (pt.st === 'rit') s.nw.style.opacity = (0.3 + 0.65 * Math.exp(-(T - pt.changedAt) / 45)).toFixed(2);
      });
    });

    // voce nel registro, solo ai cambi di direzione
    const vs = S.v > 0.1 ? 1 : S.v < -0.1 ? -1 : 0;
    if (ultimaVoce !== null && vs !== ultimaVoce) scrivi(vs > 0 ? '<b>Voce</b>: il testo avanza in nero pieno' : vs < 0 ? '<b>Voce</b>: il testo arretra in grigio' : '<b>Voce</b>: il testo torna a metà', causa('attraversare', 'confinare', 'riprodursi'));
    ultimaVoce = vs;

    // banco
    const rif = PUNTI.filter((pt) => pt.st === 'rif'), dopo = PUNTI.find((pt) => pt.st !== 'rif');
    const ora = {
      voce: `Indice ${fmt(S.v)} · il nero pieno occupa circa il ${Math.round(blocchi.reduce((s, a) => s + a.f, 0) / blocchi.length * 100)}% di ogni blocco.`,
      riformulazione: `Indice ${fmt(S.r, 0)} · ${rif.length} punti su ${PUNTI.length} riformulati` +
        (rif.length ? ` (fino a ${rif[rif.length - 1].nome})` : '') +
        (dopo ? ` · prossimo: ${dopo.nome}, oltre ${fmt(dopo.th + ISTERESI, 0)}.` : '.')
    };
    const barre = { voce: [S.v, true], riformulazione: [S.r, false] };
    MODS.forEach((m) => {
      const u = UI[m.id];
      u.verbi.forEach((x) => { const t = String(v2(x.id)); if (x.b.textContent !== t) x.b.textContent = t; });
      const [val, div] = barre[m.id];
      if (div) { u.barra.style.left = (50 + Math.min(val, 0) * 50) + '%'; u.barra.style.width = (Math.abs(val) * 50) + '%'; }
      else { u.barra.style.left = '0'; u.barra.style.width = (clamp(val, 0, 1) * 100) + '%'; }
      u.tacche.forEach((t, k) => t.classList.toggle('su', PUNTI[k].st === 'rif'));
      if (u.oraHtml !== ora[m.id]) { u.oraHtml = ora[m.id]; u.ora.innerHTML = ora[m.id]; }
      const on = T - u.attivaT < 1.5;
      u.el.classList.toggle('attiva', on);
      const inAttesa = m.id === 'riformulazione' && PUNTI.some((pt) => pt.pend != null);
      const st = on ? (inAttesa ? 'sta per cambiare' : 'in corso') : 'ferma';
      if (u.stato.textContent !== st) u.stato.textContent = st;
    });
    const collegata = performance.now() - ultimoStato < 2000;
    const c = $('#collegamento');
    if (c.dataset.on !== String(collegata)) {
      c.dataset.on = String(collegata);
      c.className = 'collegamento ' + (collegata ? 'attivo' : 'assente');
      c.textContent = collegata ? 'collegato al dispositivo' : 'in attesa della tavola: apri index.html e console.html';
    }
  }

  let last = performance.now(), acc = 0;
  function loop(now) { const dt = Math.min(0.1, (now - last) / 1000); last = now; step(dt); acc += dt; if (acc >= 0.1) { acc = 0; tick(); } requestAnimationFrame(loop); }

  /* ---------- tasti ---------- */
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === '1') setFormat(1920); else if (k === '2') setFormat(2160); else if (k === '3') setFormat(3240);
    else if (k === 'i') col.classList.toggle('inv');
    else if (k === 'h') { $('.app').classList.toggle('solo'); requestAnimationFrame(() => { scale(); fit(); }); }
    else if (k === 'f') {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      else document.exitFullscreen && document.exitFullscreen();
    }
  });

  // trattato.html?ledwall: solo la colonna, a tutta pagina (la usa stanza.html dentro un iframe)
  if (new URLSearchParams(location.search).has('ledwall')) { document.body.classList.add('ledwall'); $('.app').classList.add('solo'); }
  setInitial(); setFormat(1920); tick();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { fit(); requestAnimationFrame(loop); });
  // il carattere può arrivare dopo fonts.ready: si rimisura quando finisce di caricare
  if (document.fonts) document.fonts.addEventListener('loadingdone', () => fit());
  window.addEventListener('resize', () => { scale(); fit(); });
  DN.trattato = { vals, S: () => S, canale, PUNTI };

})(window.DN = window.DN || {});
