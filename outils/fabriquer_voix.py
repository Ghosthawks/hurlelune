#!/usr/bin/env python3
"""Enregistre toute la narration, puis range les pistes dans audio/.

  python3 outils/fabriquer_voix.py homme [lignes] [courtes] [noms] [compte]   enregistre ce qui manque
  python3 outils/fabriquer_voix.py homme ranger                               écrit audio/homme*.mp3 et leurs .json

Les deux voix n'existent pas : VoxCPM2 (Apache-2.0) les a inventées d'après une description écrite, puis ZONOS3-Mini (Apache-2.0)
les fait parler, par llama-server (llama.cpp), dont l'adresse est dans VOIX_SERVEUR. Le court modèle de chaque voix est dans outils/voix/.
Chaque prise est réécoutée par deux reconnaissances vocales (Parakeet, et Whisper en cas de doute) : on garde la mieux comprise.
Les textes courts et les prénoms sont enregistrés par petits groupes, puis séparés : dits tout seuls, ils sonnent faux.
Chaque prise est gardée en cache (CACHE) : seules les phrases nouvelles ou modifiées sont réenregistrées.
Un .mp3 contient toutes les pistes bout à bout ; le .json dit où commence chacune.
"""
import base64, difflib, hashlib, io, json, os, re, subprocess, sys, tempfile, time, unicodedata, urllib.request
import numpy as np, soundfile as sf
from fractions import Fraction
from scipy.signal import butter, resample_poly, sosfilt

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.dirname(ICI); SORTIE = os.path.join(RACINE, 'audio')
SERVEUR = os.environ.get('VOIX_SERVEUR', 'http://127.0.0.1:9931'); OREILLES = os.environ.get('OREILLES', '/home/claude/tts/asr'); SR = 44100; SRM = 32000
# grave : la bande tourne un peu moins vite, la voix descend et prend son temps. hauteur : ce qu'on attend, pour jeter une prise où la voix a changé.
VOIX = {'homme': dict(modele='homme.wav', grave=.975, hauteur=98), 'femme': dict(modele='femme.wav', grave=.925, hauteur=196)}
LECTURE = [('…', '...'), ('’', "'"), ('Pierre-de-lune', 'Pierre de lune')]
slug = lambda s: re.sub(r'[^a-z0-9]', '', ''.join(c for c in unicodedata.normalize('NFD', s.replace('œ', 'oe').replace('Œ', 'Oe').replace('<unk>', '')) if unicodedata.category(c) != 'Mn').lower())


def lire_texte(t):
    for a, b in LECTURE: t = t.replace(a, b)
    return t


# ---------- Le moteur, et les oreilles ----------
def moteur(qui):
    ref = base64.b64encode(open(f'{ICI}/voix/{VOIX[qui]["modele"]}', 'rb').read()).decode()
    def dire(texte, graine):
        q = urllib.request.Request(SERVEUR + '/tts', json.dumps({'input': texte, 'lang': 'fr', 'seed': graine, 'speaker_ref_b64': ref}).encode(), {'Content-Type': 'application/json'})
        x, sr = sf.read(io.BytesIO(urllib.request.urlopen(q, timeout=600).read())); assert sr == SR; return x
    return dire


class Oreilles:
    def __init__(s):
        import sherpa_onnx as o; s.o = o; s.p = o.OfflineRecognizer.from_transducer(encoder=f'{OREILLES}/p/encoder.int8.onnx', decoder=f'{OREILLES}/p/decoder.int8.onnx', joiner=f'{OREILLES}/p/joiner.int8.onnx', tokens=f'{OREILLES}/p/tokens.txt', num_threads=1, model_type='nemo_transducer'); s.w = None
    def whisper(s):
        if s.w is None: W = f'{OREILLES}/w/small-'; s.w = s.o.OfflineRecognizer.from_whisper(encoder=W + 'encoder.int8.onnx', decoder=W + 'decoder.int8.onnx', tokens=W + 'tokens.txt', language='fr', task='transcribe', num_threads=1)
        return s.w
    def lit(s, r, x):
        q = Fraction(16000, SR); y = np.concatenate([np.zeros(3200), resample_poly(x, q.numerator, q.denominator), np.zeros(6400)]).astype(np.float32); e = r.create_stream(); e.accept_waveform(16000, y); r.decode_stream(e); return e.result.text
    def note(s, textes, x, deux=False):
        n = lambda q: max(difflib.SequenceMatcher(None, slug(t), slug(q), autojunk=False).ratio() for t in textes); a = n(s.lit(s.p, x)); return max(a, .5 * a + .5 * n(s.lit(s.whisper(), x))) if deux else a


def hauteur(x):
    x = resample_poly(x, 160, 441); r = []
    for i in range(0, len(x) - 800, 480):
        w = x[i:i + 800] * np.hanning(800)
        if np.sqrt((w ** 2).mean()) < .01: continue
        f = np.fft.rfft(w, 2048); a = np.fft.irfft(np.abs(f) ** 2)[:400]; a /= a[0] + 1e-9; k = np.argmax(a[40:266]) + 40
        if a[k] > .45: r.append(16000 / k)
    return float(np.median(r)) if len(r) > 3 else 0


def calmes(x, mini=.07):
    """les silences, à l'intérieur de la prise : (début, fin), en échantillons"""
    h = int(.01 * SR); n = len(x) // h; e = np.array([np.sqrt(np.mean(x[i * h:(i + 1) * h] ** 2)) for i in range(n)]); s = e < max(.0035, e.max() * .028); r = []; i = 0
    while i < n:
        if not s[i]: i += 1; continue
        j = i
        while j < n and s[j]: j += 1
        if i > 0 and j < n and (j - i) * .01 >= mini: r.append((i * h, j * h))
        i = j
    return r


def partager(x, tailles):
    """coupe une prise en autant de morceaux que de textes : aux silences les plus longs, et là où on les attend"""
    c = calmes(x); n = len(tailles)
    if len(c) < n - 1: return None
    if n == 1: return [x]
    b = np.where(np.abs(x) > np.abs(x).max() * .03)[0]; a, z = b[0], b[-1]; total = sum(tailles); vise = a + (z - a) * np.cumsum(tailles)[:-1] / total
    M = [(1e9, None)] * len(c); M = [[(((s + e) / 2 - vise[0]) / SR) ** 2 * 1.6 - min(.9, (e - s) / SR) * 2.2, None] for s, e in c]; T = [M]
    for k in range(1, n - 1):
        N = []
        for j, (s, e) in enumerate(c): p = min(((T[-1][i][0], i) for i in range(j)), default=(1e9, None)); N.append([p[0] + (((s + e) / 2 - vise[k]) / SR) ** 2 * 1.6 - min(.9, (e - s) / SR) * 2.2, p[1]])
        T.append(N)
    j = min(range(len(c)), key=lambda i: T[-1][i][0]); l = []
    for k in range(n - 2, -1, -1): l.append(j); j = T[k][j][1]
    if None in l: return None
    l = l[::-1]; deb = [0] + [c[i][1] - int(.03 * SR) for i in l]; fin = [c[i][0] + int(.09 * SR) for i in l] + [len(x)]; return [x[d:f] for d, f in zip(deb, fin)]


# ---------- Les textes ----------
def lignes():
    js = "import('%s/js/lignes.js').then(m=>{const o={};for(const k of Object.keys(m.LIGNES))for(const[i,t]of m.variantes(k))o[i]=t;console.log(JSON.stringify(o))})" % RACINE
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)
def point(t): t = lire_texte(t); return t if t[-1] in '.!?' else t.rstrip(',:; ') + '...'
def prenoms():
    dit = dict(l.strip().split('=') for l in open(f'{ICI}/prononciations.txt') if '=' in l and not l.startswith('#')); r = {}
    for n in open(f'{ICI}/prenoms.txt').read().split(): r.setdefault(slug(n), (dit.get(n, n), n))
    return r
COMPTE = ['Dix !', 'Neuf !', 'Huit !', 'Sept !', 'Six !', 'Cinq !', 'Quatre !', 'Trois !', 'Deux !', 'Un !', 'Bonne année !']
COURT = 27   # en dessous, une phrase dite seule sonne faux


class Cache:
    def __init__(s, qui): s.d = os.path.join(os.environ.get('CACHE', '/home/claude/voix2/cache'), qui); os.makedirs(s.d, exist_ok=True)
    def f(s, t): return f'{s.d}/{hashlib.sha1(t.encode()).hexdigest()[:20]}'
    def a(s, t): return os.path.exists(s.f(t) + '.json')
    def note(s, t): return json.load(open(s.f(t) + '.json'))['n']
    def garder(s, t, x, n): sf.write(s.f(t) + '.flac', np.clip(x, -1, 1), SR, subtype='PCM_16'); json.dump({'t': t, 'n': round(float(n), 3)}, open(s.f(t) + '.json', 'w'), ensure_ascii=False)
    def lire(s, t): return sf.read(s.f(t) + '.flac')[0]


def enregistrer(qui, longues, groupes):
    dire, o, c, v = moteur(qui), Oreilles(), Cache(qui), VOIX[qui]; t0 = time.time(); secs = 0
    for k, t in enumerate(longues):
        if c.a(t): continue
        prises = []
        for g in range(7, 13):
            x = dire(t, g); d = len(x) / SR; secs += d; h = hauteur(x); n = o.note([t], x); prevu = len(t) / 14.5 + .4
            if n < .99: n = o.note([t], x, True)
            n -= .25 * (abs(np.log2((h or v['hauteur']) / v['hauteur'])) > .42) + .3 * (not .5 * prevu < d < 2.1 * prevu); prises.append((n, x)); m = max(p[0] for p in prises)
            if m >= .975 or len(prises) >= 3 and m >= .95 or len(prises) >= 5 and m >= .9: break
        n, x = max(prises, key=lambda p: p[0]); c.garder(t, x, n)
        if k % 20 == 0 or n < .9: print(f'{k}/{len(longues)} {n:.2f} prises {len(prises)} | {secs:.0f} s de voix en {time.time() - t0:.0f} s | {t[:60]}', flush=True)
    for titre, l, seuil in groupes:   # l : [(texte à dire, [textes acceptés])]
        for tour in range(6):
            reste = [q for q in l if not c.a(q[0]) or (tour < 5 and c.note(q[0]) < seuil)]
            if tour: reste = [q for q in reste if c.note(q[0]) < seuil] if all(c.a(q[0]) for q in reste) else reste
            if not reste: break
            n = [8, 6, 5, 4, 3, 3][tour]; rng = np.random.default_rng(tour); 
            if tour: reste = [reste[i] for i in rng.permutation(len(reste))]
            print(titre, 'tour', tour, ':', len(reste), 'à faire |', f'{secs:.0f} s de voix en {time.time() - t0:.0f} s', flush=True)
            for i in range(0, len(reste), n):
                lot = reste[i:i + n]; amorce = ['Écoutez bien.', 'Voici la suite.', 'Regardez bien.'][tour % 3]; x = dire(amorce + ' ' + ' '.join(q[0] for q in lot), 7 + tour * 10 + i % 5); secs += len(x) / SR
                m = partager(x, [len(amorce) + 3] + [len(q[0]) + 3 for q in lot])
                if not m: continue
                for q, y in zip(lot, m[1:]):
                    d = len(y) / SR; s = o.note(q[1], y) - .4 * (not .18 < d < 1.1 + len(q[0]) / 8)
                    if not c.a(q[0]) or s > c.note(q[0]): c.garder(q[0], y, s)
        faibles = [(c.note(q[0]), q[0]) for q in l if c.a(q[0]) and c.note(q[0]) < seuil]; print(titre, 'faibles :', len(faibles), sorted(faibles)[:40], 'absents :', [q[0] for q in l if not c.a(q[0])][:20], flush=True)


# ---------- Mise en forme ----------
def rogner(x, avant=.03, apres=.1, seuil=.012):
    h = int(.008 * SR); e = np.sqrt(np.convolve(x ** 2, np.ones(h) / h, 'same')); i = np.where(e > e.max() * seuil)[0]; a, b = max(0, i[0] - int(avant * SR)), min(len(x), i[-1] + int(apres * SR)); y = x[a:b].copy()
    n1, n2 = int(.008 * SR), min(int(.06 * SR), len(y) // 3); y[:n1] *= np.linspace(0, 1, n1); y[-n2:] *= np.linspace(1, 0, n2); return y
def filtre(x, f, genre, ordre=2): return sosfilt(butter(ordre, f, genre, fs=SR, output='sos'), x)
def niveau(x): y = filtre(x, 90, 'high'); h = int(.05 * SR); e = np.array([np.mean(y[i:i + h] ** 2) for i in range(0, max(1, len(y) - h), h // 2)]); return np.sqrt(e[e > e.max() * .02].mean())
def descendre(x, k): q = Fraction(round(1000 / k), 1000).limit_denominator(200); return resample_poly(x, q.numerator, q.denominator)   # plus lent, donc plus grave
def propre(x, v):
    x = filtre(descendre(rogner(x), v['grave']), 45, 'high'); x = x + .22 * filtre(x, 170, 'low')   # un peu plus de coffre
    x = x / niveau(x) * .13; return np.where(np.abs(x) > .8, np.sign(x) * (.8 + .18 * np.tanh((np.abs(x) - .8) / .18)), x)
def mp3(y, debit='56k'):
    with tempfile.TemporaryDirectory() as d:
        sf.write(d + '/a.wav', np.clip(y, -1, 1), SR, subtype='PCM_16'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', d + '/a.wav', '-codec:a', 'libmp3lame', '-b:a', debit, '-ar', str(SRM), '-ac', '1', '-write_xing', '0', '-id3v2_version', '0', d + '/a.mp3'], check=True); return open(d + '/a.mp3', 'rb').read()
def piste(c, v, t): y = propre(c.lire(t), v); return mp3(y), len(y)


def conte_de_fete():
    """Le début d'une clé dit à quelle fête elle appartient : ses phrases (an_, hw_…) et son conte (c16_…). Les badges (bd_) ont aussi leur petite piste."""
    js = "import('%s/js/contes.js').then(m=>console.log(JSON.stringify(m.CONTES.map(c=>c.fete||null))))" % RACINE
    l = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout); return {'an': 'an', 'hw': 'halloween', 'nl': 'noel', 'am': 'amour', 'bd': 'badges', **{f'c{i}': f for i, f in enumerate(l) if f}}
def ecrire(nom, clips):
    data, index = b'', {}
    for cle, (octets, n) in clips.items(): index[cle] = [len(data), len(octets), int(n * 1000 / SR)]; data += octets
    open(f'{SORTIE}/{nom}.mp3', 'wb').write(data); json.dump({'octets': len(data), 'clips': index}, open(f'{SORTIE}/{nom}.json', 'w'), separators=(',', ':')); print(nom, len(index), 'pistes', round(len(data) / 1e6, 2), 'Mo', flush=True)
def ecrire_noms(nom, clips):
    """Un fichier par initiale : le téléphone ne charge que celles des joueurs présents."""
    lots, index = {}, {}
    for cle, (octets, n) in clips.items(): d = lots.get(cle[0], b''); index[cle] = [len(d), len(octets), int(n * 1000 / SR)]; lots[cle[0]] = d + octets
    for l, d in lots.items(): open(f'{SORTIE}/{nom}-{l}.mp3', 'wb').write(d)
    json.dump({'octets': {l: len(d) for l, d in lots.items()}, 'clips': index}, open(f'{SORTIE}/{nom}.json', 'w'), separators=(',', ':')); print(nom, len(index), 'pistes', round(sum(map(len, lots.values())) / 1e6, 2), 'Mo', flush=True)
def lot(cle, fetes):
    if cle.startswith('b_') or cle == 'appele1': return '-bref'
    if cle.startswith('du_'): return '-duel'
    if cle.startswith('demo'): return '-demo'
    if cle.split('_')[0] in fetes: return '-' + fetes[cle.split('_')[0]]
    return '-plus' if re.match(r'c\d+_|g_|ga_|regles', cle) else '-mj' if cle.startswith('mj_') else ''


if __name__ == '__main__':
    qui = sys.argv[1]; quoi = sys.argv[2:] or ['lignes', 'courtes', 'noms', 'compte']; c = Cache(qui); L = {k: point(t) for k, t in lignes().items()}; L |= {f'joueur{n}': f'Joueur {n}.' for n in range(1, 26)}; P = prenoms()
    if 'ranger' not in quoi:
        uniques = list(dict.fromkeys(L.values())); g = []; longues = [t for t in uniques if len(t) >= COURT] if 'lignes' in quoi else []
        if 'courtes' in quoi: g.append(('courtes', [(t, [t]) for t in uniques if len(t) < COURT], .88))
        if 'compte' in quoi: g.append(('compte', [(t, [t, str(10 - k)] if k < 10 else [t]) for k, t in enumerate(COMPTE)], .8))
        if 'noms' in quoi: g.append(('prénoms', [(d + '.', [d, n]) for d, n in P.values()], .8))
        enregistrer(qui, longues, g); print('FINI', qui, quoi, flush=True)
    else:
        v = VOIX[qui]; fetes = conte_de_fete(); manque = [k for k, t in L.items() if not c.a(t)]; print('manquent :', len(manque), manque[:20]); faites = {}
        def une(t): faites.setdefault(t, None); faites[t] = faites[t] or piste(c, v, t); return faites[t]
        clips = {k: une(t) for k, t in L.items() if c.a(t)}
        for l in sorted({lot(k, fetes) for k in clips}): ecrire(qui + l, {k: x for k, x in clips.items() if lot(k, fetes) == l})
        ecrire_noms(qui + '-noms', {k: une(d + '.') for k, (d, _) in P.items() if c.a(d + '.')})
