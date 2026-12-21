/* =====================================================================
   MAIN — collega i moduli e fa girare gli orologi:
   - slider a passo rapido (SLIDER_HZ),
   - mappa e corridoi a passo fisso (TICK_HZ); gli eventi nascono
     a ogni gesto concluso, non dal tempo,
   - disegno a ogni frame (requestAnimationFrame).
   Gli slider arrivano dalla console (console.html) attraverso DN.link;
   la tavola rimanda lo stato a ogni frame, così la console lo mostra.
   ===================================================================== */
(function (DN) {
  'use strict';

  // grandezza di un'unità del riferimento (2576 × 1449), come --u nel CSS
  const unita = () => Math.min(window.innerWidth / 2576, window.innerHeight / 1449);

  /* Orologi. Chrome rallenta i timer di una pagina nascosta o coperta
     (1 volta al secondo, poi 1 al minuto): mentre il visitatore usa la
     console, la tavola resterebbe quasi ferma e i fader motorizzati
     risponderebbero in ritardo. I timer di un Web Worker non vengono
     rallentati: il worker batte il tempo, la pagina esegue. */
  function orologio(hz, fn) {
    try {
      const src = 'setInterval(function () { postMessage(0); }, ' + (1000 / hz) + ');';
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = fn;
      return;
    } catch (e) { console.warn('orologio: worker non disponibile, uso setInterval', e); }
    setInterval(fn, 1000 / hz);
  }

  function start() {
    const cfg = DN.config;
    const ids = cfg.SLIDERS.map((s) => s.id);
    const app = { cfg };
    app.bus = new DN.input.SliderBus(ids, cfg.SLIDERS.filter((s) => s.manovrabile === false).map((s) => s.id));
    app.sim = new DN.simulation.Simulation(cfg, app.bus);
    app.territory = new DN.territory.Territory(cfg, DN.datiLessinia);
    app.territory.update(app.sim.result, app.bus.values, 0);
    app.corridors = new DN.corridors.Corridors(cfg, app.territory);
    app.corridors.maybeCompute(performance.now(), app.bus.values, true);
    app.eventi = new DN.eventi.Eventi(cfg, app.territory, app.corridors, DN.datiLessinia);
    app.renderer = new DN.render.Renderer(document.getElementById('map'), app.territory, app.corridors, cfg);
    app.renderer.u = unita();
    app.renderer.eventi = app.eventi;
    app.reset = () => app.bus.reset();
    app.azzerati = 0;   // reset contati: la dashboard porta gli slider a 50 con una corsa rapida (console.js)
    // [20/12/2026] fuori dalla negoziazione (onboarding, chiusura) il reset ridisegna la tavola in dissolvenza
    app.bus.on('reset', () => { app.azzerati++; if (app.seduta && app.seduta.stato !== 'negoziazione') app.renderer.dissolvi(); });
    // livello della tavola (1 territorio, 2 presenze, 3 conflitti): console, tasti 1/2/3, seriale
    app.setLivello = (n) => {
      n = Math.round(+n);
      if (n >= 1 && n <= 3) app.renderer.livello = n;
      document.body.dataset.livello = app.renderer.livello || 3;   // colonna sinistra: nome del livello, legenda delle presenze e dei conflitti (css/style.css)
    };
    app.setLivello(app.renderer.livello || 3);
    app.ui = new DN.ui.UI(app);
    // tempi di calcolo e disegno (ms, media mobile e massimo recente): pannello debug
    app.tempi = {};
    app.misura = (nome, fn) => {
      const t0 = performance.now(), r = fn(), d = performance.now() - t0;
      const m = app.tempi[nome] || (app.tempi[nome] = { media: 0, max: 0, tMax: 0 });
      m.media = m.media * 0.9 + d * 0.1;
      if (d >= m.max || performance.now() - m.tMax > 3000) { m.max = d; m.tMax = performance.now(); }
      return r;
    };
    app.renderer.misura = app.misura;
    DN.app = app;   // accessibile dalla console del browser per calibrare

    // --- collegamento con la console degli slider ---------------------------
    const gesti = {};
    app.bus.on('set', (id) => { gesti[id] = performance.now(); });
    // --- console MIDI (BCF2000): stesso ordine dei fader a schermo -----------
    const mc = cfg.MIDI || {};
    const ordine = mc.ORDINE || cfg.COPPIE.map((c) => c.umano).reverse().concat(cfg.COPPIE.map((c) => c.lupo));
    app.midi = new DN.input.MidiAdapter(app.bus, Object.assign({}, mc, {
      ORDINE: ordine,
      posizioni: () => app.sim.mete,             // i motori vanno dritti alla posizione d'arrivo, al loro turno
      livello: (n) => app.setLivello(n),          // encoder 1 → livello della tavola
      tasto: (nome) => {
        if (nome === 'RESET') { app.reset(); app.midi.luce('RESET', false); }   // come Reset sulla console; la spia resta spenta
        else if (nome === 'AVVIA') app.seduta.avvia();
        else if (nome === 'STAFF') app.seduta.staff();   // Gruppo 4 · staff only: lavoro senza onboarding
        else app.seduta.concludi();
      },
      aperta: (id) => app.seduta.entra(id),
      leggiLivello: () => app.renderer.livello
    }));
    app.collegaMidi = async () => {
      try { await app.midi.connect(); } catch (e) { app.midi.status = 'errore: ' + e.message; }
      return app.midi.status;
    };
    app.seduta = new DN.seduta.Seduta(app, cfg);   // dopo il MIDI: accende le spie
    if (mc.AUTO) app.collegaMidi();

    const canale = new DN.link.Canale((m) => {
      if (!m) return;
      app.consoleVista = performance.now();
      const chiusi = app.seduta.chiusi();   // onboarding: fader di Homo sapiens che non entrano
      if (m.t === 'set' && ids.includes(m.id)) { if (!chiusi || !chiusi.includes(m.id)) app.bus.set(m.id, +m.v, 'console'); }
      else if (m.t === 'release' && ids.includes(m.id)) app.bus.release(m.id, 'console');
      else if (m.t === 'reset') app.reset();
      else if (m.t === 'livello') app.setLivello(m.n);
      else if (m.t === 'avvia') app.seduta.avvia();          // come il tasto DEBUG della console fisica
      else if (m.t === 'concludi') app.seduta.concludi();    // come il tasto di chiusura (stampa)
      else if (m.t === 'ciao') invia(performance.now(), true);   // la console chiede lo stato
    });
    let ultimoInvio = 0;
    const invia = (now, subito) => {
      if (!subito && now - ultimoInvio < 40) return;
      ultimoInvio = now;
      const held = {}, eta = {};
      ids.forEach((id) => { held[id] = app.bus.isHeld(id); eta[id] = now - (gesti[id] || -1e9); });
      const contributi = [];
      ids.forEach((j) => (app.sim.contributi[j] || []).forEach((o) => { if (Math.abs(o.c) >= 1) contributi.push([o.da, j, +o.c.toFixed(2)]); }));
      canale.send({ t: 'stato', values: app.bus.values, targets: app.sim.targets, mete: app.sim.mete, held, motion: app.sim.motion, gesti: eta, contributi, livello: app.renderer.livello, midi: app.midi.status, seduta: app.seduta.stato,
        scena: app.seduta.scena, forzati: app.seduta.forzati(), chiusi: app.seduta.chiusi(), evidenza: app.seduta.evidenza, azzerati: app.azzerati, esplorati: app.seduta.esplorati, guida: app.seduta.guida,   // onboarding (seduta.js)
        pannello: app.ui.pacchetto(now) });   // dati della dashboard (ui.js, pacchetto): ramo Doppia-interfaccia
    };

    // slider: passo rapido, così la corsa degli slider spinti è continua
    let tSlider = performance.now();
    orologio(cfg.TEMPO.SLIDER_HZ, () => {
      const now = performance.now();
      if (now - tSlider > 50) app.sliderRitardi = (app.sliderRitardi || 0) + 1;   // passo saltato: main thread occupato
      app.misura('slider', () => app.sim.tick(Math.min(0.1, (now - tSlider) / 1000)));
      tSlider = now;
      // gli slider sono anche output (fader motorizzati): stesso passo degli
      // slider, così i motori ricevono ogni nuova posizione d'arrivo subito
      app.bus.emitOutput();
    });
    // mappa, corridoi, eventi: passo fisso TICK_HZ sullo stato più recente
    const dt = 1 / cfg.TEMPO.TICK_HZ;
    let gestiVisti = 0;
    let nTick = 0, tTick = performance.now();
    app.tickHz = 0;
    orologio(cfg.TEMPO.TICK_HZ, () => {
      nTick++;
      if (performance.now() - tTick >= 1000) { app.tickHz = nTick * 1000 / (performance.now() - tTick); nTick = 0; tTick = performance.now(); }
      const res = app.sim.result;
      app.misura('territorio', () => app.territory.update(res, app.bus.values, dt));
      // i corridoi disegnati sulla mappa seguono gli slider; non tornano nei numeri
      app.misura('corridoi', () => app.corridors.maybeCompute(performance.now(), app.bus.values, false));
      // eventi: uno per gesto concluso, quando anche il suolo ha finito di cambiare
      // (così □ e × cadono sulle aree rosse finali del gesto)
      if (app.sim.gestiConclusi < gestiVisti) gestiVisti = app.sim.gestiConclusi;   // reset
      if (app.sim.gestiConclusi > gestiVisti && app.territory.fermo) {
        gestiVisti++;
        app.corridors.maybeCompute(performance.now(), app.bus.values, true);
        app.eventi.gesto(app.sim.result);
      }
      // lo stato parte anche da qui: se la finestra della tavola è nascosta o
      // coperta, il browser ferma requestAnimationFrame ma non questo passo,
      // e console e Trattato restano collegati
      invia(performance.now());
    });

    const loop = (now) => {
      app.misura('disegno', () => app.renderer.draw());
      app.ui.frame(now);
      invia(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    const onResize = () => {
      app.renderer.u = unita();
      app.renderer.resize();   // ridisegna i tre fogli e aggiorna la scala
    };
    window.addEventListener('resize', onResize);
    if (window.ResizeObserver) new ResizeObserver(onResize).observe(document.getElementById('map-wrap'));
    requestAnimationFrame(onResize);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(onResize);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

})(window.DN = window.DN || {});
