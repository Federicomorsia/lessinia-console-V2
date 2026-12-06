"""
Esporta le due sale dell'allestimento come nuvole di punti per stanza.html.

Si esegue dentro Blender (Text Editor › Run Script, oppure via MCP) con
render_artefatti.blend aperto. Il file .blend non viene modificato.

Uscita (cartella stanza/ accanto a stanza.html):
  stanza.json        indice: le sale, i loro oggetti attivi, camere, schermi del ledwall.
  <sala>.bin         la sala intera. N punti: posizioni Uint16 (x,y,z quantizzati nel
                     bounding box della sala), poi colori RGB Uint8, poi normali Int8
                     (0,0,0 = superficie sottile, visibile dai due lati). Coordinate Y-up.
  <sala>_pianta.bin  un punto ogni ~10, stesso formato e stesso bounding box: serve alla
                     pianta, dove si vedono tutte le sale insieme da lontano.

Scelte (6/12/2026):
  - due sale separate: la pagina carica e disegna solo quella in cui si è;
  - per ogni sala entrano le sue collezioni, il suo pavimento e le facce interne delle sue
    pareti; il ledwall passa da 6 a 4 pannelli (2–5), gli schermi non diventano punti;
  - colore e luce vengono da Cycles con un bake "selected to active": ogni punto è un
    triangolino di 2 mm appoggiato alla superficie; un raggio corto torna sulla superficie
    vera e ne legge il materiale (immagini, procedurali, trasparenze) già illuminato
    (luce diretta, rimbalzi, ombre). Un secondo bake legge l'emissione (schermi, LED);
  - densità: attorno al fuoco della sala (ledwall, tavolo della negoziazione) i punti
    sono più fitti; grafiche e schermi più fitti dell'architettura;
  - oggetti attivi: per ogni gruppo (rack, stendardi, tavolo…) le scatole degli oggetti
    per il puntatore e la camera di Blender che lo inquadra, se c'è.
  Alla fine gli oggetti temporanei si cancellano e tutto torna come prima.

Variabili d'ambiente: STANZA_OUT (cartella), STANZA_SALE (es. "sala2" per esportarne una
sola: le altre restano come sono nell'indice), STANZA_BAKE=0 (colori senza luce, veloce).
"""
import bpy, bmesh, json, math, os, random
import numpy as np
from mathutils import Vector

USCITA = os.environ.get('STANZA_OUT') or os.path.join(
    os.path.expanduser('~/Documents/Web/lessinia-console-V2'), 'stanza')
BAKE = os.environ.get('STANZA_BAKE', '1') != '0'
BAKE_CAMPIONI = 32
PESO_ARCHITETTURA = 0.5     # pareti e pavimenti: meno densi degli oggetti
PESO_GRAFICA = 3.0          # fogli, teli, display: più fitti, si leggono meglio
GRAFICHE = ('Foglio', 'Tessuto', 'Display')
LATO_MAX = 0.4              # i triangoli più grandi si suddividono (m)
QUOTA_PIANTA = 0.1          # frazione di punti nella versione per la pianta
EMISSIONE_K = 0.45          # emissione → colore (gli schermi hanno forza 2,5: tornano all'immagine)
TAGLIO_X = 3.42             # mezza larghezza del ledwall a 4 pannelli
SCHERMI = ['Ledwall_v3_2_Schermo', 'Ledwall_v3_3_Schermo', 'Ledwall_v3_4_Schermo', 'Ledwall_v3_5_Schermo']
SCARTA = {'Ledwall_v3_Ponte_1_2', 'Ledwall_v3_Ponte_5_6', 'Ledwall_v3_Alimentazione'}
# durante il bake: i pannelli 1 e 6 e i cavi esterni spariscono; cabinet e cornici
# si sostituiscono con copie tagliate a 4 pannelli (niente ombre dei pannelli tolti)
VIA_DAL_BAKE = ['Ledwall_v3_1_Schermo', 'Ledwall_v3_6_Schermo'] + sorted(SCARTA)
DA_TAGLIARE = ['Ledwall_v3_Cabinet', 'Ledwall_v3_Cornici']
ATTI = ['Atto I', 'Atto II', 'Atto III', 'Atto IV']

STANZE = [
    dict(id='sala1', titolo='Sala 1', punti=2500000,
         collezioni=['Sala 1'],
         pareti=['Parete S1 Nord', 'Parete S1 Est', 'Parete S1 Ovest', 'Parete Divisoria S1 S2'],
         pavimenti=['S1_Pavimento'],
         interno=(0.0, 10.0, 2.0), centro=(0.0, 9.0, 1.6), camera='01_S1_Generale',
         fuoco=((-3.45, 3.45), (0.1, 0.45), (1.1, 4.2)), fuoco_k=5, fuoco_r=1.4,
         oggetti=[
             dict(id='rack', titolo='Rack e monitor', collezioni=['Schermi (Sala 1)'], camera='03_S1_Monitor'),
             dict(id='fototrappola', titolo='Fototrappola', collezioni=['Fototrappola (Sala 1)'], camera='04_D_Fototrappola'),
             dict(id='stendardo-1', titolo='Stendardo 1', prefisso='Stendardo_1_'),
             dict(id='stendardo-2', titolo='Stendardo 2', prefisso='Stendardo_2_', camera='07_S1_Stendardo'),
             dict(id='stendardo-3', titolo='Stendardo 3', prefisso='Stendardo_3_'),
             dict(id='stendardo-4', titolo='Stendardo 4', prefisso='Stendardo_4_'),
             dict(id='tavolo', titolo='Tavolo e dossier', collezioni=['Tavoli (Sala 1)', 'Dossier (Sala 1)'], camera='02_S1_Tavolo'),
         ]),
    dict(id='sala2', titolo='Sala 2 · negoziazione', punti=1500000,
         collezioni=['Sala 2'],
         pareti=['Parete S2 Est', 'Parete S2 Ovest', 'Parete S2 Sud', 'Parete Divisoria S1 S2'],
         pavimenti=['Moquette_Sala_2'],
         interno=(0.0, -5.0, 2.0), centro=(0.0, -4.9, 1.6), camera='08_S2_Generale',
         fuoco=((-4.6, -1.5), (-5.6, -3.9), (0.0, 1.2)), fuoco_k=5, fuoco_r=1.4,
         oggetti=[
             dict(id='tavolo', titolo='Tavolo della negoziazione', collezioni=['Tavolo negoziazione (Sala 2)', 'Lampade (Sala 2)'], camera='09_S2_Tavolo'),
             dict(id='prototipo', titolo='Prototipo', collezioni=['Prototipo (Sala 2)'], camera='10_D_Prototipo'),
             dict(id='teli', titolo='Teli', collezioni=['Teli (Sala 2)'], camera='11_D_Telo'),
             dict(id='stampante', titolo='Stampante', collezioni=['Stampante uscita (Sala 2)'], camera='12_D_Stampante'),
             dict(id='schermo', titolo='Schermo sospeso', collezioni=['Schermi sospesi (Sala 2)'], camera='14_S2_Monitor'),
             dict(id='proiezione', titolo='Proiezione', collezioni=['Proiezione (Sala 2)']),
         ]),
]
# fili verso il soffitto: non contano per il puntatore (la scatola arriverebbe a 10 m)
NON_PUNTABILI = ('Filo_Soffitto', 'Minuteria')


def in_coll(nome):
    c = bpy.data.collections.get(nome)
    return set(o.name for o in c.all_objects) if c else set()


def lin2srgb(x):
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 0), 1 / 2.4) - 0.055)


def colore_materiale(m):
    """Solo senza bake: Base Color del Principled (o grigio)."""
    if m is None or not m.use_nodes:
        return [0.6, 0.6, 0.6]
    p = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if p is None or p.inputs['Base Color'].is_linked:
        return [0.6, 0.6, 0.6]
    return list(p.inputs['Base Color'].default_value[:3])


def dist_box(p, box):
    (x0, x1), (y0, y1), (z0, z1) = box
    dx = max(x0 - p.x, 0, p.x - x1); dy = max(y0 - p.y, 0, p.y - y1); dz = max(z0 - p.z, 0, p.z - z1)
    return math.sqrt(dx * dx + dy * dy + dz * dz)


def suddividi(a, b, c, out):
    """Spezza il triangolo sul lato più lungo finché tutti i lati sono sotto LATO_MAX."""
    la, lb, lc = (b - c).length, (c - a).length, (a - b).length
    m = max(la, lb, lc)
    if m <= LATO_MAX:
        out.append((a, b, c)); return
    if m == la:
        d = (b + c) / 2; suddividi(a, b, d, out); suddividi(a, d, c, out)
    elif m == lb:
        d = (c + a) / 2; suddividi(b, c, d, out); suddividi(b, d, a, out)
    else:
        d = (a + b) / 2; suddividi(c, a, d, out); suddividi(c, d, b, out)


def renderizzabile(o):
    """Conta quello che si vede nel render, non nella vista 3D: un oggetto nascosto con
    l'occhio (come la parete nord della Sala 1) nel render c'è."""
    vl = bpy.context.view_layer
    return (o.name in vl.objects and not o.hide_render
            and all(not c.hide_render for c in o.users_collection))


def sorgenti(st):
    """Gli oggetti della sala: (oggetti, insieme dell'architettura)."""
    si = set()
    for c in st['collezioni']:
        si |= in_coll(c)
    arch = set(st['pavimenti'])
    for c in st['pareti']:
        arch |= in_coll(c)
    si |= arch
    scarta = set(SCARTA) | set(o.name for o in bpy.data.objects if o.name.startswith('Ledwall_v3_') and o.name.endswith('_Schermo'))
    ok = []
    for o in bpy.data.objects:
        if o.name not in si or o.name in scarta or o.type not in ('MESH', 'CURVE', 'FONT'):
            continue
        if not renderizzabile(o):
            continue
        ok.append(o)
    return ok, arch


def raccogli(st, objs, arch):
    dg = bpy.context.evaluated_depsgraph_get()
    interno = Vector(st['interno'])
    tris = []   # (a, b, c, peso, colore, normale, taglia)
    for o in objs:
        oe = o.evaluated_get(dg)
        try:
            me = oe.to_mesh()
        except Exception:
            continue
        if me is None:
            continue
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces[:])
        # superficie aperta (fogli, teli, cavi piatti): visibile dai due lati
        sottile = o.name not in arch and any(e.is_boundary for e in bm.edges)
        mw = o.matrix_world
        nw = mw.to_3x3().inverted_safe().transposed()
        cols = [colore_materiale(s.material) for s in o.material_slots] or [[0.6, 0.6, 0.6]]
        e_arch = o.name in arch
        peso = PESO_ARCHITETTURA if e_arch else (PESO_GRAFICA if any(k in o.name for k in GRAFICHE) else 1.0)
        taglia = o.name.startswith('Ledwall_v3_')
        for f in bm.faces:
            a, b, c = (mw @ v.co for v in f.verts)
            if taglia and min(abs(a.x), abs(b.x), abs(c.x)) > TAGLIO_X:
                continue
            if ((b - a).cross(c - a)).length <= 0:
                continue
            n = (nw @ f.normal).normalized()
            if e_arch and n.dot(interno - (a + b + c) / 3) <= 0:   # faccia esterna o sotto il pavimento
                continue
            col = cols[f.material_index] if f.material_index < len(cols) else cols[0]
            pezzi = []
            suddividi(a, b, c, pezzi)
            for (p, q, r) in pezzi:
                ar = ((q - p).cross(r - p)).length / 2
                d = dist_box((p + q + r) / 3, st['fuoco'])
                w = peso * (1 + st['fuoco_k'] * math.exp(-(d * d) / (st['fuoco_r'] ** 2)))
                tris.append((p, q, r, ar * w, col, n, taglia, sottile))
        bm.free(); oe.to_mesh_clear()
    return tris


def campiona(tris, punti_max):
    tot = sum(t[3] for t in tris)
    dens = punti_max / tot
    P, N, C, S = [], [], [], []
    for a, b, c, w, col, n, taglia, sottile in tris:
        q = w * dens
        k = int(q) + (1 if random.random() < q - int(q) else 0)
        for _ in range(k):
            r1, r2 = random.random(), random.random()
            if r1 + r2 > 1:
                r1, r2 = 1 - r1, 1 - r2
            p = a + (b - a) * r1 + (c - a) * r2
            if taglia and abs(p.x) > TAGLIO_X:
                continue
            P.append((p.x, p.y, p.z)); N.append((n.x, n.y, n.z)); C.append(col); S.append(sottile)
    return (np.array(P, np.float32), np.array(N, np.float32),
            np.clip(np.array(C, np.float32), 0, 1), np.array(S, bool))


def cuoci(P, N, objs):
    """Colore e luce di Cycles sui punti. Ritorna (luce diffusa, emissione), lineari."""
    n = len(P)
    up = np.where(np.abs(N[:, 2:3]) > 0.9, np.array([[1, 0, 0]], np.float32), np.array([[0, 0, 1]], np.float32))
    t1 = np.cross(N, up); t1 /= np.linalg.norm(t1, axis=1, keepdims=True) + 1e-9
    t2 = np.cross(N, t1)
    o = P + N * 0.004
    s = 0.001
    V = np.empty((n, 3, 3), np.float32)       # avvolto così la normale del triangolino è N
    V[:, 0] = o + t1 * s
    V[:, 1] = o - t1 * (s * 0.5) + t2 * (s * 0.866)
    V[:, 2] = o - t1 * (s * 0.5) - t2 * (s * 0.866)
    me = bpy.data.meshes.new('TMP_stanza_bake')
    me.vertices.add(n * 3)
    me.vertices.foreach_set('co', V.reshape(-1))
    me.loops.add(n * 3)
    me.loops.foreach_set('vertex_index', np.arange(n * 3, dtype=np.int32))
    me.polygons.add(n)
    me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32))
    me.update(calc_edges=True)
    me.color_attributes.new('luce', 'FLOAT_COLOR', 'POINT')
    me.color_attributes.new('emiss', 'FLOAT_COLOR', 'POINT')
    mat = bpy.data.materials.new('TMP_stanza_bake')
    mat.use_nodes = True
    me.materials.append(mat)
    ob = bpy.data.objects.new('TMP_stanza_bake', me)
    sc = bpy.context.scene
    sc.collection.objects.link(ob)
    for attr in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter', 'visible_shadow'):
        setattr(ob, attr, False)

    # il bake "selected to active" lancia i raggi contro ogni oggetto sorgente separatamente:
    # con centinaia di oggetti (i fogli dei dossier) diventa lentissimo. Si uniscono quindi le
    # sorgenti della sala in una sola mesh temporanea (in coordinate mondo, materiali e UV
    # conservati) e, per il tempo del bake, gli originali si nascondono: luce e ombre le fa la copia.
    nascosti, copie = [], []
    for nome in VIA_DAL_BAKE:
        x = bpy.data.objects.get(nome)
        if x and not x.hide_render:
            x.hide_render = True; nascosti.append(x)
    dg = bpy.context.evaluated_depsgraph_get()
    # gli oggetti con light linking (i teli ricevono solo il loro proiettore) restano originali:
    # una copia non sarebbe nella collezione ricevente e perderebbe la proiezione
    linkati = set()
    for l in bpy.data.objects:
        if l.type == 'LIGHT':
            for c in (l.light_linking.receiver_collection, l.light_linking.blocker_collection):
                if c:
                    linkati |= set(o.name for o in c.all_objects)
    originali = [x for x in objs if x.name in linkati and x.type == 'MESH']
    pezzi = []
    for x in objs:
        if x in originali:
            continue
        mc = bpy.data.meshes.new_from_object(x.evaluated_get(dg))
        for i, sl in enumerate(x.material_slots):
            if i < len(mc.materials):
                mc.materials[i] = sl.material
        mc.transform(x.matrix_world)
        if x.name in DA_TAGLIARE:     # ledwall a 4 pannelli anche per la luce
            bm = bmesh.new(); bm.from_mesh(mc)
            for segno in (1, -1):
                bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                                       plane_co=Vector((segno * TAGLIO_X, 0, 0)), plane_no=Vector((segno, 0, 0)), clear_outer=True)
            bm.to_mesh(mc); bm.free()
        # tutte le parti con la stessa mappa UV (i materiali leggono "UVMap"): se la prima parte
        # dell'unione non l'avesse, l'unione perderebbe le UV delle altre (teli, stendardi, schermi)
        if not mc.uv_layers:
            mc.uv_layers.new(name='UVMap')
        elif 'UVMap' not in mc.uv_layers:
            mc.uv_layers.active.name = 'UVMap'
        oc = bpy.data.objects.new('TMP_unito_' + x.name, mc)
        sc.collection.objects.link(oc)
        pezzi.append(oc)
    for x in objs:
        if x not in originali and not x.hide_render:
            x.hide_render = True; nascosti.append(x)
    try:
        with bpy.context.temp_override(active_object=pezzi[0], object=pezzi[0],
                                       selected_objects=pezzi, selected_editable_objects=pezzi):
            bpy.ops.object.join()
    except Exception:
        for x in nascosti:
            x.hide_render = False
        for oc in pezzi:
            if oc.name in bpy.data.objects:
                mc = oc.data; bpy.data.objects.remove(oc); bpy.data.meshes.remove(mc)
        bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); bpy.data.materials.remove(mat)
        raise
    unito = pezzi[0]
    copie.append(unito)
    sorgenti_mesh = [unito] + originali

    vl = bpy.context.view_layer
    prima_sel = [x for x in vl.objects if x.select_get()]
    prima_att = vl.objects.active
    bk = sc.render.bake
    prima = (sc.cycles.samples, bk.target, bk.use_selected_to_active, bk.use_cage, bk.cage_extrusion, bk.max_ray_distance)
    try:
        for x in prima_sel:
            x.select_set(False)
        for x in sorgenti_mesh:
            x.select_set(True)
        ob.select_set(True); vl.objects.active = ob
        bk.target = 'VERTEX_COLORS'
        bk.use_selected_to_active = True
        bk.use_cage = False
        bk.cage_extrusion = 0.01
        bk.max_ray_distance = 0.03
        out = np.empty(n * 3 * 4, np.float32)

        sc.cycles.samples = BAKE_CAMPIONI
        me.color_attributes.active_color = me.color_attributes['luce']
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT', 'COLOR'}, target='VERTEX_COLORS', use_selected_to_active=True)
        me.color_attributes['luce'].data.foreach_get('color', out)
        L = out.reshape(n, 3, 4)[:, :, :3].mean(axis=1).copy()

        sc.cycles.samples = 1
        me.color_attributes.active_color = me.color_attributes['emiss']
        bpy.ops.object.bake(type='EMIT', target='VERTEX_COLORS', use_selected_to_active=True)
        me.color_attributes['emiss'].data.foreach_get('color', out)
        E = out.reshape(n, 3, 4)[:, :, :3].mean(axis=1).copy()
    finally:
        sc.cycles.samples, bk.target, bk.use_selected_to_active, bk.use_cage, bk.cage_extrusion, bk.max_ray_distance = prima
        for x in vl.objects:
            if x.select_get():
                x.select_set(False)
        for x in prima_sel:
            x.select_set(True)
        vl.objects.active = prima_att
        bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); bpy.data.materials.remove(mat)
        for oc in copie:
            mc = oc.data; bpy.data.objects.remove(oc); bpy.data.meshes.remove(mc)
        for x in nascosti:
            x.hide_render = False
    return L, E


def scatola(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    lo = [min(p[i] for p in pts) for i in range(3)]; hi = [max(p[i] for p in pts) for i in range(3)]
    return lo, hi


def a_three(v):
    return [v[0], v[2], -v[1]]


def scatola_three(lo, hi):
    # Blender (x,y,z) → three (x, z, -y): la y si ribalta, min e max si scambiano
    return [[lo[0], lo[2], -hi[1]], [hi[0], hi[2], -lo[1]]]


def camera_info(nome):
    cam = bpy.data.objects.get(nome)
    if not cam:
        return None
    d = cam.matrix_world.to_3x3() @ Vector((0, 0, -1))
    p = cam.matrix_world.translation
    return {'nome': nome, 'posizione': a_three(p), 'direzione': a_three(d),
            'hfov': math.degrees(cam.data.angle)}


def oggetti_attivi(st):
    out = []
    for og in st['oggetti']:
        if 'prefisso' in og:
            objs = [o for o in bpy.data.objects if o.name.startswith(og['prefisso'])]
        else:
            objs = []
            for c in og['collezioni']:
                objs += [bpy.data.objects[n] for n in in_coll(c)]
        objs = [o for o in objs if o.type in ('MESH', 'CURVE', 'FONT') and renderizzabile(o)]
        punt = [o for o in objs if not any(k in o.name for k in NON_PUNTABILI)]
        if not punt:
            continue
        lo, hi = scatola(punt)
        out.append({'id': og['id'], 'titolo': og['titolo'],
                    'scatola': scatola_three(lo, hi),
                    'scatole': [scatola_three(*scatola([o])) for o in punt],
                    'camera': camera_info(og['camera']) if og.get('camera') else None})
    return out


def scrivi(nome, U, RGB, I8):
    with open(os.path.join(USCITA, nome), 'wb') as fh:
        fh.write(U.tobytes()); fh.write(RGB.tobytes()); fh.write(I8.tobytes())


def esporta_sala(st):
    random.seed(7)
    objs, arch = sorgenti(st)
    tris = raccogli(st, objs, arch)
    P, N, C, S = campiona(tris, st['punti'])
    if BAKE:
        L, E = cuoci(P, N, objs)
        lum = L @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        E = E * EMISSIONE_K
        em = E.max(axis=1) > 1e-3
        # punti senza luce né emissione: chiusi dentro altra geometria o su parti trasparenti
        vivi = (lum > 1e-5) | em
        print(st['id'], 'punti tolti (chiusi o trasparenti)', int((~vivi).sum()))
        P, N, S, L, E, lum, em = P[vivi], N[vivi], S[vivi], L[vivi], E[vivi], lum[vivi], em[vivi]
        esp = 0.8 / max(1e-4, float(np.percentile(lum[~em] if (~em).any() else lum, 97)))
        L = L * esp
        L = L / (1 + L * 0.25) * 1.25          # spalla morbida: le alte luci non bruciano
        lin = np.clip(L + E, 0, 1)
        print(st['id'], 'luce: mediana', round(float(np.median(lum)), 4), 'esposizione', round(esp, 2), 'emissivi', int(em.sum()))
    else:
        luce = np.array([0.35, -0.55, 0.75], np.float32); luce /= np.linalg.norm(luce)
        lin = C * (0.62 + 0.38 * np.abs(N @ luce))[:, None]
    RGB = np.clip(lin2srgb(lin) * 255 + 0.5, 0, 255).astype(np.uint8)
    n = len(P)

    # Z-up (Blender) → Y-up (three)
    Q = np.stack([P[:, 0], P[:, 2], -P[:, 1]], axis=1)
    NN = np.stack([N[:, 0], N[:, 2], -N[:, 1]], axis=1)
    NN[S] = 0                                   # superfici sottili: nessuna faccia nascosta
    # ordine casuale: la pianta prende i primi punti, il disegno da lontano un sottoinsieme uniforme
    perm = np.random.default_rng(7).permutation(n)
    Q, NN, RGB = Q[perm], NN[perm], RGB[perm]
    lo = Q.min(axis=0); hi = Q.max(axis=0)
    U = np.round((Q - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype('<u2')
    I8 = np.clip(np.round(NN * 127), -127, 127).astype(np.int8)
    os.makedirs(USCITA, exist_ok=True)
    scrivi(st['id'] + '.bin', U, RGB, I8)
    k = max(1, int(n * QUOTA_PIANTA))
    scrivi(st['id'] + '_pianta.bin', U[:k], RGB[:k], I8[:k])

    info = {'id': st['id'], 'titolo': st['titolo'], 'file': st['id'] + '.bin', 'pianta': st['id'] + '_pianta.bin',
            'punti': int(n), 'punti_pianta': int(k), 'luce': 'bake' if BAKE else 'finta',
            'min': [float(x) for x in lo], 'max': [float(x) for x in hi],
            'centro': a_three(st['centro']), 'camera': camera_info(st['camera']),
            'oggetti': oggetti_attivi(st), 'schermi': []}
    if st['id'] == 'sala1':
        for i, nome in enumerate(SCHERMI):
            o = bpy.data.objects[nome]
            vs = [o.matrix_world @ v.co for v in o.data.vertices]
            cx = sum(v.x for v in vs) / len(vs); cy = sum(v.y for v in vs) / len(vs); cz = sum(v.z for v in vs) / len(vs)
            w = max(v.x for v in vs) - min(v.x for v in vs)
            h = max(v.z for v in vs) - min(v.z for v in vs)
            info['schermi'].append({'nome': nome, 'titolo': ATTI[i], 'centro': [cx, cz, -cy], 'larghezza': w, 'altezza': h,
                                    'normale': [0, 0, -1]})   # il ledwall guarda la Sala 1 (+y Blender → -z three)
    print(st['id'], 'punti', n, 'pianta', k, 'triangoli', len(tris))
    return info


def esporta():
    r = bpy.context.scene.render
    aspetto = r.resolution_x / max(1, r.resolution_y)
    indice_path = os.path.join(USCITA, 'stanza.json')
    vecchie = {}
    if os.path.exists(indice_path):
        try:
            vecchie = {s['id']: s for s in json.load(open(indice_path)).get('stanze', [])}
        except Exception:
            vecchie = {}
    sole = [x for x in (os.environ.get('STANZA_SALE') or '').split(',') if x]
    stanze = []
    for st in STANZE:
        if sole and st['id'] not in sole and st['id'] in vecchie:
            stanze.append(vecchie[st['id']])
        else:
            stanze.append(esporta_sala(st))
    with open(indice_path, 'w') as fh:
        json.dump({'versione': 2, 'aspetto_render': aspetto, 'stanze': stanze}, fh, indent=1)
    vecchio = os.path.join(USCITA, 'stanza.bin')      # formato precedente, una sola sala
    if os.path.exists(vecchio):
        os.remove(vecchio)
    print('→', USCITA)


esporta()
