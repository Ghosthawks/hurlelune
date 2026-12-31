#!/usr/bin/env python3
"""Enregistre toute la narration avec une voix de synthèse française, puis range les pistes dans audio/.

Usage : python3 outils/fabriquer_voix.py conteur|conteuse  [lignes] [noms] [--controle]

Modèle : Kokoro 82M (licence Apache 2.0) via sherpa-onnx 1.13 (pip install "sherpa-onnx<2"),
dossier kokoro-multi-lang-v1_0 indiqué par la variable KOKORO.
Chaque narrateur produit : audio/<voix>.mp3 + .json (phrases) et audio/<voix>-noms-<initiale>.mp3 + .json (prénoms).
Un .mp3 contient toutes les pistes bout à bout ; le .json dit où commence chacune.
"""
import hashlib, json, os, pickle, re, subprocess, sys, tempfile, unicodedata
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt
from fractions import Fraction

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.dirname(ICI)
KOKORO = os.environ.get('KOKORO', '/home/claude/tts/x/kokoro-multi-lang-v1_0')
SORTIE = os.path.join(RACINE, 'audio'); SR = 24000

# mélange de timbres, grossissement de la voix (k < 1 = plus grave), débit
VOIX = {
    'conteur': dict(mix={30: .35, 36: .65}, k=.86, debit=.93, grave=3.0, salle=.10),
    'conteuse': dict(mix={30: 1.0}, k=.965, debit=.93, grave=1.0, salle=.09),
}
# Ce que la voix doit lire à la place du texte affiché.
LECTURE = [('Hurlelune', 'Hurle, lune'), ('…', '...'), ('’', "'"), ('Pierre-de-lune', 'Pierre de lune')]

slug = lambda s: re.sub(r'[^a-z0-9]', '', ''.join(c for c in unicodedata.normalize('NFD', s.replace('œ', 'oe').replace('Œ', 'Oe')) if unicodedata.category(c) != 'Mn').lower())


def moteur(v):
    import sherpa_onnx
    b = np.fromfile(f'{KOKORO}/voices.bin', dtype=np.float32).reshape(-1, 510, 256).copy()
    b[45] = sum(p * b[i] for i, p in v['mix'].items())
    f = tempfile.NamedTemporaryFile(suffix='.bin', delete=False); b.tofile(f); f.close()
    m = sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
        model=f'{KOKORO}/model.onnx', voices=f.name, tokens=f'{KOKORO}/tokens.txt', data_dir=f'{KOKORO}/espeak-ng-data', lexicon=f'{KOKORO}/lexicon-us-en.txt', lang='fr'), num_threads=int(os.environ.get("FILS", "2")), provider='cpu')
    t = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=m)); os.unlink(f.name)
    return lambda texte, debit: np.array(t.generate(texte, sid=45, speed=debit).samples, dtype=np.float64)


def rogner(x, avant=.018, apres=.05, seuil=.012):
    h = int(.005 * SR); e = np.sqrt(np.convolve(x ** 2, np.ones(h) / h, 'same')); i = np.where(e > e.max() * seuil)[0]
    a, b = max(0, i[0] - int(avant * SR)), min(len(x), i[-1] + int(apres * SR)); y = x[a:b].copy()
    n1, n2 = int(.006 * SR), int(.03 * SR); y[:n1] *= np.linspace(0, 1, n1); y[-n2:] *= np.linspace(1, 0, n2); return y


def filtre(x, f, genre, ordre=2): return sosfilt(butter(ordre, f, genre, fs=SR, output='sos'), x)


def salle(d=.85, graine=4):
    r = np.random.default_rng(graine); n = int(d * SR); t = np.arange(n) / SR; b = r.normal(size=n)
    y = filtre(b, [180, 3000], 'band') * np.exp(-6.9 * t / d) + .4 * filtre(b, 3000, 'high') * np.exp(-6.9 * t / (d * .4))
    y = np.concatenate([np.zeros(int(.011 * SR)), y]); return y / np.sqrt((y ** 2).sum())


IR = salle()


def niveau(x):
    """Niveau de parole : moyenne des fenêtres fortes (ignore les silences)."""
    y = filtre(filtre(x, 90, 'high'), 1500, 'high') * .8 + filtre(x, 90, 'high'); h = int(.05 * SR)
    e = np.array([np.mean(y[i:i + h] ** 2) for i in range(0, max(1, len(y) - h), h // 2)]); e = e[e > e.max() * .02]; return np.sqrt(e.mean())


def traiter(x, v):
    k = v['k']
    if k != 1: fr = Fraction(1 / k).limit_denominator(60); x = resample_poly(x, fr.numerator, fr.denominator)
    x = rogner(x)
    x = filtre(x, 65, 'high'); x = x + (10 ** (v['grave'] / 20) - 1) * filtre(x, 210, 'low') - .16 * filtre(x, [3300, 5600], 'band')
    x = x / niveau(x) * .13
    e = np.sqrt(filtre(np.maximum(x ** 2, 0), 12, 'low', 1).clip(1e-9)); g = np.where(e > .13, (.13 / e) ** .35, 1); x = x * g   # compression légère
    sec = len(x); y = np.concatenate([x, np.zeros(int(.55 * SR))]); y = y + v['salle'] * fftconvolve(y, IR)[:len(y)] * 1.0
    y[-int(.25 * SR):] *= np.linspace(1, 0, int(.25 * SR)) ** 1.5
    y = y / niveau(x) * .135; y = np.where(np.abs(y) > .75, np.sign(y) * (.75 + .2 * np.tanh((np.abs(y) - .75) / .2)), y)
    return y, sec


def mp3(y, debit='56k'):
    with tempfile.TemporaryDirectory() as d:
        wavfile.write(d + '/a.wav', SR, (np.clip(y, -1, 1) * 32767).astype(np.int16))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', d + '/a.wav', '-codec:a', 'libmp3lame', '-b:a', debit, '-ar', str(SR), '-ac', '1', '-write_xing', '0', '-id3v2_version', '0', d + '/a.mp3'], check=True)
        return open(d + '/a.mp3', 'rb').read()


def lignes():
    js = "import('%s/js/lignes.js').then(m=>{const o={};for(const k of Object.keys(m.LIGNES))for(const[i,t]of m.variantes(k))o[i]=t;console.log(JSON.stringify(o))})" % RACINE
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)


def ecrire(nom, clips):
    data, index = b'', {}
    for cle, (octets, sec) in clips.items(): index[cle] = [len(data), len(octets), int(sec * 1000 / SR)]; data += octets
    open(f'{SORTIE}/{nom}.mp3', 'wb').write(data); json.dump({'octets': len(data), 'clips': index}, open(f'{SORTIE}/{nom}.json', 'w'), separators=(',', ':'))
    print(nom, len(index), 'pistes', round(len(data) / 1e6, 2), 'Mo', flush=True)


def ecrire_noms(nom, clips):
    """Un fichier par initiale : le téléphone ne charge que celles des joueurs présents."""
    lots, index = {}, {}
    for cle, (octets, sec) in clips.items():
        l = cle[0]; d = lots.get(l, b''); index[cle] = [len(d), len(octets), int(sec * 1000 / SR)]; lots[l] = d + octets
    for l, d in lots.items(): open(f'{SORTIE}/{nom}-{l}.mp3', 'wb').write(d)
    json.dump({'octets': {l: len(d) for l, d in lots.items()}, 'clips': index}, open(f'{SORTIE}/{nom}.json', 'w'), separators=(',', ':'))
    print(nom, len(index), 'pistes', round(sum(map(len, lots.values())) / 1e6, 2), 'Mo', flush=True)


def lire_texte(t):
    for a, b in LECTURE: t = t.replace(a, b)
    return t


if __name__ == '__main__':
    qui = sys.argv[1]; v = VOIX[qui]; quoi = [a for a in sys.argv[2:] if not a.startswith('-')] or ['lignes', 'noms']; dire = moteur(v); os.makedirs(SORTIE, exist_ok=True)
    # Chaque piste est gardée en cache : seules les phrases nouvelles ou modifiées sont réenregistrées.
    cache = os.path.join(os.environ.get('CACHE', '/tmp/hurlelune-voix'), qui); os.makedirs(cache, exist_ok=True)
    def faire(cle, texte, debit):
        lu = lire_texte(texte); h = hashlib.sha1(json.dumps([lu, round(debit, 4), sorted(v['mix'].items()), v['k'], v['grave'], v['salle']]).encode()).hexdigest()[:20]; f = f'{cache}/{h}.pkl'
        if os.path.exists(f): return pickle.load(open(f, 'rb'))
        y, sec = traiter(dire(lu, debit / v['k']), v); r = (mp3(y), sec); pickle.dump(r, open(f + '.tmp', 'wb')); os.replace(f + '.tmp', f); return r
    if 'lignes' in quoi:
        clips = {}
        for cle, texte in lignes().items():
            court = cle.startswith('r_') or len(texte) < 14
            clips[cle] = faire(cle, texte + ('.' if texte[-1] not in '.!?:,' else ''), v['debit'] * (1.03 if court else 1))
        for n in range(1, 26): clips[f'joueur{n}'] = faire(f'joueur{n}', f'Joueur {n}.', v['debit'])
        ecrire(qui, clips)
    if 'noms' in quoi:
        clips = {}
        for n in open(f'{ICI}/prenoms.txt').read().split():
            s = slug(n)
            if s not in clips: clips[s] = faire('nom-' + s, n + '.', v['debit'] * 1.02)
        ecrire_noms(qui + '-noms', clips)
