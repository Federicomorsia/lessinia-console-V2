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
     Adattatore MIDI (Web MIDI). Mappa 8 Control Change consecutivi agli
     8 slider (default CC 0–7, canale qualsiasi). In uscita rimanda gli
     stessi CC: un controller con fader motorizzati li seguirà.
     Una presa MIDI si considera rilasciata dopo TOUCH_MS senza messaggi.
     ------------------------------------------------------------------- */
  class MidiAdapter {
    constructor(bus, opts) {
      this.bus = bus;
      this.ccBase = (opts && opts.ccBase) || 0;
      this.TOUCH_MS = 600;
      this.timers = {};
      this.last = {};
      this.tocchi = new TocchiBloccati(this.last);
      this.outs = [];
      this.status = 'non collegato';
    }
    async connect() {
      if (!navigator.requestMIDIAccess) { this.status = 'Web MIDI non disponibile'; return false; }
      const access = await navigator.requestMIDIAccess();
      access.inputs.forEach((inp) => { inp.onmidimessage = (m) => this.onMessage(m); });
      this.outs = Array.from(access.outputs.values());
      this.status = 'collegato: ' + access.inputs.size + ' ingressi, ' + this.outs.length + ' uscite';
      this.bus.addOutput((values, isHeld) => this.send(values, isHeld));
      return true;
    }
    onMessage(msg) {
      const [st, cc, val] = msg.data;
      if ((st & 0xf0) !== 0xb0) return;
      const k = cc - this.ccBase;
      if (k < 0 || k >= this.bus.ids.length) return;
      const id = this.bus.ids[k];
      if (!this.bus.manovrabile(id)) { this.tocchi.valore(id, val); return; }
      this.bus.set(id, (val / 127) * 100, 'midi');
      clearTimeout(this.timers[id]);
      this.timers[id] = setTimeout(() => this.bus.release(id, 'midi'), this.TOUCH_MS);
    }
    send(values, isHeld) {
      if (!this.outs.length) return;
      this.bus.ids.forEach((id, k) => {
        if (this.bus.holds[id].has('midi') || this.tocchi.has(id)) return;
        const v = Math.round((values[id] / 100) * 127);
        if (this.last[id] === v) return;
        this.last[id] = v;
        this.tocchi.inviato(id);
        this.outs.forEach((o) => o.send([0xb0, this.ccBase + k, v]));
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
