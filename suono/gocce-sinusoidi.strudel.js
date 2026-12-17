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
// const par = (k, e, d) => pure(d), fisso = (k, e, d) => d, strato = (n, d, x) => x, tempo = () => {}
//
// Macro (calcolate in js/suono.js, provvisorie):
//   instabilita  0 quiete … 1 seduta instabile, molti conflitti
//   moto         quanto si stanno muovendo gli slider adesso
//
// Nessun suono in più per gli slider: ognuno cambia una qualità di uno
// strato che c'è già (tabella in GLI SLIDER, in fondo).
// Partiture precedenti: asciutta.strudel.js (suoni diretti e strati di
// Canis lupus) e completa.strudel.js (tutti gli strati):
// suono.html?partitura=asciutta · suono.html?partitura=completa

// Direzione: una seduta di negoziazione tra la specie umana e Canis lupus in
// una sala istituzionale, asciutta. Nella quiete: un fondo, gocce rade, un
// orologio, una cassa lenta. Più sale il conflitto e più Homo sapiens si
// prende spazio, più la musica accelera, si riempie di colpi e si sporca
// (basso distorto, ticchettio, grana, filtro lo-fi).
// Partiture precedenti: richiami.strudel.js (con i richiami), vento.strudel.js,
// asettica.strudel.js, impulso.strudel.js, asciutta.strudel.js, completa.strudel.js.
// =====================================================================

// il ciclo si accorcia con la spinta: la musica accelera (js/suono.js cambia il tempo a piccoli passi)
tempo(fisso('globale.ciclo_lento', 'durata del ciclo senza spinta', 4, 1, 12, 's'),
      fisso('globale.ciclo_veloce', 'durata del ciclo con la spinta al massimo', 2.6, 1, 12, 's'))
setcps(1 / 4)   // su strudel.cc, dove tempo() non c'è

const I = macro('instabilita')
// GRANA: quanto grunge. Con gli slider al massimo arriva al tetto (0,6: oltre era eccessiva).
const AT = macro('attraversare'), CO = macro('confinare'), RI = macro('riprodursi')
// SPINTA: sale con il conflitto oppure con lo spazio che Homo sapiens si prende
// (i suoi quattro slider oltre il centro), di più se salgono entrambi.
// Con la spinta la musica accelera, si riempie di colpi e si sporca.
const SP = macro('spinta')
const G = SP.mul(par('globale.tetto', 'tetto della grana', 0.6, 0, 1))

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

// 4. GOCCE
const gocce = strato('gocce', 'Gocce: sinusoidi gravi e brevi che scendono appena di altezza (re3–re4), come acqua che cade su pietra, in momenti e con intensità casuali, senza ritmo. Astratte. RIPRODURSI le infittisce; ATTRAVERSARE le sparge da sinistra a destra; CONFINARE le avvicina (meno riverbero, più presenti).',
  // nessun ritmo: una griglia fitta quasi tutta vuota, altezze a caso, e ogni goccia
  // spostata di un tempo casuale, così non cadono mai sullo stesso passo
  n(irand(8).segment(32))
    .scale("D3:pentatonic")   // due ottave sotto: gocce gravi e tonde, non tintinnii
    .s("sine")
    .attack(0.004)
    .penv(par('gocce.caduta', 'caduta di altezza (positivo = scende)', 7, -24, 24, 'st'))
    .pdecay(par('gocce.caduta_durata', 'durata della caduta', 0.06, 0.005, 0.2, 's'))
    .decay(par('gocce.durata', 'durata', 0.18, 0.01, 0.6, 's'))
    .sustain(0)
    .pan(rand.sub(0.5).mul(AT.range(par('gocce.apertura_min', 'ATTRAVERSARE a 0: apertura stereo', 0.1, 0, 1),
                                    par('gocce.apertura_max', 'ATTRAVERSARE a 100: apertura stereo', 1, 0, 1))).add(0.5))
    .degradeBy(RI.range(par('gocce.salta_0', 'RIPRODURSI a 0: saltate', 0.985, 0, 1),
                        par('gocce.salta_100', 'RIPRODURSI a 100: saltate', 0.85, 0, 1)))
    .nudge(rand.range(0, par('gocce.sparpaglia', 'spostamento casuale nel tempo', 0.12, 0, 0.5, 's')))
    .lpf(par('gocce.filtro', 'filtro passa-basso', 900, 200, 5000, 'Hz'))
    .room(CO.range(par('gocce.lontano', 'CONFINARE a 0: riverbero', 0.45, 0, 1),
                   par('gocce.vicino', 'CONFINARE a 100: riverbero', 0, 0, 1)))
    .gain(rand.range(0.3, 1).mul(CO.range(par('gocce.livello_lontano', 'CONFINARE a 0: livello', 0.2, 0, 1),
                                          par('gocce.livello_vicino', 'CONFINARE a 100: livello', 0.45, 0, 1)))))   // intensità casuale

// 6. POLVERE
const polvere = strato('polvere', 'Fruscio da disco (crackle): quasi assente nella quiete, più fitto con la grana.',
  s("crackle")
    .density(G.range(par('polvere.densita_min', 'densità in quiete', 0.02, 0, 1),
                     par('polvere.densita_max', 'densità al tetto', 0.35, 0, 1)))
    .attack(0.5).sustain(1).release(0.5)
    .gain(G.range(par('polvere.livello_min', 'livello in quiete', 0.03, 0, 0.6),
                  par('polvere.livello_max', 'livello al tetto', 0.3, 0, 0.6))))

// 7. ATTRITO — basso ritmico e sporco
const attrito = strato('attrito', 'Basso a dente di sega su re, a crome, corto e distorto. Assente nella quiete; con la spinta compaiono sempre più note, il filtro si apre e la distorsione sale.',
  note("d1 d1 [d1 d2] d1 d1 eb1 d1 [d1 a1]")
    .s("sawtooth")
    .decay(par('attrito.durata', 'durata della nota', 0.14, 0.03, 0.6, 's')).sustain(0)
    .degradeBy(SP.range(par('attrito.salta_0', 'spinta 0: note saltate', 1.3, 0, 1.5),
                        par('attrito.salta_1', 'spinta 1: note saltate', 0.05, 0, 1)))
    .lpf(SP.range(200, par('attrito.filtro_max', 'spinta 1: filtro', 1400, 200, 5000, 'Hz')))
    .lpq(par('attrito.risonanza', 'risonanza', 6, 0, 20))
    .distort(SP.range(0, par('attrito.distorsione', 'spinta 1: distorsione', 3, 0, 8)))
    .gain(par('attrito.livello', 'livello', 0.22, 0, 0.8)))

// 8. CASSA
const cassa = strato('cassa', 'Battito basso: una sinusoide che cade di due ottave e mezzo. Due colpi per ciclo nella quiete; con la spinta diventano quattro, poi compaiono colpi sincopati, e il battito si apre e satura.',
  stack(
    s("sine").struct("x ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~ ~ ~").gain(par('cassa.livello', 'livello', 0.45, 0, 1.5)),
    s("sine").struct("~ ~ ~ ~ x ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~")
      .degradeBy(SP.range(par('cassa.quattro_0', 'spinta 0: colpi in quattro saltati', 1.4, 0, 1.5), 0))
      .gain(par('cassa.extra_livello', 'livello dei colpi in più', 0.5, 0, 1.5)),
    s("sine").struct("~ ~ ~ x ~ ~ x ~ ~ ~ x ~ ~ ~ ~ x")
      .degradeBy(SP.range(par('cassa.sincope_0', 'spinta 0: sincopi saltate', 2, 0, 2.5),
                          par('cassa.sincope_1', 'spinta 1: sincopi saltate', 0.2, 0, 1)))
      .gain(par('cassa.sincope_livello', 'livello delle sincopi', 0.35, 0, 1.5))
  ).note("d1")
    .penv(par('cassa.caduta', 'caduta di altezza', 30, 0, 48, 'st'))
    .pdecay(par('cassa.caduta_durata', 'durata della caduta', 0.05, 0.005, 0.3, 's'))
    .decay(par('cassa.durata', 'durata', 0.25, 0.05, 2, 's'))
    .sustain(0)
    .shape(SP.range(0, par('cassa.saturazione', 'spinta 1: saturazione', 0.5, 0, 0.9)))
    .lpf(SP.range(par('cassa.filtro_0', 'spinta 0: filtro', 180, 40, 2000, 'Hz'),
                  par('cassa.filtro_1', 'spinta 1: filtro', 900, 40, 3000, 'Hz'))))

// 9. GRATTA — ticchettio secco che entra con la spinta
const gratta = strato('gratta', 'Ticchettio di rumore secco a semicrome, medio, non acuto, con intensità casuale. Assente nella quiete; entra e si infittisce con la spinta.',
  s("white*16")
    .decay(par('gratta.durata', 'durata', 0.018, 0.003, 0.1, 's')).sustain(0)
    .bpf(par('gratta.altezza', 'altezza', 2200, 400, 6000, 'Hz')).bpq(1.5)
    .degradeBy(SP.range(par('gratta.salta_0', 'spinta 0: saltati', 1.4, 0, 1.5),
                        par('gratta.salta_1', 'spinta 1: saltati', 0.15, 0, 1)))
    .pan(rand.range(0.4, 0.6))
    .gain(rand.range(0.4, 1).mul(par('gratta.livello', 'livello', 0.35, 0, 1.5))))

// OROLOGIO — il tempo istituzionale della sala
const orologio = strato('orologio', 'Orologio: un tic morbido al secondo, legnoso. Con la spinta tic in più tra un secondo e l\'altro.',
  s("white*8")
    .gain("1 0.7".fast(4))
    .degradeBy("0 1".fast(4).mul(SP.range(1, par('orologio.extra_salta', 'spinta 1: tic in più saltati', 0, 0, 1))))
    .decay(par('orologio.durata', 'durata del tic', 0.008, 0.002, 0.06, 's'))
    .sustain(0)
    .bpf(par('orologio.altezza', 'altezza del tic', 1800, 300, 6000, 'Hz')).bpq(par('orologio.risonanza', 'risonanza (legno)', 5, 0.5, 20))
    .pan(par('orologio.pan', 'posizione (0 sinistra, 1 destra)', 0.65, 0, 1))
    .gain(par('orologio.livello', 'livello', 2, 0, 5)))

// ---------------------------------------------------------------------
// GLI SLIDER
//   Homo sapiens, insieme: quanto spazio si prende (gli slider oltre il centro)
//   entra nella SPINTA con il conflitto → tempo più veloce, cassa più fitta,
//   attrito e ticchettio, grana e filtro lo-fi.
//   Canis lupus, uno per uno:
//     NUTRIRSI     → fondo: più peso
//     ATTRAVERSARE → gocce: si spargono da sinistra a destra
//     CONFINARE    → gocce: più vicine
//     RIPRODURSI   → gocce: più fitte
// ---------------------------------------------------------------------

stack(fondo, gocce, orologio, cassa, gratta, polvere, attrito)
  // FILTRO LO-FI: con la spinta la banda si stringe dai due lati, come una radio
  // o un vecchio registratore: via i bassi (passa-alto) e via gli acuti (djf, un
  // passa-basso a parte, che non tocca i filtri dei singoli strati)
  .hpf(SP.range(par('mix.lofi_bassi_0', 'spinta 0: passa-alto', 20, 10, 500, 'Hz'),
                par('mix.lofi_bassi_1', 'spinta 1: passa-alto', 260, 20, 1500, 'Hz')))
  .djf(SP.range(0.5, par('mix.lofi_acuti_1', 'spinta 1: chiusura degli acuti (0,5 = aperto)', 0.22, 0, 0.5)))
  .crush(G.range(16, par('mix.bit', 'bit al tetto (16 = pulito)', 6, 1, 16)))
  .coarse(G.range(1, par('mix.campionamento', 'campionamento ridotto al tetto', 6, 1, 32, '×')))
  .postgain(macro('volume').mul(G.range(1, par('mix.compensazione', 'compensazione del volume al tetto', 1.3, 0.2, 4))))
