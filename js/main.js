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
    // livello della tavola (1 territorio, 2 presenze, 3 conflitti): console, tasti 1/2/3, seriale
    app.setLivello = (n) => {
      n = Math.round(+n);
      if (n >= 1 && n <= 3) app.renderer.livello = n;
    };
    app.ui = new DN.ui.UI(app);
    DN.app = app;   // accessibile dalla console del browser per calibrare

    // --- collegamento con la console degli slider ---------------------------
    const gesti = {};
    app.bus.on('set', (id) => { gesti[id] = performance.now(); });
    const canale = new DN.link.Canale((m) => {
      if (!m) return;
      app.consoleVista = performance.now();
      if (m.t === 'set' && ids.includes(m.id)) app.bus.set(m.id, +m.v, 'console');
      else if (m.t === 'release' && ids.includes(m.id)) app.bus.release(m.id, 'console');
      else if (m.t === 'reset') app.reset();
      else if (m.t === 'livello') app.setLivello(m.n);
    });
    let ultimoInvio = 0;
    const invia = (now) => {
      if (now - ultimoInvio < 40) return;
      ultimoInvio = now;
      const held = {}, eta = {};
      ids.forEach((id) => { held[id] = app.bus.isHeld(id); eta[id] = now - (gesti[id] || -1e9); });
      const contributi = [];
      ids.forEach((j) => (app.sim.contributi[j] || []).forEach((o) => { if (Math.abs(o.c) >= 1) contributi.push([o.da, j, +o.c.toFixed(2)]); }));
      canale.send({ t: 'stato', values: app.bus.values, targets: app.sim.targets, held, motion: app.sim.motion, gesti: eta, contributi, livello: app.renderer.livello });
    };

    // slider: passo rapido, così la corsa degli slider spinti è continua
    let tSlider = performance.now();
    setInterval(() => {
      const now = performance.now();
      app.sim.tick(Math.min(0.1, (now - tSlider) / 1000));
      tSlider = now;
    }, 1000 / cfg.TEMPO.SLIDER_HZ);
    // mappa, corridoi, eventi: passo fisso TICK_HZ sullo stato più recente
    const dt = 1 / cfg.TEMPO.TICK_HZ;
    let gestiVisti = 0;
    setInterval(() => {
      const res = app.sim.result;
      app.territory.update(res, app.bus.values, dt);
      // i corridoi disegnati sulla mappa seguono gli slider; non tornano nei numeri
      app.corridors.maybeCompute(performance.now(), app.bus.values, false);
      // eventi: uno per gesto concluso, quando anche il suolo ha finito di cambiare
      // (così □ e × cadono sulle aree rosse finali del gesto)
      if (app.sim.gestiConclusi < gestiVisti) gestiVisti = app.sim.gestiConclusi;   // reset
      if (app.sim.gestiConclusi > gestiVisti && app.territory.fermo) {
        gestiVisti++;
        app.corridors.maybeCompute(performance.now(), app.bus.values, true);
        app.eventi.gesto(app.sim.result);
      }
      app.bus.emitOutput();   // gli slider sono anche output (fader motorizzati)
      // lo stato parte anche da qui: se la finestra della tavola è nascosta o
      // coperta, il browser ferma requestAnimationFrame ma non questo passo,
      // e console e Trattato restano collegati
      invia(performance.now());
    }, 1000 / cfg.TEMPO.TICK_HZ);

    const loop = (now) => {
      app.renderer.draw();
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
