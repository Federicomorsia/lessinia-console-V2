/* =====================================================================
   EVENTI — il registro dei conflitti della seduta (pannello CONFLITTI).
   Nessun tempo che scorre: gli eventi nascono dai gesti. A ogni gesto
   concluso (simulation.gestiConclusi) si estraggono una volta gli eventi
   di quel momento, ciascuno in numero intero casuale (Poisson):
     □ animale da allevamento ucciso (8a)
         media = min(3; Σ predazione / Σ predazione di riferimento),
         riferimento = la somma con tutti gli slider a 50, presa all'avvio:
         con tutto a 50, in media un □ per gesto;
         luogo: una cella di pascolo, peso = predazione;
     × morte di Canis lupus (8b)
         media = min(2; 0,5 × (Uccisioni/50)²): con tutto a 50, una × ogni
         due gesti;
         luogo: dentro zonaLupo, peso = zonaLupo × max(e^(−d strada/1,5),
         0,6 × vicinanza a paesi o pascoli);
         causa: "strada" a ≤ 1,5 celle da una strada aperta, altrimenti
         "abbattimento" (sulla tavola il segno è sempre ×).
     Per entrambi, una quota (QUOTA_ROSSO) sceglie il luogo solo dentro
     il rosso del livello 2: la maggior parte cade lì, qualcuno resta isolato.
   ▽ trappole e // corridoi contesi non sono eventi: sono segni fissi
   (territory.trappole, stati dei corridoi).
   Ogni evento porta il numero del gesto (momento 1, 2, 3...).
   Il nome è quello del luogo più vicino. Gli eventi sono SIMULATI.
   Registro dei testi: LESSICO_TRATTATO.md.
   ===================================================================== */
(function (DN) {
  'use strict';
  const U = DN.util;

  // quota di □ e × il cui luogo si sceglie dentro il rosso del livello 2.
  // Con 0 i luoghi seguono solo 8a e 8b; con 1 non ci sono eventi isolati
  const QUOTA_ROSSO = 0.6;

  const NUMERI = ['un', 'due', 'tre', 'quattro', 'cinque'];
  const CL = '<i>Canis lupus</i>';

  // tipo -> icona (stessi segni della legenda) e titolo
  const TIPI = {
    bestiame: { icona: 'bestiame', titolo: 'Animale da allevamento ucciso' },
    ucciso:   { icona: 'ucciso',   titolo: 'Morte di ' + CL }
  };

  class Eventi {
    constructor(cfg, territory, corridors, dati) {
      this.cfg = cfg;
      this.T = territory;
      this.Co = corridors;
      this.D = dati;
      this.rng = U.mulberry32(20121);
      this.momento = 0;         // numero dell'ultimo gesto concluso
      this.lista = [];          // più recente in fondo
      this.versione = 0;
      // la tavola all'avvio è con tutti gli slider a 50: è il riferimento di □
      this.predazioneRif = territory.sommaPredazione || 1;
      this.quotaRosso = QUOTA_ROSSO;
    }

    reset() { this.lista = []; this.momento = 0; this.versione++; }

    /* numero intero casuale con media m (Poisson, metodo di Knuth) */
    _poisson(m) {
      if (!(m > 0)) return 0;
      const L = Math.exp(-m);
      let k = 0, p = 1;
      do { k++; p *= this.rng(); } while (p > L);
      return k - 1;
    }

    /* medie per gesto nello stato attuale (le legge anche il debug) */
    medie(res) {
      return {
        bestiame: Math.min(3, this.T.sommaPredazione / this.predazioneRif),
        ucciso: Math.min(2, 0.5 * Math.pow(res.elementi.uccisioni / 50, 2))
      };
    }

    /* un gesto concluso: gli eventi di questo momento */
    gesto(res) {
      this.momento++;
      const m = this.medie(res);
      const nB = this._poisson(m.bestiame), nU = this._poisson(m.ucciso);
      for (let k = 0; k < nB; k++) this._prova('bestiame');
      for (let k = 0; k < nU; k++) this._prova('ucciso');
      this.versione++;   // anche senza eventi: gli eventi precedenti si attenuano
    }

    _prova(tipo) {
      const e = this._crea(tipo);
      if (e) this._aggiungi(e);
    }

    _aggiungi(e) {
      this.lista.push(e);
      if (this.lista.length > this.cfg.EVENTI.MAX) this.lista.shift();
    }

    /* una cella scelta a caso con il peso dato */
    _scegli(peso) {
      const T = this.T;
      let tot = 0;
      for (let i = 0; i < T.N; i++) tot += peso(i);
      if (!tot) return null;
      let x = this.rng() * tot;
      for (let i = 0; i < T.N; i++) {
        const w = peso(i);
        if (!w) continue;
        x -= w;
        if (x <= 0) return { i, x: (i % T.W) + 0.5, y: ((i / T.W) | 0) + 0.5, c: Math.min(1, w) };
      }
      return null;
    }

    _luogo(x, y) {
      let best = null, bd = Infinity;
      this.T.malghe.forEach((m) => { const d = Math.hypot(m.x - x, m.y - y); if (m.nome && d < bd && d < 4) { bd = d; best = /^(malga|baito|rifugio|casara)\b/i.test(m.nome) ? m.nome : 'malga ' + m.nome; } });
      if (best) return best;
      this.D.luoghi.forEach((l) => { const d = Math.hypot(l.x - x, l.y - y); if (d < bd) { bd = d; best = l.nome; } });
      return best || 'Alta Lessinia';
    }

    _crea(tipo) {
      const T = this.T, rng = this.rng, pick = (a) => a[Math.floor(rng() * a.length)];
      let pos = null, causa = null;
      const peso = tipo === 'bestiame'
        ? (i) => T.predazione[i]
        : (i) => {
          const z = T.zonaLupo[i];
          return z > 0.02 ? z * Math.max(Math.exp(-T.dStradaTutte[i] / 1.5), 0.6 * T.vicinanza(i)) : 0;
        };
      // richiamo verso il rosso del livello 2: con probabilità QUOTA_ROSSO il luogo si
      // sceglie solo dentro il rosso (stesso peso); altrimenti ovunque, e l'evento può
      // restare isolato. Se il rosso non offre celle adatte, si sceglie ovunque
      const cb = T.conflittoMorbido, soglia = DN.territory.SOGLIA_SINTESI;
      if (rng() < this.quotaRosso) pos = this._scegli((i) => (cb[i] >= soglia ? peso(i) : 0));
      if (!pos) pos = this._scegli(peso);
      if (!pos) return null;
      if (tipo === 'ucciso') causa = T.dStradaTutte[pos.i] <= 1.5 ? 'strada' : 'abbattimento';
      pos.c = Math.min(1, tipo === 'bestiame' ? T.predazione[pos.i] : T.zonaLupo[pos.i]);

      const luogo = this._luogo(pos.x, pos.y);
      const intensita = U.clamp(pos.c * (0.75 + 0.35 * rng()), 0.05, 1);
      let testo = '';
      if (tipo === 'bestiame') {
        const specie = pick(['bovini', 'bovini', 'ovicaprini']);
        const n = 1 + Math.min(4, Math.floor(intensita * 3 + rng() * 1.5));
        const quanti = n === 1 ? (specie === 'bovini' ? 'un bovino' : 'un ovicaprino') : `${NUMERI[n - 1]} ${specie}`;
        testo = pick([
          `${specie[0].toUpperCase() + specie.slice(1)} e ${CL} sullo stesso pascolo presso ${luogo}: ${quanti} nutrimento per la famiglia di ${CL}.`,
          `Presso ${luogo} ${quanti} ${n === 1 ? 'ucciso' : 'uccisi'} al pascolo incustodito. Ogni animale ucciso apre un debito.`
        ]);
      } else if (causa === 'strada') {
        testo = `Un individuo di ${CL} ucciso da un veicolo presso ${luogo}. L'attraversamento resta segnato sulla carta.`;
      } else {
        testo = `Un individuo di ${CL} abbattuto presso ${luogo}. Ogni ${CL} ucciso apre un debito. Nessun animale risulta creditore.`;
      }
      return {
        tipo, causa, icona: TIPI[tipo].icona, titolo: TIPI[tipo].titolo,
        momento: this.momento,
        intensita, testo, luogo, x: pos.x, y: pos.y
      };
    }

    /* eventi degli ultimi n momenti (n gesti) */
    ultimi(n) {
      const m0 = this.momento - n;
      return this.lista.filter((e) => e.momento > m0);
    }

    /* eventi sulla tavola: l'ultimo gesto in evidenza, i due precedenti attenuati */
    visibili() { return this.ultimi(this.cfg.EVENTI.MOMENTI_EVIDENTI); }

    get ultimo() { return this.lista[this.lista.length - 1] || null; }
  }

  DN.eventi = { Eventi, TIPI };

})(window.DN = window.DN || {});
