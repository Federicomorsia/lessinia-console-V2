#!/usr/bin/env node
/* =====================================================================
   MISURA — risposta della tavola a uno slider di Homo sapiens, senza
   browser. Serve alla calibrazione: si cambiano pesi e coefficienti,
   si rimisura, si confronta.

   Uso:
     node tools/misura.js <slider> [--salva file.json] [--confronta file.json]
     <slider> = allevare | abitare | presidiare | monitorare

   Carica data/lessinia.js, js/util.js, js/config.js, js/simulation.js e
   js/territory.js in un contesto vm con un window finto (il codice è lo
   stesso della tavola). Per ogni valore 0, 25, 50, 75, 100 dello slider,
   con gli altri slider di Homo sapiens a 50:
     1. le risposte degli altri slider come in un gesto che parte da tutto
        a 50: si chiama proprio Simulation._calcola (Homo sapiens spinti
        iterati, Canis lupus con la formula assoluta); si prendono i
        target, cioè dove gli slider si fermano a fine gesto;
     2. calcolaStato sugli 8 slider: necessità ed elementi;
     3. Territory.update: prima con tutto a 50 finché il territorio è
        fermo (la tavola all'avvio), poi con lo stato del gesto finché è
        di nuovo fermo (passo 1 / TICK_HZ, come in main.js).
   Stampa, per ogni valore: gli 8 slider, le 8 necessità, presenzaLupo,
   presenzaUmana (% delle celle), attrito, celle di conflitto
   (stats.conflittoSintesi), numero di trappole e di recinti.
   Nota: sulla tavola il territorio passa per le posizioni intermedie
   degli slider; qui salta da 50 all'arrivo. Le grandezze misurate
   dipendono solo dallo stato d'arrivo.

   Senza Node installato si può usare quello di VS Code:
     ELECTRON_RUN_AS_NODE=1 "<cartella di VS Code>/Code.exe" tools/misura.js allevare
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RADICE = path.join(__dirname, '..');
const FILE = ['data/lessinia.js', 'js/util.js', 'js/config.js', 'js/simulation.js', 'js/territory.js'];
const VALORI = [0, 25, 50, 75, 100];
const MAX_TICK = 500;   // sicurezza: oltre, il territorio non si è fermato

/* ---------------- argomenti ---------------------------------------------- */
const argv = process.argv.slice(2);
const opzione = (nome) => {
  const k = argv.indexOf(nome);
  if (k < 0) return null;
  if (!argv[k + 1] || argv[k + 1].startsWith('--')) esci(`${nome} vuole un nome di file`);
  return argv[k + 1];
};
function esci(msg) { console.error('misura: ' + msg); process.exit(1); }
const fileSalva = opzione('--salva');
const fileConfronta = opzione('--confronta');
const slider = argv.find((a, k) => !a.startsWith('--') && !['--salva', '--confronta'].includes(argv[k - 1]));

/* ---------------- moduli della tavola in un window finto ------------------ */
function carica() {
  const ctx = { console };
  ctx.window = ctx;                        // window.DN e DN sono la stessa cosa, come nel browser
  ctx.performance = { now: () => 0 };
  vm.createContext(ctx);
  FILE.forEach((f) => vm.runInContext(fs.readFileSync(path.join(RADICE, f), 'utf8'), ctx, { filename: f }));
  return ctx.DN;
}
const DN = carica();
const cfg = DN.config;
const ids = cfg.SLIDERS.map((s) => s.id);
const umani = cfg.SLIDERS.filter((s) => s.manovrabile !== false).map((s) => s.id);
if (!slider) esci(`manca lo slider (uno di: ${umani.join(', ')})`);
if (!umani.includes(slider)) esci(`"${slider}" non è uno slider di Homo sapiens (${umani.join(', ')})`);

/* ---------------- una misura ---------------------------------------------- */
const tutti50 = () => { const v = {}; ids.forEach((i) => { v[i] = 50; }); return v; };

function stato(v) {
  const s = DN.simulation.calcolaStato(v);
  // territory.js ed eventi.js leggono stato.elementi: deve esserci
  ['branchi', 'incontri', 'cani', 'uccisioni'].forEach((k) => {
    if (!s.elementi || typeof s.elementi[k] !== 'number') esci(`calcolaStato non restituisce elementi.${k}`);
  });
  return s;
}

function fermaTerritorio(T, s, v) {
  const dt = 1 / cfg.TEMPO.TICK_HZ;
  for (let n = 0; n < MAX_TICK; n++) {
    T.update(s, v, dt);
    if (T.fermo) return n + 1;
  }
  esci(`il territorio non si ferma in ${MAX_TICK} passi`);
}

function misura(valore) {
  // 1. risposte: un gesto da tutto a 50, con lo slider portato a valore
  const v = tutti50();
  const bus = { values: v, on() {}, isHeld: () => false };
  const sim = new DN.simulation.Simulation(cfg, bus);
  v[slider] = valore;
  const partenza = {};
  umani.forEach((h) => { partenza[h] = 50; });
  sim.gesto = { partenza, mossi: new Set([slider]), ultimo: 0 };
  sim._calcola();
  const fine = {};
  ids.forEach((i) => { fine[i] = sim.targets[i]; });
  // 2. necessità ed elementi
  const s = stato(fine);
  // 3. territorio: avvio a 50, poi lo stato del gesto
  const T = new DN.territory.Territory(cfg, DN.datiLessinia);
  fermaTerritorio(T, stato(tutti50()), tutti50());
  fermaTerritorio(T, s, fine);
  const r = {};
  ids.forEach((i) => { r[i] = fine[i]; });
  cfg.NECESSITA.forEach(({ id }) => { r['umano.' + id] = s.umano[id]; });
  cfg.NECESSITA.forEach(({ id }) => { r['lupo.' + id] = s.lupo[id]; });
  r.presenzaLupo = T.stats.presenzaLupo;
  r.presenzaUmana = T.stats.presenzaUmana;
  r.attrito = T.stats.attrito;
  r.conflittoSintesi = T.stats.conflittoSintesi;
  r.trappole = T.trappole.length;
  r.recinti = (T.recinti || []).length;
  return r;
}

/* ---------------- misure e tabella ---------------------------------------- */
const righe = {};
VALORI.forEach((val) => {
  const r = misura(val);
  Object.keys(r).forEach((k) => { (righe[k] = righe[k] || []).push(r[k]); });
});

let prima = null;
if (fileConfronta) {
  try { prima = JSON.parse(fs.readFileSync(fileConfronta, 'utf8')); } catch (e) { esci(`non riesco a leggere ${fileConfronta}: ${e.message}`); }
  if (prima.slider !== slider) esci(`${fileConfronta} è una misura di ${prima.slider}, non di ${slider}`);
  if (JSON.stringify(prima.valori) !== JSON.stringify(VALORI)) esci(`${fileConfronta} usa altri valori (${prima.valori})`);
}

const DECIMALI = { attrito: 3, conflittoSintesi: 0, trappole: 0, recinti: 0 };
const fmt = (k, x) => x.toFixed(DECIMALI[k] !== undefined ? DECIMALI[k] : 1);
const fmtD = (k, d) => {
  const dd = DECIMALI[k] !== undefined ? DECIMALI[k] : 1;
  if (Math.abs(d) < 0.5 * Math.pow(10, -dd)) return '';
  return ' (' + (d > 0 ? '+' : '−') + Math.abs(d).toFixed(dd) + ')';
};
const nomi = {};
cfg.SLIDERS.forEach((s) => { nomi[s.id] = s.nome; });
const etichetta = (k) => {
  if (nomi[k]) return nomi[k] + (k === slider ? ' ◀' : umani.includes(k) ? '' : ' (Canis lupus)');
  const m = /^(umano|lupo)\.(.+)$/.exec(k);
  if (m) return (m[1] === 'umano' ? 'Homo sapiens · ' : 'Canis lupus · ') + m[2];
  return k;
};
const gruppi = [ids, Object.keys(righe).filter((k) => k.includes('.')), ['presenzaLupo', 'presenzaUmana', 'attrito', 'conflittoSintesi', 'trappole', 'recinti']];

const L = Math.max(...Object.keys(righe).map((k) => etichetta(k).length)) + 2;
const C = prima ? 18 : 9;
const riga = (a, celle) => a.padEnd(L) + celle.map((c) => c.padStart(C)).join('');
console.log(`\nMISURA · ${nomi[slider]} da 0 a 100, gli altri slider di Homo sapiens a 50` + (prima ? `\nconfronto con ${fileConfronta} (${prima.data}): tra parentesi la differenza` : ''));
console.log(riga('', VALORI.map((x) => `${nomi[slider].slice(0, 4).toLowerCase()} ${x}`)));
gruppi.forEach((g) => {
  console.log('-'.repeat(L + C * VALORI.length));
  g.forEach((k) => {
    const prec = prima && prima.misure[k];
    console.log(riga(etichetta(k), righe[k].map((x, j) => fmt(k, x) + (prec ? fmtD(k, x - prec[j]) : prima ? ' (nuova)' : ''))));
  });
});
if (prima) {
  const sparite = Object.keys(prima.misure).filter((k) => !righe[k]);
  if (sparite.length) console.log('\nnon più misurate: ' + sparite.join(', '));
}
console.log('');

if (fileSalva) {
  const out = { slider, data: new Date().toISOString(), valori: VALORI, misure: righe };
  fs.mkdirSync(path.dirname(path.resolve(fileSalva)), { recursive: true });
  fs.writeFileSync(fileSalva, JSON.stringify(out, null, 2) + '\n');
  console.log('salvato in ' + fileSalva);
}
