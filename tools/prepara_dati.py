#!/usr/bin/env python3
"""
Prepara i dati reali della Lessinia per il dispositivo.

Legge i GeoJSON dell'Atlante della Lessinia (OpenStreetMap, ISTAT, TINITALY) e
scrive data/lessinia.js: una griglia a matrice (classe di copertura per cella,
come nella "tavola a matrice" dell'atlante) più i vettori ritagliati sulla
finestra scelta (aree di copertura, strade, isoipse, malghe, paesi).

Uso:
    python3 tools/prepara_dati.py [cartella dati atlante]

Default: ../Atlante-Lessinia/app/data rispetto alla cartella del progetto.
Nessuna dipendenza esterna. Il file prodotto è un normale script JS, così la
pagina si apre anche con doppio clic (niente fetch da file://).
"""
import json
import math
import os
import sys

# ------------------------------------------------------------------ finestra
# Parte dall'inquadratura del compositore dell'atlante usata per
# reference-mappa-nuova.png (foglio 4:3, 18,5 x 13,9 km; limiti ricavati dai
# nomi dei paesi nel PNG: 10.92907 – 11.16724 E, 45.61163 – 45.73653 N),
# ridotta in proporzione tenendo fermo l'angolo in basso a sinistra (Fosse,
# Sant'Anna d'Alfaedo, Bosco Chiesanuova) finché a destra resta Giazza
# (11.123 E) con un margine: escono Campofontana a destra e Avio in alto.
# Celle da 120 m, proporzione 4:3 esatta: 132 x 99 celle = 15,84 x 11,88 km.
CELLA_M = 120
NX, NY = 132, 99
W, S = 10.92907, 45.61163   # angolo in basso a sinistra del riferimento
REF_FOGLIO_MM = 180         # gli spessori valgono per un foglio di 180 mm su questa finestra

MY = 110574.0
LARG_M = NX * CELLA_M
ALT_M = NY * CELLA_M
N = S + ALT_M / MY
LAT0 = math.radians((S + N) / 2)
MX = math.cos(LAT0) * 111320.0
E = W + LARG_M / MX
REF_LARG_M = LARG_M


def g(lon, lat):
    """lon/lat -> coordinate di griglia (unità = celle, origine angolo NO)"""
    return ((lon - W) * MX / CELLA_M, (N - lat) * MY / CELLA_M)


# classi della matrice (stesse dell'atlante)
VUOTO, BOSCO, PRATERIA, ARBUSTO, ROCCIA, ABITATO = range(6)
CLASSE_APERTA = {
    'prateria / prato-pascolo': PRATERIA,
    'arbusteto / brughiera': ARBUSTO,
    'roccia / ghiaione': ROCCIA,
    'abitato': ABITATO,
    'cava': ABITATO,
}
PRIORITA = [PRATERIA, ARBUSTO, ROCCIA, BOSCO, ABITATO]  # l'ultima vince


def carica(cartella, nome):
    with open(os.path.join(cartella, nome), encoding='utf-8') as f:
        return json.load(f)


def poligoni(geom):
    if not geom:
        return []
    if geom['type'] == 'Polygon':
        return [geom['coordinates']]
    if geom['type'] == 'MultiPolygon':
        return geom['coordinates']
    return []


def linee(geom):
    if not geom:
        return []
    t = geom['type']
    if t == 'LineString':
        return [geom['coordinates']]
    if t == 'MultiLineString':
        return geom['coordinates']
    if t == 'Polygon':
        return geom['coordinates']
    if t == 'MultiPolygon':
        return [r for p in geom['coordinates'] for r in p]
    return []


# ------------------------------------------------------------------ rasterizzazione
# scanline con sovracampionamento 2x2: una cella prende la classe se almeno
# 2 campioni su 4 cadono nel poligono (copertura ~ metà cella, come l'atlante)
SX, SY = NX * 2, NY * 2


def riempi(campioni, poly):
    rings = [[g(c[0], c[1]) for c in r] for r in poly]
    xs = [p[0] for r in rings for p in r]
    ys = [p[1] for r in rings for p in r]
    if max(xs) < 0 or min(xs) > NX or max(ys) < 0 or min(ys) > NY:
        return
    edges = []
    for r in rings:
        for k in range(len(r) - 1):
            (x0, y0), (x1, y1) = r[k], r[k + 1]
            if y0 != y1:
                edges.append((x0, y0, x1, y1))
    s0 = max(0, int(math.floor(min(ys) * 2 - 0.5)))
    s1 = min(SY - 1, int(math.ceil(max(ys) * 2 - 0.5)))
    for s in range(s0, s1 + 1):
        yc = (s + 0.5) / 2
        cross = []
        for x0, y0, x1, y1 in edges:
            if (y0 <= yc < y1) or (y1 <= yc < y0):
                cross.append(x0 + (yc - y0) * (x1 - x0) / (y1 - y0))
        cross.sort()
        row = s * SX
        for k in range(0, len(cross) - 1, 2):
            a = max(0, int(math.ceil(cross[k] * 2 - 0.5)))
            b = min(SX - 1, int(math.floor(cross[k + 1] * 2 - 0.5)))
            for t in range(a, b + 1):
                campioni[row + t] = 1


def coperture(cartella):
    """poligoni per classe della matrice, più quelli per classe OSM (per le aree vettoriali)"""
    boschi = carica(cartella, 'osm_boschi.geojson')['features']
    aperta = carica(cartella, 'osm_copertura_aperta.geojson')['features']
    per_classe = {k: [] for k in PRIORITA}
    per_osm = {}
    for f in boschi:
        per_classe[BOSCO] += poligoni(f['geometry'])
        per_osm.setdefault('bosco', []).extend(poligoni(f['geometry']))
    for f in aperta:
        c = f['properties'].get('classe')
        k = CLASSE_APERTA.get(c)
        if k is not None:
            per_classe[k] += poligoni(f['geometry'])
        per_osm.setdefault(c, []).extend(poligoni(f['geometry']))
    return per_classe, per_osm


def griglia(per_classe):
    cls = bytearray(NX * NY)
    for k in PRIORITA:
        camp = bytearray(SX * SY)
        for p in per_classe[k]:
            riempi(camp, p)
        for j in range(NY):
            for i in range(NX):
                n = (camp[(2 * j) * SX + 2 * i] + camp[(2 * j) * SX + 2 * i + 1]
                     + camp[(2 * j + 1) * SX + 2 * i] + camp[(2 * j + 1) * SX + 2 * i + 1])
                if n >= 2:
                    cls[j * NX + i] = k
    return ''.join(str(c) for c in cls)


# ------------------------------------------------------------------ vettori
def dentro(p, m=1.0):
    return -m <= p[0] <= NX + m and -m <= p[1] <= NY + m


def rdp(pts, tol):
    if len(pts) < 3:
        return pts
    (x0, y0), (x1, y1) = pts[0], pts[-1]
    dx, dy = x1 - x0, y1 - y0
    L = math.hypot(dx, dy) or 1e-9
    dmax, imax = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x1 * y0 - y1 * x0) / L
        if d > dmax:
            dmax, imax = d, i
    if dmax > tol:
        return rdp(pts[:imax + 1], tol)[:-1] + rdp(pts[imax:], tol)
    return [pts[0], pts[-1]]


def ritaglia(coords, tol):
    """spezza la linea nei tratti dentro la finestra (con un punto di margine)"""
    pts = [g(c[0], c[1]) for c in coords]
    out, cur = [], []
    for k, p in enumerate(pts):
        if dentro(p):
            if not cur and k > 0:
                cur.append(pts[k - 1])
            cur.append(p)
        elif cur:
            cur.append(p)
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    res = []
    for c in out:
        c = rdp(c, tol)
        if len(c) >= 2:
            res.append([round(v, 2) for p in c for v in p])
    return res


# ------------------------------------------------------------------ aree vettoriali
# Le aree piene del livello 1, come le disegna il compositore dell'atlante:
# chiave = classe OSM, nell'ordine di disegno del compositore (il bosco sotto,
# le coperture aperte sopra). La cava non è tra gli strati scelti.
AREE = [('bosco', 'bosco'), ('prateria', 'prateria / prato-pascolo'), ('arbusteto', 'arbusteto / brughiera'),
        ('roccia', 'roccia / ghiaione'), ('abitato', 'abitato')]
MARGINE = 0.5        # celle oltre il bordo della tavola
TOLL_AREE = 0.1      # semplificazione, in celle (12 m: meno di un pixel sulla tavola)
AREA_MIN = 0.02      # anelli più piccoli di così (in celle², ~290 m²) si scartano


def ritaglia_anello(r):
    """Sutherland–Hodgman contro il rettangolo della tavola (più il margine)"""
    x0, y0, x1, y1 = -MARGINE, -MARGINE, NX + MARGINE, NY + MARGINE
    lati = [
        (lambda p: p[0] >= x0, lambda a, b: (x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0]))),
        (lambda p: p[0] <= x1, lambda a, b: (x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0]))),
        (lambda p: p[1] >= y0, lambda a, b: (a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0)),
        (lambda p: p[1] <= y1, lambda a, b: (a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1)),
    ]
    out = r
    for dentro_, taglio in lati:
        if not out:
            break
        inp, out = out, []
        for k in range(len(inp)):
            a, b = inp[k - 1], inp[k]
            if dentro_(b):
                if not dentro_(a):
                    out.append(taglio(a, b))
                out.append(b)
            elif dentro_(a):
                out.append(taglio(a, b))
    return out


def rdp_anello(r, tol):
    """RDP su un anello chiuso: lo si divide nel punto più lontano dal primo
    (su una linea chiusa primo e ultimo punto coincidono e RDP la ridurrebbe a un punto)"""
    m = max(range(len(r)), key=lambda k: (r[k][0] - r[0][0]) ** 2 + (r[k][1] - r[0][1]) ** 2)
    if m == 0:
        return []
    a = rdp(r[:m + 1], tol)
    b = rdp(r[m:] + [r[0]], tol)
    return a[:-1] + b[:-1]


def area_anello(r):
    return abs(sum(r[k - 1][0] * r[k][1] - r[k][0] * r[k - 1][1] for k in range(len(r)))) / 2


def aree_vettoriali(per_osm):
    out = {}
    for chiave, classe in AREE:
        polys = []
        for poly in per_osm.get(classe, []):
            anelli = []
            for n, ring in enumerate(poly):
                r = [g(c[0], c[1]) for c in ring]
                if r and r[0] == r[-1]:
                    r = r[:-1]
                ok = len(r) >= 3 and not (
                    max(p[0] for p in r) < -MARGINE or min(p[0] for p in r) > NX + MARGINE or
                    max(p[1] for p in r) < -MARGINE or min(p[1] for p in r) > NY + MARGINE)
                if ok:
                    r = ritaglia_anello(r)
                    ok = len(r) >= 3 and area_anello(r) >= AREA_MIN
                if ok:
                    r = rdp_anello(r, TOLL_AREE)
                    ok = len(r) >= 3
                if not ok:
                    if n == 0:
                        break      # senza l'anello esterno i buchi diventerebbero aree piene
                    continue
                anelli.append([round(v, 1) for p in r for v in p])
            if anelli:
                polys.append(anelli)
        out[chiave] = polys
    return out


def punto(geom):
    if geom and geom['type'] == 'Point':
        x, y = g(*geom['coordinates'][:2])
        if 0 <= x <= NX and 0 <= y <= NY:
            return round(x, 2), round(y, 2)
    return None


def main():
    qui = os.path.dirname(os.path.abspath(__file__))
    progetto = os.path.dirname(qui)
    cartella = sys.argv[1] if len(sys.argv) > 1 else os.path.join(progetto, '..', 'Atlante-Lessinia', 'app', 'data')
    cartella = os.path.abspath(cartella)
    print('dati:', cartella)
    print('griglia: %d x %d celle da %d m (%.1f x %.1f km)' % (NX, NY, CELLA_M, LARG_M / 1000, ALT_M / 1000))

    out = {
        'meta': {
            'bbox': [round(W, 5), round(S, 5), round(E, 5), round(N, 5)], 'cella_m': CELLA_M, 'nx': NX, 'ny': NY,
            # metri a terra per millimetro del foglio di riferimento: gli spessori del
            # compositore (in mm) si convertono in celle con mm_m / cella_m
            'mm_m': round(REF_LARG_M / REF_FOGLIO_MM, 3),
            'attribuzioni': '© OpenStreetMap contributors (ODbL) · Curve di livello da TINITALY 1.1, INGV (CC BY 4.0)'
        }
    }
    per_classe, per_osm = coperture(cartella)
    out['classi'] = griglia(per_classe)
    out['aree'] = aree_vettoriali(per_osm)

    # strade (rango 1: principali, come nel compositore; 2 terziaria e 3 locale
    # o non classificata insieme sono le «strade locali» del compositore)
    rango = {'motorway': 1, 'trunk': 1, 'primary': 1, 'secondary': 1, 'tertiary': 2, 'unclassified': 3, 'road': 3}
    strade = []
    for f in carica(cartella, 'osm_viabilita.geojson')['features']:
        r = rango.get(f['properties'].get('tipo'))
        if not r:
            continue
        for l in linee(f['geometry']):
            for seg in ritaglia(l, 0.12):
                strade.append({'r': r, 'p': seg})
    out['strade'] = strade

    # sentieri, acqua, boschi al 1954 e confini non fanno parte della tavola

    iso = []
    for f in carica(cartella, 'dem_curve_livello_50m.geojson')['features']:
        q = f['properties'].get('quota')
        for l in linee(f['geometry']):
            for seg in ritaglia(l, 0.25):
                iso.append({'q': q, 'm': 1 if f['properties'].get('direttrice') else 0, 'p': seg})
    out['isoipse'] = iso

    malghe = []
    for f in carica(cartella, 'osm_malghe.geojson')['features']:
        p = punto(f['geometry'])
        if p and f['properties'].get('tipo_oggetto') == 'edificio':
            malghe.append({'x': p[0], 'y': p[1], 'nome': f['properties'].get('nome'), 'quota': f['properties'].get('quota_m')})
    out['malghe'] = malghe

    # luoghi: town e village sono i «centri abitati» della tavola; gli hamlet
    # restano nei dati (danno il nome ai luoghi degli eventi) ma non si disegnano.
    # Un nome compare una volta sola (OSM ha due punti «Avio»): vince il rango più alto.
    pref = {'town': 0, 'village': 1, 'hamlet': 2}
    per_nome = {}
    for f in carica(cartella, 'osm_toponimi_punti.geojson')['features']:
        q = f['properties']
        if q.get('place') not in pref:
            continue
        p = punto(f['geometry'])
        if p and q.get('name'):
            l = {'x': p[0], 'y': p[1], 'nome': q['name'], 'tipo': q['place']}
            v = per_nome.get(q['name'])
            if v is None or pref[l['tipo']] < pref[v['tipo']]:
                per_nome[q['name']] = l
    out['luoghi'] = list(per_nome.values())

    dest = os.path.join(progetto, 'data', 'lessinia.js')
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, 'w', encoding='utf-8') as f:
        f.write('/* Generato da tools/prepara_dati.py — non modificare a mano. */\n')
        f.write('window.DN = window.DN || {};\nDN.datiLessinia = ')
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    conta = {k: len(v) for k, v in out.items() if isinstance(v, list)}
    conta.update({'aree.' + k: len(v) for k, v in out['aree'].items()})
    print('scritto', dest, '(%d KB)' % (os.path.getsize(dest) // 1024), conta)
    from collections import Counter
    print('classi:', sorted(Counter(out['classi']).items()))


if __name__ == '__main__':
    main()
