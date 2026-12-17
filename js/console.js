/* =====================================================================
   CONSOLE — gli 8 slider su una pagina a parte (console.html).
   Non simula nulla: manda i gesti alla tavola (index.html) e mostra lo
   stato che la tavola rimanda, con le linee "chi spinge chi".
   Sopra gli slider, la manopola a scatti del livello della tavola.
   ===================================================================== */
(function (DN) {
  'use strict';
  const U = DN.util;
  const CAP_H = 40;   // altezza del cursore in px (come .fader-cap nel CSS)
  const LIVELLI = ['Territorio', 'Presenze', 'Conflitti'];
  const ANGOLO = { 1: -45, 2: 0, 3: 45 };   // gradi della tacca per livello
  const PASSO_PX = 26;                       // trascinamento per uno scatto
  const ECO_LIVELLO_MS = 400;                // dopo un gesto, lo stato in arrivo può essere ancora quello vecchio

  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  };

  class Console {
    constructor(cfg) {
      this.cfg = cfg;
      this.ids = cfg.SLIDERS.map((s) => s.id);
      this.nomiNec = {};   // id della necessità -> nome sullo schermo (config.NECESSITA)
      cfg.NECESSITA.forEach((n) => { this.nomiNec[n.id] = n.nome; });
      this.faders = {};
      // stato ricevuto dalla tavola
      this.values = {}; this.targets = {}; this.held = {}; this.motion = {}; this.gesti = {};
      this.contributi = [];
      this.ids.forEach((id) => { this.values[id] = 50; this.motion[id] = 0; this.gesti[id] = 1e9; });
      this.mano = {};          // slider tenuti da questa console: id -> valore locale
      // slider non manovrabili (Canis lupus): si afferrano e si trascinano, ma il
      // gesto non parte verso la tavola. Al rilascio tornano dove il sistema li vuole.
      this.bloccati = new Set(cfg.SLIDERS.filter((s) => s.manovrabile === false).map((s) => s.id));
      this.finto = {};         // id -> posizione sotto il dito (solo qui, mai inviata)
      this.ritorno = {};       // id -> { da, t0 }: animazione di ritorno in corso
      this.ultimoStato = 0;
      this.livello = 3;        // livello della tavola mostrato dalla manopola
      this.livelloGesto = -1e9;

      this.canale = new DN.link.Canale((m) => this._ricevi(m));
      this._build();
      this._bindKeys();
      this.stato = document.getElementById('collegamento');
      this.canale.send({ t: 'ciao' });
      setInterval(() => { if (performance.now() - this.ultimoStato > 1500) this.canale.send({ t: 'ciao' }); }, 1500);
      window.addEventListener('beforeunload', () => { Object.keys(this.mano).forEach((id) => this.canale.send({ t: 'release', id })); });

      const loop = (now) => { this.frame(now); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
      const onResize = () => this._layoutPairs();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(onResize);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(onResize);
    }

    _ricevi(m) {
      if (!m || m.t !== 'stato') return;
      this.ultimoStato = performance.now();
      Object.assign(this.values, m.values);
      this.targets = m.targets || {};
      this.mete = m.mete || this.targets;   // dove va adesso ogni slider (al suo turno)
      this.held = m.held || {};
      this.motion = m.motion || this.motion;
      this.gesti = m.gesti || this.gesti;
      this.contributi = m.contributi || [];
      this.midi = m.midi || '';
      this.seduta = m.seduta || '';
      this.forzati = m.forzati || null;     // fader comandati dalla seduta (onboarding: onda, appello)
      this.chiusi = new Set(m.chiusi || []);    // onboarding: fader di Homo sapiens che non entrano nel sistema
      this.evidenza = new Set(m.evidenza || []); // onboarding: fader evidenziati
      // il livello cambiato altrove (tasti sulla tavola, seriale): la manopola si gira da sola
      if (m.livello && !this.trascinaLivello && performance.now() - this.livelloGesto > ECO_LIVELLO_MS) this._mostraLivello(m.livello);
    }

    /* ---------------- manopola del livello -------------------------------- */
    _livelloA(n) {
      n = U.clamp(n, 1, 3);
      this.livelloGesto = performance.now();
      if (n === this.livello) return;
      this._mostraLivello(n);
      this.canale.send({ t: 'livello', n });
    }
    _mostraLivello(n) {
      if (n === this.livello && this._livelloDisegnato) return;
      this.livello = n;
      this._livelloDisegnato = true;
      const L = this.livelloEl;
      L.manopola.style.setProperty('--angolo', ANGOLO[n] + 'deg');
      L.manopola.setAttribute('aria-valuenow', n);
      L.manopola.setAttribute('aria-valuetext', n + ' · ' + LIVELLI[n - 1]);
      L.etichette.forEach((e, i) => e.classList.toggle('attiva', i + 1 === n));
      L.tacche.forEach((e, i) => e.classList.toggle('attiva', i + 1 === n));
    }

    _manopola() {
      const box = el('div', 'livello');
      box.innerHTML = LIVELLI.map((nome, i) =>
        `<button type="button" class="livello-etichetta pos${i + 1}" data-n="${i + 1}">${i + 1} · ${nome}</button>` +
        `<i class="livello-tacca pos${i + 1}"></i>`).join('') +
        `<div class="livello-manopola" tabindex="0" role="slider" aria-label="Livello della tavola" aria-valuemin="1" aria-valuemax="3"><i class="livello-indice"></i></div>`;
      const manopola = box.querySelector('.livello-manopola');
      this.livelloEl = {
        manopola,
        etichette: [...box.querySelectorAll('.livello-etichetta')],
        tacche: [...box.querySelectorAll('.livello-tacca')]
      };
      // clic su un'etichetta: la manopola va lì
      this.livelloEl.etichette.forEach((b) => b.addEventListener('click', () => this._livelloA(+b.dataset.n)));
      // trascinamento orizzontale o verticale: destra o su gira in avanti, uno scatto ogni PASSO_PX
      let acc = 0, px = 0, py = 0;
      manopola.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        manopola.setPointerCapture(e.pointerId);
        manopola.focus({ preventScroll: true });
        this.trascinaLivello = true;
        acc = 0; px = e.clientX; py = e.clientY;
      });
      manopola.addEventListener('pointermove', (e) => {
        if (!manopola.hasPointerCapture(e.pointerId)) return;
        acc += (e.clientX - px) - (e.clientY - py);
        px = e.clientX; py = e.clientY;
        while (acc >= PASSO_PX) { acc -= PASSO_PX; this._livelloA(this.livello + 1); }
        while (acc <= -PASSO_PX) { acc += PASSO_PX; this._livelloA(this.livello - 1); }
        // ai fine corsa la manopola non accumula: tornando indietro risponde subito
        if ((this.livello === 3 && acc > 0) || (this.livello === 1 && acc < 0)) acc = 0;
      });
      const fine = () => { this.trascinaLivello = false; };
      manopola.addEventListener('pointerup', fine);
      manopola.addEventListener('pointercancel', fine);
      manopola.addEventListener('lostpointercapture', fine);
      manopola.addEventListener('keydown', (e) => {
        let d = 0;
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') d = 1;
        else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') d = -1;
        else return;
        e.preventDefault(); e.stopPropagation();
        this._livelloA(this.livello + d);
      });
      return box;
    }

    /* ---------------- gesti verso la tavola ------------------------------ */
    _set(id, v) {
      v = U.clamp(v, 0, 100);
      if (this.bloccati.has(id) || (this.chiusi && this.chiusi.has(id) && !(id in this.mano))) { this.finto[id] = v; delete this.ritorno[id]; return; }
      this.mano[id] = v;
      this.values[id] = v;
      this.canale.send({ t: 'set', id, v });
    }
    _release(id) {
      if (id in this.finto) {
        this.ritorno[id] = { da: this.finto[id], t0: performance.now() };
        delete this.finto[id];
        return;
      }
      if (!(id in this.mano)) return;
      delete this.mano[id];
      this.canale.send({ t: 'release', id });
    }

    /* ---------------- costruzione ---------------------------------------- */
    _build() {
      const root = document.getElementById('console');
      const byId = {};
      this.cfg.SLIDERS.forEach((s) => { byId[s.id] = s; });
      const umano = this.cfg.COPPIE.map((c) => c.umano).reverse();
      const lupo = this.cfg.COPPIE.map((c) => c.lupo);

      const riga = el('div', 'console-livello');
      riga.appendChild(this._manopola());
      root.appendChild(riga);
      this._mostraLivello(this.livello);

      const halves = el('div', 'console-halves');
      const mk = (ids, side) => {
        const half = el('div', 'console-half ' + side);
        const head = el('div', 'half-head', side === 'umano'
          ? '<i class="specie">Homo sapiens</i> <span class="half-nota">azioni diverse, di soggetti diversi</span>'
          : '<i class="specie">Canis lupus</i> <span class="half-nota">comportamenti osservabili, descritti da <i>Homo sapiens</i></span>');
        const row = el('div', 'fader-row');
        ids.forEach((id) => row.appendChild(this._fader(byId[id])));
        half.appendChild(head); half.appendChild(row);
        return half;
      };
      halves.appendChild(mk(umano, 'umano'));
      halves.appendChild(el('div', 'console-axis'));
      halves.appendChild(mk(lupo, 'lupo'));
      root.appendChild(halves);

      this.pairSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      this.pairSvg.setAttribute('class', 'pair-arcs');
      root.appendChild(this.pairSvg);
      this.consoleRoot = root;

      document.getElementById('btn-reset').addEventListener('click', () => this.canale.send({ t: 'reset' }));
      // tasti della seduta, come quelli della console fisica (seduta.js)
      this.btnAvvia = document.getElementById('btn-avvia');
      this.btnConcludi = document.getElementById('btn-concludi');
      this.btnAvvia.addEventListener('click', () => this.canale.send({ t: 'avvia' }));
      this.btnConcludi.addEventListener('click', () => this.canale.send({ t: 'concludi' }));
    }

    _fader(s) {
      const f = el('div', 'fader ' + s.animale);
      f.innerHTML = `
        <i class="fader-led"></i>
        <div class="fader-coppia">${this.nomiNec[s.coppia]}</div>
        <div class="fader-end top">${s.dx}</div>
        <div class="fader-segno" aria-hidden="true">+</div>
        <div class="fader-corpo">
          <div class="fader-name">${s.nome}</div>
          <div class="fader-track" tabindex="0" role="slider" aria-label="${s.nome}" aria-valuemin="0" aria-valuemax="100"${s.manovrabile === false ? ' aria-readonly="true"' : ''}>
            <div class="fader-slot"></div>
            <div class="fader-target"></div>
            <div class="fader-cap"></div>
          </div>
          <div class="fader-value">50</div>
        </div>
        <div class="fader-segno" aria-hidden="true">−</div>
        <div class="fader-end bottom">${s.sx}</div>`;
      const track = f.querySelector('.fader-track');
      const valFromY = (cy) => {
        const r = track.getBoundingClientRect();
        return U.clamp((1 - (cy - r.top - CAP_H / 2) / (r.height - CAP_H)) * 100, 0, 100);
      };
      let grabOffset = 0;
      track.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        track.setPointerCapture(e.pointerId);
        track.focus({ preventScroll: true });
        const cap = f.querySelector('.fader-cap').getBoundingClientRect();
        grabOffset = (e.clientY >= cap.top && e.clientY <= cap.bottom) ? e.clientY - (cap.top + cap.height / 2) : 0;
        this._set(s.id, valFromY(e.clientY - grabOffset));
      });
      track.addEventListener('pointermove', (e) => {
        if (!track.hasPointerCapture(e.pointerId)) return;
        this._set(s.id, valFromY(e.clientY - grabOffset));
      });
      const up = (e) => {
        if (track.hasPointerCapture && track.hasPointerCapture(e.pointerId)) track.releasePointerCapture(e.pointerId);
        this._release(s.id);
      };
      track.addEventListener('pointerup', up);
      track.addEventListener('pointercancel', up);
      track.addEventListener('lostpointercapture', () => this._release(s.id));

      let kt = null;
      track.addEventListener('keydown', (e) => {
        const step = e.shiftKey ? 10 : 2;
        let d = 0;
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') d = step;
        else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') d = -step;
        else return;
        e.preventDefault(); e.stopPropagation();
        this._set(s.id, this._mostrato(s.id) + d);
        clearTimeout(kt);
        kt = setTimeout(() => this._release(s.id), 700);
      });

      this.faders[s.id] = {
        root: f, track,
        cap: f.querySelector('.fader-cap'),
        target: f.querySelector('.fader-target'),
        value: f.querySelector('.fader-value'),
        last: -1, glow: 0
      };
      return f;
    }

    /* archi che collegano le categorie speculari */
    _layoutPairs() {
      const svg = this.pairSvg, rr = this.consoleRoot.getBoundingClientRect();
      const passo = 13, primo = 9, raggio = 4;
      const w = rr.width, h = primo + passo * (this.cfg.COPPIE.length - 1) + 7;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.setAttribute('width', w); svg.setAttribute('height', h);
      let html = '';
      this.cfg.COPPIE.forEach((c, i) => {
        const a = this.faders[c.umano].track.getBoundingClientRect();
        const b = this.faders[c.lupo].track.getBoundingClientRect();
        const xa = a.left + a.width / 2 - rr.left, xb = b.left + b.width / 2 - rr.left;
        const y = primo + i * passo, mid = (xa + xb) / 2;
        html += `<path d="M${xa} 0 V${y - raggio} Q${xa} ${y} ${xa + raggio} ${y} H${xb - raggio} Q${xb} ${y} ${xb} ${y - raggio} V0"/>`;
        html += `<rect x="${mid - 48}" y="${y - 6}" width="96" height="12"/>`;
        html += `<text x="${mid}" y="${y + 3.5}">${this.nomiNec[c.id]}</text>`;
      });
      svg.innerHTML = html;
    }

    _tenuto(id) { return id in this.mano || !!this.held[id]; }

    /* posizione da disegnare: la mano, il dito su uno slider bloccato,
       il ritorno in corso, altrimenti il valore del sistema */
    _mostrato(id, now) {
      if (id in this.mano) return this.mano[id];
      if (this.forzati && id in this.forzati) return this.forzati[id];
      if (id in this.finto) return this.finto[id];
      const r = this.ritorno[id];
      if (r) {
        const p = ((now || performance.now()) - r.t0) / this.cfg.TEMPO.RITORNO_MS;
        if (p < 1) {
          const e = 1 - Math.pow(1 - p, 3);   // rallenta all'arrivo
          return r.da + (this.values[id] - r.da) * e;
        }
        delete this.ritorno[id];
      }
      return this.values[id];
    }

    _bindKeys() {
      window.addEventListener('keydown', (e) => {
        if (e.target && e.target.classList && e.target.classList.contains('fader-track') && e.key.startsWith('Arrow')) return;
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const k = e.key.toLowerCase();
        if (k === 'r') this.canale.send({ t: 'reset' });
        else if (k === 'a') this.canale.send({ t: 'avvia' });      // come sulla tavola
        else if (k === 'x') this.canale.send({ t: 'concludi' });
        else if (k === 'f') {
          if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
          else document.exitFullscreen && document.exitFullscreen();
        }
      });
    }

    frame(now) {
      const collegata = performance.now() - this.ultimoStato < 4000;
      const bcf = collegata && /^collegato/.test(this.midi || '');
      const chiave = collegata + '|' + bcf;
      if (this.stato && this._collegata !== chiave) {
        this._collegata = chiave;
        this.stato.className = 'collegamento ' + (collegata ? 'attivo' : 'assente');
        this.stato.textContent = collegata ? 'tavola collegata' + (bcf ? ' · fader MIDI collegati' : '') : 'in attesa della tavola: apri index.html';
        this.stato.title = this.midi || '';
      }
      // spie dei tasti della seduta: acceso quello da premere
      const sed = collegata ? this.seduta : '';
      if (this.btnAvvia && this._sedutaVista !== sed) {
        this._sedutaVista = sed;
        this.btnAvvia.classList.toggle('acceso', sed === 'attesa');
        this.btnConcludi.classList.toggle('acceso', sed === 'negoziazione');
        this.btnAvvia.title = 'come il tasto DEBUG della console fisica (tasto A)' + (sed ? ' · seduta: ' + sed : '');
        this.btnConcludi.title = 'come il tasto di chiusura della console fisica: stampa (tasto X)' + (sed ? ' · seduta: ' + sed : '');
      }
      // gli slider spinti: la console anima da sé verso la posizione d'arrivo
      // (mete: il target, quando arriva il turno dello slider) con la stessa curva della tavola, a ogni fotogramma, senza
      // aspettare i valori della tavola (arrivano a scatti)
      const passo = 1 - Math.exp(-Math.min(100, now - (this._tPrec || now)) / this.cfg.TEMPO.CORSA_MS);
      this._tPrec = now;
      for (const id in this.faders) {
        const f = this.faders[id];
        let v = this._mostrato(id, now);
        const held = this._tenuto(id);
        const meta = this.mete && this.mete[id] !== undefined ? this.mete[id] : v;
        if (held || id in this.finto || this.ritorno[id] || (this.forzati && id in this.forzati) || f.vis === undefined) f.vis = v;
        else {
          f.vis += (meta - f.vis) * passo;
          if (Math.abs(meta - f.vis) < 0.05) f.vis = meta;
          v = f.vis;
        }
        f.root.classList.toggle('preso', id in this.finto);
        f.root.classList.toggle('evidenza', !!this.evidenza && this.evidenza.has(id));
        if (Math.abs(v - f.last) > 0.01) {
          f.cap.style.bottom = `calc(${v}% - ${v * CAP_H / 100}px)`;
          f.value.textContent = Math.round(v);
          f.track.setAttribute('aria-valuenow', Math.round(v));
          f.last = v;
        }
        const tg = this.targets[id];
        if (tg !== undefined) f.target.style.bottom = `calc(${tg}% - ${tg * CAP_H / 100}px + ${CAP_H / 2}px)`;
        const g = held ? 0 : U.clamp(((this.motion[id] || 0) - 0.15) / 2.2, 0, 1);
        f.glow = f.glow * 0.85 + g * 0.15;
        f.root.style.setProperty('--moto', f.glow.toFixed(3));
        f.root.classList.toggle('held', held);
        f.root.classList.toggle('auto', f.glow > 0.08);
      }
    }
  }

  const avvia = () => { DN.console = new Console(DN.config); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia);
  else avvia();

})(window.DN = window.DN || {});
