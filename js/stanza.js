/* =====================================================================
   STANZA — le sale dell'allestimento come nuvole di punti (stanza.html).
   - Le nuvole vengono da Blender (tools/esporta_stanza.py → stanza/):
     una per sala, più una versione leggera di ciascuna per la pianta.
   - Si disegna solo la sala in cui si è: le altre non sono in scena e la
     loro nuvola si scarica solo quando ci si va.
   - Tre modi, come nella reference (bidsforsurvival.com):
       sala     si gira attorno al centro della sala (solo rotazione);
       oggetto  clic su un oggetto attivo: la camera va sulla sua
                inquadratura, il resto della sala si sfalda e si scurisce;
       pianta   le sale viste da lontano, quasi in assonometria; clic
                su una sala per entrarci.
   - Transizioni: la sala compare e scompare come una sfera di punti che
     cresce (o si stringe) attorno alla camera, con il bordo che si sfalda;
     la camera entra con uno zoom esponenziale.
   - Sui 4 schermi del ledwall (Sala 1): i quattro atti, ognuno
     trattato.html?ledwall&atto=N in un iframe, vivo. Gli iframe si
     svuotano quando si esce dalla Sala 1.
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { CSS3DRenderer, CSS3DObject } from '../vendor/three/CSS3DRenderer.js';

const ATTI_SRC = [1, 2, 3, 4].map((n) => 'trattato.html?ledwall' + (n > 1 ? '&atto=' + n : ''));
const FONDO = 0x000000;
const PUNTO_PX = 1.8;   // diametro di un punto in pixel dello schermo, uguale a ogni distanza
const FPS = 30;         // a riposo la nuvola respira piano: 30 fotogrammi bastano
const FOV_OGGETTO = 40; // per gli oggetti senza camera in Blender (gradi, orizzontali)
const PIANTA_OFFSET = new THREE.Vector3(-1, 1.1, 1).normalize().multiplyScalar(1000);
const PIANTA_FOV = 2;   // quasi ortografica, come la mappa della reference

const $ = (s) => document.querySelector(s);
const stato = $('#stato');
const scena = $('#scena');
const etichetta = $('#puntatore');

/* ---------- renderer, camera, controlli ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(FONDO);
scena.appendChild(renderer.domElement);

const css = new CSS3DRenderer();
css.domElement.className = 'css3d';
scena.appendChild(css.domElement);

const scene = new THREE.Scene();
const cssScene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 80);
const controls = new OrbitControls(camera, renderer.domElement);
controls.rotateSpeed = 0.35;

let mossa = true;
const ridisegna = () => { mossa = true; };
controls.addEventListener('change', ridisegna);

function modoControlli(m) {
  controls.enabled = true;
  controls.enablePan = false; controls.enableZoom = false; controls.enableRotate = false;
  controls.enableDamping = false;
  controls.minPolarAngle = 0; controls.maxPolarAngle = Math.PI;
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  if (m === 'sala') {
    controls.enableRotate = true; controls.enableDamping = true; controls.dampingFactor = 0.05;
    controls.minPolarAngle = THREE.MathUtils.degToRad(50);
    controls.maxPolarAngle = THREE.MathUtils.degToRad(100);
  } else if (m === 'pianta') {
    controls.enablePan = true; controls.screenSpacePanning = true;
    controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
  } else if (m === 'animazione') {
    controls.enabled = false;
  }
  controls.update();
}

/* ---------- shader dei punti ----------
   Dalla reference: punti a pixel fissi; ai bordi dell'inquadratura si
   sfaldano con un rumore lento; comparsa a sfera attorno alla camera;
   evidenziazione (tutto si abbassa a 0,3, attorno all'oggetto si accende);
   oscuramento (in modo oggetto i punti lontani si disperdono). */
const GLSL_RUMORE = `
  vec3 hash3(vec3 p) {
    p *= 91336.0;
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + vec3(19.19, 19.20, 19.21));
    return fract((p.x + p.y + p.z) * p) - 0.5;
  }
  float hash1(vec3 p) {
    p *= 91336.0; p = fract(p * 0.1031); p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }
  // simplex noise 3D (Ashima Arts, licenza MIT)
  vec3 m289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 m289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 perm(vec4 x) { return m289(((x * 34.0) + 1.0) * x); }
  vec4 tis(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = m289(i);
    vec4 p = perm(perm(perm(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = tis(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }`;

const VERTEX = `
  uniform float uPx, uTempo, uAspetto;
  uniform float uFade, uFadeR, uAlta, uLontano;
  uniform float uEvid, uEvidR; uniform vec3 uEvidPos;
  uniform float uScuro; uniform vec3 uScuroPos;
  uniform vec3 uSchermi[4]; uniform float uSchermiN, uSchermiR;
  attribute vec3 colore;
  attribute vec3 normale;
  varying vec3 vColore;
  varying float vVisibile;
  ${GLSL_RUMORE}
  void main() {
    vec3 p = position;
    float h = hash1(p);
    vec3 hv = hash3(p);
    float size = uPx;
    vec3 col = colore;
    float dc = distance(cameraPosition, position);

    // schermi del ledwall (Sala 1): un riflesso leggero sui punti vicini
    float luce = 0.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uSchermiN) break;
      float d = clamp(distance(p, uSchermi[i]) / uSchermiR, 0.0, 1.0);
      luce += 1.0 - d * d;
    }
    col *= 1.0 + luce * 0.15;

    // evidenziazione: tutto scende a 0,3, attorno all'oggetto si accende
    float ev = 1.0 - smoothstep(0.0, max(uEvidR, 0.001), distance(p, uEvidPos));
    col = mix(col, col * (0.3 + ev * 1.2), uEvid);

    // comparsa: una sfera attorno alla camera che cresce (alta qualità)
    // oppure, per la pianta, una dissolvenza del colore
    float fade = 0.0;
    if (uAlta > 0.5) {
      fade = smoothstep(uFade * uFadeR - uFadeR * 0.3, uFade * uFadeR, dc + h * uFadeR * 0.25);
      size *= 1.0 - fade;
    } else {
      size *= 0.8;
      col *= uFade;
    }

    // bordi dell'inquadratura: i punti si sfaldano
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    vec2 c = clip.xy / clip.w;
    c.x *= mix(1.0, uAspetto, 0.5);
    float vignetta = smoothstep(0.55, 1.6, dot(c, c));
    vec3 rumore = hv * snoise(position * 30.0 + uTempo * 0.025);
    p += rumore * 0.75 * vignetta;
    p += rumore * 0.6 * fade;
    p += hv * 0.007;   // anti moiré

    // oscuramento (modo oggetto): i punti lontani dall'oggetto si disperdono
    float lontano = smoothstep(1.0, 12.0, distance(position, uScuroPos));
    p += hv * lontano * 2.0 * uScuro;
    col *= 1.0 - uScuro * 0.5;
    size *= 1.0 - uScuro * 0.4;

    // superfici girate dall'altra parte: non si disegnano (margine casuale, bordo morbido)
    float vis = 1.0;
    if (dot(normale, normale) > 0.01) {
      vec3 verso = normalize(cameraPosition - position);
      vis = step(0.0, dot(verso, normale) + (h - 0.5) * 0.6);
    }
    // lontano dalla camera si disegna solo una parte dei punti (fino al 50%)
    vis *= step(h, mix(1.0, mix(1.0, 0.5, smoothstep(7.0, 16.0, dc)), uLontano));
    size *= vis;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = size;
    vVisibile = step(0.05, size);
    vColore = col;
  }`;

const FRAGMENT = `
  varying vec3 vColore;
  varying float vVisibile;
  void main() {
    if (vVisibile < 0.5) discard;
    vec2 d = 2.0 * gl_PointCoord - 1.0;
    if (dot(d, d) > 1.0) discard;
    gl_FragColor = vec4(vColore, 1.0);
  }`;

const materiali = new Set();
function creaMateriale(alta) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uPx: { value: PUNTO_PX }, uTempo: { value: 0 }, uAspetto: { value: 1 },
      uFade: { value: 0 }, uFadeR: { value: 30 }, uAlta: { value: alta ? 1 : 0 }, uLontano: { value: alta ? 1 : 0 },
      uEvid: { value: 0 }, uEvidR: { value: 1 }, uEvidPos: { value: new THREE.Vector3() },
      uScuro: { value: 0 }, uScuroPos: { value: new THREE.Vector3() },
      uSchermi: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uSchermiN: { value: 0 }, uSchermiR: { value: 3.2 }
    },
    vertexShader: VERTEX, fragmentShader: FRAGMENT
  });
  materiali.add(m);
  return m;
}

/* ---------- animazioni (al posto di GSAP) ---------- */
const EASE = {
  lineare: (t) => t,
  p1out: (t) => 1 - (1 - t) ** 2,
  p2out: (t) => 1 - (1 - t) ** 3,
  p4out: (t) => 1 - (1 - t) ** 5,
  p2inout: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
};
const animazioni = new Set();
function anima(durata, ease, passo) {
  return new Promise((fine) => {
    const a = { t0: performance.now(), durata: durata * 1000, ease: EASE[ease], passo, fine, viva: true };
    if (durata <= 0) { passo(1); fine(); return; }
    animazioni.add(a);
  });
}
function avanzaAnimazioni(now) {
  animazioni.forEach((a) => {
    const t = Math.min(1, (now - a.t0) / a.durata);
    a.passo(a.ease(t));
    if (t >= 1) { animazioni.delete(a); a.fine(); }
  });
}
// tween di una proprietà numerica; ne interrompe un altro sulla stessa chiave
const tweens = new Map();
function tween(chiave, da, a, durata, ease, set) {
  const prec = tweens.get(chiave);
  if (prec) { animazioni.delete(prec.anim); prec.anim.fine(); }
  const rec = {};
  const p = new Promise((fine) => {
    rec.anim = { t0: performance.now(), durata: Math.max(1, durata * 1000), ease: EASE[ease], passo: (k) => set(da + (a - da) * k), fine };
    animazioni.add(rec.anim);
  });
  tweens.set(chiave, rec);
  return p.then(() => { if (tweens.get(chiave) === rec) tweens.delete(chiave); });
}

/* camera: dalla posizione attuale a (target, posizione, fov), come animateControls
   della reference: il target scorre, la direzione ruota (slerp), la distanza
   cambia in scala logaritmica se `expo` (lo zoom sembra uniforme) */
const Z = new THREE.Vector3(0, 0, 1);
let animCamera = 0;
function animaCamera(target, pos, fov, durata, ease, expo = false) {
  const id = ++animCamera;
  modoControlli('animazione');
  const t0 = controls.target.clone();
  const off0 = camera.position.clone().sub(t0), off1 = pos.clone().sub(target);
  const d0 = Math.max(1e-3, off0.length()), d1 = Math.max(1e-3, off1.length());
  const q0 = new THREE.Quaternion().setFromUnitVectors(Z, off0.normalize());
  const q1 = new THREE.Quaternion().setFromUnitVectors(Z, off1.normalize());
  const f0 = camera.fov, q = new THREE.Quaternion(), v = new THREE.Vector3();
  return anima(durata, ease, (k) => {
    if (id !== animCamera) return;
    controls.target.lerpVectors(t0, target, k);
    q.slerpQuaternions(q0, q1, k);
    const d = expo ? d0 * Math.pow(d1 / d0, k) : d0 + (d1 - d0) * k;
    camera.position.copy(controls.target).add(v.copy(Z).applyQuaternion(q).multiplyScalar(d));
    camera.fov = f0 + (fov - f0) * k;
    camera.updateProjectionMatrix();
    camera.lookAt(controls.target);
    ridisegna();
  });
}

/* ---------- dati ---------- */
let indice = null;
const sale = new Map();      // id → { info, alta: {geom, punti, mat}, bassa: {...}, oggetti, centro, ... }

function decodifica(info, buf, n) {
  const q = new Uint16Array(buf, 0, n * 3);
  const rgb = new Uint8Array(buf, n * 6, n * 3);
  const nrm = new Int8Array(buf, n * 9, n * 3);
  const pos = new Float32Array(n * 3);
  const lo = info.min, hi = info.max;
  for (let i = 0; i < n * 3; i += 3) {
    pos[i] = lo[0] + (q[i] / 65535) * (hi[0] - lo[0]);
    pos[i + 1] = lo[1] + (q[i + 1] / 65535) * (hi[1] - lo[1]);
    pos[i + 2] = lo[2] + (q[i + 2] / 65535) * (hi[2] - lo[2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('colore', new THREE.BufferAttribute(rgb, 3, true));
  g.setAttribute('normale', new THREE.BufferAttribute(nrm, 3, true));
  return g;
}

async function carica(sala, qualita) {
  const cosa = sala[qualita];
  if (cosa.punti) return cosa;
  if (!cosa.caricamento) {
    cosa.caricamento = (async () => {
      const info = sala.info;
      const file = qualita === 'alta' ? info.file : info.pianta;
      const n = qualita === 'alta' ? info.punti : info.punti_pianta;
      const buf = await (await fetch('stanza/' + file)).arrayBuffer();
      const mat = creaMateriale(qualita === 'alta');
      if (qualita === 'alta' && sala.schermi.length) {
        sala.schermi.forEach((s, i) => mat.uniforms.uSchermi.value[i].set(s.centro[0], s.centro[1], s.centro[2] - 0.3));
        mat.uniforms.uSchermiN.value = sala.schermi.length;
      }
      const punti = new THREE.Points(decodifica(info, buf, n), mat);
      punti.frustumCulled = false;
      cosa.punti = punti; cosa.mat = mat;
      dimensioniMateriale(mat);
      return cosa;
    })();
  }
  return cosa.caricamento;
}

// in scena solo quello che si vede; fuori scena la geometria lascia la GPU
function mostra(cosa, si) {
  if (!cosa.punti) return;
  if (si && !cosa.punti.parent) scene.add(cosa.punti);
  if (!si && cosa.punti.parent) { scene.remove(cosa.punti); cosa.punti.geometry.dispose(); }
}

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

function preparaSala(info, i) {
  const s = {
    info, indice: i, alta: {}, bassa: {},
    centro: v3(info.centro),
    scatola: new THREE.Box3(v3(info.min), v3(info.max)),
    schermi: info.schermi || [],
    oggetti: []
  };
  const cam = info.camera;
  s.posIniziale = cam ? v3(cam.posizione) : s.centro.clone().add(new THREE.Vector3(0, 0, 8));
  s.hfov = cam ? cam.hfov : 50;
  // oggetti attivi: scatole per il puntatore, inquadratura
  (info.oggetti || []).forEach((o) => {
    s.oggetti.push({
      id: o.id, titolo: o.titolo, camera: o.camera,
      scatola: new THREE.Box3(v3(o.scatola[0]), v3(o.scatola[1])),
      scatole: o.scatole.map((b) => new THREE.Box3(v3(b[0]), v3(b[1])))
    });
  });
  // i pannelli del ledwall sono oggetti attivi anche loro
  s.schermi.forEach((sc, k) => {
    const c = v3(sc.centro);
    const half = new THREE.Vector3(sc.larghezza / 2, sc.altezza / 2, 0.08);
    const b = new THREE.Box3(c.clone().sub(half), c.clone().add(half));
    s.oggetti.push({ id: 'atto-' + (k + 1), titolo: 'Trattato · ' + (sc.titolo || 'Atto ' + (k + 1)), schermo: k, scatola: b, scatole: [b], normale: v3(sc.normale) });
  });
  return s;
}

/* ---------- schermi del ledwall (CSS3D, solo Sala 1) ---------- */
const pannelli = [];   // { o, el, iframe, src, k }
function creaPannelli(sala) {
  sala.schermi.forEach((s, k) => {
    const el = document.createElement('div');
    el.className = 'schermo';
    let iframe = null;
    if (ATTI_SRC[k]) {
      iframe = document.createElement('iframe');
      iframe.title = s.titolo || 'Atto';
      iframe.setAttribute('tabindex', '-1');
      el.appendChild(iframe);
    } else {
      el.classList.add('redazione');
      el.innerHTML = `<h2>${s.titolo || ''}</h2><p>in redazione</p>`;
    }
    const o = new CSS3DObject(el);
    o.position.set(s.centro[0], s.centro[1], s.centro[2] - 0.01);
    o.rotation.y = Math.PI;                    // l'elemento guarda +z, lo schermo guarda -z
    o.scale.set(s.larghezza / 1080, s.altezza / 1920, 1);
    o.visible = false;
    cssScene.add(o);
    pannelli.push({ o, el, iframe, src: ATTI_SRC[k], k });
  });
}
let pannelliAccesi = false, pannelliFade = 0;
function accendiPannelli(si) {
  pannelliAccesi = si;
  pannelli.forEach((p) => {
    if (!p.iframe) return;
    // fuori dalla Sala 1 il trattato non gira: l'iframe si svuota
    const voluto = si ? p.src : 'about:blank';
    if (p.iframe.getAttribute('src') !== voluto) p.iframe.setAttribute('src', voluto);
  });
  ridisegna();
}

const tmp = new THREE.Vector3(), dirCam = new THREE.Vector3();
function aggiornaPannelli() {
  const k = 0.5 + camera.aspect * 0.5;
  camera.getWorldDirection(dirCam);
  pannelli.forEach(({ o, el, k: idx }) => {
    // dietro la camera o con la sala spenta: nascosto (CSS3D non sa ritagliare)
    const davanti = tmp.copy(o.position).sub(camera.position).dot(dirCam) > 0.3;
    o.visible = pannelliAccesi && davanti && pannelliFade > 0.01;
    if (!o.visible) { el.style.display = 'none'; return; }
    el.style.display = '';
    tmp.copy(o.position).project(camera);
    const d = (tmp.x * k) ** 2 + tmp.y ** 2;
    const vig = THREE.MathUtils.smoothstep(d, 0.7, 2.2);
    const op = ((1 - 0.85 * vig) * pannelliFade).toFixed(2);
    if (el.style.opacity !== op) el.style.opacity = op;
    // velo: evidenziazione e modo oggetto, come i punti
    let velo = 0;
    if (evidenziato && evidenziato.schermo !== idx) velo = 0.7 * evid;
    if (modo === 'oggetto' && oggettoAttivo && oggettoAttivo.schermo !== idx) velo = Math.max(velo, 0.5 * scuro);
    const vs = velo.toFixed(2);
    if (el.style.getPropertyValue('--velo') !== vs) el.style.setProperty('--velo', vs);
    // griglia LED solo da vicino: da lontano sarebbe più fine dei pixel e farebbe moiré
    const g = (1 - THREE.MathUtils.smoothstep(o.position.distanceTo(camera.position), 2.5, 5)).toFixed(2);
    if (el.style.getPropertyValue('--griglia') !== g) el.style.setProperty('--griglia', g);
  });
}

/* ---------- inquadrature ---------- */
function fovVerticale(hfov) {
  // tiene la larghezza dell'inquadratura di Blender (16:9); su schermi stretti si allarga
  const asp = Math.min(indice.aspetto_render || 16 / 9, camera.aspect);
  const v = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hfov) / 2) / asp);
  return Math.min(80, THREE.MathUtils.radToDeg(v));
}

function inquadraturaSala(s) {
  return { target: s.centro.clone(), pos: s.posIniziale.clone(), fov: fovVerticale(s.hfov) };
}

function inquadraturaOggetto(s, o) {
  const b = o.scatola, c = b.getCenter(new THREE.Vector3()), dim = b.getSize(new THREE.Vector3());
  if (o.camera) {
    const pos = v3(o.camera.posizione), dir = v3(o.camera.direzione).normalize();
    const t = Math.max(0.8, c.clone().sub(pos).dot(dir));
    return { target: pos.clone().addScaledVector(dir, t), pos, fov: fovVerticale(o.camera.hfov) };
  }
  const fov = fovVerticale(FOV_OGGETTO);
  const tv = Math.tan(THREE.MathUtils.degToRad(fov) / 2), th = tv * camera.aspect;
  let dir;
  if (o.normale) dir = o.normale.clone();                       // pannello del ledwall: di fronte
  else dir = new THREE.Vector3(s.centro.x - c.x, 0, s.centro.z - c.z).normalize();   // verso il centro della sala
  const larg = o.normale ? dim.x : Math.max(dim.x, dim.z);
  const dist = Math.max((dim.y * 1.15) / (2 * tv), (larg * 1.15) / (2 * th)) + (o.normale ? 0 : Math.min(dim.x, dim.z) / 2);
  const pos = c.clone().addScaledVector(dir, dist);
  if (!o.normale) pos.y = THREE.MathUtils.clamp(c.y, 1.3, 1.8);
  return { target: c, pos, fov };
}

function inquadraturaPianta() {
  const b = new THREE.Box3();
  sale.forEach((s) => b.union(s.scatola));
  const c = b.getCenter(new THREE.Vector3());
  return { target: c, pos: c.clone().add(PIANTA_OFFSET), fov: PIANTA_FOV };
}

/* ---------- stato e transizioni ---------- */
let modo = 'animazione';        // sala | oggetto | pianta | animazione
let salaCorrente = null, oggettoAttivo = null, vistaSala = null;
let evidenziato = null, evid = 0, scuro = 0;
let occupato = false;

function setFade(cosa, v) {
  if (cosa === salaCorrente?.alta) pannelliFade = v;
  if (cosa.mat) cosa.mat.uniforms.uFade.value = v;
  ridisegna();
}

async function entraInSala(s, { prima = false } = {}) {
  if (occupato || !s) return;
  if (s === salaCorrente && modo === 'sala') return;
  occupato = true;
  togliEvidenza();
  const daPianta = modo === 'pianta';
  const vecchia = salaCorrente;
  stato.textContent = 'carico ' + s.info.titolo.toLowerCase() + '…';
  await carica(s, 'alta');
  stato.textContent = s.info.punti.toLocaleString('it-IT') + ' punti';
  const dest = inquadraturaSala(s);
  setFade(s.alta, 0);
  s.alta.mat.uniforms.uFadeR.value = 50;   // a fine comparsa anche il fondo della sala (≈ 22 m) è pieno

  if (prima) {
    // prima entrata: la camera parte quasi dal centro e si allarga (zoom esponenziale)
    salaCorrente = s; aggiornaUI();
    controls.target.copy(dest.target);
    camera.position.copy(dest.target).addScaledVector(dest.pos.clone().sub(dest.target).normalize(), 0.3);
    camera.fov = dest.fov; camera.updateProjectionMatrix(); camera.lookAt(dest.target);
    mostra(s.alta, true); accendiPannelli(!!s.schermi.length);
    tween('fade', 0, 1, 3.2, 'p1out', (v) => setFade(s.alta, v));
    await animaCamera(dest.target, dest.pos, dest.fov, 2.6, 'p4out', true);
  } else if (daPianta) {
    // dalla pianta: le versioni leggere si spengono, la camera scende nella sala
    salaCorrente = s; aggiornaUI();
    const basse = [...sale.values()].map((x) => x.bassa);
    basse.forEach((b) => b.mat && tween('fade-b-' + b.mat.id, b.mat.uniforms.uFade.value, 0, 0.6, 'p2inout', (v) => setFade(b, v)));
    const cam = animaCamera(dest.target, dest.pos, dest.fov, 1.8, 'p4out', true);
    await anima(0.6, 'lineare', () => {});
    basse.forEach((b) => mostra(b, false));
    mostra(s.alta, true); accendiPannelli(!!s.schermi.length);
    tween('fade', 0, 1, 1.6, 'p1out', (v) => setFade(s.alta, v));
    await cam;
  } else {
    // da una sala all'altra: la vecchia si stringe attorno alla camera, la camera
    // attraversa la parete, la nuova cresce attorno a lei
    if (modo === 'oggetto') await esciDaOggetto(true);
    const cam = animaCamera(dest.target, dest.pos, dest.fov, 2.6, 'p2inout');
    if (vecchia) {
      await tween('fade', 1, 0, 1.0, 'p2inout', (v) => setFade(vecchia.alta, v));
      mostra(vecchia.alta, false);
      if (vecchia.schermi.length) accendiPannelli(false);
    }
    salaCorrente = s; aggiornaUI();
    mostra(s.alta, true); accendiPannelli(!!s.schermi.length);
    tween('fade', 0, 1, 1.8, 'p1out', (v) => setFade(s.alta, v));
    await cam;
  }
  modo = 'sala'; modoControlli('sala');
  aggiornaUI();
  occupato = false;
  // la sala vicina si scarica in anticipo quando il browser è libero (non va in scena)
  precarica();
}

async function vaiInPianta() {
  if (occupato || modo === 'pianta') return;
  occupato = true;
  togliEvidenza();
  if (modo === 'oggetto') await esciDaOggetto(true);
  stato.textContent = 'carico la pianta…';
  const tutte = [...sale.values()];
  await Promise.all(tutte.map((s) => carica(s, 'bassa')));
  stato.textContent = 'pianta';
  const dest = inquadraturaPianta();
  const cur = salaCorrente;
  modo = 'animazione'; aggiornaUI();
  const cam = animaCamera(dest.target, dest.pos, dest.fov, 2.2, 'p1out', true);
  if (cur) {
    await tween('fade', cur.alta.mat.uniforms.uFade.value, 0, 0.9, 'p2inout', (v) => setFade(cur.alta, v));
    mostra(cur.alta, false); accendiPannelli(false);
  }
  tutte.forEach((s) => {
    mostra(s.bassa, true);
    tween('fade-b-' + s.bassa.mat.id, 0, 1, 1.2, 'p1out', (v) => setFade(s.bassa, v));
  });
  await cam;
  modo = 'pianta'; modoControlli('pianta');
  aggiornaUI();
  occupato = false;
}

async function vaiAOggetto(o) {
  if (occupato || modo !== 'sala') return;
  occupato = true;
  vistaSala = { target: controls.target.clone(), pos: camera.position.clone(), fov: camera.fov };
  oggettoAttivo = o;
  togliEvidenza();
  const dest = inquadraturaOggetto(salaCorrente, o);
  salaCorrente.alta.mat.uniforms.uScuroPos.value.copy(o.scatola.getCenter(new THREE.Vector3()));
  tween('scuro', scuro, 1, 1.0, 'p2out', (v) => { scuro = v; salaCorrente.alta.mat.uniforms.uScuro.value = v; ridisegna(); });
  modo = 'oggetto'; aggiornaUI();
  await animaCamera(dest.target, dest.pos, dest.fov, 1.2, 'p2out');
  modoControlli('oggetto');
  occupato = false;
}

async function esciDaOggetto(dentroTransizione = false) {
  if (modo !== 'oggetto') return;
  if (!dentroTransizione) { if (occupato) return; occupato = true; }
  const s = salaCorrente;
  tween('scuro', scuro, 0, 0.9, 'p2out', (v) => { scuro = v; s.alta.mat.uniforms.uScuro.value = v; ridisegna(); });
  const v = vistaSala || inquadraturaSala(s);
  oggettoAttivo = null;
  modo = 'animazione'; aggiornaUI();
  await animaCamera(v.target, v.pos, v.fov, 1.0, 'p2out');
  modo = 'sala'; modoControlli('sala'); aggiornaUI();
  if (!dentroTransizione) occupato = false;
}

let precaricata = false;
function precarica() {
  if (precaricata) return;
  precaricata = true;
  const fai = () => sale.forEach((s) => { if (!s.alta.punti) carica(s, 'alta'); });
  (window.requestIdleCallback || ((f) => setTimeout(f, 4000)))(fai, { timeout: 8000 });
}

/* ---------- puntatore: evidenziazione e clic ---------- */
const ray = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const punto = new THREE.Vector3();
function colpito() {
  ray.setFromCamera(mouse, camera);
  if (modo === 'pianta') {
    let meglio = null, dm = Infinity;
    sale.forEach((s) => {
      if (ray.ray.intersectBox(s.scatola, punto)) {
        const d = punto.distanceTo(camera.position);
        if (d < dm) { dm = d; meglio = s; }
      }
    });
    return meglio;
  }
  if (modo !== 'sala' || !salaCorrente) return null;
  // tra le scatole colpite vince la più piccola vicina alla prima (la fototrappola sul rack)
  const colpi = [];
  salaCorrente.oggetti.forEach((o) => {
    if (!ray.ray.intersectsBox(o.scatola)) return;
    o.scatole.forEach((b) => {
      if (ray.ray.intersectBox(b, punto)) {
        const sz = b.getSize(tmp);
        colpi.push({ o, d: punto.distanceTo(camera.position), vol: Math.max(1e-4, sz.x) * Math.max(1e-4, sz.y) * Math.max(1e-4, sz.z) });
      }
    });
  });
  if (!colpi.length) return null;
  const d0 = Math.min(...colpi.map((c) => c.d));
  return colpi.filter((c) => c.d < d0 + 1.0).sort((a, b) => a.vol - b.vol)[0].o;
}

function evidenzia(x) {
  if (x === evidenziato) return;
  evidenziato = x;
  renderer.domElement.style.cursor = x ? 'pointer' : '';
  if (!x) { togliEvidenza(); return; }
  etichetta.textContent = x.titolo || x.info?.titolo || '';
  etichetta.hidden = false;
  if (modo === 'pianta') {
    sale.forEach((s) => {
      const m = s.bassa.mat; if (!m) return;
      m.uniforms.uEvidPos.value.copy(s.centro);
      m.uniforms.uEvidR.value = s === x ? 1000 : 0.001;
    });
    sale.forEach((s) => s.bassa.mat && tween('evid-b-' + s.bassa.mat.id, s.bassa.mat.uniforms.uEvid.value, 1, 0.3, 'p2out', (v) => { s.bassa.mat.uniforms.uEvid.value = v; ridisegna(); }));
    return;
  }
  const m = salaCorrente.alta.mat;
  const b = x.scatola;
  m.uniforms.uEvidPos.value.copy(b.getCenter(tmp));
  m.uniforms.uEvidR.value = Math.min(4, b.getSize(tmp).length() / 2 + 0.4);
  tween('evid', evid, 1, 0.35, 'p2out', (v) => { evid = v; m.uniforms.uEvid.value = v; ridisegna(); });
}
function togliEvidenza() {
  evidenziato = null;
  etichetta.hidden = true;
  renderer.domElement.style.cursor = '';
  if (salaCorrente?.alta.mat) {
    const m = salaCorrente.alta.mat;
    tween('evid', evid, 0, 0.35, 'p2out', (v) => { evid = v; m.uniforms.uEvid.value = v; ridisegna(); });
  }
  sale.forEach((s) => s.bassa.mat && tween('evid-b-' + s.bassa.mat.id, s.bassa.mat.uniforms.uEvid.value, 0, 0.3, 'p2out', (v) => { s.bassa.mat.uniforms.uEvid.value = v; ridisegna(); }));
}

let giu = null, trascina = false;
renderer.domElement.addEventListener('pointerdown', (e) => { giu = { x: e.clientX, y: e.clientY, t: performance.now() }; trascina = false; });
window.addEventListener('pointermove', (e) => {
  mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  etichetta.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 12}px)`;
  if (giu && Math.hypot(e.clientX - giu.x, e.clientY - giu.y) > 5) trascina = true;
  if (occupato || trascina || (modo !== 'sala' && modo !== 'pianta')) { if (evidenziato && !giu) evidenzia(null); return; }
  evidenzia(colpito());
});
renderer.domElement.addEventListener('pointerup', (e) => {
  const click = giu && !trascina && performance.now() - giu.t < 500;
  giu = null;
  if (!click || occupato) return;
  if (modo === 'oggetto') { esciDaOggetto(); return; }
  const x = colpito();
  if (!x) return;
  if (modo === 'pianta') entraInSala(x);
  else if (modo === 'sala') vaiAOggetto(x);
});
renderer.domElement.addEventListener('pointerleave', () => { if (!giu) evidenzia(null); });

/* ---------- interfaccia ---------- */
const nav = {
  prec: $('#sala-prec'), nome: $('#sala-nome'), succ: $('#sala-succ'),
  indietro: $('#indietro'), oggetto: $('#oggetto-nome'), pianta: $('#vai-pianta')
};
function vicina(passo) {
  const arr = [...sale.values()];
  if (!salaCorrente) return arr[0];
  return arr[(salaCorrente.indice + passo + arr.length) % arr.length];
}
function aggiornaUI() {
  const s = salaCorrente;
  document.body.dataset.modo = modo;
  nav.nome.textContent = modo === 'pianta' ? 'Pianta' : (s ? s.info.titolo : '');
  const arr = [...sale.values()];
  const p = vicina(-1), n = vicina(1);
  nav.prec.hidden = !s || arr.length < 2 || modo === 'pianta';
  nav.succ.hidden = !s || arr.length < 2 || modo === 'pianta';
  if (p) nav.prec.title = p.info.titolo;
  if (n) nav.succ.title = n.info.titolo;
  nav.oggetto.hidden = modo !== 'oggetto';
  nav.indietro.hidden = modo !== 'oggetto';
  if (oggettoAttivo) nav.oggetto.textContent = oggettoAttivo.titolo;
  if (s) nav.indietro.textContent = '← ' + s.info.titolo;
  nav.pianta.textContent = modo === 'pianta' ? (s ? '← ' + s.info.titolo : 'Entra') : 'Pianta';
  // indirizzo: #sala1, #sala2, #pianta (si può condividere o ricaricare)
  const h = modo === 'pianta' ? '#pianta' : (s ? '#' + s.info.id : '');
  if (h && location.hash !== h) history.replaceState(null, '', h);
}
nav.prec.addEventListener('click', () => entraInSala(vicina(-1)));
nav.succ.addEventListener('click', () => entraInSala(vicina(1)));
nav.nome.addEventListener('click', () => (modo === 'pianta' ? salaCorrente && entraInSala(salaCorrente) : vaiInPianta()));
nav.pianta.addEventListener('click', () => (modo === 'pianta' ? entraInSala(salaCorrente || vicina(0)) : vaiInPianta()));
nav.indietro.addEventListener('click', () => esciDaOggetto());

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') { if (modo === 'oggetto') esciDaOggetto(); else if (modo === 'pianta' && salaCorrente) entraInSala(salaCorrente); }
  else if (k === 'p') { if (modo === 'pianta') entraInSala(salaCorrente || vicina(0)); else vaiInPianta(); }
  else if (k === 'arrowright') { if (modo === 'sala' || modo === 'oggetto') entraInSala(vicina(1)); }
  else if (k === 'arrowleft') { if (modo === 'sala' || modo === 'oggetto') entraInSala(vicina(-1)); }
  else if (k === '1' || k === '2') entraInSala([...sale.values()][+k - 1]);
  else if (k === 'r' && modo === 'sala' && !occupato) {
    const d = inquadraturaSala(salaCorrente);
    occupato = true;
    animaCamera(d.target, d.pos, d.fov, 1.2, 'p2out').then(() => { modo = 'sala'; modoControlli('sala'); occupato = false; });
  } else if (k === 'f') {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    else document.exitFullscreen && document.exitFullscreen();
  }
});

/* ---------- dimensioni e ciclo di disegno ---------- */
function dimensioniMateriale(m) {
  m.uniforms.uAspetto.value = camera.aspect;
  m.uniforms.uPx.value = PUNTO_PX * Math.max(1, renderer.getPixelRatio() * 0.75);
}
function dimensioni() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  css.setSize(w, h);
  camera.aspect = w / h;
  if (indice && !occupato) {
    if (modo === 'sala' && salaCorrente) camera.fov = fovVerticale(salaCorrente.hfov);
    else if (modo === 'oggetto' && oggettoAttivo) camera.fov = inquadraturaOggetto(salaCorrente, oggettoAttivo).fov;
  }
  camera.updateProjectionMatrix();
  materiali.forEach(dimensioniMateriale);
  ridisegna();
}

// la nuvola si muove piano (rumore ai bordi): a riposo si disegna a FPS fotogrammi al
// secondo; durante animazioni e trascinamenti a ogni fotogramma. Scheda nascosta: fermo.
let ultimo = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (animazioni.size) { avanzaAnimazioni(now); mossa = true; }
  if (controls.enabled && controls.update()) mossa = true;
  if (!mossa && now - ultimo < 1000 / FPS) return;
  ultimo = now;
  // piani di ritaglio che seguono la distanza dal target: nella sala vicini, nella pianta (1 km) lontani
  const d = camera.position.distanceTo(controls.target);
  const near = Math.max(0.05, d - 80), far = d + 80;
  if (camera.near !== near || camera.far !== far) { camera.near = near; camera.far = far; camera.updateProjectionMatrix(); }
  const t = now / 1000;
  materiali.forEach((m) => { m.uniforms.uTempo.value = t; });
  renderer.render(scene, camera);
  if (mossa) { aggiornaPannelli(); css.render(cssScene, camera); mossa = false; }
}
window.addEventListener('resize', dimensioni);

(async () => {
  try {
    indice = await (await fetch('stanza/stanza.json')).json();
    if (!indice.stanze) throw new Error('indice vecchio');
    indice.stanze.forEach((info, i) => sale.set(info.id, preparaSala(info, i)));
    sale.forEach((s) => { if (s.schermi.length) creaPannelli(s); });
    dimensioni();
    aggiornaUI();
    requestAnimationFrame(loop);
    const h = location.hash.slice(1);
    const prima = sale.get(h) || [...sale.values()][0];
    await entraInSala(prima, { prima: true });
    if (h === 'pianta') vaiInPianta();
  } catch (e) {
    console.error(e);
    stato.textContent = 'non trovo stanza/stanza.json: rigenera le nuvole con tools/esporta_stanza.py';
  }
})();
