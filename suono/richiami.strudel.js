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
// Nessun suono in più per gli slider: ognuno cambia una qualità di uno
// strato che c'è già (tabella in GLI SLIDER, in fondo).
// Partiture precedenti: asciutta.strudel.js (suoni diretti e strati di
// Canis lupus) e completa.strudel.js (tutti gli strati):
// suono.html?partitura=asciutta · suono.html?partitura=completa

// Direzione: una seduta di negoziazione tra la specie umana e Canis lupus in
// una sala istituzionale, asettica: sinusoidi pure, registro acuto, niente
// accordi, riverbero quasi assente, un orologio digitale. Il territorio entra
// per segni astratti: richiami brevi che ricordano
// l'avifauna senza imitarla, gocce. Salendo verso l'instabilità la base
// diventa grunge e lo-fi e i richiami si diradano. Versione precedente (più
// calda, con accordi): impulso.strudel.js; con l'impulso asettico:
// asettica.strudel.js (suono.html?partitura=impulso, ?partitura=asettica).
// =====================================================================

setcps(1 / fisso('globale.ciclo', 'durata di un ciclo', 4, 1, 12, 's'))   // la cassa batte sui sedicesimi del ciclo

const I = macro('instabilita')
// GRANA: quanto grunge. Con gli slider al massimo arriva al tetto (0,6: oltre era eccessiva).
const AL = macro('allevare'), AB = macro('abitare'), PR = macro('presidiare'), MN = macro('monitorare')
const AT = macro('attraversare'), CO = macro('confinare'), RI = macro('riprodursi')
const C = macro('conflitto')
const G = C.mul(par('globale.tetto', 'tetto della grana', 0.6, 0, 1))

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

// 3. RICHIAMI
const richiami = strato('richiami', 'Brevi glissandi sparsi nello spazio, che ricordano l\'avifauna senza imitarla. ABITARE li dirada (più si costruisce, meno richiami); CONFINARE li avvicina (meno eco, più presenti).',
  note("~ ~ [b5 d6] ~ ~ ~ ~ ~ ~ f#5 ~ ~ [a5 a5] ~ ~ ~").slow(2)
    .s("sine")
    .penv(par('richiami.glissando', 'glissando', 7, -24, 24, 'st'))
    .pattack(0.02)
    .pdecay(par('richiami.glissando_durata', 'durata del glissando', 0.09, 0.01, 0.5, 's'))
    .decay(par('richiami.durata', 'durata', 0.12, 0.02, 1, 's'))
    .sustain(0)
    .pan(rand)
    .degradeBy(AB.range(par('richiami.salta_0', 'ABITARE a 0: saltati', 0.1, 0, 1),
                        par('richiami.salta_100', 'ABITARE a 100: saltati', 0.92, 0, 1)))
    .delay(CO.range(par('richiami.eco_lontano', 'CONFINARE a 0: eco', 0.5, 0, 1), 0)).delaytime(0.25).delayfeedback(0.35)
    .room(CO.range(par('richiami.lontano', 'CONFINARE a 0: riverbero', 0.6, 0, 1),
                   par('richiami.vicino', 'CONFINARE a 100: riverbero', 0, 0, 1)))
    .gain(CO.range(par('richiami.livello_lontano', 'CONFINARE a 0: livello', 0.2, 0, 1),
                   par('richiami.livello_vicino', 'CONFINARE a 100: livello', 0.5, 0, 1))))

// 4. GOCCE
const gocce = strato('gocce', 'Gocce: sinusoidi gravi e brevi che scendono appena di altezza (re3–re4), come acqua che cade su pietra, in momenti e con intensità casuali, senza ritmo. Astratte. RIPRODURSI le infittisce; ATTRAVERSARE le sparge da sinistra a destra.',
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
    .room(par('gocce.riverbero', 'riverbero', 0.15, 0, 1))
    .gain(rand.range(0.3, 1).mul(par('gocce.livello', 'livello', 0.3, 0, 1))))   // intensità casuale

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
const cassa = strato('cassa', 'Battito basso: una sinusoide che cade di due ottave e mezzo. Due colpi per ciclo. ALLEVARE lo apre (più alpeggio, battito più pieno e chiaro); PRESIDIARE aggiunge colpi, fino a un passo regolare verso «proteggere il gregge».',
  stack(
    s("sine").struct("x ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~ ~ ~").gain(par('cassa.livello', 'livello', 0.45, 0, 1.5)),
    s("sine").struct("~ ~ ~ ~ x ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~")
      .degradeBy(PR.range(1, par('cassa.extra_salta', 'PRESIDIARE a 100: colpi in più saltati', 0, 0, 1)))
      .gain(par('cassa.extra_livello', 'livello dei colpi extra', 0.55, 0, 1.5))
  ).note("d1")
    .penv(par('cassa.caduta', 'caduta di altezza', 30, 0, 48, 'st'))
    .pdecay(par('cassa.caduta_durata', 'durata della caduta', 0.05, 0.005, 0.3, 's'))
    .decay(par('cassa.durata', 'durata', 0.25, 0.05, 2, 's'))
    .sustain(0)
    .shape(par('cassa.saturazione', 'saturazione', 0, 0, 0.9))
    .lpf(AL.range(par('cassa.filtro_0', 'ALLEVARE a 0: filtro', 160, 40, 2000, 'Hz'),
                  par('cassa.filtro_100', 'ALLEVARE a 100: filtro', 700, 40, 3000, 'Hz'))))

// OROLOGIO — il tempo istituzionale della sala
const orologio = strato('orologio', 'Orologio: un tic morbido al secondo, legnoso. MONITORARE lo infittisce: tic in più tra un secondo e l\'altro, fino a un ticchettio continuo verso «eliminare la specie del lupo».',
  s("white*8")
    .gain("1 0.7".fast(4))
    .degradeBy("0 1".fast(4).mul(MN.range(1, par('orologio.extra_salta', 'MONITORARE a 100: tic in più saltati', 0, 0, 1))))
    .decay(par('orologio.durata', 'durata del tic', 0.008, 0.002, 0.06, 's'))
    .sustain(0)
    .bpf(par('orologio.altezza', 'altezza del tic', 1800, 300, 6000, 'Hz')).bpq(par('orologio.risonanza', 'risonanza (legno)', 5, 0.5, 20))
    .pan(par('orologio.pan', 'posizione (0 sinistra, 1 destra)', 0.65, 0, 1))
    .gain(par('orologio.livello', 'livello', 2, 0, 5)))

// ---------------------------------------------------------------------
// GLI SLIDER — nessun suono in più: ogni slider cambia una sola qualità di
// uno degli strati qui sopra, su tutta la corsa (0–100).
//   Homo sapiens                        Canis lupus
//   ALLEVARE   → cassa: più aperta      NUTRIRSI     → fondo: peso
//   ABITARE    → richiami: si diradano  ATTRAVERSARE → gocce: si spargono
//   PRESIDIARE → cassa: più colpi       CONFINARE    → richiami: più vicini
//   MONITORARE → orologio: più fitto    RIPRODURSI   → gocce: più fitte
// ---------------------------------------------------------------------

stack(fondo, richiami, gocce, orologio, cassa, polvere, attrito)
  // FILTRO LO-FI: con il conflitto la banda si stringe dai due lati, come una radio
  // o un vecchio registratore: via i bassi (passa-alto) e via gli acuti (djf, un
  // passa-basso a parte, che non tocca i filtri dei singoli strati)
  .hpf(C.range(par('mix.lofi_bassi_0', 'conflitto 0: passa-alto', 20, 10, 500, 'Hz'),
               par('mix.lofi_bassi_1', 'conflitto 1: passa-alto', 260, 20, 1500, 'Hz')))
  .djf(C.range(0.5, par('mix.lofi_acuti_1', 'conflitto 1: chiusura degli acuti (0,5 = aperto)', 0.22, 0, 0.5)))
  .crush(G.range(16, par('mix.bit', 'bit al tetto (16 = pulito)', 6, 1, 16)))
  .coarse(G.range(1, par('mix.campionamento', 'campionamento ridotto al tetto', 6, 1, 32, '×')))
  .postgain(macro('volume').mul(G.range(1, par('mix.compensazione', 'compensazione del volume al tetto', 2.2, 0.2, 4))))
