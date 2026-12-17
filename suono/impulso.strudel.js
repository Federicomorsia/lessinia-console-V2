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
// una sala istituzionale: asettica, asciutta, neutra. Re, quinte e quarte,
// sinusoidi, poco riverbero, un orologio. Salendo verso l'instabilità la base
// diventa grunge e lo-fi.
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
    .gain(macro('nutrirsi').range(par('fondo.leggero', 'NUTRIRSI a 0: livello', 0.15, 0, 1),
                                  par('fondo.pesante', 'NUTRIRSI a 100: livello', 0.4, 0, 1))))

// 2. ARIA
const aria = strato('aria', 'Accordi spogli in re, 8 secondi ciascuno: quinte e quarte senza terze (re-la-mi · sol-re-la · si-fa#-si · la-mi-la), neutri. Sinusoide, quasi senza riverbero. Con l\'instabilità il filtro si chiude.',
  note("<[d3,a3,e4] [g2,d3,a3] [b2,f#3,b3] [a2,e3,a3]>/2")
    .s("sine")
    .attack(par('aria.attacco', 'attacco', 2.5, 0, 8, 's'))
    .sustain(0.8)
    .release(par('aria.rilascio', 'rilascio', 5, 0, 12, 's'))
    .lpf(I.range(par('aria.filtro_quiete', 'filtro in quiete', 2600, 200, 8000, 'Hz'),
                 par('aria.filtro_instabile', 'filtro nell\'instabilità', 900, 100, 8000, 'Hz')))
    .room(par('aria.riverbero', 'riverbero', 0.25, 0, 1))
    .roomsize(par('aria.stanza', 'grandezza del riverbero', 2, 0, 10))
    .gain(par('aria.livello', 'livello', 0.1, 0, 1)))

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
    s("sine").struct("x ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~ ~ ~").gain(par('cassa.livello', 'livello', 0.6, 0, 1.5)),
    s("sine").struct("~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ x ~ ~ x ~")
      .degradeBy(I.range(1, par('cassa.extra_salta', 'colpi extra saltati al massimo', 0.3, 0, 1)))
      .gain(par('cassa.extra_livello', 'livello dei colpi extra', 0.55, 0, 1.5))
  ).note("d1")
    .penv(par('cassa.caduta', 'caduta di altezza', 30, 0, 48, 'st'))
    .pdecay(par('cassa.caduta_durata', 'durata della caduta', 0.05, 0.005, 0.3, 's'))
    .decay(par('cassa.durata', 'durata', 0.5, 0.05, 2, 's'))
    .sustain(0)
    .shape(par('cassa.saturazione', 'saturazione', 0.05, 0, 0.9))
    .lpf(par('cassa.filtro', 'filtro passa-basso', 240, 40, 2000, 'Hz')))

// OROLOGIO — l'unico suono d'ufficio rimasto: la sala della seduta, il tempo istituzionale
const orologio = strato('orologio', 'Orologio da parete: un tic al secondo, alternato tic e tac, legnoso e asciutto. Fermo, non dipende da nulla.',
  s("white").struct("x x x x")
    .decay(par('orologio.durata', 'durata del tic', 0.01, 0.002, 0.06, 's'))
    .sustain(0)
    .bpf("3000 2200 3000 2200").bpq(par('orologio.risonanza', 'risonanza (legno)', 6, 0.5, 20))
    .pan(par('orologio.pan', 'posizione (0 sinistra, 1 destra)', 0.65, 0, 1))
    .gain(par('orologio.livello', 'livello', 0.9, 0, 3)))

// ---------------------------------------------------------------------
// IMPULSO — il corpo comune della seduta. Una sequenza continua di note
// brevi e morbide nella pentatonica di re, sedici per ciclo. Non si aggiunge
// nessun suono per gli slider: ogni slider cambia una sola qualità di questo
// impulso, su tutta la corsa (0–100), e la si sente cambiare mentre si muove.
//   Homo sapiens dà forma all'impulso (ordine, misura):
//     ALLEVARE   → altezza     la sequenza sale lungo la scala
//     ABITARE    → luce        il filtro si apre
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

const impulso = strato('impulso', 'Sedici note per ciclo nella pentatonica di re, onda triangolare. Ogni slider ne cambia una qualità: ALLEVARE altezza · ABITARE luce · PRESIDIARE fittezza · MONITORARE durezza · ATTRAVERSARE movimento · CONFINARE vicinanza · RIPRODURSI eco (NUTRIRSI muove il fondo).',
  n("<[0 2 4 1 3 5 2 4 0 3 5 7 4 2 3 1] [0 3 5 2 4 6 3 5 1 4 6 8 5 3 4 2]>"
      .add(AL.mul(par('impulso.salita', 'ALLEVARE: gradi saliti a 100', 7, 0, 14)).fmap(Math.round)))
    .scale("D4:pentatonic")
    .s("triangle")
    .attack(0.005)
    .decay(MN.range(par('impulso.durata_morbida', 'MONITORARE a 0: durata della nota', 0.7, 0.05, 2, 's'),
                    par('impulso.durata_secca', 'MONITORARE a 100: durata della nota', 0.04, 0.01, 0.5, 's')))
    .sustain(0)
    .lpf(AB.range(par('impulso.luce_min', 'ABITARE a 0: filtro', 350, 80, 2000, 'Hz'),
                  par('impulso.luce_max', 'ABITARE a 100: filtro', 5000, 500, 12000, 'Hz')))
    .degradeBy(PR.range(par('impulso.rade', 'PRESIDIARE a 0: note saltate', 0.8, 0, 1),
                        par('impulso.piene', 'PRESIDIARE a 100: note saltate', 0, 0, 1)))
    .pan(rand.sub(0.5).mul(AT.mul(par('impulso.ampiezza', 'ATTRAVERSARE a 100: apertura stereo', 1, 0, 1))).add(0.5))
    .room(CO.range(par('impulso.lontano', 'CONFINARE a 0: riverbero', 0.7, 0, 1),
                   par('impulso.vicino', 'CONFINARE a 100: riverbero', 0.02, 0, 1)))
    .roomsize(4)
    .delay(RI.mul(par('impulso.eco', 'RIPRODURSI a 100: eco', 0.6, 0, 1)))
    .delaytime(0.1875)
    .delayfeedback(RI.mul(par('impulso.eco_ritorni', 'RIPRODURSI a 100: ritorni dell\'eco', 0.6, 0, 0.9)))
    .gain(CO.range(par('impulso.livello_lontano', 'livello da lontano', 0.45, 0, 1.5),
                   par('impulso.livello_vicino', 'livello da vicino', 0.7, 0, 1.5))))

stack(fondo, aria, orologio, cassa, polvere, attrito, impulso)
  .crush(G.range(16, par('mix.bit', 'bit al tetto (16 = pulito)', 6, 1, 16)))
  .coarse(G.range(1, par('mix.campionamento', 'campionamento ridotto al tetto', 6, 1, 32, '×')))
  .postgain(macro('volume').mul(G.range(1, par('mix.compensazione', 'compensazione del volume al tetto', 0.7, 0.2, 1.5))))
