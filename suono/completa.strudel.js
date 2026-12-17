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
// Gli otto slider, ciascuno com'è sulla tavola (letti soltanto: la pagina non
// cambia come si muovono). Uno slider, uno strato:
//   oltre('allevare', 'campanacci') sale da 0 a 1 quando ALLEVARE supera la
//   soglia dello strato (0,5 = slider al centro) e arriva a 1 a fondo corsa.
//   Sotto la soglia lo strato tace.
//
//   Homo sapiens              strato        Canis lupus               strato
//   ALLEVARE   estendere      campanacci    NUTRIRSI   allevamento    pasto
//   l'alpeggio                              ATTRAVERSARE senza ostacoli tracce
//   ABITARE    costruire      rete          CONFINARE  avvicinarsi    respiro
//   PRESIDIARE proteggere     recinto       RIPRODURSI condizioni     voce
//   MONITORARE eliminare      segnale                  favorevoli
//   volume       volume generale
//
// Direzione: mostra concettuale, una seduta di negoziazione tra la specie
// umana e Canis lupus in una sala istituzionale: asettica, asciutta, neutra.
// Re, accordi spogli di quinte e quarte, sinusoidi, poco riverbero. Intorno,
// i suoni dell'ufficio (neon, orologio, tastiera, timbro), sintetici. Il
// territorio entra per segni astratti: un vento di rumore filtrato, richiami
// brevi e acuti che ricordano l'avifauna senza imitarla. Salendo verso
// l'instabilità la base diventa grunge e lo-fi: filtri che si chiudono, bit
// ridotti, distorsione, polvere; la luce sfarfalla, i richiami si diradano.
// Sotto tutto, una cassa bassa e lenta tiene il tempo.
// Ogni strato dice quale macro ascolta.
// =====================================================================

suoniDiretti()   // i quattro suoni diretti di Homo sapiens (js/suono.js)

setcps(1 / fisso('globale.ciclo', 'durata di un ciclo', 4, 1, 12, 's'))   // la cassa batte sui sedicesimi del ciclo

const I = macro('instabilita')
const MO = macro('moto')
// GRANA: quanto grunge. Con gli slider al massimo arriva al tetto (0,6: oltre era eccessiva).
const G = I.mul(par('globale.tetto', 'tetto della grana', 0.6, 0, 1))

// 1. FONDO
const fondo = strato('fondo', 'Bordone di re e la, sempre presente, non dipende da nulla. Sinusoide.',
  note("[d2,a2]")
    .s("sine")
    .attack(par('fondo.attacco', 'attacco', 3, 0, 8, 's'))
    .sustain(1)
    .release(par('fondo.rilascio', 'rilascio', 6, 0, 12, 's'))
    .lpf(par('fondo.filtro', 'filtro passa-basso', 420, 80, 2000, 'Hz'))
    .gain(par('fondo.livello', 'livello', 0.26, 0, 1)))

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
    .gain(par('aria.livello', 'livello', 0.18, 0, 1)))

// 3. CAMPANE
const campane = strato('campane', 'Note rade della pentatonica di re (re la fa# mi si), brevi e asciutte come avvisi di sistema. Sinusoide. Il moto degli slider le fa affiorare.',
  note("d5 ~ a5 ~ ~ f#5 ~ ~ e5 ~ ~ b5 ~ ~ ~ ~").slow(2)
    .s("sine")
    .decay(par('campane.durata', 'durata della nota', 0.5, 0.1, 6, 's'))
    .sustain(0)
    .delay(par('campane.eco', 'eco', 0.15, 0, 1))
    .delaytime(par('campane.eco_tempo', 'tempo dell\'eco', 0.375, 0.05, 1, 'cicli'))
    .delayfeedback(par('campane.eco_ritorno', 'ritorni dell\'eco', 0.3, 0, 0.95))
    .room(par('campane.riverbero', 'riverbero', 0.2, 0, 1))
    .degradeBy(par('campane.salta', 'note saltate', 0.3, 0, 1))
    .gain(MO.range(par('campane.livello_fermo', 'livello a slider fermi', 0.07, 0, 0.5),
                   par('campane.livello_moto', 'livello in movimento', 0.18, 0, 0.5))))

// 4. VENTO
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
    .gain(MO.range(par('vento.livello_fermo', 'livello a slider fermi', 0.025, 0, 0.4),
                   par('vento.livello_moto', 'livello in movimento', 0.05, 0, 0.4))))

// 5. RICHIAMI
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
    .gain(par('richiami.livello', 'livello', 0.03, 0, 0.4)))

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

// ---------------------------------------------------------------------
// UFFICIO — la sala della seduta: un ambiente istituzionale, neutro, asettico.
// Suoni da ufficio sintetizzati, non registrati. Sempre presenti; il moto
// degli slider fa scrivere il verbale, l'instabilità fa sfarfallare la luce.
// ---------------------------------------------------------------------

// 9. NEON
const neon = strato('neon', 'Ronzio sottile di lampade fluorescenti (sol a 98 Hz e armoniche), fermo. Con l\'instabilità la luce sfarfalla: piccoli scatti acuti.',
  stack(
    note("[g2,g3,d4]").slow(4)
      .s("sawtooth").attack(0.5).sustain(1).release(1)
      .hpf(par('neon.passa_alto', 'passa-alto', 180, 40, 1000, 'Hz'))
      .lpf(par('neon.filtro', 'filtro passa-basso', 1400, 200, 6000, 'Hz'))
      .gain(par('neon.livello', 'livello del ronzio', 0.03, 0, 0.2)),
    s("white*16").decay(0.008).sustain(0).hpf(3500)
      .degradeBy(I.range(1, par('neon.sfarfallio', 'scatti saltati al massimo', 0.6, 0, 1)))
      .gain(par('neon.sfarfallio_livello', 'livello dello sfarfallio', 0.08, 0, 0.4))
  ), 'ufficio')

// 10. OROLOGIO
const orologio = strato('orologio', 'Orologio da parete: un tic al secondo, alternato tic e tac, legnoso e asciutto. Fermo, non dipende da nulla.',
  s("white").struct("x x x x")
    .decay(par('orologio.durata', 'durata del tic', 0.01, 0.002, 0.06, 's'))
    .sustain(0)
    .bpf("3000 2200 3000 2200").bpq(par('orologio.risonanza', 'risonanza (legno)', 6, 0.5, 20))
    .pan(par('orologio.pan', 'posizione (0 sinistra, 1 destra)', 0.65, 0, 1))
    .gain(par('orologio.livello', 'livello', 0.9, 0, 3)), 'ufficio')

// 11. TASTIERA
const tastiera = strato('tastiera', 'Qualcuno scrive il verbale: tasti brevi, irregolari, di altezza diversa. Con gli slider fermi quasi nulla; quando la seduta si muove, si scrive.',
  s("white*32")
    .decay(par('tastiera.durata', 'durata del tasto', 0.012, 0.002, 0.06, 's'))
    .sustain(0)
    .bpf(rand.range(1500, 4500)).bpq(3)
    .degradeBy(MO.range(par('tastiera.salta_fermo', 'tasti saltati a slider fermi', 0.97, 0, 1),
                        par('tastiera.salta_moto', 'tasti saltati in movimento', 0.45, 0, 1)))
    .pan(rand.range(0.35, 0.55))
    .gain(rand.range(0.5, 1).mul(par('tastiera.livello', 'livello', 1, 0, 3))), 'ufficio')

// 12. TIMBRO
const timbro = strato('timbro', 'Un timbro sul tavolo ogni 16 secondi: colpo sordo più uno scatto. La burocrazia della seduta.',
  stack(
    note("<c2 ~ ~ ~>").s("sine").penv(12).pdecay(0.02).decay(0.15).sustain(0),
    s("<white ~ ~ ~>").decay(0.02).sustain(0).bpf(1200).bpq(2).gain(0.6)
  ).gain(par('timbro.livello', 'livello', 0.35, 0, 1.5)), 'ufficio')

// ---------------------------------------------------------------------
// HOMO SAPIENS — suoni delle attività umane. Regolari, meccanici, misurati.
// Ognuno compare quando il suo slider va oltre la soglia.
// ---------------------------------------------------------------------

// 13. CAMPANACCI — ALLEVARE (verso «estendere l'alpeggio»)
const AL = oltre('allevare', 'campanacci')
const campanacci = strato('campanacci', 'ALLEVARE. Rintocchi metallici irregolari (sintesi FM), che rimandano ai campanacci delle malghe senza registrarli. Sol e do medi, posizioni sparse. Più alpeggio, più rintocchi.',
  note("<[g3 ~ ~ g3] [~ c4 ~ ~] [g3 ~ ~ ~] [~ ~ c4 g3]>")
    .s("sine")
    .fm(par('campanacci.metallo', 'quantità di metallo (FM)', 3, 0, 12))
    .fmh(par('campanacci.timbro', 'timbro (rapporto FM)', 1.414, 0.5, 8))
    .decay(par('campanacci.durata', 'durata', 0.6, 0.05, 3, 's'))
    .sustain(0)
    .degradeBy(AL.range(0.85, par('campanacci.salta', 'rintocchi saltati a fondo corsa', 0.4, 0, 1)))
    .pan(rand.range(0.2, 0.8))
    .room(par('campanacci.riverbero', 'riverbero', 0.5, 0, 1))
    .gain(AL.mul(par('campanacci.livello', 'livello a fondo corsa', 0.35, 0, 0.8))), 'umano')

// 14. RETE — ABITARE (verso «costruire il territorio»)
const AB = oltre('abitare', 'rete')
const rete = strato('rete', 'ABITARE. Ronzio elettrico basso e fermo (sol a 49 Hz e la sua ottava), come una linea o un impianto. Più si costruisce, più il ronzio si fa presente e chiaro.',
  note("[g1,g2]")
    .s("sawtooth").attack(2).sustain(1).release(2)
    .hpf(par('rete.passa_alto', 'passa-alto', 80, 20, 500, 'Hz'))
    .lpf(AB.range(200, par('rete.filtro', 'filtro a fondo corsa', 600, 100, 3000, 'Hz')))
    .gain(AB.mul(par('rete.livello', 'livello a fondo corsa', 0.14, 0, 0.4))), 'umano')

// 15. RECINTO — PRESIDIARE (verso «proteggere il gregge»)
const PR = oltre('presidiare', 'recinto')
const recinto = strato('recinto', 'PRESIDIARE. Lo scatto secco e regolare di una recinzione elettrica, uno al secondo: il limite tenuto in tensione. Più protezione, più netto e presente.',
  s("white").struct("x ~ ~ ~ x ~ ~ ~ x ~ ~ ~ x ~ ~ ~")
    .decay(par('recinto.durata', 'durata dello scatto', 0.02, 0.002, 0.1, 's'))
    .sustain(0)
    .hpf(par('recinto.passa_alto', 'passa-alto', 1800, 200, 10000, 'Hz'))
    .pan(par('recinto.pan', 'posizione (0 sinistra, 1 destra)', 0.3, 0, 1))
    .room(par('recinto.riverbero', 'riverbero', 0.15, 0, 1))
    .gain(PR.mul(par('recinto.livello', 'livello a fondo corsa', 0.5, 0, 1.2))), 'umano')

// 16. SEGNALE — MONITORARE (verso «eliminare la specie del lupo»)
const MN = oltre('monitorare', 'segnale')
const segnale = strato('segnale', 'MONITORARE. Impulsi elettronici brevi e regolari, come un apparecchio di monitoraggio. Onda quadra, la e mi acuti. Più ci si sposta verso l\'eliminazione, più gli impulsi si fanno fitti.',
  stack(
    note("a5 ~ ~ ~ a5 ~ ~ ~ ~ ~ ~ ~ e6 ~ ~ ~"),
    note("~ ~ a5 ~ ~ ~ a5 ~ ~ ~ e6 ~ ~ ~ ~ ~").degradeBy(MN.range(1, 0))
  ).s("square")
    .decay(par('segnale.durata', 'durata', 0.05, 0.01, 0.4, 's'))
    .sustain(0)
    .lpf(par('segnale.filtro', 'filtro passa-basso', 3000, 300, 10000, 'Hz'))
    .pan(par('segnale.pan', 'posizione (0 sinistra, 1 destra)', 0.7, 0, 1))
    .room(par('segnale.riverbero', 'riverbero', 0.2, 0, 1))
    .gain(MN.mul(par('segnale.livello', 'livello a fondo corsa', 0.2, 0, 0.8))), 'umano')

// ---------------------------------------------------------------------
// CANIS LUPUS — suoni di movimento e di corpo. Irregolari, mobili, lontani.
// Astratti: nessuna imitazione dell'ululato. Gli slider di Canis lupus non si
// manovrano: li muove la simulazione, e qui si ascoltano come sono.
// ---------------------------------------------------------------------

// 17. PASTO — NUTRIRSI (verso «animali da allevamento»)
const NU = oltre('nutrirsi', 'pasto')
const pasto = strato('pasto', 'NUTRIRSI. Grumi di rumore bassi e smorzati, a gruppi irregolari. Più ci si sposta verso gli animali allevati, più sono fitti e vicini.',
  s("pink").struct("[x x] ~ ~ [x x x] ~ ~ ~ ~ ~ [x x] ~ ~ ~ ~ ~ ~")
    .decay(par('pasto.durata', 'durata', 0.1, 0.01, 0.4, 's'))
    .sustain(0)
    .lpf(par('pasto.filtro', 'filtro passa-basso', 500, 60, 3000, 'Hz'))
    .degradeBy(NU.range(0.8, par('pasto.salta', 'grumi saltati a fondo corsa', 0.2, 0, 1)))
    .pan(rand.range(0.35, 0.65))
    .gain(NU.mul(par('pasto.livello', 'livello a fondo corsa', 1.6, 0, 3))), 'lupo')

// 18. TRACCE — ATTRAVERSARE (verso «spostamenti senza ostacoli»)
const AT = oltre('attraversare', 'tracce')
const tracce = strato('tracce', 'ATTRAVERSARE. Piccoli scatti di rumore, irregolari e oscillanti, che attraversano lo spazio da un lato all\'altro. Meno ostacoli, passi più continui.',
  s("pink").struct("x ~ x ~ ~ x ~ ~ x ~ ~ ~ x ~ x ~")
    .swingBy(par('tracce.oscillazione', 'oscillazione del passo', 0.12, 0, 0.33), 4)
    .decay(par('tracce.durata', 'durata', 0.04, 0.005, 0.3, 's'))
    .sustain(0)
    .hpf(par('tracce.passa_alto', 'passa-alto', 600, 50, 5000, 'Hz'))
    .lpf(par('tracce.filtro', 'filtro passa-basso', 3000, 300, 12000, 'Hz'))
    .degradeBy(AT.range(0.85, par('tracce.salta', 'passi saltati a fondo corsa', 0.35, 0, 1)))
    .pan(sine.slow(fisso('tracce.attraversamento', 'durata di un attraversamento', 3, 1, 16, 'cicli')))
    .gain(AT.mul(par('tracce.livello', 'livello a fondo corsa', 1.2, 0, 3))), 'lupo')

// 19. RESPIRO — CONFINARE (verso «avvicinarsi alla specie umana»)
const CO = oltre('confinare', 'respiro')
const respiro = strato('respiro', 'CONFINARE. Rumore basso che si gonfia due volte per ciclo, come un respiro. Più ci si avvicina alla specie umana, più è vicino: più forte e meno riverbero.',
  s("pink*2")
    .attack(par('respiro.inspira', 'inspirazione', 0.8, 0.05, 2, 's'))
    .decay(par('respiro.espira', 'espirazione', 1.2, 0.05, 3, 's'))
    .sustain(0)
    .lpf(par('respiro.filtro', 'filtro passa-basso', 350, 80, 3000, 'Hz'))
    .lpenv(2).lpattack(0.8).lpdecay(1)
    .room(CO.range(par('respiro.distanza', 'riverbero appena oltre la soglia', 0.8, 0, 1), 0.1))
    .gain(CO.mul(par('respiro.livello', 'livello a fondo corsa', 0.35, 0, 1))), 'lupo')

// 20. VOCE — RIPRODURSI (verso «condizioni favorevoli alla riproduzione»)
const RI = oltre('riprodursi', 'voce')
const voce = strato('voce', 'RIPRODURSI. Voce lontana: un tono lungo che sale piano e si perde nel riverbero, un segno di presenza, non un ululato. Condizioni più favorevoli, voci meno rade.',
  note("<a3 d4 ~ e4 ~ ~>").slow(2)
    .s("sine")
    .penv(par('voce.salita', 'salita', 5, 0, 12, 'st'))
    .pattack(par('voce.salita_durata', 'durata della salita', 1.5, 0.1, 6, 's'))
    .pdecay(2)
    .attack(1).sustain(0.7)
    .release(par('voce.rilascio', 'rilascio', 4, 0.5, 10, 's'))
    .vib(par('voce.vibrato', 'vibrato (velocità)', 5, 0, 12, 'Hz'))
    .vibmod(par('voce.vibrato_ampiezza', 'vibrato (ampiezza)', 0.2, 0, 2, 'st'))
    .lpf(par('voce.filtro', 'filtro passa-basso', 1200, 200, 6000, 'Hz'))
    .room(1).roomsize(par('voce.distanza', 'distanza (riverbero)', 9, 1, 10))
    .degradeBy(RI.range(0.9, par('voce.salta', 'voci saltate a fondo corsa', 0.3, 0, 1)))
    .gain(RI.mul(par('voce.livello', 'livello a fondo corsa', 0.25, 0, 0.8))), 'lupo')

// MIX: la grana lo-fi e il volume si applicano a tutto
stack(fondo, aria, campane, vento, richiami, polvere, attrito, cassa,
      neon, orologio, tastiera, timbro,
      campanacci, rete, recinto, segnale,
      pasto, tracce, respiro, voce)
  .crush(G.range(16, par('mix.bit', 'bit al tetto (16 = pulito)', 6, 1, 16)))
  .coarse(G.range(1, par('mix.campionamento', 'campionamento ridotto al tetto', 6, 1, 32, '×')))
  .postgain(macro('volume').mul(G.range(1, par('mix.compensazione', 'compensazione del volume al tetto', 0.7, 0.2, 1.5))))
