/* =====================================================================
   INPUT — stato degli slider separato dalla sua sorgente.
   Gli slider sono input e output insieme: qualunque sorgente (mouse,
   tastiera, MIDI, seriale) può tenerli e spostarli, e ogni tick la loro
   posizione viene inviata alle uscite (es. fader motorizzati).
   ===================================================================== */
(function (DN) {
  'use strict';

  class SliderBus {
    /* bloccati: id degli slider non manovrabili (config SLIDERS, manovrabile: false).
       Nessuna sorgente può tenerli o spostarli: li muove solo il sistema. */
    constructor(ids, bloccati) {
      this.ids = ids.slice();
      this.bloccati = new Set(bloccati || []);
      this.values = {};
      this.holds = {};        // id -> Set di sorgenti che lo tengono
      this.releasedAt = {};   // id -> ms del rilascio
      this.lastInteraction = performance.now();
      this.outputs = [];
      this.listeners = { hold: [], release: [], set: [], reset: [] };
      ids.forEach((id) => { this.values[id] = 50; this.holds[id] = new Set(); this.releasedAt[id] = -Infinity; });
    }
    on(evt, fn) { this.listeners[evt].push(fn); }
    emit(evt, ...args) { this.listeners[evt].forEach((fn) => fn(...args)); }

    manovrabile(id) { return !this.bloccati.has(id); }

    /* Una sorgente afferra lo slider: diventa input puro. */
    hold(id, source) {
      if (!this.manovrabile(id)) return;
      const wasFree = this.holds[id].size === 0;
      this.holds[id].add(source);
      this.touch();
      if (wasFree) this.emit('hold', id, source);
    }
    /* Una sorgente sposta lo slider (implica la presa). */
    set(id, value, source) {
      if (!this.manovrabile(id)) return;
      if (!this.holds[id].has(source)) this.hold(id, source);
      this.values[id] = Math.max(0, Math.min(100, value));
      this.touch();
      this.emit('set', id, source);
    }
    /* Rilascio: lo slider resta dove è stato lasciato. */
    release(id, source) {
      if (!this.holds[id].delete(source)) return;
      if (this.holds[id].size === 0) {
        this.releasedAt[id] = performance.now();
        this.emit('release', id, source);
      }
      this.touch();
    }
    isHeld(id) { return this.holds[id].size > 0; }
    touch() { this.lastInteraction = performance.now(); }

    reset() {
      this.ids.forEach((id) => { this.values[id] = 50; this.holds[id].clear(); this.releasedAt[id] = -Infinity; });
      this.touch();
      this.emit('reset');
    }

    /* Uscite: ogni funzione riceve (values, isHeld) a ogni tick */
    addOutput(fn) { this.outputs.push(fn); }
    emitOutput() {
      for (const fn of this.outputs) {
        try { fn(this.values, (id) => this.isHeld(id)); } catch (e) { console.warn('uscita slider:', e); }
      }
    }
  }

  /* -------------------------------------------------------------------
     Tocchi sui fader fisici non manovrabili (gli slider di Canis lupus).
     Il gesto non entra nel bus. Mentre la mano è sul fader non gli si
     mandano posizioni (il motore non spinge contro la mano); al rilascio
     si dimentica l'ultimo valore inviato, così al tick successivo l'uscita
     lo rimanda e il motore riporta il fader dove il sistema lo vuole.
     Un tocco inizia con "touch:id:1" (seriale) oppure con un valore che si
     scosta di più di 1 dall'ultimo inviato; i valori che arrivano entro
     ECO_MS da un invio sono il motore che si sposta, non una mano.
     ------------------------------------------------------------------- */
  const RILASCIO_MS = 300;   // senza nuovi valori la mano si considera tolta
  const ECO_MS = 500;        // dopo un invio, ciò che torna dal fader è il motore

  class TocchiBloccati {
    constructor(last) {
      this.last = last;          // ultimo valore inviato per id (oggetto dell'adattatore)
      this.attivi = new Set();
      this.espliciti = new Set();
      this.timers = {};
      this.inviatoAt = {};
    }
    has(id) { return this.attivi.has(id); }
    inviato(id) { this.inviatoAt[id] = performance.now(); }
    eco(id, v) {
      return performance.now() - (this.inviatoAt[id] || -1e9) < ECO_MS || Math.abs(v - this.last[id]) <= 1;
    }
    /* valore letto dal fader */
    valore(id, v) {
      if (!isFinite(v) || this.espliciti.has(id)) return;   // con un touch esplicito decide lui il rilascio
      if (!this.attivi.has(id)) {
        if (this.eco(id, v)) return;
        this.attivi.add(id);
      }
      clearTimeout(this.timers[id]);
      this.timers[id] = setTimeout(() => this.rilascia(id), RILASCIO_MS);
    }
    /* touch esplicito (sensore capacitivo del fader) */
    tocco(id, giu) {
      clearTimeout(this.timers[id]);
      if (giu) { this.espliciti.add(id); this.attivi.add(id); } else this.rilascia(id);
    }
    rilascia(id) {
      this.espliciti.delete(id);
      this.attivi.delete(id);
      delete this.last[id];
    }
  }

  /* -------------------------------------------------------------------
     Adattatore MIDI (Web MIDI), pensato per la Behringer BCF2000 ma
     valido per qualsiasi controller con 8 fader (opzioni in
     DN.config.MIDI). I fader sono ingresso e uscita insieme: la mano li
     sposta, i motori li riportano dove li porta la simulazione.

     Due modi della BCF2000:
     - 'cc' (BC standard): Control Change, in uno di due schemi:
       fader n = CC_PER_CANALE sul canale n (preset da mixer), oppure
       fader n = CC_PRIMO+n−1 sul canale CC_CANALE. Non c'è
       un segnale di tocco: il fader si considera lasciato dopo
       RILASCIO_MS senza messaggi.
     - 'mc' (Mackie Control): pitch bend a 14 bit sui canali 1–8 e tocco
       del fader sulle note TOCCO_NOTA…+7. Presa e rilascio sono esatti.
     In 'auto' il modo si riconosce dal primo messaggio ricevuto; finché
     non arriva nulla i motori ricevono entrambi i formati.

     Fader non manovrabili (Canis lupus, SLIDERS manovrabile: false): il
     gesto non entra nel bus. Mentre la mano è sul fader il motore non lo
     spinge; quando la mano si stacca (tocco o RILASCIO_MS) l'ultimo invio
     si dimentica e al tick successivo il motore riporta il fader dove lo
     vuole il sistema. Stessa regola di TocchiBloccati per il seriale.
     ------------------------------------------------------------------- */
  class MidiAdapter {
    constructor(bus, opts) {
      const o = Object.assign({
        DISPOSITIVO: null, MODO: 'auto', ORDINE: null,
        CC_PER_CANALE: 7, CC_CANALE: null, CC_PRIMO: 0, TOCCO_NOTA: 104,
        RILASCIO_MS: 700, RILASCIO_BLOCCATO_MS: 300, ECO_MS: 250, ENCODER: null, CALIBRAZIONE: null,
        posizioni: null, TASTI: null
      }, opts || {});
      // tasti della seduta (opzionale): TASTI = { CANALE, AVVIA: cc, CONCLUDI: cc },
      // opts.tasto(nome) riceve la pressione, opts.aperta() dice se i fader
      // di Homo sapiens entrano nel sistema (seduta aperta)
      this.tasti = o.TASTI;
      this.onTasto = o.tasto || null;
      this.aperta = o.aperta || null;
      this.luci = {};           // nome del tasto -> spia accesa
      this.onda = null;         // allineamento: (k) -> posizione 0–100 del fader k, comanda i motori
      // posizioni per i motori (opzionale): opts.posizioni() dà dove va ora
      // ogni slider (sim.mete: il target al suo turno). Senza, i motori
      // ricevono i valori animati del bus.
      this.posizioni = o.posizioni;
      // encoder del livello della tavola (opzionale): ENCODER = config MIDI.ENCODER,
      // opts.livello(n) lo applica, opts.leggiLivello() dice quello attuale
      this.enc = o.ENCODER ? Object.assign({
        CC: 1, CANALE: 1, TIPO: 'assoluto', GESTO_MS: 180, ANELLO: [42, 85, 127],
        MC_CC: 16, MC_ANELLO_CC: 48, MC_ANELLO: [0x24, 0x28, 0x2b]
      }, o.ENCODER) : null;
      this.onLivello = o.livello || null;
      this.leggiLivello = o.leggiLivello || null;
      this.encAcc = 0; this.encGiro = -1e9; this.anello = null;
      // anelli degli encoder che non servono (opzionale): animazione di caricamento continua
      this.anelli = o.ANELLI && o.ANELLI.ATTIVA !== false ? Object.assign({
        ENCODER: [2, 3, 4, 5, 6, 7, 8], CC: [2, 3, 4, 5, 6, 7, 8], CANALE: 1,
        PERIODO_MS: 2400, SFALSAMENTO: 0, PASSI: 15, HZ: 30
      }, o.ANELLI) : null;
      this.anelliT = -1e9; this.anelliUltimi = {};
      this.bus = bus;
      this.o = o;
      this.ordine = (o.ORDINE && o.ORDINE.length ? o.ORDINE : bus.ids).filter((id) => bus.ids.includes(id)).slice(0, 8);
      this.rilevato = o.MODO === 'auto' ? null : o.MODO;
      this.schema = null;       // modo cc: 'canali' o 'consecutivi', dal primo messaggio
      this.timers = {};
      this.tocco = {};          // id -> true mentre la mano è sul fader (solo modo mc)
      this.manoLupo = {};       // id non manovrabile -> true mentre la mano lo tiene
      this.manoPos = {};        // id non manovrabile -> ultima posizione letta sotto la mano (partenza del ritorno)
      this.inviato = {};        // id -> { da, a, t } ultimo spostamento chiesto ai motori
      this.lastCC = {}; this.lastPB = {};
      this.ins = []; this.outs = [];
      this.access = null;
      this.status = 'non collegato';
      this._uscita = false;
    }

    async connect() {
      if (!navigator.requestMIDIAccess) { this.status = 'Web MIDI non disponibile (serve Chrome o Edge, da localhost)'; return false; }
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.access.onstatechange = () => this._porte();
      this._porte();
      if (!this._uscita) { this._uscita = true; this.bus.addOutput((values) => this.send(this.posizioni ? this.posizioni() : values)); }
      return true;
    }

    /* (ri)collega le porte: all'avvio e a ogni collegamento o scollegamento */
    _porte() {
      this.cambiPorte = (this.cambiPorte || 0) + 1;
      const nome = (this.o.DISPOSITIVO || '').toLowerCase();
      const scelta = (p) => p.state !== 'disconnected' && (!nome || (p.name || '').toLowerCase().includes(nome));
      this.ins.forEach((i) => { i.onmidimessage = null; });
      this.ins = Array.from(this.access.inputs.values()).filter(scelta);
      this.outs = Array.from(this.access.outputs.values()).filter(scelta);
      this.ins.forEach((i) => { i.onmidimessage = (m) => this.onMessage(m.data); });
      this.lastCC = {}; this.lastPB = {};   // risincronizza i motori
      this.anello = null;                   // e l'anello dell'encoder
      this.anelliUltimi = {};               // e gli anelli del caricamento
      for (const n in this.luci) this._mandaLuce(n);   // e le spie dei tasti
      this.status = this.ins.length || this.outs.length
        ? 'collegato: ' + (this.ins.concat(this.outs).map((p) => p.name).filter((n, i, a) => a.indexOf(n) === i).join(', ')) + ' · modo ' + (this.rilevato || 'da riconoscere')
        : (nome ? this.o.DISPOSITIVO + ' non trovato: collegalo, la tavola lo aggancia da sola' : 'nessuna porta MIDI');
    }

    onMessage(d) {
      if (!d || d.length < 2) return;
      this.ricevuti = (this.ricevuti || 0) + 1;
      this.ultimoMsg = performance.now();
      const tipo = d[0] & 0xf0, ch = d[0] & 0x0f;
      if (tipo === 0xb0) this.ultimoCC = [ch + 1, d[1], d[2], performance.now(), false];   // diagnosi (pannello debug)
      if (tipo === 0xb0 && this._tasto(ch, d[1])) return;
      if (tipo === 0xb0 && this._encoder(ch, d[1], d[2])) { this.ultimoCC[4] = true; return; }
      if (tipo === 0xb0) {                                   // Control Change (modo cc)
        if (this.rilevato === 'mc') return;
        let k = -1, schema = null;
        if (this.schema !== 'consecutivi' && this.o.CC_PER_CANALE != null && d[1] === this.o.CC_PER_CANALE && ch < this.ordine.length) {
          k = ch; schema = 'canali';
        } else if (this.schema !== 'canali' && (!this.o.CC_CANALE || ch === this.o.CC_CANALE - 1) &&
                   d[1] >= this.o.CC_PRIMO && d[1] < this.o.CC_PRIMO + this.ordine.length) {
          k = d[1] - this.o.CC_PRIMO; schema = 'consecutivi';
        }
        if (k < 0) return;
        if (!this.schema) this.schema = schema;
        this._modo('cc');
        this._mossa(this.ordine[k], this._daFader(k, d[2] / 127));
      } else if (tipo === 0xe0) {                            // pitch bend (modo mc)
        if (this.rilevato === 'cc' || ch >= this.ordine.length) return;
        this._modo('mc');
        this._mossa(this.ordine[ch], this._daFader(ch, (d[1] | (d[2] << 7)) / 16383));
      } else if (tipo === 0x90 || tipo === 0x80) {           // tocco del fader (modo mc)
        if (this.rilevato === 'cc') return;
        const k = d[1] - this.o.TOCCO_NOTA;
        if (k < 0 || k >= this.ordine.length) return;
        this._modo('mc');
        this._tocco(this.ordine[k], tipo === 0x90 && d[2] > 0);
      }
    }

    _modo(m) {
      if (this.rilevato) return;
      this.rilevato = m;
      this.status = this.status.replace('modo da riconoscere', 'modo ' + m + (this.schema ? ' (' + this.schema + ')' : ''));
    }

    /* tasti on/off della BCF2000: ogni messaggio (127 o 0) è una pressione.
       La spia la rimette la seduta subito dopo (luce). */
    _tasto(ch, cc) {
      const T = this.tasti;
      if (!T || !this.onTasto || (T.CANALE && ch !== T.CANALE - 1)) return false;
      const nome = cc === T.AVVIA ? 'AVVIA' : cc === T.CONCLUDI ? 'CONCLUDI' : null;
      if (!nome) return false;
      this.onTasto(nome);
      return true;
    }
    luce(nome, accesa) { this.luci[nome] = !!accesa; this._mandaLuce(nome); }
    _mandaLuce(nome) {
      const T = this.tasti;
      if (!T || T[nome] == null) return;
      this.outs.forEach((o) => o.send([0xb0 | ((T.CANALE || 1) - 1), T[nome], this.luci[nome] ? 127 : 0]));
    }
    /* fine dell'allineamento: i motori tornano a seguire il sistema */
    fineOnda() {
      this.onda = null;
      this.lastCC = {}; this.lastPB = {};
      for (const id in this.manoLupo) this._lasciaLupo(id);
    }
    /* seduta chiusa (attesa, allineamento, conclusa): anche i fader di Homo
       sapiens si comportano come quelli di Canis lupus */
    _bloccato(id) { return !this.bus.manovrabile(id) || (this.aperta && !this.aperta()); }

    _mossa(id, v) {
      if (this.onda) return;                                 // durante l'onda nessun fader è una mano
      // il fader rimanda la posizione mentre lo muove il motore: non è una mano
      // (valori tra la posizione di partenza e quella di arrivo del motore)
      const s = this.inviato[id];
      if (!this.tocco[id] && !this.bus.holds[id].has('midi') && !this.manoLupo[id] && s && performance.now() - s.t < this.o.ECO_MS &&
          v >= Math.min(s.da, s.a) - 2 && v <= Math.max(s.da, s.a) + 2) return;
      if (this._bloccato(id)) {                              // Canis lupus (o seduta chiusa): non entra nel bus
        this.manoLupo[id] = true;
        this.manoPos[id] = v;
        if (this.tocco[id]) return;
        // modo cc: nessun segnale di tocco, la mano si considera tolta dopo
        // RILASCIO_BLOCCATO_MS senza movimento (prima il motore non lavora)
        clearTimeout(this.timers[id]);
        this.timers[id] = setTimeout(() => this._lasciaLupo(id), this.o.RILASCIO_BLOCCATO_MS);
        return;
      }
      this.bus.set(id, v, 'midi');
      if (this.tocco[id]) return;                            // il rilascio lo dirà il tocco
      clearTimeout(this.timers[id]);
      this.timers[id] = setTimeout(() => this.bus.release(id, 'midi'), this.o.RILASCIO_MS);
    }

    _tocco(id, giu) {
      clearTimeout(this.timers[id]);
      this.tocco[id] = giu;
      if (this._bloccato(id)) { if (giu) this.manoLupo[id] = true; else this._lasciaLupo(id); return; }
      if (giu) this.bus.hold(id, 'midi');
      else this.bus.release(id, 'midi');
    }

    /* la mano lascia un fader di Canis lupus: il motore lo riporta indietro */
    _lasciaLupo(id) {
      delete this.manoLupo[id];
      delete this.lastCC[id]; delete this.lastPB[id];
    }

    /* ---------------- calibrazione dei fader fisici ------------------------
       Correzione solo hardware (DN.config.MIDI.CALIBRAZIONE): la simulazione
       vede sempre 0–100, i fader fisici possono leggere su una corsa più
       corta. k = indice del fader fisico 0–7 (in config i fader sono 1–8).
       Le due funzioni sono una l'inversa dell'altra:
         _daFader: lettura del fader (0–1)  → valore dello slider (0–100)
         _aFader:  valore dello slider (0–100) → posizione per il motore (0–1)
       Senza calibrazione per quel fader valgono 0–127, cioè nessuna
       correzione. La scala 0–1 vale per entrambi i modi: in cc è v/127, in mc
       (pitch bend a 14 bit) è v/16383, quindi la stessa riga corregge tutti e
       due. Per una correzione non lineare (es. errore solo in fondo alla
       corsa) basta cambiare queste due funzioni, il resto non va toccato.    */
    _calibrazione(k) {
      const c = this.o.CALIBRAZIONE && this.o.CALIBRAZIONE[k + 1];
      if (!c || c.length < 2 || !(c[1] > c[0])) return null;   // riga assente o sbagliata: nessuna correzione
      return [c[0] / 127, c[1] / 127];
    }
    _daFader(k, f) {
      const c = this._calibrazione(k);
      if (c) f = (f - c[0]) / (c[1] - c[0]);
      return Math.max(0, Math.min(100, f * 100));
    }
    _aFader(k, v) {
      const c = this._calibrazione(k);
      const f = Math.max(0, Math.min(1, v / 100));
      return c ? c[0] + f * (c[1] - c[0]) : f;
    }

    /* ---------------- encoder 1: livello della tavola (1–3) ------------------
       Un gesto, un livello: il primo scatto di un gesto sposta il livello di
       uno nel verso della rotazione; il resto del gesto non conta. Un gesto
       finisce dopo GESTO_MS senza messaggi. L'anello di LED mostra il
       livello (in modo barra 5, 10, 15 LED: ANELLO = valori CC).
       Modo cc assoluto: il verso si legge dal valore precedente. Come
       riferimento vale il più vicino tra l'ultimo valore ricevuto e l'ultimo
       mandato all'anello: così funziona sia se la BCF2000 adotta il valore
       mandato, sia se tiene il suo. Modo cc relativo: 64 ± n.
       Modo mc: V-Pot 1 relativo su MC_CC, anello su MC_ANELLO_CC.          */
    _encoder(ch, cc, v) {
      const E = this.enc;
      if (!E || !this.onLivello) return false;
      let d = 0;
      const mcEnc = this.rilevato !== 'cc' && ch === 0 && cc === E.MC_CC && cc !== E.CC;
      if (mcEnc) {
        d = v & 0x40 ? -(v & 0x3f) : (v & 0x3f);
      } else if (this.rilevato !== 'mc' && cc === E.CC && (!E.CANALE || ch === E.CANALE - 1)) {
        if (E.TIPO === 'relativo') d = v - 64;
        else {
          const rx = this.encRx, tx = this.encTx;
          const rif = rx === undefined ? tx : tx === undefined ? rx : (Math.abs(v - rx) <= Math.abs(v - tx) ? rx : tx);
          d = rif === undefined ? 0 : v - rif;
          // agli estremi la BCF2000 ripete 0 o 127: vale come scatto in quel verso
          if (d === 0 && v === 127) d = 1;
          if (d === 0 && v === 0) d = -1;
          this.encRx = v;
        }
      } else return false;
      const ora = performance.now();
      const nuovoGesto = ora - (this.encUltimo || -1e9) > E.GESTO_MS;
      this.encUltimo = ora;
      this.encGiro = ora;
      if (nuovoGesto) this.encFatto = false;
      if (d !== 0 && !this.encFatto) {
        this.encFatto = true;                  // il resto del gesto non conta
        const liv = this._livello();
        const n = Math.max(1, Math.min(3, liv + Math.sign(d)));
        if (n !== liv) this.onLivello(n);
      }
      // a gesto finito l'anello (e il valore dell'encoder) tornano sul gradino
      clearTimeout(this.encTimer);
      this.encTimer = setTimeout(() => this._anello(this._livello()), E.GESTO_MS);
      return true;
    }
    _livello() { return Math.max(1, Math.min(3, Math.round((this.leggiLivello && this.leggiLivello()) || 3))); }
    _anello(n) {
      const E = this.enc;
      if (!E || !this.outs.length) return;
      this.anello = n;
      this.encTx = E.ANELLO[n - 1];
      if (this.rilevato !== 'mc') this.outs.forEach((o) => o.send([0xb0 | ((E.CANALE || 1) - 1), E.CC, E.ANELLO[n - 1]]));
      if (this.rilevato !== 'cc') this.outs.forEach((o) => o.send([0xb0, E.MC_ANELLO_CC, E.MC_ANELLO[n - 1]]));
    }

    /* ---------------- encoder 2–8: animazione di caricamento ------------------
       Gli encoder che non servono mostrano una barra che va avanti e
       indietro, di continuo (ANELLI.PERIODO_MS: andata e ritorno), tutte
       insieme. ANELLI.SFALSAMENTO (frazione del periodo) ritarda ogni encoder
       rispetto al precedente: 0 = sincronizzati. I valori si mandano a passi di LED
       (ANELLI.PASSI) e al massimo ANELLI.HZ volte al secondo, solo quando cambiano.
       Modo cc: il valore va sul CC dell'encoder (ANELLI.CC, nel preset);
       l'anello va impostato in modo barra come quello dell'encoder 1. Un CC
       che coincide con un fader, l'encoder 1 o un tasto non si manda mai
       (moverebbe un motore o cambierebbe il livello).
       Modo mc: anello del V-Pot n su CC 0x30 + n − 1, modo barra (0x20). */
    _caricamento(now) {
      const A = this.anelli;
      if (!A || now - this.anelliT < 1000 / A.HZ) return;
      this.anelliT = now;
      const ch = (A.CANALE || 1) - 1;
      A.ENCODER.forEach((n, i) => {
        const f = (((now / A.PERIODO_MS - i * A.SFALSAMENTO) % 1) + 1) % 1;
        const passo = Math.round((1 - Math.abs(2 * f - 1)) * A.PASSI) / A.PASSI;   // avanti e indietro
        if (this.rilevato !== 'mc') {
          const cc = A.CC[i], v = Math.round(passo * 127);
          if (cc != null && !this._occupato(ch, cc) && this.anelliUltimi['c' + i] !== v) {
            this.anelliUltimi['c' + i] = v;
            this.outs.forEach((o) => o.send([0xb0 | ch, cc, v]));
          }
        }
        if (this.rilevato !== 'cc' && n >= 2 && n <= 8) {
          const v = 0x20 | Math.round(passo * 11);
          if (this.anelliUltimi['m' + i] !== v) {
            this.anelliUltimi['m' + i] = v;
            this.outs.forEach((o) => o.send([0xb0, 0x30 + n - 1, v]));
          }
        }
      });
    }
    /* un CC (canale 0–15) già usato da fader, encoder 1 o tasti */
    _occupato(ch, cc) {
      const o = this.o, E = this.enc, T = this.tasti;
      if (E && cc === E.CC && (!E.CANALE || ch === E.CANALE - 1)) return true;
      if (T && (!T.CANALE || ch === T.CANALE - 1) && (cc === T.AVVIA || cc === T.CONCLUDI)) return true;
      if (this.schema !== 'consecutivi' && o.CC_PER_CANALE != null && cc === o.CC_PER_CANALE && ch < this.ordine.length) return true;
      if (this.schema !== 'canali' && (!o.CC_CANALE || ch === o.CC_CANALE - 1) && cc >= o.CC_PRIMO && cc < o.CC_PRIMO + this.ordine.length) return true;
      return false;
    }

    /* uscita: porta i motori sulla posizione d'arrivo, tranne i fader in mano.
       Ai motori va il target, non la corsa animata dello schermo: il motore
       riceve una posizione sola e ci arriva con la sua corsa, continua
       (come i fader di Canis lupus quando la mano si stacca). Mandare la
       corsa animata a passi produce un movimento a scatti. */
    send(values) {
      if (!this.outs.length) return;
      this._caricamento(performance.now());
      // livello cambiato altrove (console, tasti 1/2/3): l'anello lo segue
      if (this.enc && this.leggiLivello && performance.now() - this.encGiro > this.enc.GESTO_MS) {
        const liv = this._livello();
        if (liv !== this.anello) this._anello(liv);
      }
      const now = performance.now();
      const cc = this.rilevato !== 'mc', pb = this.rilevato !== 'cc';
      this.ordine.forEach((id, k) => {
        const forzato = this.onda ? this.onda(k) : null;   // allineamento: comanda l'onda
        if (forzato == null && (this.bus.holds[id].has('midi') || this.manoLupo[id])) return;
        const v = forzato != null ? forzato : values[id];
        let mandato = false;
        if (cc) {
          const c = Math.round(this._aFader(k, v) * 127);
          if (this.lastCC[id] !== c) {
            this.lastCC[id] = c; mandato = true;
            if (this.schema !== 'consecutivi' && this.o.CC_PER_CANALE != null) this.outs.forEach((o) => o.send([0xb0 | k, this.o.CC_PER_CANALE, c]));
            if (this.schema !== 'canali') this.outs.forEach((o) => o.send([0xb0 | ((this.o.CC_CANALE || 1) - 1), this.o.CC_PRIMO + k, c]));
          }
        }
        if (pb) {
          const p = Math.round(this._aFader(k, v) * 16383);
          if (this.lastPB[id] === undefined || Math.abs(this.lastPB[id] - p) >= 16) {
            this.lastPB[id] = p; mandato = true;
            this.outs.forEach((o) => o.send([0xe0 | k, p & 0x7f, (p >> 7) & 0x7f]));
          }
        }
        if (mandato) {
          const prima = this.inviato[id];
          // partenza della corsa del motore: dove la mano ha lasciato un fader che
          // torna indietro; se no, se il motore sta ancora correndo, la partenza
          // del primo invio; se no l'arrivo precedente. Senza la posizione della
          // mano i valori del ritorno sembrerebbero una mano e il motore si
          // fermerebbe a ogni passo.
          const da = this.manoPos[id] != null ? this.manoPos[id]
            : prima && now - prima.t < this.o.ECO_MS ? prima.da : (prima ? prima.a : v);
          delete this.manoPos[id];
          this.inviato[id] = { da, a: v, t: now };
        }
      });
    }
  }

  /* -------------------------------------------------------------------
     Adattatore seriale (Web Serial). Protocollo a righe di testo:
       ingresso:  "allevare:73\n"  oppure "touch:allevare:1" / "touch:allevare:0"
                  "livello:2\n": livello della tavola (1–3), come i tasti 1/2/3
       uscita:    "allevare:73\n" (solo quando cambia di almeno 1)
     Pensato per un microcontrollore che legge fader motorizzati.
     Per i fader di Canis lupus ingresso e touch non muovono il sistema
     (vedi TocchiBloccati): al rilascio il fader viene riportato indietro.
     ------------------------------------------------------------------- */
  class SerialAdapter {
    constructor(bus, opts) {
      this.onLivello = (opts && opts.livello) || null;
      this.bus = bus; this.port = null; this.writer = null; this.last = {}; this.status = 'non collegato';
      this.tocchi = new TocchiBloccati(this.last);
    }
    async connect() {
      if (!navigator.serial) { this.status = 'Web Serial non disponibile'; return false; }
      this.port = await navigator.serial.requestPort();
      await this.port.open({ baudRate: 115200 });
      const enc = new TextEncoderStream();
      enc.readable.pipeTo(this.port.writable);
      this.writer = enc.writable.getWriter();
      this.status = 'collegato';
      this.bus.addOutput((values) => this.send(values));
      this.readLoop();
      return true;
    }
    async readLoop() {
      const dec = new TextDecoderStream();
      this.port.readable.pipeTo(dec.writable);
      const reader = dec.readable.getReader();
      let buf = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        let nl;
        while ((nl = buf.indexOf('\n')) >= 0) {
          this.onLine(buf.slice(0, nl).trim());
          buf = buf.slice(nl + 1);
        }
      }
    }
    onLine(line) {
      const p = line.split(':');
      if (p[0] === 'livello') { if (this.onLivello) this.onLivello(parseInt(p[1], 10)); }
      else if (p[0] === 'touch' && this.bus.values[p[1]] !== undefined) {
        if (!this.bus.manovrabile(p[1])) this.tocchi.tocco(p[1], p[2] === '1');
        else if (p[2] === '1') this.bus.hold(p[1], 'serial'); else this.bus.release(p[1], 'serial');
      } else if (this.bus.values[p[0]] !== undefined) {
        if (!this.bus.manovrabile(p[0])) this.tocchi.valore(p[0], parseFloat(p[1]));
        else this.bus.set(p[0], parseFloat(p[1]), 'serial');
      }
    }
    /* Manda le posizioni di tutti e 8, tranne i fader tenuti da una mano. */
    send(values) {
      if (!this.writer) return;
      let out = '';
      for (const id of this.bus.ids) {
        if (this.bus.holds[id].has('serial') || this.tocchi.has(id)) continue;
        const v = Math.round(values[id]);
        if (this.last[id] === v) continue;
        this.last[id] = v;
        this.tocchi.inviato(id);
        out += id + ':' + v + '\n';
      }
      if (out) this.writer.write(out);
    }
  }

  DN.input = { SliderBus, MidiAdapter, SerialAdapter };

})(window.DN = window.DN || {});
