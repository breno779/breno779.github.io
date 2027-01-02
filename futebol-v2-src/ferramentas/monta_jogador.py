"""Monta o jogador a partir do corpo CC0 do MakeHuman e grava malha crua em /tmp (ver exporta_glb.mjs).

Uso: MAKEHUMAN=/caminho/makehuman/makehuman/data SAIDA=/tmp/jogador python3 ferramentas/monta_jogador.py
A roupa sai da geometria auxiliar "tights" do próprio MakeHuman, alisada e afastada do corpo.
"""
import json, os, sys
from collections import defaultdict
import numpy as np

MH = os.environ.get('MAKEHUMAN', '/home/user/makehumancommunity/makehuman/makehuman/data')
SAIDA = os.environ.get('SAIDA', '/tmp/jogador')
os.makedirs(SAIDA, exist_ok=True)

# ---------------------------------------------------------------- leitura
V, grupos, g = [], defaultdict(list), None
for l in open(f'{MH}/3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g = l.split()[1]
    elif l.startswith('f '): grupos[g].append([int(x.split('/')[0]) - 1 for x in l.split()[1:]])
V = np.array(V)

def alvo(nome, peso):
    for l in open(f'{MH}/targets/{nome}.target'):
        if l[0] == '#' or not l.strip(): continue
        i, x, y, z = l.split()
        V[int(i)] += peso * np.array([float(x), float(y), float(z)])

for raca in ('caucasian', 'african', 'asian'):
    alvo(f'macrodetails/{raca}-male-young', {'caucasian': .5, 'african': .35, 'asian': .15}[raca])
alvo('macrodetails/universal-male-young-averagemuscle-averageweight', .25)
alvo('macrodetails/universal-male-young-maxmuscle-averageweight', .35)
alvo('macrodetails/universal-male-young-averagemuscle-minweight', .40)

esq = json.load(open(f'{MH}/rigs/default.mhskel'))
pesos = json.load(open(f'{MH}/rigs/default_weights.mhw'))['weights']
junta = lambda n: V[esq['joints'][n]].mean(0)

# ---------------------------------------------------------------- esqueleto reduzido
OSSOS = [('quadril', None, 'spine05'), ('coluna', 'quadril', 'spine04'), ('peito', 'coluna', 'spine02'),
         ('pescoco', 'peito', 'neck01'), ('cabeca', 'pescoco', 'head')]
for s in 'LR':
    OSSOS += [(f'ombro{s}', 'peito', f'clavicle.{s}'), (f'braco{s}', f'ombro{s}', f'upperarm01.{s}'),
              (f'antebraco{s}', f'braco{s}', f'lowerarm01.{s}'), (f'mao{s}', f'antebraco{s}', f'wrist.{s}'),
              (f'coxa{s}', 'quadril', f'upperleg01.{s}'), (f'canela{s}', f'coxa{s}', f'lowerleg01.{s}'),
              (f'pe{s}', f'canela{s}', f'foot.{s}'), (f'dedos{s}', f'pe{s}', f'toe2-1.{s}')]
idx = {n: i for i, (n, _, _) in enumerate(OSSOS)}
pos = {n: junta(f'{m}____head') for n, _, m in OSSOS}

def reduz(b):
    s = b[-1] if b.endswith(('.L', '.R')) else ''
    n = b[:-2] if s else b
    for pre, r in (('pelvis', 'quadril'), ('root', 'quadril'), ('spine05', 'quadril'), ('spine04', 'coluna'), ('spine03', 'coluna'),
                   ('spine', 'peito'), ('breast', 'peito'), ('neck', 'pescoco'), ('clavicle', 'ombro'), ('shoulder', 'ombro'),
                   ('upperarm', 'braco'), ('lowerarm', 'antebraco'), ('wrist', 'mao'), ('finger', 'mao'), ('metacarpal', 'mao'),
                   ('upperleg', 'coxa'), ('lowerleg', 'canela'), ('foot', 'pe'), ('toe', 'dedos')):
        if n.startswith(pre): return r + (s if r not in ('quadril', 'coluna', 'peito', 'pescoco') else '')
    return 'cabeca'

W = np.zeros((len(V), len(OSSOS)))
for b, lst in pesos.items():
    j = idx[reduz(b)]
    for v, w in lst: W[v, j] += w
corpo = np.unique(np.concatenate([np.ravel(f) for f in grupos['body']]))
sem = np.where(W.sum(1) < 1e-4)[0]
for v in sem:                                    # auxiliares sem peso: copia do corpo mais próximo
    W[v] = W[corpo[np.argmin(((V[corpo] - V[v]) ** 2).sum(1))]]
W /= W.sum(1, keepdims=True)

# ---------------------------------------------------------------- utilidades
def normais(P, faces):
    N = np.zeros_like(P)
    for f in faces:
        n = np.cross(P[f[2]] - P[f[0]], P[f[3 % len(f)]] - P[f[1]])
        for i in f: N[i] += n
    L = np.linalg.norm(N, axis=1, keepdims=True); L[L == 0] = 1
    return N / L

def alisa(P, faces, n, k=.5):
    viz = defaultdict(set)
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]): viz[a].add(b); viz[b].add(a)
    cont = defaultdict(int)
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]): cont[tuple(sorted((a, b)))] += 1
    borda = {v for e, c in cont.items() if c == 1 for v in e}
    P = P.copy()
    for _ in range(n):
        Q = P.copy()
        for v, vs in viz.items():
            if v in borda: vs = [u for u in vs if u in borda]
            if vs: Q[v] = P[v] * (1 - k) + P[list(vs)].mean(0) * k
        P = Q
    return P

def t_osso(p, a, b):
    d = pos[b] - pos[a]
    return ((p - pos[a]) @ d) / (d @ d)

suave = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
lado = lambda p: 'L' if p[0] > 0 else 'R'
dom = W.argmax(1); nomes = [n for n, _, _ in OSSOS]
def regiao(f):
    c = W[f].mean(0); return nomes[int(c.argmax())]

Y_CINTURA = pos['quadril'][1] + .35
Y_BARRA = pos['coxaL'][1] - .25                    # barra da camisa
Y_GOLA = pos['pescoco'][1] + .25
T_MANGA, T_CALCAO, T_MEIAO = .78, .74, .14

tights = grupos['helper-tights']
def centro(f): return V[f].mean(0)

def eh_manga(f):
    r = regiao(f); return r[:-1] == 'braco' and t_osso(centro(f), r, 'antebraco' + r[-1]) < T_MANGA
def eh_camisa(f):
    r, c = regiao(f), centro(f)
    if eh_manga(f): return True
    if r in ('peito', 'coluna', 'pescoco', 'ombroL', 'ombroR', 'quadril', 'coxaL', 'coxaR'): return Y_BARRA < c[1] < Y_GOLA
    return False
def eh_calcao(f):
    r, c = regiao(f), centro(f)
    if r[:-1] == 'coxa': return t_osso(c, r, 'canela' + r[-1]) < T_CALCAO
    return r in ('quadril', 'coluna') and c[1] < Y_CINTURA
def eh_meiao(f):
    r = regiao(f); return r[:-1] in ('canela', 'pe') and centro(f)[1] > pos['pe' + r[-1]][1] - .05 and t_osso(centro(f), 'canela' + r[-1], 'pe' + r[-1]) > T_MEIAO
def eh_chuteira(f):
    r = regiao(f); return r[:-1] in ('pe', 'dedos', 'canela') and centro(f)[1] < pos['peL'][1] + .05

# ---------------------------------------------------------------- saída (vértice = posição+uv únicos)
saida = dict(p=[], n=[], uv=[], c=[], j=[], w=[], f=[], parte=[])
chave = {}
def emite(P, N, faces, uv_de, cor_de, parte):
    for f in faces:
        uvs = uv_de(f); q = []
        for i, uv in zip(f, uvs):
            k = (parte, i, round(uv[0], 4), round(uv[1], 4))
            if k not in chave:
                chave[k] = len(saida['p'])
                o = np.argsort(-W[i])[:4]; w = W[i][o]; w = w / w.sum()
                saida['p'].append(P[i]); saida['n'].append(N[i]); saida['uv'].append(uv); saida['c'].append(cor_de(i))
                saida['j'].append(o); saida['w'].append(w)
            q.append(chave[k])
        for k in range(1, len(q) - 1):
            if len({q[0], q[k], q[k + 1]}) == 3:
                saida['f'].append([q[0], q[k], q[k + 1]]); saida['parte'].append(parte)

# Atlas (0..1, v para baixo): ver src/partida/uniforme.js
def px(x, y): return (x / 1024, y / 1024)
branco = lambda i: (1, 1, 1)
fixo = lambda x, y: (lambda f: [px(x, y)] * len(f))

def ang(p, c): return np.arctan2(p[0] - c[0], p[2] - c[2])
def uv_cilindro(P, x0, larg, y0, alt, centro_de, v_de, giro=.25):
    def fn(f):
        us = [(ang(P[i], centro_de(P[i])) / (2 * np.pi) + giro) % 1 for i in f]
        if max(us) - min(us) > .5: us = [u + 1 if u < .5 else u for u in us]   # costura: passa de 1 e a textura repete
        return [px(x0 + larg * u, y0 + alt * np.clip(v_de(P[i]), .01, .99)) for u, i in zip(us, f)]
    return fn

# --- camisa
fc = [f for f in tights if eh_camisa(f)]
P = alisa(V, fc, 14)
N = normais(P, fc)
folga = np.zeros(len(V))
for i in np.unique(np.ravel(fc)):
    s = lado(P[i]); tb = t_osso(P[i], 'braco' + s, 'antebraco' + s); manga = W[i, idx['braco' + s]]
    tronco = .13 + .16 * suave(-P[i][1], -pos['peito'][1], -Y_BARRA)
    folga[i] = tronco * (1 - manga) + (.10 + .20 * suave(tb, .1, T_MANGA)) * manga
P = P + N * folga[:, None]
# barras retas
def reto(P, faces, cond, eixo_a, eixo_b, t):
    cont = defaultdict(int)
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]): cont[tuple(sorted((a, b)))] += 1
    for v in {v for e, c in cont.items() if c == 1 for v in e}:
        if cond(v):
            d = pos[eixo_b] - pos[eixo_a]; P[v] += d * (t - t_osso(P[v], eixo_a, eixo_b))
for s in 'LR':
    reto(P, fc, lambda v: W[v, idx['braco' + s]] > .5, 'braco' + s, 'antebraco' + s, T_MANGA)
cont = defaultdict(int)
for f in fc:
    for a, b in zip(f, f[1:] + f[:1]): cont[tuple(sorted((a, b)))] += 1
for v in {v for e, c in cont.items() if c == 1 for v in e}:
    if P[v][1] < Y_BARRA + .6 and W[v, idx['braco' + lado(P[v])]] < .5: P[v][1] = Y_BARRA
N = normais(P, fc)
eixo = lambda p: np.array([0, 0, (pos['peito'][2] + pos['quadril'][2]) / 2 + .2])
tor = [f for f in fc if not eh_manga(f)]; man = [f for f in fc if eh_manga(f)]
emite(P, N, tor, uv_cilindro(P, 0, 1024, 0, 512, eixo, lambda p: 1 - (p[1] - Y_BARRA) / (Y_GOLA - Y_BARRA)), branco, 'camisa')
for s, x0 in (('L', 0), ('R', 512)):
    def centro_b(p, s=s):
        return pos['braco' + s] + t_osso(p, 'braco' + s, 'antebraco' + s) * (pos['antebraco' + s] - pos['braco' + s])
    def uvm(f, s=s, x0=x0):
        # v ao longo do braço; u pela frente/trás
        return [px(x0 + 256 + 220 * np.clip((P[i][2] - centro_b(P[i])[2]) / .9, -1, 1),
                   512 + 128 * np.clip(t_osso(P[i], 'braco' + s, 'antebraco' + s) / T_MANGA, .02, .98)) for i in f]
    emite(P, N, [f for f in man if centro(f)[0] * (1 if s == 'L' else -1) > 0], uvm, branco, 'camisa')

# --- calção
fs = [f for f in tights if eh_calcao(f)]
P = alisa(V, fs, 10); N = normais(P, fs)
for i in np.unique(np.ravel(fs)):
    s = lado(P[i]); t = t_osso(P[i], 'coxa' + s, 'canela' + s)
    dentro = suave(-abs(P[i][0]), -.35, -.05)       # entre as pernas não abre tanto
    P[i] = P[i] + N[i] * (.07 + .34 * suave(t, .1, T_CALCAO) * (1 - .6 * dentro))
for s in 'LR': reto(P, fs, lambda v: P[v][1] < pos['coxaL'][1] - 1 and lado(P[v]) == s, 'coxa' + s, 'canela' + s, T_CALCAO)
N = normais(P, fs)
def uvs(f):
    return [px((256 if centro(f)[0] > 0 else 768) + 240 * np.clip((P[i][2] - pos['coxaL'][2]) / 1.5, -1, 1),
               640 + 128 * np.clip((Y_CINTURA - P[i][1]) / (Y_CINTURA - pos['coxaL'][1] + T_CALCAO * (pos['coxaL'][1] - pos['canelaL'][1])), .02, .98)) for i in f]
emite(P, N, fs, uvs, branco, 'calcao')

# --- meião
fm = [f for f in tights if eh_meiao(f)]
P = alisa(V, fm, 3); N = normais(P, fm)
for s in 'LR': reto(P, fm, lambda v: lado(P[v]) == s and t_osso(P[v], 'canela' + s, 'pe' + s) < .4, 'canela' + s, 'pe' + s, T_MEIAO)
P = P + N * .07; N = normais(P, fm)
emite(P, N, fm, lambda f: [px(512, 768 + 64 * np.clip((t_osso(P[i], 'canela' + lado(P[i]), 'pe' + lado(P[i])) - T_MEIAO) / (1 - T_MEIAO), .05, .95)) for i in f], branco, 'meiao')

# --- chuteira
fb = [f for f in tights if eh_chuteira(f)]
P = alisa(V, fb, 5); N = normais(P, fb)
sola = min(V[i][1] for i in np.unique(np.ravel(fb)))
P = P + N * .09
for i in np.unique(np.ravel(fb)):
    if P[i][1] < sola + .12: P[i][1] = sola - .10
N = normais(P, fb)
emite(P, N, fb, lambda f: [px(512, 832 + 64 * np.clip(1 - (P[i][1] - sola) / 1.1, .05, .95)) for i in f], branco, 'chuteira')
CHAO = min(P[i][1] for i in np.unique(np.ravel(fb)))

# --- pele: só o que aparece
def pele_visivel(f):
    r, c = regiao(f), centro(f); s = r[-1]
    if r == 'cabeca' or r[:-1] in ('mao', 'antebraco'): return True
    if r == 'pescoco' or (r in ('peito', 'ombroL', 'ombroR') and c[1] > Y_GOLA - .55 and abs(c[0]) < 1.1): return True
    if r[:-1] == 'braco': return t_osso(c, r, 'antebraco' + s) > T_MANGA - .3
    if r[:-1] == 'coxa': return t_osso(c, r, 'canela' + s) > T_CALCAO - .3
    if r[:-1] == 'canela': return t_osso(c, r, 'pe' + s) < T_MEIAO + .1
    return False
fp = [f for f in grupos['body'] if pele_visivel(f)]
N = normais(V, grupos['body'])
olho = {s: V[np.unique(np.ravel(grupos[f'helper-{s.lower()}-eye']))] for s in 'LR'}
oc = {s: o.mean(0) for s, o in olho.items()}
boca = V[np.unique(np.ravel(grupos['helper-upper-teeth']))].mean(0)
def cor_pele(i):
    p = V[i]; c = np.ones(3)
    if W[i, idx['cabeca']] < .5: return tuple(c)
    o = oc['L' if p[0] > 0 else 'R']; d = p - o
    sobr = np.exp(-((d[1] - .24 + .25 * (abs(p[0]) - abs(o[0]) - .05) ** 2) / .055) ** 2) * (abs(abs(p[0]) - abs(o[0])) < .24) * (d[2] > -.1)
    c = c * (1 - .72 * sobr)
    lab = np.exp(-((p[1] - boca[1] + .05) / .085) ** 2 - (p[0] / .24) ** 2) * (p[2] > boca[2])
    c = c * (1 - lab * np.array([.16, .38, .36]))
    if p[1] < boca[1] + .2 and p[2] > boca[2] - 1.1:            # barba por fazer
        b = suave(-(p[1]), -(boca[1] + .2), -(boca[1] - .1)) * (1 - lab); c = c * (1 - .22 * b)
    return tuple(np.clip(c, 0, 1))
emite(V, N, fp, fixo(256, 928), cor_pele, 'pele')

# --- cabelo: couro cabeludo afastado, linha do cabelo na testa e acima das orelhas
cab = [f for f in grupos['body'] if regiao(f) == 'cabeca']
topo = max(V[i][1] for f in cab for i in f); frente = max(V[i][2] for f in cab for i in f); tras = min(V[i][2] for f in cab for i in f)
olhoY = oc['L'][1]
def eh_cabelo(f):
    c = centro(f); z = (c[2] - tras) / (frente - tras)
    limite = olhoY + .78 if z > .74 else olhoY + .30 + .48 * suave(z, .5, .74) if z > .45 else olhoY - .45 + .75 * suave(z, .25, .45)
    fora = (N[f].mean(0) @ (c - np.array([0, olhoY + .2, (tras + frente) / 2]))) > 0
    return c[1] > limite and fora and abs(c[0]) < .86
fh = [f for f in cab if eh_cabelo(f)]
P = alisa(V, fh, 4); Nh = normais(P, fh)
cont = defaultdict(int)
for f in fh:
    for a, b in zip(f, f[1:] + f[:1]): cont[tuple(sorted((a, b)))] += 1
borda = {v for e, c in cont.items() if c == 1 for v in e}
for i in np.unique(np.ravel(fh)): P[i] = P[i] + Nh[i] * (.015 if i in borda else .11)
Nh = normais(P, fh)
emite(P, Nh, fh, lambda f: [px(64 + 900 * ((P[i][0] + 1) / 2), 965 + 50 * np.clip((topo - P[i][1]) / 2, 0, 1)) for i in f], branco, 'cabelo')

# --- olhos
for s in 'LR':
    fe = grupos[f'helper-{s.lower()}-eye']; Ne = normais(V, fe); r = (olho[s][:, 0].max() - olho[s][:, 0].min()) / 2
    emite(V, Ne, fe, lambda f: [px(960 + 30 * np.clip((V[i][0] - oc[s][0]) / r, -1, 1) * (1 if V[i][2] > oc[s][2] else 1),
                                   928 - 30 * np.clip((V[i][1] - oc[s][1]) / r, -1, 1)) for i in f], branco, 'olho')

# ---------------------------------------------------------------- grava (metros, pés em y=0)
esc = .1
p = (np.array(saida['p']) - [0, CHAO, 0]) * esc
ossos = [dict(nome=n, pai=idx[pai] if pai else -1, pos=((pos[n] - [0, CHAO, 0]) * esc).round(5).tolist()) for n, pai, _ in OSSOS]
partes = sorted(set(saida['parte'])); F = np.array(saida['f'], np.uint32)
for nome, a, t in (('pos', p, np.float32), ('nor', saida['n'], np.float32), ('uv', saida['uv'], np.float32), ('cor', saida['c'], np.float32),
                   ('jun', saida['j'], np.uint16), ('pes', saida['w'], np.float32), ('ind', F, np.uint32)):
    np.ascontiguousarray(np.array(a), t).tofile(f'{SAIDA}/{nome}.bin')
json.dump(dict(ossos=ossos), open(f'{SAIDA}/info.json', 'w'))
print('altura', round(p[:, 1].max(), 3), 'vértices', len(p), 'triângulos', len(F), {k: saida['parte'].count(k) for k in partes})
