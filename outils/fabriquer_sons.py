#!/usr/bin/env python3
"""Monte les ambiances et les bruitages du jeu à partir de vrais enregistrements libres (CC0 et CC BY).

Usage : SOURCES=/dossier/des/sons python3 outils/fabriquer_sons.py [nom ...]
SOURCES contient esc50/ (extraits ESC-50), esc-git/, antum/ (AntumMT/mod-sounds) et vcsl/ (sgossner/VCSL).
Les auteurs et licences sont dans CREDITS.md. Demande numpy, scipy, soundfile, pyloudnorm et ffmpeg.
"""
import glob, io, json, os, re, subprocess, sys
import numpy as np, soundfile as sf, pyloudnorm as ln
from scipy.signal import butter, sosfiltfilt, fftconvolve, resample_poly
from fractions import Fraction

SR = 44100
ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio')
S = os.environ.get('SOURCES', '/home/claude/sons')
SEUL = set(sys.argv[1:])
rng = np.random.default_rng(1764)


# ---------- Outils ----------
def lire(f):
    x, r = sf.read(f, dtype='float64'); x = x if x.ndim == 1 else x.mean(1)
    if r != SR: q = Fraction(SR, r).limit_denominator(1000); x = resample_poly(x, q.numerator, q.denominator)
    return x - x.mean()
def esc(i):   # les extraits trop courts sont complétés par du silence : on l'enlève
    x = lire((glob.glob(f'{S}/esc50/audio/{i}-*.wav') + glob.glob(f'{S}/esc-git/audio/{i}-*.wav'))[0]); n = SR // 20; e = [np.abs(np.diff(x[k:k + n])).max() for k in range(0, len(x) - n, n)]; bons = [k for k, v in enumerate(e) if v > 2e-4]; return x[bons[0] * n:(bons[-1] + 1) * n]
def antum(n): return lire(f'{S}/antum/sounds/sounds_{n}.ogg')
def vcsl(f): return lire(f'{S}/vcsl/{f}')
def bande(x, bas=None, haut=None, ordre=2):
    if bas: x = sosfiltfilt(butter(ordre, bas, 'high', fs=SR, output='sos'), x)
    if haut: x = sosfiltfilt(butter(ordre, haut, 'low', fs=SR, output='sos'), x)
    return x
def hauteur(x, demitons):   # plus grave et plus lent, comme une bande ralentie
    q = Fraction(2 ** (-demitons / 12)).limit_denominator(200); return resample_poly(x, q.numerator, q.denominator)
def fondu(x, entree=.005, sortie=.05):
    x = x.copy(); a, z = int(entree * SR), int(sortie * SR)
    if a: x[:a] *= np.linspace(0, 1, a) ** 2
    if z: x[-z:] *= np.linspace(1, 0, z) ** 1.5
    return x
def coupe(x, a, z): return x[int(a * SR):int(z * SR)]
def poser(y, x, t, g=1.0):
    i = int(t * SR); n = min(len(x), len(y) - i)
    if n > 0: y[i:i + n] += x[:n] * g
def sone(x): x = x if len(x) > SR * .45 else np.pad(x, (0, int(SR * .45) - len(x))); return ln.Meter(SR).integrated_loudness(x)
def norme(x, cible): return x * 10 ** ((cible - sone(x)) / 20)
def egal(x, cible=-20):   # une prise ramenée au même niveau que les autres avant le mélange
    return norme(x, cible)
def vallee(x, duree=2.2, part=.3, aigu=3500):   # l'écho naturel d'une vallée ou d'une église
    n = int(duree * SR); r = bande(rng.standard_normal(n) * np.exp(-6.2 * np.arange(n) / n), 120, aigu); r[:int(.018 * SR)] = 0; r /= np.sqrt((r ** 2).sum())
    y = np.concatenate([x, np.zeros(n)]); w = fftconvolve(x, r); y[:len(w)] += part * w; return y
def ecrire(nom, x, cible, debit='80k', crete=.89):
    x = norme(x, cible); m = np.abs(x).max()
    if m > crete: x = np.tanh(x / m * 1.25) / np.tanh(1.25) * crete if m < crete * 1.6 else x * crete / m
    p = os.path.join(ICI, nom + '.mp3'); b = io.BytesIO(); sf.write(b, x.astype('float32'), SR, format='WAV', subtype='FLOAT')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '-', '-ac', '1', '-b:a', debit, '-map_metadata', '-1', p], input=b.getvalue(), check=True); return round(len(x) / SR, 2)

def premier_coup(x):
    h = int(.01 * SR); e = np.array([np.sqrt((x[i:i + h] ** 2).mean()) for i in range(0, len(x) - h, h)]); k = int(np.argmax(e > .35 * e.max())); return max(0, k * .01 - .01), k * .01 + .2

# ---------- Boucles : le début et la fin se rejoignent ----------
def tour(L): return np.zeros(int(L * SR))
def rond(y, x, t, g=1.0):   # pose un son dans une boucle : ce qui dépasse revient au début
    i = (int(t * SR) + np.arange(len(x))) % len(y); np.add.at(y, i, x * g)
def nappe(L, prises, grain=3.6, chevauche=1.2):   # un fond régulier : des morceaux pris au hasard dans de vraies prises, fondus l'un dans l'autre
    y = tour(L); pas = grain - chevauche; n = int(round(L / pas)); pas = L / n; g, c = int((pas + chevauche) * SR), int(chevauche * SR)
    f = np.ones(g); f[:c] = np.sin(np.linspace(0, np.pi / 2, c)); f[-c:] = np.cos(np.linspace(0, np.pi / 2, c)); avant = None
    for k in range(n):
        x = prises[k % len(prises)]
        for _ in range(20):
            d = rng.integers(0, max(1, len(x) - g))
            if avant is None or len(prises) > 1 or abs(d - avant) > SR * .8: break
        avant = d; m = x[d:d + g]
        if len(m) < g: m = np.pad(m, (0, g - len(m)), mode='wrap')
        rond(y, m * f, k * pas)
    return y
def boucle(nom, y, cible=-36, debit='96k'):
    a, z = int(.15 * SR), int(.45 * SR); d = ecrire(nom, np.concatenate([y[-a:], y, y[:z]]), cible, debit); return {'f': nom + '.mp3', 'debut': .15, 'fin': round(.15 + len(y) / SR, 4)}

# ---------- Bruitages ----------
F = {}
def fx(f): F[f.__name__] = f; return f
@fx
def hurlement():   # un loup au loin, dans la vallée
    x = egal(bande(antum('wolf_howl'), 180)); return [vallee(fondu(x, .02, .4), 2.4, .5)[:int(5.6 * SR)], vallee(fondu(hauteur(x, -2), .02, .4), 2.6, .5)[:int(6.2 * SR)]]
@fx
def hurlement2():   # deux loups se répondent
    x = egal(bande(antum('wolf_howl'), 180)); y = np.zeros(int(7.4 * SR)); poser(y, vallee(fondu(hauteur(x, -3), .02, .4), 2.4, .45), 0); poser(y, vallee(fondu(bande(hauteur(x, 1), 250, 2600), .05, .4), 2.8, 1.0), 2.3, .5); return fondu(y, .01, 1.0)
@fx
def chouette(): return vallee(fondu(egal(bande(antum('owl_hoot'), 200)), .01, .2), 1.4, .3)[:int(2.4 * SR)]   # le signal des téléphones qui ne vibrent pas
@fx
def roue():   # une roue de loterie qui ralentit : chaque clic tombe quand une case passe sous la flèche
    c = fondu(coupe(vcsl('Idiophones/Struck Idiophones/Woodblock/' + sorted(f for f in os.listdir(f'{S}/vcsl/Idiophones/Struck Idiophones/Woodblock') if f.endswith('.wav'))[0]), 0, .09), .0005, .05); c = egal(c, -18); y = np.zeros(int(4.5 * SR)); u = np.linspace(0, 1, 4001)
    x = 3 * (1 - u) ** 2 * u * .13 + 3 * (1 - u) * u ** 2 * .12 + u ** 3; v = 3 * (1 - u) ** 2 * u * .68 + 3 * (1 - u) * u ** 2 + u ** 3
    for k in range(1, 46): poser(y, hauteur(c, rng.choice([0, 0, 1])), .02 + 4.1 * np.interp(k / 46, v, x), .75 + .25 * rng.random())
    return y
@fx
def cloche():   # un seul coup, au clocher
    return [fondu(coupe(esc('5-219044-A'), 1.53, 5.0), .004, 1.4), fondu(hauteur(coupe(esc('2-59565-A'), .96, 2.75), -3), .004, .9)]
@fx
def tocsin():   # la même cloche frappée de plus en plus vite
    x = fondu(coupe(esc('2-59565-A'), .96, 2.72), .004, .5); y = np.zeros(int(5.4 * SR))
    for k in range(8): poser(y, x, .05 + k * .5, .8 + .2 * (k % 2 == 0))
    return fondu(y, .004, .9)
@fx
def grogne():   # un ours
    a, b = egal(antum('bear_01')), egal(antum('bear_02')); y = np.zeros(int(3.6 * SR)); poser(y, fondu(hauteur(a, -4)), 0); poser(y, fondu(hauteur(b, -5)), 1.35, 1.1); return vallee(y, 1.2, .22)[:int(4 * SR)]
@fx
def fusil(): return [fondu(coupe(antum('rifle_fire_03'), 0, 2.7), .001, .8), vallee(fondu(antum('rifle_fire_01'), .001, .3), 2.2, .35)[:int(2.8 * SR)]]
@fx
def mort():   # le glas, et un corbeau
    g = hauteur(fondu(coupe(esc('5-219044-A'), 1.53, 5.0), .004, 1.2), -5); c = egal(bande(antum('crow_caw'), 300), -24); y = np.zeros(int(3.7 * SR)); poser(y, egal(g, -18), 0); poser(y, vallee(c, 1.4, .6), 1.15, .8); poser(y, vallee(hauteur(c, -1), 1.4, .6), 1.75, .55)
    z = np.zeros(int(3.9 * SR)); poser(z, egal(g, -18), 0); poser(z, egal(fondu(bande(coupe(esc('5-157204-A'), .5, 4.4), 150), .8, 1.2), -23), 0)   # la même cloche, et le vent
    w = np.zeros(int(4 * SR)); poser(w, egal(hauteur(g, -2), -18), 0); poser(w, vallee(fondu(hauteur(egal(bande(antum('owl_hoot'), 200), -23), -2), .02, .2), 1.8, .5), 1.4, .8)   # plus grave, et une chouette
    return [fondu(x, .004, .9) for x in (y, z, w)]
@fx
def tic(): return fondu(coupe(esc('1-62849-A'), .27, .40), .002, .05)
@fx
def gong(): return fondu(coupe(vcsl('Idiophones/Struck Idiophones/Gong 1/gong_mf.wav'), 0, 3.2), .001, 1.6)
@fx
def volets():   # le volet grince, puis claque
    g, p = egal(bande(antum('door_creak'), 150)), egal(antum('door_close_01'), -15); g = coupe(g, .35, 1.35); y = np.zeros(int(2.0 * SR)); poser(y, fondu(g, .05, .08), 0, .55); poser(y, p, .98); poser(y, hauteur(p, -2), 1.22, .75); z = np.zeros(int(1.9 * SR)); poser(z, hauteur(p, -3), .02); poser(z, p, .34, .9); poser(z, fondu(coupe(egal(bande(antum('door_creak'), 150)), 1.3, 1.9), .05, .1), .6, .4); return [vallee(y, .8, .15)[:int(2.1 * SR)], vallee(z, .8, .15)[:int(2 * SR)]]
@fx
def potion(): return [fondu(coupe(esc('1-50625-A'), .72, 2.5), .02, .35), fondu(coupe(esc('5-205589-A'), .42, 2.4), .02, .4)]
@fx
def toc(): return fondu(coupe(esc('2-133889-A'), *premier_coup(esc('2-133889-A'))), .001, .06)   # un coup sur une lourde porte en bois
@fx
def reussi():   # la foule applaudit
    return fondu(coupe(esc('5-221567-A'), .2, 3.2), .15, 1.2)
@fx
def rate():   # quelqu'un ricane
    return vallee(fondu(antum('laugh_evil_02'), .01, .2), 1.3, .25)[:int(2.6 * SR)]
@fx
def plume(): return fondu(np.concatenate([antum('pencil_write'), np.zeros(int(.1 * SR)), coupe(antum('pencil_write'), .2, .9)]), .01, .1)
@fx
def flute():   # quelques notes de flûte à bec
    y = np.zeros(int(5 * SR)); t = 0
    for n, d in [(69, .62), (72, .42), (71, .42), (69, .5), (64, 1.7)]: poser(y, fondu(FLUTE(n, d + .16), .03, .16), t); t += d
    return fondu(vallee(y, 1.8, .4)[:int(5 * SR)], .01, .8)
@fx
def victoire_village():   # les cloches à la volée et la foule
    c, f = egal(esc('5-201170-A'), -18), egal(esc('5-221568-A'), -18); y = np.zeros(int(6.4 * SR)); poser(y, fondu(c, .02, .7), 0); poser(y, fondu(coupe(c, 0, 2.4), .3, 1.2), 4.0, .7); poser(y, fondu(f, .5, 1.6), .7, .75); return fondu(y, .01, 1.6)
@fx
def victoire_loups():   # toute la meute
    x, g = egal(bande(antum('wolf_howl'), 180)), egal(antum('wolf_snarl')); y = np.zeros(int(7.6 * SR)); poser(y, fondu(g, .02, .4), 0, .6)
    for t, h, v in [(.9, -3, 1), (1.7, 0, .7), (2.5, -5, .8), (3.1, 2, .45)]: poser(y, vallee(fondu(hauteur(x, h), .05, .5), 2.4, .5), t, v)
    return fondu(y, .01, 1.4)
@fx
def victoire_solo():   # un seul rit
    r, o = egal(antum('laugh_evil_01'), -17), egal(antum('thunder_01'), -21); y = np.zeros(int(6.4 * SR)); poser(y, vallee(fondu(r, .01, .2), 1.8, .35), .3); poser(y, fondu(o, .05, 1.5), 1.6, .8); poser(y, egal(vcsl('Idiophones/Struck Idiophones/Gong 1/gong_p.wav'), -24)[:4 * SR], 0, .7); return fondu(y, .01, 1.6)

# ---------- Soirées à thème ----------
@fx
def fete_an():   # un feu d'artifice : les premières fusées au loin, puis juste au-dessus du village
    loin, pres, fin = egal(esc('2-117615-D'), -22), egal(esc('2-117617-A'), -17), egal(esc('5-160614-H'), -19); y = np.zeros(int(6.6 * SR)); poser(y, vallee(fondu(loin, .05, .6), 1.6, .3), 0, .8); poser(y, fondu(coupe(pres, 0, 4.6), .05, .8), 1.1); poser(y, fondu(coupe(fin, .4, 3.2), .3, 1.4), 3.6, .8); return fondu(y, .01, 1.4)
@fx
def fete_halloween():   # le vent, une porte qui grince, et un rire
    v, p, r, h = egal(bande(esc('5-157204-A'), 120), -25), egal(bande(antum('door_creak'), 150), -19), egal(antum('laugh_evil_02'), -18), egal(bande(antum('owl_hoot'), 200), -22); y = np.zeros(int(6.4 * SR)); poser(y, fondu(v, 1.0, 1.4), 0); poser(y, vallee(fondu(hauteur(p, -2), .05, .2), 1.6, .4), .5, .8); poser(y, vallee(fondu(h, .02, .2), 1.8, .5), 2.3, .6); poser(y, vallee(fondu(hauteur(r, -2), .02, .3), 2.4, .6), 3.0); return fondu(y, .3, 1.2)
@fx
def fete_noel():   # des grelots qui passent, et un petit carillon
    d = 'Idiophones/Struck Idiophones/'; g = egal(vcsl(d + 'Sleigh Bells/sleighbell2_shake1.wav'), -22); y = np.zeros(int(6.2 * SR)); poser(y, fondu(coupe(g, 0, 5.2), 1.0, 1.8), 0, .8)
    n = {79: ('G5', 0), 84: ('C6', 0), 86: ('C6', 2), 88: ('G6', -3), 91: ('G6', 0)}
    for m, t, v in [(79, .5, .8), (84, .82, .9), (88, 1.14, 1), (86, 1.46, .85), (84, 1.78, .85), (91, 2.3, 1), (88, 2.62, .8), (84, 3.1, .9)]: k, h = n[m]; poser(y, egal(hauteur(coupe(vcsl(d + f'Glockenspiel/glock_medium_{k}_01.wav'), 0, 3), h), -20), t, v * .8)
    return fondu(vallee(y, 1.4, .2)[:int(6.2 * SR)], .1, 1.4)
@fx
def fete_amour():   # une harpe, et un souffle de carillon
    h = 'Chordophones/Composite Chordophones/Concert Harp/KSHarp_'; y = np.zeros(int(6 * SR))
    for k, t, v in [('F2', 0, 1), ('C3', .17, .9), ('E3', .34, .85), ('G3', .51, .85), ('C5', .72, .8), ('E5', .92, .8), ('G5', 1.12, .75), ('B5', 1.5, .7)]:
        f = [x for x in os.listdir(f'{S}/vcsl/{os.path.dirname(h)}') if x.startswith(f'KSHarp_{k}_')][0]; poser(y, egal(fondu(coupe(vcsl(os.path.dirname(h) + '/' + f), 0, 4.4), .002, 1.6), -20), .05 + t, v)
    poser(y, egal(fondu(coupe(vcsl('Idiophones/Struck Idiophones/Mark Trees/Legacy/windchimes_fastAsc1.wav'), 0, 4), .2, 2), -27), 1.5); return fondu(vallee(y, 1.6, .25)[:int(6 * SR)], .002, 1.8)
@fx
def minuit():   # le compte à rebours : un chiffre par seconde, puis les cloches et le feu d'artifice (outils/fabriquer_voix.py conteur compte)
    v = np.load(f'{S}/voix/compte.npz'); y = np.zeros(int(25 * SR)); t = fondu(coupe(esc('1-62849-A'), .27, .40), .002, .05)
    for k in range(10): poser(y, egal(v[f'n{10 - k}'], -15), .02 + k, 1); poser(y, egal(t, -26), k, 1)
    poser(y, egal(v['voeu'], -13), 10.1, 1.1); c = fondu(coupe(esc('5-219044-A'), 1.53, 5.0), .004, 1.4)
    for k in range(9): poser(y, egal(c, -20), 10 + k * 1.45, .9 if k else 1.1)
    a, b, d, f = egal(esc('2-117617-A'), -18), egal(esc('5-160614-B'), -20), egal(esc('5-160614-H'), -20), egal(esc('5-221568-A'), -21)
    poser(y, fondu(a, .02, .6), 11.6); poser(y, fondu(b, .3, .6), 15.8); poser(y, fondu(d, .3, .8), 20.0); poser(y, fondu(f, .3, 1.6), 11.8, .9); return fondu(y, .002, 3.2)

# ---------- Instruments réels ----------
def note_de(f0): return 69 + 12 * np.log2(f0 / 440)
def frequence(x):   # hauteur mesurée, pour ne pas dépendre du nom du fichier
    m = x[int(.25 * SR):int(.25 * SR) + 16384] if len(x) > SR * .7 else x[:16384]; m = m * np.hanning(len(m)); s = np.fft.rfft(m, 65536); c = np.fft.irfft(np.abs(s) ** 2)[:SR // 60]; a = SR // 1400; k = a + int(np.argmax(c[a:])); b = k
    for d in (2, 3, 4):   # le plus court des retards presque aussi bons
        j = k // d
        if j > a and c[max(a, j - 3):j + 4].max() > .86 * c[k]: b = max(a, j - 3) + int(np.argmax(c[max(a, j - 3):j + 4]))
    p = c[b - 1:b + 2]; return SR / (b + .5 * (p[0] - p[2]) / (p[0] - 2 * p[1] + p[2]))
class Instrument:
    def __init__(self, motif): self.motif, self.sons = motif, None
    def __call__(self, n, d):
        if self.sons is None:
            l = []
            for f in sorted(glob.glob(glob.escape(f'{S}/vcsl/') + self.motif)):
                x = lire(f); i = np.argmax(np.abs(x) > .03 * np.abs(x).max()); x = x[max(0, i - 60):]; m = re.search(r'_([A-G])(#?)(\d)_', os.path.basename(f)); a = 'C D EF G A B'.index(m[1]) + len(m[2]) + 12 * (int(m[3]) + 1); l.append((a, note_de(frequence(x)) - a, x))
            octave = round(float(np.median([e for _, e, _ in l])) / 12) * 12   # certains instruments sont notés une octave trop bas
            self.sons = [(a + octave + (e - octave if abs(e - octave) < .5 else 0), x) for a, e, x in l]
        h, x = min(self.sons, key=lambda s: abs(s[0] - n)); y = hauteur(x, n - h); m = int(d * SR); y = y[:m] if len(y) >= m else np.pad(y, (0, m - len(y))); return y / (np.sqrt((y[:SR] ** 2).mean()) + 1e-9) * .1
FLUTE = Instrument('Aerophones/Edge-blown Aerophones/Baroque Tenor Recorder/SusVib/*.wav')
BASSE = Instrument('Aerophones/Edge-blown Aerophones/Baroque Bass Recorder/SusVib/*.wav')
HARPE = Instrument('Chordophones/Composite Chordophones/Concert Harp/*_m[fp]*.wav')
PSALT = Instrument('Chordophones/Zithers/Psaltery, Bowed and Plucked/LongBow/*.wav')

# ---------- Ambiances ----------
A = {}
def amb(f): A[f.__name__] = f; return f
@amb
def foret():   # grillons, vent dans les feuilles, une chouette de temps en temps
    L = 56; y = nappe(L, [egal(esc(i), -30) for i in ('4-181362-A', '4-195707-A', '4-202749-A')], 4.4, 1.6) + .9 * nappe(L, [egal(bande(esc('3-136608-A'), 90), -30)], 4.2, 1.8); h = egal(bande(antum('owl_hoot'), 200), -25)
    for t, d, g in [(9, 0, .5), (12.2, 0, .42), (31, -3, .4), (34.6, -3, .34), (47, 1, .22)]: rond(y, vallee(fondu(hauteur(h, d), .02, .2), 2.2, .9), t, g)
    return boucle('amb_foret', y)
@amb
def feu():
    L = 48; c = lambda x: egal(bande(x, 75), -28); y = nappe(L, [c(antum('fire_crackle'))], 5, 1.4) + .8 * nappe(L, [c(esc('4-170247-A')), c(esc('4-170247-B'))], 4.2, 1.2) + .35 * nappe(L, [egal(esc('4-195707-A'), -30)], 4.4, 1.6); return boucle('amb_feu', y)
@amb
def orage():
    L = 60; y = nappe(L, [egal(antum('rain_medium'), -28)], 6, 2) + .5 * nappe(L, [egal(bande(antum('wind'), 80), -28)], 7, 2.5)
    for t, n, d, g in [(6, 'thunder_03', 0, .8), (27, 'thunder_01', -2, .6), (43, 'thunder_03', -3, .7)]: rond(y, vallee(fondu(bande(egal(antum(n), -22), 30, 2600), .05, 1.5), 2.6, .4), t, g)
    return boucle('amb_orage', y)
@amb
def pluie():   # une pluie douce sur le toit
    L = 52; y = nappe(L, [egal(bande(antum('rain_light'), 120), -28)], 6, 2.2); g = egal(bande(esc('4-195707-A'), 1500), -30); y += .25 * nappe(L, [g], 4.4, 1.6); return boucle('amb_pluie', y)
@amb
def vent():   # le vent d'hiver qui hurle sous la porte
    L = 60; v = lambda *l: [egal(bande(esc(i), 90), -28) for i in l]; y = nappe(L, v('5-157204-A', '5-157204-B', '5-217186-A', '5-217186-B'), 4.6, 2.2); c = egal(bande(antum('tree_creak'), 120), -26)
    for t, a, z, g in [(13, 0, 2.4, .35), (38, 3, 5.6, .3)]: rond(y, vallee(fondu(coupe(c, a, z), .2, .5), 1.6, .4), t, g)
    return boucle('amb_vent', y)
@amb
def marais():   # grenouilles et grillons
    L = 56; y = .8 * nappe(L, [egal(bande(esc(i), 150), -29) for i in ('4-99193-A', '4-99193-B', '5-187201-A', '5-187201-B')], 4.4, 2) + .7 * nappe(L, [egal(esc('4-181362-A'), -30)], 4.4, 1.6); return boucle('amb_marais', y)
@amb
def jour2():   # un autre matin : des oiseaux, et des chiens au loin
    L = 56; o = lambda *l: [egal(bande(esc(i), 250), -30) for i in l]; y = nappe(L, o('4-187769-B', '1-54918-B'), 4.4, 2) + .5 * nappe(L, [egal(bande(esc('3-136608-A'), 90), -31)], 4.2, 1.8); c = egal(bande(esc('3-136288-A'), 250), -30)
    for t in (18, 41): rond(y, fondu(c, .8, 1.2), t, .5)
    return boucle('amb_jour2', y)
@amb
def jour():   # les oiseaux du matin
    L = 56; o = lambda *l: [egal(bande(esc(i), 300), -30) for i in l]; y = nappe(L, o('4-187769-A', '4-187769-B'), 4.4, 1.8) + .55 * nappe(L, o('1-54918-A', '1-54918-B', '2-108761-A'), 4.6, 2); return boucle('amb_jour', y)
@amb
def mystere():   # harpe, flûte basse et psaltérion à archet, joués note à note avec de vrais instruments
    L = 64; y = tour(L); sec = tour(L); B = 1.0
    accords = [(45, [57, 60, 64, 69]), (41, [53, 57, 60, 65]), (38, [50, 57, 62, 65]), (40, [52, 59, 64, 67]), (45, [57, 60, 64, 72]), (43, [55, 59, 62, 67]), (41, [53, 60, 65, 69]), (40, [52, 56, 59, 64])]
    chant = [(4, 76, 3), (7, 74, 1), (8, 72, 5), (18, 69, 2), (20, 74, 4), (28, 71, 4), (36, 76, 2), (38, 79, 2), (40, 77, 1), (41, 74, 4), (50, 72, 2), (52, 69, 3), (58, 68, 5)]
    for k, (b, l) in enumerate(accords):
        t = k * 8 * B; rond(y, fondu(BASSE(b + 12, 7.6), .7, 1.6), t, .55); rond(y, fondu(HARPE(b, 5), .001, 1.5), t, 1.0)
        for j in range(8):
            if j == 7 and k % 2: continue
            n = l[[0, 2, 1, 3, 2, 1, 3, 2][j]]; rond(y, fondu(HARPE(n, 4), .001, 1.2), t + j * B + rng.normal(0, .012), .62 + .12 * (j % 4 == 0))
    for t, n, d in chant: rond(sec, fondu(PSALT(n, d + .7), .35, .7), t * B, .3)
    y += sec; n = int(3 * SR); r = bande(rng.standard_normal(n) * np.exp(-6 * np.arange(n) / n), 150, 4200); r /= np.sqrt((r ** 2).sum()); e = np.fft.irfft(np.fft.rfft(y) * np.fft.rfft(np.pad(r, (0, len(y) - n))), len(y)); return boucle('amb_mystere', y + .42 * e, -33)

if __name__ == '__main__':
    p = os.path.join(ICI, 'sons.json'); c = json.load(open(p)); c['effets'].pop('coeur', None)
    for n, f in F.items():
        if SEUL and n not in SEUL: continue
        r = f(); r = r if isinstance(r, list) else [r]; fs = [f'fx_{n}{k + 1 if k else ""}' for k in range(len(r))]
        if n == 'hurlement': fs = ['fx_hurlement', 'fx_hurlement_b']
        d = [ecrire(a, x, -18.5) for a, x in zip(fs, r)]; c['effets'][n] = {'f': [a + '.mp3' for a in fs] if len(fs) > 1 else fs[0] + '.mp3', 'd': max(d)}; print(n, d, flush=True)
    for n, f in A.items():
        if SEUL and n not in SEUL: continue
        c['ambiances'][n] = f(); print(n, c['ambiances'][n], flush=True)
    c['v'] = c.get('v', 1) + 1; json.dump(c, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
