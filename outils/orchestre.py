"""De quoi écrire pour un vrai orchestre, note à note : VSCO 2 CE de Versilian Studios (CC0), et VCSL (CC0).

Tout est en stéréo : un son est un tableau de n lignes et 2 colonnes. Les notes sont des numéros MIDI (60 = do du milieu).
"""
import functools, glob, io, os, re, subprocess
from fractions import Fraction
import numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfiltfilt

SR = 44100
S = os.environ.get('SOURCES', '/home/claude/sons')
V = f'{S}/vsco'
rng = np.random.default_rng(1764)


# ---------- Lire et transformer ----------
@functools.lru_cache(maxsize=400)
def lire(f):
    x, r = sf.read(f, dtype='float64', always_2d=True); x = x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, 1)
    if r != SR: q = Fraction(SR, r).limit_denominator(1000); x = resample_poly(x, q.numerator, q.denominator, axis=0)
    return x - x.mean(0)
def esc(i):   # les extraits trop courts sont complétés par du silence : on l'enlève
    x = lire((glob.glob(f'{S}/esc50/audio/{i}-*.wav') + glob.glob(f'{S}/esc-git/audio/{i}-*.wav'))[0]); n = SR // 20
    b = [k for k in range(0, len(x) - n, n) if np.abs(np.diff(x[k:k + n, 0])).max() > 2e-4]; return x[b[0]:b[-1] + n]
def antum(n): return lire(f'{S}/antum/sounds/sounds_{n}.ogg')
def perc(motif, k=0): return lire(sorted(glob.glob(f'{V}/Percussion/{motif}*.wav') + glob.glob(f'{V}/VSCO 1 Percussion/**/{motif}*.wav', recursive=True) + glob.glob(f'{V}/Miscellania Raw/**/{motif}*.wav', recursive=True))[k])
def vcsl(f): return lire(f'{S}/vcsl/{f}')
def bande(x, bas=None, haut=None, ordre=2):
    if bas: x = sosfiltfilt(butter(ordre, bas, 'high', fs=SR, output='sos'), x, axis=0)
    if haut: x = sosfiltfilt(butter(ordre, haut, 'low', fs=SR, output='sos'), x, axis=0)
    return x
def hauteur(x, demitons):   # comme une bande ralentie : plus grave et plus long
    if abs(demitons) < .01: return x
    q = Fraction(2 ** (-demitons / 12)).limit_denominator(300); return resample_poly(x, q.numerator, q.denominator, axis=0)
def coupe(x, a=0, z=None): return x[int(a * SR):None if z is None else int(z * SR)]
def fondu(x, entree=.005, sortie=.05):
    x = x.copy(); a, z = min(len(x), int(entree * SR)), min(len(x), int(sortie * SR))
    if a: x[:a] *= (np.sin(np.linspace(0, np.pi / 2, a)) ** 2)[:, None]
    if z: x[-z:] *= (np.cos(np.linspace(0, np.pi / 2, z)) ** 2)[:, None]
    return x
def attaque(x, seuil=.06, avant=.004):   # enlève le silence d'avant la frappe
    e = np.abs(x).max(1); i = int(np.argmax(e > seuil * e.max())); return x[max(0, i - int(avant * SR)):]
def rms(x): return float(np.sqrt((x ** 2).mean()) + 1e-12)
def fort(x, duree=.4):   # le niveau du passage le plus fort, tel que l'oreille l'entend à peu près
    y = bande(x, 120, None, 1).mean(1); h = max(1, min(len(y), int(duree * SR))); c = np.cumsum(np.concatenate([[0], y ** 2])); p = (c[h:] - c[:-h]) / h; return float(np.sqrt(p.max() if len(p) else (y ** 2).mean()) + 1e-12)
def a_niveau(x, db=-20, duree=.4): return x * 10 ** (db / 20) / fort(x, duree)
def place(x, p=0.0): return x * np.array([np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)]) * 2 ** .5   # -1 à gauche, 1 à droite
def envers(x): return x[::-1].copy()
def courbe(x, *points):   # volume dessiné : (seconde, gain), …
    t = np.arange(len(x)) / SR; return x * np.interp(t, [p[0] for p in points], [p[1] for p in points])[:, None]
def toile(d): return np.zeros((int(d * SR), 2))
def poser(y, x, t=0, g=1.0, p=None):
    if p is not None: x = place(x, p)
    i = int(t * SR)
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), len(y) - i)
    if n > 0: y[i:i + n] += x[:n] * g
def rond(y, x, t, g=1.0, p=None):   # dans une boucle, ce qui dépasse revient au début
    if p is not None: x = place(x, p)
    i = (int(t * SR) + np.arange(len(x))) % len(y); np.add.at(y, i, x * g)


# ---------- Le lieu ----------
@functools.lru_cache(maxsize=40)
def salle(duree, aigu, graine=7, avance=.02):   # une église, une vallée : deux oreilles différentes, et des aigus qui s'éteignent avant les graves
    r = np.random.default_rng(graine); n = int(duree * SR); t = np.arange(n) / SR; y = np.zeros((n, 2))
    for bas, haut, d in ((60, 500, 1.0), (500, 2200, .8), (2200, aigu, .5)):
        if haut > bas: y += bande(r.standard_normal((n, 2)), bas, haut, 2) * np.exp(-6.9 * t / (duree * d))[:, None]
    y[:int(avance * SR)] = 0; return y / np.sqrt((y ** 2).sum(0))
def echo(x, duree=2.2, part=.3, aigu=6000, graine=7, avance=.02):
    r = salle(duree, aigu, graine, avance); y = np.concatenate([x, np.zeros((len(r), 2))]); w = np.stack([fftconvolve(x[:, k], r[:, k]) for k in (0, 1)], 1); y[:len(w)] += part * w; return y
def vallee(x, part=.5, retard=.34): y = echo(x, 2.8, part, 3200, 11, .05); z = np.zeros((int(retard * SR), 2)); w = bande(np.concatenate([z, x[:, ::-1]]), 200, 1800) * .28; y[:len(w)] += w[:len(y)]; return y   # l'autre versant répond


# ---------- Les instruments ----------
NOTE = re.compile(r'_([A-G])(#?)(-?\d)(?:_|\.)')
class Instrument:
    """Toutes les notes d'un dossier. octave : ce qu'il faut ajouter au nom du fichier pour tomber sur la vraie note."""
    def __init__(self, dossier, octave=12, couche=None, base=V): self.d, self.o, self.c, self.b, self.l = dossier, octave, couche, base, None
    def liste(self):
        if self.l is None:
            self.l = []
            for f in sorted(glob.glob(glob.escape(f'{self.b}/{self.d}') + '/*.wav')):
                m = NOTE.search(os.path.basename(f))
                if m: v = re.search(r'_v(\d)', f); self.l.append(('C D EF G A B'.index(m[1]) + len(m[2]) + 12 * (int(m[3]) + 1) + self.o, int(v[1]) if v else 1, f))
        return self.l
    def __call__(self, n, d=None, force=None, lache=.18, prise=.004, k=0):
        l = self.liste(); cs = sorted({c for _, c, _ in l}); c = self.c or force or cs[-1]; c = min(cs, key=lambda q: abs(q - c)); m = [q for q in l if q[1] == c] or l
        e = min(abs(q[0] - n) for q in m); p = [q for q in m if abs(q[0] - n) == e]; q = p[k % len(p)]
        x = attaque(hauteur(lire(q[2]), n - q[0]), .03)
        if d: x = x[:int((d + lache) * SR)]
        return a_niveau(fondu(x, prise, lache if d else min(.3, len(x) / SR / 3)), -20, .5)
CELLOS, CELLOS_T, CELLOS_S, CELLOS_P = (Instrument(f'Strings/Cello Section/{x}') for x in ('susvib', 'trem', 'spic', 'pizzT'))
ALTOS, ALTOS_T, ALTOS_S = (Instrument(f'Strings/Viola Section/{x}') for x in ('susvib', 'trem', 'spic'))
VIOLONS, VIOLONS_T, VIOLONS_S, VIOLONS_P = (Instrument(f'Strings/Violin Section/{x}') for x in ('susVib', 'Trem', 'Spic', 'Pizz'))
VIOLON, VIOLON_T = Instrument('Strings/Solo Violin/Arco Vib', 0), Instrument('Strings/Solo Violin/Trem')
BASSE, BASSE_T, BASSE_S = (Instrument(f'Strings/Solo Contrabass/{x}') for x in ('SusVib', 'Trem', 'Spic'))
CORS, CORS_S = Instrument('Brass/F Horn/sus'), Instrument('Brass/F Horn/stac')
TROMBONE, TROMBONE_S, TROMBONE_V = (Instrument(f'Brass/Tenor Trombone/{x}') for x in ('sus', 'stac', 'vib'))
TUBA, TUBA_S = Instrument('Brass/Tuba/sus'), Instrument('Brass/Tuba/stac')
BASSON, BASSON_S = Instrument('Woodwinds/Bassoon/vib'), Instrument('Woodwinds/Bassoon/stac')
FLUTE = Instrument('Woodwinds/Flute/susvib')
HARPE = Instrument('Strings/Harp', 0)

def hz(n): return 440 * 2 ** ((n - 69) / 12)
def mesurer(x):   # la note vraiment jouée, pour contrôler les noms de fichiers
    y = x.mean(1); y = y[int(.3 * SR):int(.3 * SR) + 32768]; y = y * np.hanning(len(y)); s = np.abs(np.fft.rfft(y, 1 << 17)); f = np.fft.rfftfreq(1 << 17, 1 / SR); best = None
    for n in np.arange(20, 100, .25):
        k = [int(hz(n) * h / f[1]) for h in range(1, 9) if hz(n) * h < 8000]; v = sum(s[max(0, i - 3):i + 4].max() ** .5 for i in k) / len(k) ** .7
        if best is None or v > best[0]: best = (v, n)
    return best[1]


# ---------- La matière qu'aucun instrument ne donne ----------
def sous(d=1.6, f0=72, f1=34, g=1.0):   # la poussée grave d'un grand coup ; ses harmoniques la font exister sur un petit haut-parleur
    t = np.arange(int(d * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t * 9); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2 / d); x = x + .55 * np.tanh(3.2 * x) + .25 * np.tanh(9 * x) * np.exp(-t * 7); return fondu(np.repeat(x[:, None], 2, 1), .002, .1) * .3 * g
def souffle(d=1.0, a=300, b=5000, haut=.72, graine=3):   # un passage d'air : le filtre monte puis retombe
    r = np.random.default_rng(graine); n = int(d * SR); x = r.standard_normal((n, 2)); y = np.zeros((n, 2)); p = 22; cs = np.geomspace(a, b, p); t = np.linspace(0, 1, n); c = np.where(t < haut, t / haut, (1 - t) / (1 - haut)); pos = c * (p - 1)
    for k in range(p): y += bande(x, cs[k] * .8, cs[k] * 1.25, 1) * np.maximum(0, 1 - np.abs(pos - k))[:, None]
    return fondu(y * (c ** 1.6)[:, None], .01, .06)
def battement(y, t, g=1.0):   # un cœur : deux coups sourds
    a = a_niveau(bande(attaque(perc('bdrum_muted_mf_1')), 40, 900), -18, .1); poser(y, fondu(coupe(a, 0, .5), .001, .2), t, g); poser(y, fondu(coupe(hauteur(a, -2), 0, .5), .001, .2), t + .24, g * .7)


# ---------- Finir ----------
def relief(x, part=.5):   # un téléphone ne joue rien sous 200 Hz : on lui donne les harmoniques de ce grave
    g = bande(x, 45, 190); e = np.abs(g).max() + 1e-9; h = bande(np.tanh(g / e * 4.5) * e, 170, 900); return x + part * h
def limiteur(x, crete=.89, avant=.004, retour=.09):
    e = np.abs(x).max(1); n = int(avant * SR); from_ = np.maximum(1, e / crete); m = np.lib.stride_tricks.sliding_window_view(np.pad(from_, (0, n)), n + 1).max(1)[:len(x)]
    bloc = 32; q = np.array([m[i:i + bloc].max() for i in range(0, len(m), bloc)]); a = np.exp(-bloc / (retour * SR)); r = np.empty_like(q); c = 1.0
    for i, v in enumerate(q): c = max(v, c * a + (1 - a) * 1.0) if c > 1 else v; c = max(c, 1.0); r[i] = c
    g = np.interp(np.arange(len(x)), np.arange(len(r)) * bloc, 1 / np.maximum.accumulate(np.stack([r, np.append(r[1:], 1)]), 0)[-1]); return np.clip(x * g[:, None], -crete, crete)
def finir(x, cible=-13.0, graves=.5, crete=.89, duree=.4):
    x = relief(bande(x, 32, 17500), graves); x = a_niveau(x, cible, duree); return limiteur(x, crete)
def mp3(x, chemin, debit='112k'):
    b = io.BytesIO(); sf.write(b, x.astype('float32'), SR, format='WAV', subtype='FLOAT')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '-', '-ac', '2', '-joint_stereo', '1', '-b:a', debit, '-map_metadata', '-1', chemin], input=b.getvalue(), check=True); return round(len(x) / SR, 2)
