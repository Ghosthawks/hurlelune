#!/usr/bin/env python3
"""Enregistre toute la narration avec une voix de synthèse française, puis range les pistes dans audio/.

Usage : python3 outils/fabriquer_voix.py conteur [lignes] [noms] [bref] [duel]
« bref » n'enregistre que les phrases courtes du narrateur (b_…), et « duel » celles du duel (du_…) : chacune a sa propre petite piste.
Les prénoms sont lus dans outils/prenoms.txt, et leur prononciation corrigée par outils/prononciations.txt.

Moteur : Supertonic 3 (code MIT, modèle OpenRAIL-M) via sherpa-onnx (pip install "sherpa-onnx<2" scipy),
dossier sherpa-onnx-supertonic-3-tts-int8-2026-05-11 indiqué par la variable SUPERTONIC.
Chaque phrase est enregistrée plusieurs fois et réécoutée par une reconnaissance vocale (variable PARAKEET, facultative) :
on garde la prise la mieux comprise.
Chaque narrateur produit : audio/<voix>.mp3 + .json (phrases) et audio/<voix>-noms-<initiale>.mp3 + .json (prénoms).
Un .mp3 contient toutes les pistes bout à bout ; le .json dit où commence chacune.
"""
import difflib, hashlib, json, multiprocessing as mp, os, pickle, re, subprocess, sys, tempfile, unicodedata
import numpy as np
from fractions import Fraction
from scipy.io import wavfile
from scipy.signal import butter, resample_poly, sosfilt

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.dirname(ICI)
MODELE = os.environ.get('SUPERTONIC', '/home/claude/tts/neuf/sherpa-onnx-supertonic-3-tts-int8-2026-05-11'); PARAKEET = os.environ.get('PARAKEET', '/home/claude/tts/asr/p')
SORTIE = os.path.join(RACINE, 'audio'); SR = 44100; STYLES = ['F1', 'F2', 'F3', 'F4', 'F5', 'M1', 'M2', 'M3', 'M4', 'M5']

VOIX = {'conteur': dict(style='M5', debit=.96, pas=12)}
# Ce que la voix doit lire à la place du texte affiché.
LECTURE = [('…', '...'), ('’', "'"), ('Pierre-de-lune', 'Pierre de lune')]

# Dite toute seule, une phrase très courte prend un accent étranger. On l'enregistre donc dans une vraie phrase,
# puis on coupe au silence : (ce qu'on dit avant, ce qu'on dit après).
def entourage(cle):
    if cle.startswith('nom-') or re.match(r'joueur\d', cle): return 'Le téléphone est pour... ', ''
    if cle.startswith('r_'): return 'Voici sa carte... ', ''
    if cle.startswith('t60x'): return 'Vous avez... ', ''
    if cle == 'parole': return 'Manon... ', ''
    if cle == 'et': return '', ' Nicolas.'
    if cle.startswith('b_defi_'): return 'Voici le jeu... ', ''
    if cle in ('b_charme_off', 'b_courrier_off', 'b_scrutin'): return 'Et maintenant... ', ''
    if cle in ('a_toi~1', 'passe1~0', 'passe1~1', 'vous_avez'): return '', ' deux minutes.' if cle == 'vous_avez' else ' Manon.'
    return '', ''


slug = lambda s: re.sub(r'[^a-z0-9]', '', ''.join(c for c in unicodedata.normalize('NFD', s.replace('œ', 'oe').replace('Œ', 'Oe')) if unicodedata.category(c) != 'Mn').lower())
filtre = lambda x, f, genre, ordre=2: sosfilt(butter(ordre, f, genre, fs=SR, output='sos'), x)


def lire_texte(t):
    for a, b in LECTURE: t = t.replace(a, b)
    return t


def moteur(v):
    import sherpa_onnx as s
    f = lambda n: f'{MODELE}/{n}'
    t = s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=s.OfflineTtsSupertonicModelConfig(
        duration_predictor=f('duration_predictor.int8.onnx'), text_encoder=f('text_encoder.int8.onnx'), vector_estimator=f('vector_estimator.int8.onnx'),
        vocoder=f('vocoder.int8.onnx'), tts_json=f('tts.json'), unicode_indexer=f('unicode_indexer.bin'), voice_style=f('voice.bin')), num_threads=1, provider='cpu')))
    def dire(texte):
        c = s.GenerationConfig(); c.sid = STYLES.index(v['style']); c.speed = v['debit']; c.num_steps = v['pas']; c.silence_scale = .2; c.extra = {'lang': 'fr'}
        r = t.generate(texte, c); return np.array(r.samples, dtype=np.float64)
    return dire


def oreille():
    if not os.path.isdir(PARAKEET): return None
    import sherpa_onnx as s
    r = s.OfflineRecognizer.from_transducer(encoder=PARAKEET + '/encoder.int8.onnx', decoder=PARAKEET + '/decoder.int8.onnx', joiner=PARAKEET + '/joiner.int8.onnx', tokens=PARAKEET + '/tokens.txt', num_threads=1, model_type='nemo_transducer')
    f = Fraction(16000, SR)
    def note(texte, x):
        y = np.concatenate([np.zeros(3200), resample_poly(x, f.numerator, f.denominator), np.zeros(4800)]).astype(np.float32)
        e = r.create_stream(); e.accept_waveform(16000, y); r.decode_stream(e); return difflib.SequenceMatcher(None, slug(texte), slug(e.result.text), autojunk=False).ratio()
    return note


def silences(x):
    h = int(.01 * SR); n = len(x) // h; e = np.array([np.sqrt(np.mean(x[i * h:(i + 1) * h] ** 2)) for i in range(n)]); s = e < max(.0035, e.max() * .02); r = []; i = 0
    while i < n:
        if not s[i]: i += 1; continue
        j = i
        while j < n and s[j]: j += 1
        if i > 0 and j < n: r.append((j - i, i * h, j * h))
        i = j
    return sorted(r, reverse=True)


def detacher(x, avant, apres):
    """Garde le morceau utile entre les silences les plus longs. None si la coupe n'est pas franche."""
    n = bool(avant) + bool(apres); t = sorted(silences(x)[:n], key=lambda k: k[1])
    if len(t) < n or any(k[0] < 9 for k in t): return None
    return x[t[0][2] - int(.03 * SR) if avant else 0: t[-1][1] + int(.09 * SR) if apres else len(x)]


def rogner(x, avant=.03, apres=.09, seuil=.01):
    h = int(.008 * SR); e = np.sqrt(np.convolve(x ** 2, np.ones(h) / h, 'same')); i = np.where(e > e.max() * seuil)[0]
    a, b = max(0, i[0] - int(avant * SR)), min(len(x), i[-1] + int(apres * SR)); y = x[a:b].copy()
    n1, n2 = int(.008 * SR), int(.05 * SR); y[:n1] *= np.linspace(0, 1, n1); y[-n2:] *= np.linspace(1, 0, n2); return y


def pauses(x, facteur=1.55, maxi=.42, mini=.13):
    """Un conteur prend son temps : les silences entre les phrases sont allongés."""
    h = int(.01 * SR); n = len(x) // h; e = np.array([np.sqrt(np.mean(x[i * h:(i + 1) * h] ** 2)) for i in range(n)]); calme = e < max(.0035, e.max() * .018); m = []; i = deb = 0
    while i < n:
        if not calme[i]: i += 1; continue
        j = i
        while j < n and calme[j]: j += 1
        d = (j - i) * h
        if i > 0 and j < n and d > mini * SR: c = (i + j) // 2 * h; m += [x[deb:c], np.zeros(int(min(maxi * SR, d * (facteur - 1))))]; deb = c
        i = j
    return np.concatenate(m + [x[deb:]])


def niveau(x):
    y = filtre(x, 90, 'high'); h = int(.05 * SR); e = np.array([np.mean(y[i:i + h] ** 2) for i in range(0, max(1, len(y) - h), h // 2)]); return np.sqrt(e[e > e.max() * .02].mean())


def propre(x):
    x = filtre(x, 60, 'high'); x = x / niveau(x) * .13; return np.where(np.abs(x) > .8, np.sign(x) * (.8 + .18 * np.tanh((np.abs(x) - .8) / .18)), x)


def mp3(y, debit='64k'):
    with tempfile.TemporaryDirectory() as d:
        wavfile.write(d + '/a.wav', SR, (np.clip(y, -1, 1) * 32767).astype(np.int16))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', d + '/a.wav', '-codec:a', 'libmp3lame', '-b:a', debit, '-ar', str(SR), '-ac', '1', '-write_xing', '0', '-id3v2_version', '0', d + '/a.mp3'], check=True)
        return open(d + '/a.mp3', 'rb').read()


def fichier(cache, t, v):
    lu, avant, apres = t; cle = [lu, v['style'], v['debit'], v['pas'], 'v3'] + ([avant, apres] if avant or apres else [])
    return f"{cache}/{hashlib.sha1(json.dumps(cle).encode()).hexdigest()[:20]}.pkl"


def ouvrier(args):
    """Enregistre une part des textes : une prise si elle est parfaitement comprise, sinon jusqu'à six."""
    qui, cache, textes = args; v = VOIX[qui]; dire = moteur(v); note = oreille()
    for k, t in enumerate(textes):
        f = fichier(cache, t, v); lu, avant, apres = t; entier = avant + lu + apres
        if os.path.exists(f): continue
        prises = []
        for essai in range(6):
            x = dire(entier); y = detacher(x, avant, apres) if avant or apres else x
            if y is None or len(y) < .12 * SR: continue
            prises.append((round(note(entier, x), 2) if note else 1, len(y), y))
            m = max(p[0] for p in prises)
            if m >= .99 or len(prises) >= 2 and m >= .97: break
        for autre in ['Regardez bien... ', 'Attention... ', 'Et voilà... ', 'Écoutez... ', 'Alors... '] if avant else []:   # le silence n'est pas toujours net : on essaie d'autres amorces
            if prises and max(p[0] for p in prises) >= .8: break
            for _ in range(3):
                x = dire(autre + lu + apres); y = detacher(x, autre, apres)
                if y is not None and len(y) >= .12 * SR: prises.append((round(note(autre + lu + apres, x), 2) if note else 1, len(y), y))
        if not prises: prises = [(0, 0, dire(lu))]; print('coupe impossible :', entier, flush=True)
        milieu = np.median([p[1] for p in prises]); prises.sort(key=lambda p: (-p[0], abs(p[1] - milieu))); y = rogner(prises[0][2])
        y = propre(y if avant or apres else pauses(y)); pickle.dump((mp3(y), len(y), prises[0][0]), open(f + '.tmp', 'wb')); os.replace(f + '.tmp', f)
        if k % 40 == 0: print(k, '/', len(textes), lu[:50], prises[0][0], flush=True)


def lignes():
    js = "import('%s/js/lignes.js').then(m=>{const o={};for(const k of Object.keys(m.LIGNES))for(const[i,t]of m.variantes(k))o[i]=t;console.log(JSON.stringify(o))})" % RACINE
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)


def conte_de_fete():
    """Le début d'une clé dit à quelle fête elle appartient : ses phrases (an_, hw_…) et son conte (c16_…). Les badges (bd_) ont aussi leur petite piste."""
    js = "import('%s/js/contes.js').then(m=>console.log(JSON.stringify(m.CONTES.map(c=>c.fete||null))))" % RACINE
    l = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout); return {'an': 'an', 'hw': 'halloween', 'nl': 'noel', 'am': 'amour', 'bd': 'badges', **{f'c{i}': f for i, f in enumerate(l) if f}}


def ecrire(nom, clips):
    data, index = b'', {}
    for cle, (octets, sec, _) in clips.items(): index[cle] = [len(data), len(octets), int(sec * 1000 / SR)]; data += octets
    open(f'{SORTIE}/{nom}.mp3', 'wb').write(data); json.dump({'octets': len(data), 'clips': index}, open(f'{SORTIE}/{nom}.json', 'w'), separators=(',', ':'))
    print(nom, len(index), 'pistes', round(len(data) / 1e6, 2), 'Mo', flush=True)


def ecrire_noms(nom, clips):
    """Un fichier par initiale : le téléphone ne charge que celles des joueurs présents."""
    lots, index = {}, {}
    for cle, (octets, sec, _) in clips.items():
        l = cle[0]; d = lots.get(l, b''); index[cle] = [len(d), len(octets), int(sec * 1000 / SR)]; lots[l] = d + octets
    for l, d in lots.items(): open(f'{SORTIE}/{nom}-{l}.mp3', 'wb').write(d)
    json.dump({'octets': {l: len(d) for l, d in lots.items()}, 'clips': index}, open(f'{SORTIE}/{nom}.json', 'w'), separators=(',', ':'))
    print(nom, len(index), 'pistes', round(sum(map(len, lots.values())) / 1e6, 2), 'Mo', flush=True)


def compter(v):
    """Le compte à rebours de minuit. Chaque chiffre est dit dans une phrase, puis détaché. Le montage est dans fabriquer_sons.py."""
    dire, note = moteur({**v, 'debit': .9}), oreille(); mots = ['Dix', 'Neuf', 'Huit', 'Sept', 'Six', 'Cinq', 'Quatre', 'Trois', 'Deux', 'Un']; r = {}
    for k, m in enumerate(mots):
        prises = []
        for amorce in ['Attention... ', 'Regardez bien... ', 'Et voilà... ', 'Écoutez... ', 'Alors... ', 'Il en reste... ', 'Voici sa carte... ', 'Le téléphone est pour... ']:
            for _ in range(5):
                x = dire(amorce + m + ' !'); y = detacher(x, amorce, '')
                if y is None: continue
                y = rogner(y, .01, .08); d = len(y) / SR; prises.append((round((note(amorce + m, x) if note else 1) - (.3 if not .2 < d < .8 else 0), 2), y))
            if prises and max(p[0] for p in prises) >= .97: break
        prises.sort(key=lambda p: -p[0]); r[f'n{10 - k}'] = propre(prises[0][1]); print(m, prises[0][0], round(len(prises[0][1]) / SR, 2), flush=True)
    voeux = [(note('Bonne année à tous', x) if note else 1, x) for x in (dire('Bonne année à tous !') for _ in range(5))]; r['voeu'] = propre(rogner(max(voeux, key=lambda p: p[0])[1]))
    d = os.path.join(os.environ.get('SOURCES', '/home/claude/sons'), 'voix'); os.makedirs(d, exist_ok=True); np.savez(d + '/compte.npz', **r)


if __name__ == '__main__':
    qui = sys.argv[1]; v = VOIX[qui]
    if 'compte' in sys.argv[2:]: compter(v); sys.exit()
    v = VOIX[qui]; quoi = [a for a in sys.argv[2:] if not a.startswith('-')] or ['lignes', 'noms']; os.makedirs(SORTIE, exist_ok=True)
    # Chaque piste est gardée en cache : seules les phrases nouvelles ou modifiées sont réenregistrées.
    cache = os.path.join(os.environ.get('CACHE', '/tmp/hurlelune-voix'), qui); os.makedirs(cache, exist_ok=True)
    textes = {'lignes': {}, 'noms': {}}
    COURT, DUEL = lambda cle: cle.startswith('b_') or cle == 'appele1', lambda cle: cle.startswith('du_')
    if {'lignes', 'bref', 'duel'} & set(quoi):
        for cle, t in lignes().items():
            if 'lignes' not in quoi and not ('bref' in quoi and COURT(cle)) and not ('duel' in quoi and DUEL(cle)): continue
            avant, apres = entourage(cle); fin = t.rstrip(',') + '...' if apres and not t.endswith('...') else t
            textes['lignes'][cle] = (lire_texte(fin + ('.' if fin[-1] not in '.!?:,' and not apres else '')), avant, apres)
        for n in range(1, 26) if 'lignes' in quoi else []: textes['lignes'][f'joueur{n}'] = (f'Joueur {n}.', *entourage(f'joueur{n}'))
    if 'noms' in quoi:
        dit = dict(l.strip().split('=') for l in open(f'{ICI}/prononciations.txt') if '=' in l and not l.startswith('#'))
        for n in open(f'{ICI}/prenoms.txt').read().split(): textes['noms'].setdefault(slug(n), (dit.get(n, n) + '.', *entourage('nom-')))
    reste = [t for t in dict.fromkeys([*textes['lignes'].values(), *textes['noms'].values()]) if not os.path.exists(fichier(cache, t, v))]
    print(len(reste), 'textes à enregistrer', flush=True)
    if reste:
        n = int(os.environ.get('OUVRIERS', os.cpu_count() or 1)); parts = [(qui, cache, reste[i::n]) for i in range(n)]
        with mp.get_context('spawn').Pool(n) as p: p.map(ouvrier, parts)
    clips = {k: {cle: pickle.load(open(fichier(cache, t, v), 'rb')) for cle, t in d.items()} for k, d in textes.items()}
    for k, d in clips.items():
        faibles = sorted((c[2], cle) for cle, c in d.items() if c[2] < .85)
        if faibles: print(k, 'à réécouter :', faibles[:40], flush=True)
    if 'bref' in quoi or 'lignes' in quoi: ecrire(qui + '-bref', {k: c for k, c in clips['lignes'].items() if COURT(k)})
    if 'duel' in quoi or 'lignes' in quoi: ecrire(qui + '-duel', {k: c for k, c in clips['lignes'].items() if DUEL(k)})
    if 'lignes' in quoi:   # l'essentiel d'abord ; les contes, les règles et les fiches se chargent pendant la partie
        fetes = conte_de_fete(); lot = lambda cle: '-bref' if COURT(cle) else '-duel' if DUEL(cle) else '-' + fetes[cle.split('_')[0]] if cle.split('_')[0] in fetes else '-plus' if re.match(r'c\d+_|g_|ga_|regles', cle) else '-mj' if cle.startswith('mj_') else ''
        for l in ('', '-plus', '-mj', *sorted({'-' + x for x in fetes.values()})): ecrire(qui + l, {k: c for k, c in clips['lignes'].items() if lot(k) == l})
    if 'noms' in quoi: ecrire_noms(qui + '-noms', clips['noms'])
