// =====================================================================
// COLONNA SONORA — base ambient (bozza di lavoro, dicembre 2026)
//
// Codice Strudel (strudel.cc). Si suona in due posti:
//  - suono.html: le macro arrivano dalla tavola, cioè dagli slider,
//    attraverso macro('nome'), che restituisce un segnale tra 0 e 1.
//    I numeri regolabili sono dichiarati con par(...) e compaiono come
//    cursori nella pagina, divisi per strato:
//      par('strato.chiave', 'etichetta', predefinito, minimo, massimo, 'unità')
//    fisso(...) è uguale, ma vale dopo «Ricarica partitura» (per il tempo).
//    strato('nome', 'descrizione', pattern) dà allo strato muto, solo e spia.
//  - strudel.cc: incolla tutto il file nel REPL e togli il commento
//    alle righe qui sotto. Le macro diventano cursori da muovere a mano,
//    i parametri restano sui predefiniti.
//
// const instabilita = slider(0.2, 0, 1), moto = slider(0, 0, 1), volume = slider(0.8, 0, 1)
// const macro = (k) => ({ instabilita, moto, volume })[k]
// const oltre = (id) => slider(0, 0, 1)   // un cursore per ogni slider della console
// const par = (k, e, d) => pure(d), fisso = (k, e, d) => d, strato = (n, d, x) => x
//
// Macro (calcolate in js/suono.js, provvisorie):
//   instabilita  0 quiete … 1 seduta instabile, molti conflitti
//   moto         quanto si stanno muovendo gli slider adesso
//
// Versione «impulso»: nessun suono in più per gli slider. Tutti e otto
// modellano un unico impulso di note (vedi IMPULSO più sotto) e il fondo.
// Partiture precedenti: asciutta.strudel.js (suoni diretti e strati di
// Canis lupus) e completa.strudel.js (tutti gli strati):
// suono.html?partitura=asciutta · suono.html?partitura=completa

// Direzione: una seduta di negoziazione tra la specie umana e Canis lupus in
// una sala istituzionale, asettica: sinusoidi pure, registro acuto, niente
// accordi, riverbero quasi assente, un orologio digitale. Il territorio entra
// per segni astratti: vento di rumore filtrato, richiami brevi che ricordano
// l'avifauna senza imitarla, gocce. Salendo verso l'instabilità la base
// diventa grunge e lo-fi e i richiami si diradano. Versione precedente (più
// calda, con accordi): impulso.strudel.js, suono.html?partitura=impulso.
// =====================================================================

setcps(1 / fisso('globale.ciclo', 'durata di un ciclo', 4, 1, 12, 's'))   // la cassa batte sui sedicesimi del ciclo

const I = macro('instabilita')
// GRANA: quanto grunge. Con gli slider al massimo arriva al tetto (0,6: oltre era eccessiva).
const G = I.mul(par('globale.tetto', 'tetto della grana', 0.6, 0, 1))

// 1. FONDO
const fondo = strato('fondo', 'Bordone di re e la, sempre presente. NUTRIRSI ne cambia il peso: più verso gli animali allevati, più il basso è presente e aperto.',
  note("[d2,a2]*2")
    .s("sine")
    .attack(par('fondo.attacco', 'attacco', 1.5, 0, 8, 's'))
    .sustain(1)
    .release(par('fondo.rilascio', 'rilascio', 6, 0, 12, 's'))
    .lpf(macro('nutrirsi').range(par('fondo.filtro_leggero', 'NUTRIRSI a 0: filtro', 250, 80, 2000, 'Hz'),
                                 par('fondo.filtro_pesante', 'NUTRIRSI a 100: filtro', 700, 80, 2000, 'Hz')))
    .gain(macro('nutrirsi').range(par('fondo.leggero', 'NUTRIRSI a 0: livello', 0.08, 0, 1),
                                  par('fondo.pesante', 'NUTRIRSI a 100: livello', 0.28, 0, 1))))

// 2. VENTO
const vento = strato('vento', 'Rumore rosa che si gonfia e si ritira ogni 8 secondi, da un lato all\'altro.',
  s("pink").slow(2)
    .attack(par('vento.attacco', 'attacco', 3, 0, 8, 's'))
    .sustain(0.6)
    .release(par('vento.rilascio', 'rilascio', 4, 0, 10, 's'))
    .hpf(par('vento.passa_alto', 'passa-alto', 250, 20, 2000, 'Hz'))
    .lpf(par('vento.filtro', 'filtro passa-basso', 500, 100, 5000, 'Hz'))
    .lpenv(par('vento.raffica', 'apertura della raffica', 3, 0, 8))
    .lpattack(3).lpdecay(5).lpsustain(0.2)
    .pan(sine.slow(5))
    .gain(macro('moto').range(par('vento.livello_fermo', 'livello a slider fermi', 0.06, 0, 0.4),
                   par('vento.livello_moto', 'livello in movimento', 0.11, 0, 0.4))))

// 3. RICHIAMI
const richiami = strato('richiami', 'Brevi glissandi acuti sparsi nello spazio, che ricordano l\'avifauna senza imitarla. Frequenti nella quiete, si diradano con l\'instabilità.',
  note("~ ~ [b6 d7] ~ ~ ~ ~ ~ ~ f#6 ~ ~ [a6 a6] ~ ~ ~").slow(2)
    .s("sine")
    .penv(par('richiami.glissando', 'glissando', 7, -24, 24, 'st'))
    .pattack(0.02)
    .pdecay(par('richiami.glissando_durata', 'durata del glissando', 0.09, 0.01, 0.5, 's'))
    .decay(par('richiami.durata', 'durata', 0.12, 0.02, 1, 's'))
    .sustain(0)
    .pan(rand)
    .degradeBy(I.range(par('richiami.salta_quiete', 'saltati in quiete', 0.25, 0, 1),
                       par('richiami.salta_instabile', 'saltati nell\'instabilità', 0.9, 0, 1)))
    .delay(par('richiami.eco', 'eco', 0.3, 0, 1)).delaytime(0.25).delayfeedback(0.35)
    .room(par('richiami.riverbero', 'riverbero', 0.3, 0, 1))
    .gain(par('richiami.livello', 'livello', 0.4, 0, 1)))

// 4. GOCCE
const gocce = strato('gocce', 'Gocce: sinusoidi brevissime che scendono di altezza, rade e casuali, come acqua che cade su pietra. Astratte. Il moto degli slider le infittisce appena.',
  n("~ 2 ~ ~ ~ ~ 5 ~ ~ ~ 3 ~ ~ ~ ~ 6".add(rand.range(-2, 2).fmap(Math.round))).slow(2)
    .scale("D6:pentatonic")
    .s("sine")
    .penv(par('gocce.caduta', 'caduta di altezza', -14, -36, 0, 'st'))
    .pdecay(par('gocce.caduta_durata', 'durata della caduta', 0.03, 0.005, 0.2, 's'))
    .decay(par('gocce.durata', 'durata', 0.08, 0.01, 0.4, 's'))
    .sustain(0)
    .pan(rand)
    .degradeBy(macro('moto').range(par('gocce.salta_fermo', 'saltate a slider fermi', 0.5, 0, 1),
                                   par('gocce.salta_moto', 'saltate in movimento', 0.2, 0, 1)))
    .room(par('gocce.riverbero', 'riverbero', 0.15, 0, 1))
    .gain(par('gocce.livello', 'livello', 0.45, 0, 1)))

// 6. POLVERE
const polvere = strato('polvere', 'Fruscio da disco (crackle): quasi assente nella quiete, più fitto con la grana.',
  s("crackle")
    .density(G.range(par('polvere.densita_min', 'densità in quiete', 0.02, 0, 1),
                     par('polvere.densita_max', 'densità al tetto', 0.35, 0, 1)))
    .attack(0.5).sustain(1).release(0.5)
    .gain(G.range(par('polvere.livello_min', 'livello in quiete', 0.03, 0, 0.6),
                  par('polvere.livello_max', 'livello al tetto', 0.3, 0, 0.6))))

// 7. ATTRITO
const attrito = strato('attrito', 'Bordone distorto a dente di sega su re (a volte mi bemolle): entra solo con la grana.',
  note("<d1 [d1 eb1]>")
    .s("sawtooth").attack(1).sustain(1).release(2)
    .lpf(G.range(200, par('attrito.filtro_max', 'filtro al tetto', 1400, 200, 5000, 'Hz')))
    .lpq(par('attrito.risonanza', 'risonanza', 6, 0, 20))
    .distort(G.range(0, par('attrito.distorsione', 'distorsione al tetto', 3, 0, 8)))
    .gain(G.mul(par('attrito.livello', 'livello al tetto', 0.22, 0, 0.6))))

// 8. CASSA
const cassa = strato('cassa', 'Battito basso: una sinusoide che cade di due ottave e mezzo. Due colpi per ciclo; con l\'instabilità compaiono colpi in più, sfasati.',
  stack(
    s("sine").struct("x ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~ ~ ~").gain(par('cassa.livello', 'livello', 0.45, 0, 1.5)),
    s("sine").struct("~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ x ~ ~ x ~")
      .degradeBy(I.range(1, par('cassa.extra_salta', 'colpi extra saltati al massimo', 0.3, 0, 1)))
      .gain(par('cassa.extra_livello', 'livello dei colpi extra', 0.55, 0, 1.5))
  ).note("d1")
    .penv(par('cassa.caduta', 'caduta di altezza', 30, 0, 48, 'st'))
    .pdecay(par('cassa.caduta_durata', 'durata della caduta', 0.05, 0.005, 0.3, 's'))
    .decay(par('cassa.durata', 'durata', 0.25, 0.05, 2, 's'))
    .sustain(0)
    .shape(par('cassa.saturazione', 'saturazione', 0, 0, 0.9))
    .lpf(par('cassa.filtro', 'filtro passa-basso', 240, 40, 2000, 'Hz')))

// OROLOGIO — il tempo istituzionale della sala
const orologio = strato('orologio', 'Orologio digitale: un bip sinusoidale cortissimo al secondo, il primo di ogni quattro più acuto. Fermo, non dipende da nulla.',
  note("e7 a6 a6 a6").s("sine")
    .decay(par('orologio.durata', 'durata del bip', 0.012, 0.002, 0.06, 's'))
    .sustain(0)
    .pan(par('orologio.pan', 'posizione (0 sinistra, 1 destra)', 0.65, 0, 1))
    .gain(par('orologio.livello', 'livello', 0.3, 0, 1)))

// ---------------------------------------------------------------------
// IMPULSO — il corpo comune della seduta. Una sequenza continua di note
// brevi e morbide nella pentatonica di re, sedici per ciclo. Non si aggiunge
// nessun suono per gli slider: ogni slider cambia una sola qualità di questo
// impulso, su tutta la corsa (0–100), e la si sente cambiare mentre si muove.
//   Homo sapiens dà forma all'impulso (ordine, misura):
//     ALLEVARE   → altezza     la sequenza sale lungo la scala
//     ABITARE    → brillantezza la sinusoide si arricchisce (FM), più digitale
//     PRESIDIARE → fittezza    da note rade a una griglia piena
//     MONITORARE → durezza     da note lunghe e morbide a scatti secchi
//   Canis lupus lo sposta nello spazio e nel tempo:
//     NUTRIRSI     → peso      il fondo basso si fa più presente
//     ATTRAVERSARE → movimento le note si spargono da sinistra a destra
//     CONFINARE    → vicinanza da lontano e riverberato a vicino e asciutto
//     RIPRODURSI   → eco       ogni nota si ripete, si moltiplica
// ---------------------------------------------------------------------
const AL = macro('allevare'), AB = macro('abitare'), PR = macro('presidiare'), MN = macro('monitorare')
const AT = macro('attraversare'), CO = macro('confinare'), RI = macro('riprodursi')

const impulso = strato('impulso', 'Sedici note per ciclo nella pentatonica di re, sinusoide pura. Ogni slider ne cambia una qualità: ALLEVARE altezza · ABITARE brillantezza · PRESIDIARE fittezza · MONITORARE durezza · ATTRAVERSARE movimento · CONFINARE vicinanza · RIPRODURSI eco (NUTRIRSI muove il fondo).',
  n("<[0 2 4 1 3 5 2 4 0 3 5 7 4 2 3 1] [0 3 5 2 4 6 3 5 1 4 6 8 5 3 4 2]>"
      .add(AL.mul(par('impulso.salita', 'ALLEVARE: gradi saliti a 100', 7, 0, 14)).fmap(Math.round)))
    .scale("D5:pentatonic")
    .s("sine")
    .fm(AB.range(par('impulso.luce_min', 'ABITARE a 0: brillantezza (FM)', 0, 0, 4),
                 par('impulso.luce_max', 'ABITARE a 100: brillantezza (FM)', 2.5, 0, 8)))
    .fmh(2)
    .attack(0.005)
    .decay(MN.range(par('impulso.durata_morbida', 'MONITORARE a 0: durata della nota', 0.35, 0.05, 2, 's'),
                    par('impulso.durata_secca', 'MONITORARE a 100: durata della nota', 0.02, 0.005, 0.5, 's')))
    .sustain(0)
    .degradeBy(PR.range(par('impulso.rade', 'PRESIDIARE a 0: note saltate', 0.8, 0, 1),
                        par('impulso.piene', 'PRESIDIARE a 100: note saltate', 0, 0, 1)))
    .pan(rand.sub(0.5).mul(AT.mul(par('impulso.ampiezza', 'ATTRAVERSARE a 100: apertura stereo', 1, 0, 1))).add(0.5))
    .room(CO.range(par('impulso.lontano', 'CONFINARE a 0: riverbero', 0.3, 0, 1),
                   par('impulso.vicino', 'CONFINARE a 100: riverbero', 0, 0, 1)))
    .roomsize(1.5)
    .delay(RI.mul(par('impulso.eco', 'RIPRODURSI a 100: eco', 0.6, 0, 1)))
    .delaytime(0.1875)
    .delayfeedback(RI.mul(par('impulso.eco_ritorni', 'RIPRODURSI a 100: ritorni dell\'eco', 0.6, 0, 0.9)))
    .gain(CO.range(par('impulso.livello_lontano', 'livello da lontano', 0.22, 0, 1.5),
                   par('impulso.livello_vicino', 'livello da vicino', 0.35, 0, 1.5))))

stack(fondo, vento, richiami, gocce, orologio, cassa, polvere, attrito, impulso)
  .crush(G.range(16, par('mix.bit', 'bit al tetto (16 = pulito)', 6, 1, 16)))
  .coarse(G.range(1, par('mix.campionamento', 'campionamento ridotto al tetto', 6, 1, 32, '×')))
  .postgain(macro('volume').mul(G.range(1, par('mix.compensazione', 'compensazione del volume al tetto', 0.7, 0.2, 1.5))))
