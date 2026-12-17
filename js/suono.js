/* =====================================================================
   SUONO (suono.html) — la colonna sonora ambient dell'esperienza.

   Tre parti, separate perché si lavora su ognuna per conto suo:
   1. le MACRO: pochi numeri tra 0 e 1 ricavati dallo stato della tavola
      (canale dn-seduta, come trattato.html). Il modo di calcolarle è
      provvisorio: è il punto da decidere (vedi calcolaMacro).
   2. il PONTE: macro('nome') dentro Strudel restituisce un segnale che
      legge la macro in quel momento.
   3. la PARTITURA: codice Strudel in suono/<nome>.strudel.js, lo stesso
      che si prova su strudel.cc. Si ricarica senza ricaricare la pagina.

   Strudel (@strudel/web 1.4.0, AGPL-3.0) è in vendor/strudel/: funziona
   offline. Solo questa pagina lo carica; le altre pagine non cambiano.
   La pagina legge soltanto: non manda nulla alla tavola.
   ===================================================================== */
import { initStrudel, initAudio, evaluate, hush, signal } from '../vendor/strudel/index.mjs';

const DN = window.DN;
const $ = (s) => document.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const PARTITURA = new URLSearchParams(location.search).get('partitura') || 'base';

/* ---------- 1. macro ---------- */
/* Le macro sono di due tipi:
   - i valori degli otto slider, così come la tavola li mostra (0–1, 0,5 = centro). Sono letti
     soltanto: la pagina non manda nulla e non cambia come gli slider si muovono;
   - tre macro generali: instabilita, moto (dalla tavola) e volume (a mano). */
const SLIDERS = DN.config.SLIDERS;
const NOMI = ['instabilita', 'conflitto', 'umano', 'spinta', 'moto', ...SLIDERS.map((x) => x.id), 'volume'];   // il volume resta ultimo (CSS)
const ETICHETTE = { instabilita: 'instabilità', conflitto: 'conflitto <small>per ora = instabilità</small>', umano: 'spazio di <i>Homo sapiens</i> <small>slider oltre il centro</small>', spinta: 'spinta <small>conflitto o spazio umano</small>', moto: 'moto', volume: 'volume' };
SLIDERS.forEach((x) => { ETICHETTE[x.id] = `${x.nome} <small>${x.animale === 'lupo' ? '<i>Canis lupus</i>' : '<i>Homo sapiens</i>'}</small>`; });
const M = { instabilita: 0, conflitto: 0, umano: 0, spinta: 0, moto: 0, volume: 0.8 };          // quello che suona
const grezzo = { instabilita: 0, conflitto: 0, umano: 0, moto: 0 };                  // dalla tavola, prima dello smorzamento
const RITARDO = { instabilita: 4, conflitto: 3, umano: 1.5, moto: 1.5 };               // secondi: quanto lentamente segue la tavola
SLIDERS.forEach((x) => { M[x.id] = 0.5; grezzo[x.id] = 0.5; RITARDO[x.id] = x.manovrabile ? 0.25 : 0.8; });   // quelli in mano rispondono prima
let aMano = false, ultimoStato = -1e9, seduta = null, tenuti = {};

/* PROVVISORIO, da decidere insieme.
   instabilita: quanto gli slider sono lontani dal centro (50), in media sugli otto.
   moto: la velocità con cui la simulazione sta spostando gli slider adesso. */
function calcolaMacro(m) {
  const ids = Object.keys(m.values || {});
  if (!ids.length) return;
  grezzo.instabilita = clamp(ids.reduce((t, id) => t + Math.abs(m.values[id] - 50) / 50, 0) / ids.length);
  // conflitto: se la tavola lo manda (0–1, aree rosse), quello; altrimenti l'instabilità
  grezzo.conflitto = typeof m.conflitto === 'number' ? clamp(m.conflitto) : grezzo.instabilita;
  // ogni slider, com'è sulla tavola (gli slider di Canis lupus li muove la simulazione)
  SLIDERS.forEach((x) => { if (x.id in m.values) grezzo[x.id] = clamp(m.values[x.id] / 100); });
  tenuti = m.held || {};
  // spazio di Homo sapiens: quanto i suoi quattro slider stanno, in media, oltre il centro
  // (verso estendere, costruire, proteggere, eliminare); al centro o sotto vale 0
  const um = SLIDERS.filter((x) => x.animale !== 'lupo' && x.id in m.values);
  if (um.length) grezzo.umano = clamp(um.reduce((t, x) => t + Math.max(0, m.values[x.id] - 50) / 50, 0) / um.length);
  const mot = m.motion || {};
  grezzo.moto = clamp(Object.values(mot).reduce((t, v) => t + Math.abs(v), 0) / 40);
}

const canale = new DN.link.Canale((m) => {
  if (!m || m.t !== 'stato') return;
  ultimoStato = performance.now();
  seduta = m.seduta || null;
  calcolaMacro(m);
  aggiornaDiretti();   // subito, senza aspettare il giro del pannello: i suoni diretti devono rispondere
});

/* ---------- 2. ponte verso Strudel ---------- */
// dentro la partitura: macro('instabilita').range(1800, 450) e simili
/* Lo smorzamento si calcola quando il valore viene letto (dal suono o dal pannello), in base al
   tempo passato: non dipende da requestAnimationFrame, che il browser ferma quando la scheda è
   dietro un'altra finestra. Così il suono segue gli slider anche con la pagina in secondo piano. */
const lettoT = {};
function leggi(nome) {
  // spinta: sale con il conflitto oppure con lo spazio di Homo sapiens, di più se salgono entrambi
  if (nome === 'spinta') {
    if (!aMano) M.spinta = 1 - (1 - leggi('conflitto')) * (1 - leggi('umano'));
    return M.spinta;
  }
  if (nome in RITARDO) {
    const now = performance.now(), dt = Math.min(2, ((now - (lettoT[nome] ?? now)) / 1000));
    lettoT[nome] = now;
    if (!aMano) M[nome] += (grezzo[nome] - M[nome]) * (1 - Math.exp(-dt / RITARDO[nome]));
  }
  return M[nome] ?? 0;
}
window.macro = (nome) => signal(() => leggi(nome));

/* PARAMETRI: ogni numero della partitura che si vuole regolare dalla pagina.
   par('aria.filtro', 'filtro in quiete', 2600, 200, 6000, 'Hz') → segnale che legge il cursore, si sente subito.
   fisso(...) uguale, ma restituisce il numero: per ciò che si fissa a ogni caricamento (il tempo), vale
   dopo «Ricarica partitura». La parte prima del punto è lo strato. I valori mossi restano nel
   browser (localStorage) finché non si reimpostano. */
const PARAM = new Map(), CHIAVE = 'dn-suono-valori';
const salvati = (() => { try { return JSON.parse(localStorage.getItem(CHIAVE)) || {}; } catch (e) { return {}; } })();
const salva = () => { const o = {}; PARAM.forEach((x, k) => { if (x.v !== x.def) o[k] = x.v; }); localStorage.setItem(CHIAVE, JSON.stringify(o)); };
function registra(nome, etichetta, def, min, max, unita, ricarica) {
  let x = PARAM.get(nome);
  if (!x) { x = { nome, v: def }; PARAM.set(nome, x); }
  Object.assign(x, { etichetta, def, min, max, unita: unita || '', ricarica, strato: nome.split('.')[0], visto: true });
  if (nome in salvati && salvati[nome] >= min && salvati[nome] <= max) x.v = salvati[nome];
  else if (!(x.v >= min && x.v <= max)) x.v = def;
  return x;
}
window.par = (nome, etichetta, def, min = 0, max = 1, unita) => { const x = registra(nome, etichetta, def, min, max, unita, false); return signal(() => x.v); };
window.fisso = (nome, etichetta, def, min = 0, max = 1, unita) => registra(nome, etichetta, def, min, max, unita, true).v;

/* OLTRE: oltre('allevare', 'campanacci') → segnale da 0 a 1 che sale quando lo slider supera la
   soglia (0,5 = slider al centro) e arriva a 1 a fondo corsa. Sotto la soglia lo strato tace.
   La soglia compare come cursore nel riquadro dello strato. Uno slider, uno strato. */
window.oltre = (id, strato, def = 0.5) => {
  const s0 = SLIDERS.find((x) => x.id === id);
  if (!s0) throw new Error(`oltre: slider «${id}» sconosciuto (vedi js/config.js)`);
  const x = registra(`${strato}.soglia`, `compare oltre (${s0.nome})`, def, 0, 0.95);
  return signal(() => clamp((leggi(id) - x.v) / (1 - x.v)));
};

/* STRATI: strato('aria', 'descrizione', pattern, gruppo). gruppo: 'base' (predefinito), 'umano', 'lupo'. Muto e solo dalla pagina; la spia lampeggia a ogni
   evento. Il filtro agisce quando Strudel chiede gli eventi, un decimo di secondo prima che suonino. */
const STRATI = new Map();
let soloAttivo = false;
const suonaStrato = (x) => (soloAttivo ? x.solo : !x.muto);
window.strato = (nome, descrizione, pat, gruppo = 'base') => {
  let x = STRATI.get(nome);
  if (!x) { x = { nome, muto: false, solo: false, lampo: 0 }; STRATI.set(nome, x); }
  Object.assign(x, { descrizione, gruppo, visto: true });
  return pat.filterHaps((h) => {
    const on = suonaStrato(x);
    if (on && h.hasOnset()) x.lampo = performance.now();
    return on;
  });
};

/* ---------- 4. suoni diretti: gli slider di Homo sapiens ----------
   Quattro suoni continui, uno per slider di Homo sapiens, fatti direttamente in WebAudio (non in
   Strudel) perché seguano lo slider in pochi centesimi di secondo e lungo tutta la corsa, da 0 a 100.
   Ognuno cambia una cosa sola, la più facile da sentire:
     ALLEVARE   → altezza: sale a gradini lungo la pentatonica di re maggiore
     ABITARE    → luce: un filtro che si apre su un ronzio basso
     PRESIDIARE → passo: uno scatto che accelera
     MONITORARE → battimento: due toni acuti che oscillano sempre più in fretta
   A slider fermo restano in sottofondo; mentre lo slider si muove (o è tenuto in mano sulla
   console) il suono viene avanti, poi torna indietro. Muto, solo e parametri come gli altri strati.
   Leggono i valori della tavola senza smorzamento: è la loro ragion d'essere. */
const NOTE_PENTA = [50, 52, 54, 57, 59, 62, 64, 66, 69, 71, 74];   // re3 … re5
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const DIRETTI = [
  { id: 'allevare', descr: 'ALLEVARE → altezza. Un tono morbido (sinusoide e triangolo all\'ottava) che sale a gradini lungo la pentatonica di re maggiore, da re3 (abbandonare l\'alpeggio) a re5 (estendere l\'alpeggio).',
    param: [['glissando', 'tempo del glissando', 0.05, 0.005, 0.5, 's'], ['filtro', 'filtro passa-basso', 1800, 300, 8000, 'Hz']],
    crea(c, uscita) {
      const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g2 = c.createGain();
      o1.type = 'sine'; o2.type = 'triangle'; g2.gain.value = 0.35; f.type = 'lowpass';
      o1.connect(f); o2.connect(g2).connect(f); f.connect(uscita); o1.start(); o2.start();
      return (v, t, P) => {
        const n = NOTE_PENTA[Math.round(v * (NOTE_PENTA.length - 1))];
        o1.frequency.setTargetAtTime(hz(n), t, P.glissando / 3);
        o2.frequency.setTargetAtTime(hz(n + 12), t, P.glissando / 3);
        f.frequency.setTargetAtTime(P.filtro, t, 0.05);
      };
    } },
  { id: 'abitare', descr: 'ABITARE → luce. Un ronzio basso a dente di sega (sol a 49 Hz e la sua ottava) dietro un filtro che si apre: cupo verso «abbandonare il territorio», brillante verso «costruire il territorio».',
    param: [['filtro_min', 'filtro a 0', 120, 40, 1000, 'Hz'], ['filtro_max', 'filtro a 100', 3800, 500, 12000, 'Hz'], ['risonanza', 'risonanza', 4, 0.1, 20]],
    crea(c, uscita) {
      const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g2 = c.createGain();
      o1.type = o2.type = 'sawtooth'; o1.frequency.value = hz(31); o2.frequency.value = hz(43); g2.gain.value = 0.6; f.type = 'lowpass';
      o1.connect(f); o2.connect(g2).connect(f); f.connect(uscita); o1.start(); o2.start();
      return (v, t, P) => {
        f.frequency.setTargetAtTime(P.filtro_min * Math.pow(P.filtro_max / P.filtro_min, v), t, 0.03);
        f.Q.setTargetAtTime(P.risonanza, t, 0.05);
      };
    } },
  { id: 'presidiare', descr: 'PRESIDIARE → passo. Uno scatto di rumore filtrato che si ripete: lento verso «lasciare il gruppo incustodito», fitto verso «proteggere il gregge».',
    param: [['passo_min', 'scatti al secondo a 0', 0.5, 0.1, 4, '/s'], ['passo_max', 'scatti al secondo a 100', 12, 2, 30, '/s'], ['filtro', 'altezza dello scatto', 2500, 300, 9000, 'Hz']],
    crea(c, uscita) {
      const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const rum = c.createBufferSource(); rum.buffer = buf; rum.loop = true;
      const f = c.createBiquadFilter(), porta = c.createGain(), lfo = c.createOscillator(), forma = c.createWaveShaper();
      f.type = 'bandpass'; f.Q.value = 3; porta.gain.value = 0;
      // impulsi brevi: la sinusoide dell'LFO diventa uno scatto stretto (solo il picco passa)
      const curva = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curva[i] = x > 0.8 ? Math.pow((x - 0.8) / 0.2, 2) : 0; }
      forma.curve = curva; lfo.connect(forma).connect(porta.gain);
      const spinta = c.createGain(); spinta.gain.value = 6;   // il rumore filtrato a banda stretta perde molta energia
      rum.connect(f).connect(porta).connect(spinta).connect(uscita); rum.start(); lfo.start();
      return (v, t, P) => {
        lfo.frequency.setTargetAtTime(P.passo_min * Math.pow(P.passo_max / P.passo_min, v), t, 0.03);
        f.frequency.setTargetAtTime(P.filtro, t, 0.05);
      };
    } },
  { id: 'monitorare', descr: 'MONITORARE → battimento. Due toni acuti vicini (la5): fermi e puri verso «non intervenire», con un battimento sempre più rapido e nervoso verso «eliminare la specie del lupo».',
    param: [['battimento_max', 'battimento a 100', 14, 1, 40, 'Hz'], ['altezza', 'altezza', 880, 200, 3000, 'Hz']],
    crea(c, uscita) {
      const o1 = c.createOscillator(), o2 = c.createOscillator();
      o1.type = o2.type = 'sine'; o1.connect(uscita); o2.connect(uscita); o1.start(); o2.start();
      return (v, t, P) => {
        o1.frequency.setTargetAtTime(P.altezza, t, 0.03);
        o2.frequency.setTargetAtTime(P.altezza + v * P.battimento_max, t, 0.03);
      };
    } }
];
/* ---------- tempo ----------
   La partitura chiama tempo(lento, veloce): durata del ciclo in secondi senza spinta e con la
   spinta al massimo. Il tempo cambia a piccoli passi, non a ogni lettura. */
let tempoCfg = null, cpsAttuale = 0;
window.tempo = (lento, veloce) => { tempoCfg = { lento, veloce }; cpsAttuale = 0; aggiornaTempo(); };
function aggiornaTempo() {
  if (!tempoCfg || typeof globalThis.setcps !== 'function') return;
  const cps = 1 / (tempoCfg.lento + (tempoCfg.veloce - tempoCfg.lento) * leggi('spinta'));
  if (!cpsAttuale || Math.abs(cps - cpsAttuale) / cpsAttuale > 0.02) { cpsAttuale = cps; globalThis.setcps(cps); }
}
setInterval(() => { if (suona) aggiornaTempo(); }, 500);

let dirMaster = null, usaDiretti = false;
// la partitura li accende chiamando suoniDiretti(); senza, tacciono e non compaiono nel banco
window.suoniDiretti = () => { usaDiretti = true; registraDiretti(); };
const dir = {};   // id → { g, aggiorna, prima, att, ultimoT }
function registraDiretti() {
  DIRETTI.forEach((d) => {
    let x = STRATI.get(d.id);
    if (!x) { x = { nome: d.id, muto: false, solo: false, lampo: 0 }; STRATI.set(d.id, x); }
    Object.assign(x, { descrizione: d.descr, gruppo: 'diretti', visto: true });
    registra(`${d.id}.livello_fermo`, 'livello a slider fermo', 0, 0, 0.5);
    registra(`${d.id}.livello_moto`, 'livello mentre si muove', 0.16, 0, 0.6);
    registra(`${d.id}.ritorno`, 'tempo per spegnersi', 1.2, 0.1, 6, 's');
    d.param.forEach(([k, e, def, min, max, u]) => registra(`${d.id}.${k}`, e, def, min, max, u));
  });
}
function creaDiretti(c) {
  dirMaster = c.createGain(); dirMaster.gain.value = 0; dirMaster.connect(c.destination);
  DIRETTI.forEach((d) => {
    const g = c.createGain(); g.gain.value = 0; g.connect(dirMaster);
    dir[d.id] = { g, aggiorna: d.crea(c, g), prima: null, att: 0, ultimoT: performance.now() };
  });
}
const valoreDiretto = (id) => (aMano ? M[id] : grezzo[id]);
function aggiornaDiretti() {
  if (!dirMaster) return;
  const t = ctx.currentTime, now = performance.now();
  dirMaster.gain.setTargetAtTime(suona && usaDiretti ? leggi('volume') : 0, t, 0.05);
  if (!usaDiretti) return;
  DIRETTI.forEach((d) => {
    const s0 = dir[d.id], st = STRATI.get(d.id), v = valoreDiretto(d.id);
    const P = {}; PARAM.forEach((x) => { if (x.strato === d.id) P[x.nome.slice(d.id.length + 1)] = x.v; });
    if (!st || P.ritorno == null) return;   // parametri non ancora registrati (prima della partitura)
    const dt = Math.max(0.001, (now - s0.ultimoT) / 1000); s0.ultimoT = now;
    // attività: quanto si sta muovendo lo slider (o se è tenuto sulla console); sale subito, scende in «ritorno»
    const vel = s0.prima == null ? 0 : Math.abs(v - s0.prima) / dt;   // corsa intera al secondo
    s0.prima = v;
    const spinta = Math.max(tenuti[d.id] ? 1 : 0, clamp(vel * 4));
    s0.att = spinta > s0.att ? spinta : s0.att * Math.exp(-dt / P.ritorno);
    if (!Number.isFinite(s0.att)) s0.att = 0;
    if (s0.att > 0.3) st.lampo = now;
    const livello = st && suonaStrato(st) ? P.livello_fermo + (P.livello_moto - P.livello_fermo) * s0.att : 0;
    s0.g.gain.setTargetAtTime(livello, t, 0.04);
    s0.aggiorna(v, t, P);
  });
}

/* ---------- 3. partitura ---------- */
let pronta = null, suona = false, ctx = null;
const errore = (e) => { $('#errore').textContent = e ? String(e.message || e) : ''; };

async function caricaPartitura() {
  const r = await fetch(`suono/${PARTITURA}.strudel.js?t=${Date.now()}`);   // senza cache: si ricarica mentre si compone
  if (!r.ok) throw new Error(`suono/${PARTITURA}.strudel.js non trovata`);
  return r.text();
}
async function avvia() {
  if (!pronta) {
    /* Il contesto audio lo crea la pagina e lo passa a Strudel. In @strudel/web 1.4.0, se lo crea
       Strudel, all'avvio lo chiude da solo (setAudioContext chiude il contesto attuale anche quando
       è lo stesso) e non si sente nulla. */
    ctx = new AudioContext({ latencyHint: 'playback' });
    // initAudio carica gli AudioWorklet (crush, coarse, distort…): da solo Strudel lo fa solo al primo mousedown
    pronta = initStrudel({ audioContext: ctx, onEvalError: errore }).then((r) => initAudio().then(() => r));
    creaDiretti(ctx);
  }
  ctx.resume();   // anche quando si avvia con la barra spaziatrice, non solo col clic
  await pronta;
  errore(null);
  PARAM.forEach((x) => { x.visto = false; }); STRATI.forEach((x) => { x.visto = false; });
  usaDiretti = false; tempoCfg = null;
  try { await evaluate(await caricaPartitura()); suona = true; } catch (e) { errore(e); }
  // via dal banco ciò che la partitura non dichiara più
  PARAM.forEach((x, k) => { if (!x.visto) PARAM.delete(k); }); STRATI.forEach((x, k) => { if (!x.visto) STRATI.delete(k); });
  costruisciBanco();
  aggiornaBottoni();
}
function ferma() { if (pronta) hush(); suona = false; aggiornaDiretti(); aggiornaBottoni(); }
function aggiornaBottoni() {
  $('#avvia').textContent = suona ? 'Ricarica partitura' : 'Avvia il suono';
  $('#ferma').disabled = !suona;
}
$('#avvia').addEventListener('click', avvia);
$('#ferma').addEventListener('click', ferma);
$('#partitura').textContent = `suono/${PARTITURA}.strudel.js`;

/* ---------- banco degli strati: un riquadro per strato, un cursore per parametro ---------- */
const fmtNum = (x, passo) => (passo >= 1 ? String(Math.round(x)) : x.toFixed(passo >= 0.1 ? 1 : passo >= 0.01 ? 2 : 3)).replace('.', ',');
const passoDi = (x) => { const r = x.max - x.min; return r >= 500 ? 10 : r >= 50 ? 1 : r >= 5 ? 0.1 : r >= 0.5 ? 0.01 : 0.001; };
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const spie = [];
function costruisciBanco() {
  const box = $('#strati');
  box.innerHTML = '';
  const SEZIONI = { base: 'Suoni base', ufficio: 'Ufficio · la sala della seduta', diretti: 'Slider di <i>Homo sapiens</i> · suoni diretti', umano: 'Presenza di <i>Homo sapiens</i>', lupo: 'Presenza di <i>Canis lupus</i>', generale: 'Generale' };
  const griglie = {};
  Object.keys(SEZIONI).forEach((k) => {
    const h = document.createElement('h3'); h.className = 'sezione'; h.innerHTML = SEZIONI[k];
    const g = document.createElement('div'); g.className = 'griglia';
    griglie[k] = { h, g, usata: false };
  });
  spie.length = 0;
  const gruppi = new Map();
  PARAM.forEach((x) => { if (!gruppi.has(x.strato)) gruppi.set(x.strato, []); gruppi.get(x.strato).push(x); });
  // prima gli strati nell'ordine della partitura, poi i gruppi senza strato (globale, mix)
  const ordine = [...STRATI.keys(), ...[...gruppi.keys()].filter((g) => !STRATI.has(g))];
  ordine.forEach((nome) => {
    const st = STRATI.get(nome), sec = document.createElement('section');
    sec.className = 'strato' + (st ? '' : ' generale');
    sec.innerHTML = `<header><span class="spia"></span><h3>${esc(nome)}</h3>${st ? '<button type="button" class="m" title="muto">M</button><button type="button" class="s" title="solo">S</button>' : ''}</header>` +
      (st && st.descrizione ? `<p class="descr">${esc(st.descrizione)}</p>` : '');
    if (st) {
      const bm = sec.querySelector('.m'), bs = sec.querySelector('.s');
      const stato = () => { bm.classList.toggle('on', st.muto); bs.classList.toggle('on', st.solo); sec.classList.toggle('spento', !suonaStrato(st)); };
      bm.onclick = () => { st.muto = !st.muto; aggiornaStrati(); };
      bs.onclick = () => { st.solo = !st.solo; soloAttivo = [...STRATI.values()].some((y) => y.solo); aggiornaStrati(); };
      st.ridisegna = stato;
      spie.push({ st, el: sec.querySelector('.spia') });
    }
    (gruppi.get(nome) || []).forEach((x) => {
      const passo = passoDi(x), r = document.createElement('label');
      r.className = 'param' + (x.ricarica ? ' ricarica' : '');
      r.title = `${x.nome} · predefinito ${fmtNum(x.def, passo)} ${x.unita}` + (x.ricarica ? ' · vale dopo «Ricarica partitura»' : '') + ' · doppio clic: torna al predefinito';
      r.innerHTML = `<span class="nome">${esc(x.etichetta)}</span><input type="range" min="${x.min}" max="${x.max}" step="${passo}" value="${x.v}"><b></b>`;
      const input = r.querySelector('input'), b = r.querySelector('b');
      const mostra = () => { b.textContent = `${fmtNum(x.v, passo)}${x.unita ? ' ' + x.unita : ''}`; r.classList.toggle('mosso', x.v !== x.def); };
      input.oninput = () => { x.v = +input.value; mostra(); salva(); };
      r.ondblclick = () => { x.v = x.def; input.value = x.def; mostra(); salva(); };
      mostra();
      sec.appendChild(r);
    });
    const gr = griglie[st ? st.gruppo || 'base' : 'generale'] || griglie.base;
    gr.g.appendChild(sec); gr.usata = true;
  });
  Object.values(griglie).forEach(({ h, g, usata }) => { if (usata) box.append(h, g); });
  aggiornaStrati();
  $('#vuoto').hidden = PARAM.size > 0;
}
function aggiornaStrati() { STRATI.forEach((st) => st.ridisegna && st.ridisegna()); }

// «Copia i valori»: testo da incollare nella chat, con i valori mossi segnati
function testoValori() {
  const righe = [`Partitura suono/${PARTITURA}.strudel.js · macro: ` + NOMI.map((n) => `${n} ${M[n].toFixed(2)}`).join(', ')];
  const st = [...STRATI.values()];
  if (st.some((x) => x.muto || x.solo)) righe.push('Strati: ' + st.map((x) => x.nome + (x.solo ? ' (solo)' : x.muto ? ' (muto)' : '')).join(', '));
  let gruppo = '';
  PARAM.forEach((x) => {
    if (x.strato !== gruppo) { gruppo = x.strato; righe.push('', gruppo.toUpperCase()); }
    const passo = passoDi(x), u = x.unita ? ' ' + x.unita : '';
    righe.push(`  ${x.etichetta}: ${fmtNum(x.v, passo)}${u}` + (x.v !== x.def ? `   ← mosso (era ${fmtNum(x.def, passo)}${u})` : ''));
  });
  return righe.join('\n');
}
$('#copia').addEventListener('click', async () => {
  const t = testoValori();
  try { await navigator.clipboard.writeText(t); $('#copiato').textContent = 'copiato'; }
  catch (e) { $('#copiato').textContent = 'copia non riuscita: il testo è qui sotto'; }
  $('#testo-valori').value = t; $('#testo-valori').hidden = false;
  setTimeout(() => { $('#copiato').textContent = ''; }, 2500);
});
$('#reimposta').addEventListener('click', () => {
  PARAM.forEach((x) => { x.v = x.def; }); localStorage.removeItem(CHIAVE);
  STRATI.forEach((x) => { x.muto = false; x.solo = false; }); soloAttivo = false;
  costruisciBanco();
});

/* ---------- banco: macro visibili e prova a mano ---------- */
const righe = {};
NOMI.forEach((nome) => {
  const r = document.createElement('label');
  r.className = 'macro';
  r.innerHTML = `<span class="nome">${ETICHETTE[nome] || nome}</span><input type="range" min="0" max="1" step="0.01" value="${M[nome]}"><b>0,00</b>`;
  $('#macro').appendChild(r);
  const input = r.querySelector('input');
  // il volume è sempre a mano; le altre solo con «a mano» attivo
  input.addEventListener('input', () => { if (nome === 'volume' || aMano) { M[nome] = +input.value; aggiornaDiretti(); } });
  righe[nome] = { input, b: r.querySelector('b') };
});
$('#a-mano').addEventListener('change', (e) => { aMano = e.target.checked; document.body.classList.toggle('a-mano', aMano); });

// pannello: solo da mostrare. Gira con setInterval; quando la scheda è nascosta il browser lo
// rallenta, ma il suono non ne dipende (vedi leggi)
function ciclo() {
  const now = performance.now();
  NOMI.forEach(leggi);
  aggiornaDiretti();
  NOMI.forEach((nome) => {
    const { input, b } = righe[nome];
    if (nome !== 'volume' && !aMano) input.value = M[nome];
    // gli slider come sulla console (0–100), le altre macro tra 0 e 1
    const t = nome in grezzo && SLIDERS.some((x) => x.id === nome) ? String(Math.round(M[nome] * 100)) : M[nome].toFixed(2).replace('.', ',');
    if (b.textContent !== t) b.textContent = t;
  });
  spie.forEach(({ st, el }) => { const on = now - st.lampo < 180; if (el.classList.contains('on') !== on) el.classList.toggle('on', on); });
  const collegata = now - ultimoStato < 2000;
  const c = $('#collegamento');
  const testo = collegata ? `collegato alla tavola${seduta ? ' · seduta: ' + seduta : ''}` : 'in attesa della tavola: apri index.html e console.html';
  if (c.textContent !== testo) { c.textContent = testo; c.className = 'collegamento ' + (collegata ? 'attivo' : 'assente'); }
}
setInterval(ciclo, 50);   // 20 Hz
aggiornaBottoni();

/* tasti: spazio avvia o ricarica la partitura, Esc ferma, M a mano */
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'TEXTAREA' || (e.target.tagName === 'INPUT' && e.target.type !== 'range')) return;
  if (e.code === 'Space') { e.preventDefault(); avvia(); }
  else if (e.key === 'Escape') ferma();
  else if (e.key.toLowerCase() === 'm') $('#a-mano').click();
});

DN.suono = { cps: () => cpsAttuale, M, grezzo, avvia, ferma, PARAM, STRATI, testoValori, canale, dir, dirMaster: () => dirMaster, collegamento: () => ({ ultimoStato, ora: performance.now() }) };
