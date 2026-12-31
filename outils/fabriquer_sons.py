#!/usr/bin/env python3
"""Synthétise toutes les ambiances et tous les bruitages du jeu (aucun échantillon externe).

Usage : python3 outils/fabriquer_sons.py [dossier_de_sortie] [nom ...]
Demande numpy, scipy et ffmpeg.
"""
import json, os, subprocess, sys, tempfile
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt
from scipy.io import wavfile

SR = 44100
rng = np.random.default_rng(1764)
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'audio')
SEUL = set(sys.argv[2:])


# ---------- Outils ----------
def t(d): return np.arange(int(d * SR)) / SR
def db(x): return 10 ** (x / 20)


def bande(x, lo=None, hi=None, ordre=2):
    if lo and hi: s = butter(ordre, [lo, hi], 'band', fs=SR, output='sos')
    elif lo: s = butter(ordre, lo, 'high', fs=SR, output='sos')
    else: s = butter(ordre, hi, 'low', fs=SR, output='sos')
    return sosfilt(s, x)


def forme(x, courbe):
    """Filtre circulaire : multiplie le spectre par courbe(f). Garde la périodicité."""
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * courbe(f), len(x))


def cloche_gauss(f, centre, largeur_oct):
    with np.errstate(divide='ignore'):
        return np.exp(-0.5 * (np.log2(np.maximum(f, 1) / centre) / largeur_oct) ** 2)


def lent(n, fmax, plancher=0.0, puissance=1.0):
    """Modulation lente aléatoire et périodique, entre plancher et 1."""
    X = np.zeros(n // 2 + 1, complex); k = max(2, int(fmax * n / SR))
    X[1:k + 1] = (rng.normal(size=k) + 1j * rng.normal(size=k)) / np.sqrt(np.arange(1, k + 1))
    y = np.fft.irfft(X, n); y = (y - y.min()) / (np.ptp(y) + 1e-9)
    return plancher + (1 - plancher) * y ** puissance


def poser(dest, x, quand, gain=1.0, pan=0.0, boucle=True):
    """Ajoute x dans dest (n,2) à l'instant voulu. En boucle, ce qui dépasse revient au début."""
    i = int(quand * SR); n = len(dest)
    x = np.asarray(x)
    if x.ndim == 1:
        a = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2
    if boucle: dest[(i + np.arange(len(x))) % n] += x * gain
    else:
        m = min(len(x), n - i)
        if m > 0: dest[i:i + m] += x[:m] * gain


def salle(duree, brillance=3500, predelai=0.012, graine=1, premieres=6):
    """Réponse impulsionnelle stéréo : premières réflexions puis bruit décroissant, aigus amortis plus vite."""
    r = np.random.default_rng(graine); n = int(duree * SR); y = np.zeros((n, 2)); tt = np.arange(n) / SR
    for c in range(2):
        b = r.normal(size=n)
        bas = bande(b, 120, 900) * np.exp(-6.9 * tt / duree)
        med = bande(b, 900, brillance) * np.exp(-6.9 * tt / (duree * 0.7))
        haut = bande(b, brillance, None) * np.exp(-6.9 * tt / (duree * 0.35)) * 0.5
        y[:, c] = bas + med + haut
        for _ in range(premieres): y[int(r.uniform(0.004, 0.07) * SR), c] += r.uniform(2, 6) * r.choice([-1, 1])
    mont = np.minimum(1, tt / 0.01); y *= mont[:, None]
    y = np.concatenate([np.zeros((int(predelai * SR), 2)), y]); return y / np.sqrt((y ** 2).sum(0).mean())


def reverbe(x, ir, sec=0.7, mouille=0.5, queue=None):
    x = np.asarray(x); x = np.stack([x, x], 1) if x.ndim == 1 else x
    n = len(x) + (len(ir) if queue is None else int(queue * SR))
    y = np.zeros((n, 2)); m = min(n, len(x)); y[:m] = x[:m] * sec
    for c in range(2):
        w = fftconvolve(x[:, c], ir[:, c])[:n]; y[:len(w), c] += w * mouille
    return y


def reverbe_boucle(x, ir, sec=0.8, mouille=0.4):
    n = len(x); y = np.zeros_like(x)
    for c in range(2):
        h = np.zeros(n); h[:len(ir)] = ir[:, c]
        y[:, c] = x[:, c] * sec + np.fft.irfft(np.fft.rfft(x[:, c]) * np.fft.rfft(h), n) * mouille
    return y


def courbe(points, n):
    """Interpolation douce entre des points (temps relatif 0..1, valeur)."""
    p = np.array(points, float); x = np.linspace(0, 1, n); y = np.interp(x, p[:, 0], p[:, 1])
    k = max(3, int(n * 0.02)) | 1; w = np.hanning(k); w /= w.sum()
    return np.convolve(np.pad(y, k // 2, 'edge'), w, 'valid')


def bord(x, a=0.004, b=0.03):
    x = np.array(x, float); na, nb = int(a * SR), int(b * SR); e = np.ones(len(x)); e[:na] = np.linspace(0, 1, na); e[-nb:] *= np.linspace(1, 0, nb) ** 1.5
    return x * (e[:, None] if x.ndim == 2 else e)


def voix(f0, dur_amp, harmoniques=14, pente=1.2, formants=(), rugosite=0.0, souffle=0.0, graine=0):
    """Source harmonique + formants : hurlements, coq, corbeau."""
    r = np.random.default_rng(graine); n = len(f0); ph = 2 * np.pi * np.cumsum(f0) / SR; y = np.zeros(n)
    for h in range(1, harmoniques + 1):
        fh = f0 * h; g = np.ones(n) / h ** pente
        if formants:
            g = g * (0.08 + sum(a * np.exp(-0.5 * ((fh - c) / l) ** 2) for c, l, a in formants))
        y += g * (fh < SR * 0.45) * np.sin(h * ph + r.uniform(0, 6.28))
    if rugosite:
        m = bande(r.normal(size=n), 25, 110); m /= np.abs(m).max(); y *= 1 + rugosite * m
    if souffle:
        b = bande(r.normal(size=n), 300, 5000); b *= 0.35 + 0.65 * (0.5 + 0.5 * np.sin(ph)); y += souffle * b / np.abs(b).max() * np.abs(y).max()
    return y * dur_amp


def frappe(prime, duree, partiels, graine=3, attaque=0.0015, battement=0.35, choc=0.25):
    r = np.random.default_rng(graine); tt = t(duree); y = np.zeros(len(tt))
    for ratio, amp, dec in partiels:
        f = prime * ratio
        if f > SR * 0.45: continue
        for s in (-1, 1): y += amp * 0.5 * np.exp(-tt / (dec * duree)) * np.sin(2 * np.pi * (f + s * battement * ratio * r.uniform(0.6, 1.4)) * tt + r.uniform(0, 6.28))
    c = bande(r.normal(size=len(tt)), 1800, 9000) * np.exp(-tt / 0.012); y += choc * c / np.abs(c).max() * np.abs(y).max()
    fin = np.clip((duree - tt) / (duree * .3), 0, 1) ** 1.5   # s'éteint sans coupure
    return y * np.minimum(1, tt / attaque) * fin


CLOCHE = [(0.5, .55, .42), (1, .8, .30), (1.19, .75, .24), (1.5, .35, .17), (2, 1, .16), (2.52, .35, .10), (2.67, .3, .09), (3.01, .4, .08), (4.17, .28, .05), (5.43, .18, .035), (6.8, .1, .025)]
BOITE = [(1, 1, .30), (2.0, .22, .16), (3.01, .10, .10), (5.4, .20, .05), (8.9, .06, .02)]


# ---------- Ambiances (période L exacte) ----------
def vent(n, force=1.0, feuilles=0.25, graves=1.0):
    y = np.zeros((n, 2)); e1, e2, e3 = lent(n, .12, .25, 1.4), lent(n, .22, .1, 1.8), lent(n, .35, .05, 2.2)
    for c in range(2):
        b = rng.normal(size=n)
        g = forme(b, lambda f: cloche_gauss(f, 260, .9)); m = forme(b, lambda f: cloche_gauss(f, 720, .75)); h = forme(rng.normal(size=n), lambda f: cloche_gauss(f, 3200, .8))
        d = int(.35 * SR) * c
        y[:, c] = graves * g / g.std() * np.roll(e1, d) + .55 * m / m.std() * np.roll(e2 * e1, d) + feuilles * h / h.std() * np.roll(e3 * e1, d)
    return y * force


def chouette(graine=0):
    # Hulotte : une note tenue, un silence, puis une note tremblée.
    def note(d, f, trem, g):
        n = int(d * SR); f0 = courbe([(0, f * .93), (.12, f), (.8, f * .985), (1, f * .9)], n); a = courbe([(0, 0), (.12, 1), (.7, .8), (1, 0)], n)
        if trem: tt = np.arange(n) / SR; a = a * (0.62 + .38 * np.sin(2 * np.pi * 13.5 * tt)); f0 = f0 * (1 + .012 * np.sin(2 * np.pi * 13.5 * tt))
        return voix(f0, a, 4, 2.0, souffle=.05, graine=g)
    y = np.zeros(int(4.6 * SR))
    for q, d, tr in ((0, .85, 0), (2.35, .16, 0), (2.72, 1.55, 1)):
        x = note(d, 805, tr, graine); y[int(q * SR):int(q * SR) + len(x)] += x
    return y


def amb_foret(L=52):
    n = int(L * SR); y = vent(n, .8, .20)
    for g in range(5):
        f, cad, pan = rng.uniform(4050, 4900), rng.uniform(.62, .95), rng.uniform(-.9, .9); k = int(round(L / cad)); vie = lent(n, .05, 0, 1.2)
        for i in range(k):
            q = (i + rng.uniform(-.06, .06)) * L / k; pas = 1 / rng.uniform(31, 34); x = np.zeros(int(.16 * SR)); tt = t(.019)
            for p in range(4):
                j = int(p * pas * SR); w = np.sin(2 * np.pi * f * (1 + .006 * p) * tt) * np.sin(np.pi * tt / .019) ** 1.5 * (.6 + .13 * p); x[j:j + len(w)] += w
            poser(y, x, q % L, .16 * vie[int((q % L) * SR) % n] * rng.uniform(.7, 1), pan)
    ir = salle(3.2, 2600, .05, 5); h = reverbe(chouette(1), ir, .25, .9, 3.0); h /= np.abs(h).max()
    poser(y, h, 11.5, 1.7); poser(y, h[:, ::-1], 37.2, 1.15)
    return y, L


def amb_feu(L=46):
    n = int(L * SR); y = np.zeros((n, 2)); fl = lent(n, 5, .35, 1.0) * lent(n, .3, .5)
    for c in range(2):
        b = rng.normal(size=n); s = forme(b, lambda f: cloche_gauss(f, 230, 1.0)); y[:, c] += .75 * s / s.std() * fl
        s = forme(rng.normal(size=n), lambda f: cloche_gauss(f, 5200, .9)); y[:, c] += .05 * s / s.std() * np.roll(fl, c * 2000)
    dens = lent(n, .5, .08, 2.0); q = 0
    while q < L:
        d = dens[int(q * SR) % n]; q += rng.exponential(.10 / (.25 + 1.6 * d))
        if q >= L: break
        gros = rng.random() < .10; a = rng.pareto(2.4) * .35 + .12; a = min(a, 2.4) * (1.9 if gros else 1)
        dur = rng.uniform(.03, .09) if gros else rng.uniform(.004, .022); m = int((dur * 5) * SR); tt = np.arange(m) / SR
        f = rng.uniform(500, 1500) if gros else rng.uniform(1300, 5200)
        x = rng.normal(size=m) * np.exp(-tt / (dur * .5)); x = bande(x, f * .6, min(f * 1.9, 15000)); x += .5 * np.sin(2 * np.pi * f * tt) * np.exp(-tt / (dur * .35))
        poser(y, x / (np.abs(x).max() + 1e-9), q, a * .95, rng.uniform(-.55, .55))
    y += vent(n, .16, .05)
    return reverbe_boucle(y, salle(.7, 3800, .004, 8), .95, .18), L


def tonnerre(d=9.0, graine=0):
    r = np.random.default_rng(graine); n = int(d * SR); tt = np.arange(n) / SR; e = np.zeros(n)
    for _ in range(9): q = r.uniform(0, 3.4) ** 1.1; e += r.uniform(.3, 1) * np.where(tt > q, np.exp(-(tt - q) / r.uniform(.5, 1.6)), 0) * np.minimum(1, np.maximum(0, tt - q) / .09)
    b = r.normal(size=n); y = bande(b, 45, 260) * 1.6 + bande(b, 200, 800) * .5 * np.exp(-tt / 2.4); y = y / np.abs(y).max() * e / e.max()
    return bord(np.tanh(3.2 * y) * np.exp(-tt / 5), .05, 1.5)


def amb_orage(L=56):
    n = int(L * SR); y = np.zeros((n, 2)); e = lent(n, .1, .6)
    for c in range(2):
        s = forme(rng.normal(size=n), lambda f: cloche_gauss(f, 2600, 1.25) + .35 * cloche_gauss(f, 700, .8)); y[:, c] += .62 * s / s.std() * np.roll(e, c * 9000)
    for _ in range(int(L * 24)):   # gouttes sur les tuiles
        f = rng.uniform(700, 2900); tt = t(.03); x = np.sin(2 * np.pi * f * (1 + 1.2 * tt / .03 * .2) * tt) * np.exp(-tt / rng.uniform(.003, .009)); poser(y, x, rng.uniform(0, L), rng.uniform(.15, 1.0) ** 2 * 2.2, rng.uniform(-.9, .9))
    y += vent(n, .42, .1)
    ir = salle(4.5, 1500, .03, 9)
    for q, g, a in ((8.5, 11, 4.2), (34.0, 12, 3.0)):
        x = reverbe(tonnerre(9, g), ir, .8, .5, 2.5); poser(y, x / np.abs(x).max(), q, a)
    return y, L


def corde(f, d, graine, brill=1100):
    """Note tenue de cordes frottées : plusieurs scies désaccordées, archet lent."""
    r = np.random.default_rng(graine); n = int(d * SR); tt = np.arange(n) / SR; y = np.zeros(n)
    for v in range(4):
        det = 2 ** (r.uniform(-7, 7) / 1200); vib = 1 + .0022 * np.sin(2 * np.pi * r.uniform(4.2, 5.4) * tt + r.uniform(0, 6)) * np.minimum(1, tt / 2)
        ph = 2 * np.pi * np.cumsum(f * det * vib) / SR
        for h in range(1, 26):
            if f * h > 5200: break
            y += np.sin(h * ph + r.uniform(0, 6.28)) / h ** 1.05 / (1 + (f * h / brill) ** 2)
    b = bande(r.normal(size=n), 900, 3800); return y / np.abs(y).max() + .012 * b / b.std()


def note(nom):
    d = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[nom[0]]; d += nom.count('#') - nom[1:].count('b'); return 440 * 2 ** ((d + 12 * (int(nom[-1]) + 1) - 69) / 12)


def amb_mystere(L=56):
    n = int(L * SR); y = np.zeros((n, 2)); accords = [('D3', 'A3', 'F4', 'D4'), ('Bb2', 'F3', 'D4', 'A3'), ('G2', 'D3', 'Bb3', 'D4'), ('A2', 'E3', 'C#4', 'G3')]
    pas = L / 4
    for k, ac in enumerate(accords):
        for j, nn in enumerate(ac):
            d = pas + 5.0; x = corde(note(nn), d, 100 + 10 * k + j, 900 + 120 * j); tt = np.arange(len(x)) / len(x)
            e = np.minimum(1, tt * d / 4.2) ** 1.3 * np.minimum(1, (1 - tt) * d / 4.8) ** 1.3 * (.8 + .2 * np.sin(2 * np.pi * (tt * 1.5 + rng.random())))
            poser(y, x * e, (k * pas - 1.5) % L, (.34, .30, .24, .22)[j], (-.35, .3, -.6, .6)[j])
    melo = [(2.2, 'A4', .8), (4.0, 'D5', .9), (5.8, 'F5', 1), (9.4, 'E5', .7), (16.2, 'D5', .8), (18.0, 'F5', .9), (19.8, 'A5', .8), (23.6, 'G5', .6),
            (30.4, 'Bb4', .8), (32.2, 'D5', .9), (34.0, 'G5', .9), (37.6, 'F5', .6), (44.4, 'E5', .9), (46.2, 'C#5', .8), (48.0, 'A4', .9), (51.6, 'E4', .5)]
    b = np.zeros((n, 2))
    for q, nn, g in melo: poser(b, frappe(note(nn), 4.5, BOITE, int(q * 10), battement=.25, choc=.12), q, .42 * g, rng.uniform(-.3, .3))
    y = reverbe_boucle(y, salle(3.4, 2600, .03, 21), .75, .35) + reverbe_boucle(b, salle(3.8, 4200, .03, 22), .6, .5)
    return y + vent(n, .035, .02), L


def siffle(points, d, graine=0, souffle=.02):
    n = int(d * SR); f = courbe(points, n); a = np.sin(np.pi * np.linspace(0, 1, n)) ** .6; return voix(f, a, 3, 2.3, souffle=souffle, graine=graine)


def oiseau(espece, r):
    if espece == 'merle':
        out = []; f = r.uniform(1700, 2300)
        for _ in range(r.integers(4, 7)):
            f2 = np.clip(f * r.uniform(.8, 1.3), 1500, 3000); d = r.uniform(.12, .34); out += [siffle([(0, f), (.35, f2), (.7, f2 * r.uniform(.93, 1.07)), (1, f2 * r.uniform(.8, 1.1))], d, int(r.integers(9999))), np.zeros(int(r.uniform(.02, .11) * SR))]; f = f2
        for _ in range(r.integers(3, 7)): a = r.uniform(4200, 6000); out += [.35 * siffle([(0, a), (.5, a * 1.12), (1, a * .85)], .045, 1), np.zeros(int(.018 * SR))]
        return np.concatenate(out)
    if espece == 'mesange':
        out = []; a = r.uniform(4300, 4900); k = r.integers(3, 6)
        for _ in range(k): out += [.8 * siffle([(0, a), (1, a * .985)], .11, 2), np.zeros(int(.05 * SR)), siffle([(0, a * .76), (1, a * .75)], .15, 3), np.zeros(int(.07 * SR))]
        return np.concatenate(out)
    out = []
    for _ in range(r.integers(2, 6)): a = r.uniform(3000, 4200); out += [siffle([(0, a * .85), (.3, a * 1.2), (1, a * .8)], r.uniform(.05, .1), 4), np.zeros(int(r.uniform(.12, .35) * SR))]
    return np.concatenate(out)


def amb_jour(L=54):
    n = int(L * SR); y = vent(n, .30, .16); r = np.random.default_rng(77); b = np.zeros((n, 2)); q = 1.2
    while q < L - .5:
        e = r.choice(['merle', 'mesange', 'moineau'], p=[.45, .25, .30]); x = oiseau(e, r); poser(b, x / np.abs(x).max(), q, r.uniform(.25, 1.0) * {'merle': .95, 'mesange': .42, 'moineau': .45}[e], r.uniform(-.85, .85)); q += len(x) / SR * .7 + r.exponential(1.7) + .3
    y += reverbe_boucle(b, salle(1.6, 4200, .02, 31), .6, .5) * 1.25
    c = reverbe(frappe(349, 6, CLOCHE, 7), salle(4, 1700, .05, 32), .12, .9, 3); c /= np.abs(c).max()
    poser(y, c, 27.0, 1.1); poser(y, c, 29.4, .9)
    return y, L


# ---------- Bruitages ----------
VALLEE = salle(3.6, 2200, .06, 41, 9)
PIECE = salle(1.1, 4200, .008, 42)


def loup(base=430, d=3.6, g=0, forme_=0):
    n = int(d * SR); tt = np.arange(n) / SR; r = np.random.default_rng(g)
    pts = [[(0, .62), (.10, .82), (.20, 1.14), (.27, 1.10), (.62, 1.06), (.80, 1.0), (.92, .86), (1, .66)], [(0, .7), (.14, 1.0), (.18, 1.22), (.55, 1.18), (.60, 1.04), (.86, .98), (1, .70)]][forme_]
    f = base * courbe(pts, n) * (1 + .010 * np.sin(2 * np.pi * 5.1 * tt + r.uniform(0, 6)) * np.clip((tt / d - .3) * 2, 0, 1)); j = bande(r.normal(size=n), None, 9); f *= 1 + .006 * j / np.abs(j).max()
    a = courbe([(0, 0), (.05, .35), (.2, .95), (.45, 1), (.75, .85), (.92, .4), (1, 0)], n)
    y = voix(f, a, 12, 1.05, ((520, 210, 1.0), (980, 300, .75), (1750, 480, .28), (2700, 600, .12)), .10, .10, g); return np.tanh(1.4 * y / np.abs(y).max())


def fx_hurlement(): return reverbe(loup(430, 3.7, 2), VALLEE, .35, .75, 1.6)


def fx_hurlement2():
    y = np.zeros((int(5.6 * SR), 2))
    for q, b, d, g, a, p, k in ((0, 405, 3.5, 3, 1, -.35, 0), (1.25, 512, 3.2, 4, .75, .5, 1), (2.5, 455, 2.8, 5, .6, 0, 0)): poser(y, loup(b, d, g, k), q, a, p, False)
    return reverbe(y, VALLEE, .32, .75, 1.6)


def fx_cloche(): return reverbe(frappe(392, 5.0, CLOCHE, 5), salle(2.6, 2600, .02, 51), .8, .30, .4)


def fx_tocsin():
    y = np.zeros((int(4.6 * SR), 2)); q = 0; k = 0
    while q < 3.5: poser(y, frappe(523 if k % 2 else 494, 1.7, CLOCHE, 60 + k, choc=.4), q, 1 if k % 2 == 0 else .82, .12 * (-1) ** k, False); q += .272 + rng.uniform(-.012, .012); k += 1
    return reverbe(y, salle(2.2, 2800, .02, 52), .8, .30, .5)


def fx_aube():
    # Coq : quatre syllabes, source très riche, la troisième monte, la dernière retombe.
    y = np.zeros(int(2.5 * SR)); q = .02
    for d, pts, a, trou in ((.17, [(0, 470), (.4, 640), (1, 560)], .55, .05), (.15, [(0, 600), (.5, 720), (1, 690)], .7, .035), (.30, [(0, 740), (.45, 960), (1, 930)], .95, .02), (1.05, [(0, 930), (.12, 1010), (.45, 930), (.8, 760), (1, 520)], 1.0, 0)):
        n = int(d * SR); e = courbe([(0, 0), (.08, 1), (.75, .85), (1, 0)], n); x = voix(courbe(pts, n), e, 12, .35, ((1350, 420, .7), (2500, 650, 1.0), (3900, 800, .55)), .42, .16, int(d * 100)); i = int(q * SR); y[i:i + n] += a * np.tanh(1.8 * x / np.abs(x).max()); q += d + trou
    z = reverbe(y, salle(1.9, 3200, .05, 53), .55, .5, .9)
    r = np.random.default_rng(6)
    for q in (1.9, 2.35, 2.8): x = oiseau('merle' if q < 2 else 'moineau', r); poser(z, x / np.abs(x).max(), q, .11, r.uniform(-.7, .7), False)
    return z


def fx_grogne():
    d = 3.0; n = int(d * SR); tt = np.arange(n) / SR; r = np.random.default_rng(8)
    cad = courbe([(0, 27), (.35, 41), (.7, 34), (1, 21)], n) * (1 + .10 * lent(n, 7) - .05); ph = np.cumsum(cad) / SR; puls = np.exp(-((ph % 1) * 8)) * (1 + .6 * lent(n, 14))
    s = r.normal(size=n) * puls; o = courbe([(0, .8), (.3, 1.25), (.6, 1.1), (1, .7)], n); y = np.zeros(n)
    for c, l, a in ((210, 90, 1.2), (430, 130, 1.0), (820, 220, .8), (1500, 420, .42), (2600, 700, .2)):   # formants fixes, mélangés par ouverture de gueule
        y += a * bande(s, max(60, c - l), c + l) * (o if c > 400 else 1)
    v = voix(cad * 3, np.ones(n), 18, .8, ((240, 130, 1), (520, 200, .8), (1100, 400, .4)), .5, .2, 9); y = y / y.std() + .8 * v / v.std()
    e = courbe([(0, 0), (.08, .55), (.22, 1), (.42, .7), (.55, .95), (.8, .5), (1, 0)], n); return reverbe(np.tanh(.7 * y) * e, PIECE, .85, .28, .5)


def fx_fusil():
    n = int(.6 * SR); tt = np.arange(n) / SR; r = np.random.default_rng(10); c = bande(r.normal(size=n), 260, 5200) * (np.exp(-tt / .009) + .42 * np.exp(-tt / .075)); g = np.sin(2 * np.pi * (70 * tt + 190 * .03 * (1 - np.exp(-tt / .03)))) * np.exp(-tt / .07)
    x = np.tanh(3.2 * (c * 1.5 + .28 * g)) * np.exp(-tt / .16); y = np.zeros((int(1.9 * SR), 2)); poser(y, x, .01, 1, 0, False)
    for q, a, p, fc in ((.31, .30, -.6, 2100), (.58, .20, .65, 1500), (.97, .12, -.4, 1100), (1.32, .07, .4, 850)): poser(y, bande(x, 140, fc), q, a, p, False)
    return reverbe(y, VALLEE, .85, .30, .9)


def fx_mort():
    n = int(2.2 * SR); tt = np.arange(n) / SR; f = 48 + 60 * np.exp(-tt / .07); b = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / .55); x = bande(np.tanh(6 * b), 90, 900) * 1.1 + .25 * np.tanh(3.2 * b); r = np.random.default_rng(12)
    for q in (110, 116.5, 164.8, 233.1, 311.1):
        for h in range(1, 9): x += .21 / h ** .75 * np.sin(2 * np.pi * q * h * (1 + .0004 * h * h) * tt + r.uniform(0, 6)) * np.exp(-tt / (1.1 / h ** .55))
    s = bande(r.normal(size=n), 300, 2600) * courbe([(0, 0), (.01, .5), (.06, .15), (.4, .06), (1, 0)], n); return reverbe(x + .55 * s, salle(2.8, 1800, .02, 54), .8, .38, .6)


def fx_coeur():
    y = np.zeros(int(1.5 * SR))
    for q, a, f in ((.02, 1, 62), (.27, .72, 74), (.82, .95, 62), (1.07, .68, 74)):
        tt = t(.22); x = np.sin(2 * np.pi * (f * tt + 1.6 * (1 - np.exp(-tt / .02)))) * np.exp(-tt / .055); x = bande(np.tanh(9 * x), 110, 620) * 1.2 + .15 * np.tanh(4 * x) + .35 * bande(rng.normal(size=len(tt)), 180, 700) * np.exp(-tt / .018); i = int(q * SR); y[i:i + len(x)] += a * x
    return y


def fx_tic():
    tt = t(.13); return .8 * np.sin(2 * np.pi * 1180 * tt) * np.exp(-tt / .012) + .5 * np.sin(2 * np.pi * 2060 * tt) * np.exp(-tt / .007) + .4 * bande(rng.normal(size=len(tt)), 1500, 7000) * np.exp(-tt / .0022)


def fx_gong(): return reverbe(frappe(622, 2.2, CLOCHE, 9, choc=.35) + .5 * np.pad(frappe(622, 1.75, CLOCHE, 10, choc=.35), (int(.45 * SR), 0))[:int(2.2 * SR)], PIECE, .9, .22, .3)


def fx_volets():
    y = np.zeros(int(1.25 * SR)); r = np.random.default_rng(14)
    def bois(a, f):
        tt = t(.24); x = sum(g * np.sin(2 * np.pi * f * k * tt + r.uniform(0, 6)) * np.exp(-tt / (.05 / k ** .5)) for k, g in ((1, 1), (1.62, .7), (2.41, .5), (3.9, .3), (6.1, .15))); return a * (x + 1.3 * bande(r.normal(size=len(tt)), 250, 3800) * np.exp(-tt / .011))
    for q, a, f in ((.02, .8, 205), (.36, 1.0, 172), (.41, .3, 260)): x = bois(a, f); i = int(q * SR); y[i:i + len(x)] += x
    for q, f in ((.74, 2300), (.82, 1750)): tt = t(.1); x = (np.sin(2 * np.pi * f * tt) + .6 * np.sin(2 * np.pi * f * 1.73 * tt)) * np.exp(-tt / .016) * .45 + .3 * bande(r.normal(size=len(tt)), 2000, 8000) * np.exp(-tt / .003); i = int(q * SR); y[i:i + len(x)] += x
    return reverbe(y, PIECE, .9, .25, .35)


def souffleur(suite, g=0):
    """Flûte : notes liées, vibrato tardif, souffle."""
    d = sum(x[1] for x in suite); n = int(d * SR); f = np.zeros(n); a = np.zeros(n); vib = np.zeros(n); i = 0
    for nn, du in suite:
        m = int(du * SR); m = min(m, n - i); f[i:i + m] = note(nn); a[i:i + m] = courbe([(0, .55), (.12, 1), (.8, .9), (1, .55)], m); vib[i:i + m] = np.clip((np.arange(m) / SR - .22) * 3, 0, 1); i += m
    f[i:] = f[i - 1]; k = int(.045 * SR) | 1; w = np.hanning(k); w /= w.sum(); f = np.convolve(np.pad(f, k // 2, 'edge'), w, 'valid'); tt = np.arange(n) / SR
    f = f * (1 + .006 * vib * np.sin(2 * np.pi * 5.2 * tt)); a = a * (1 + .10 * vib * np.sin(2 * np.pi * 5.2 * tt + 1)) * courbe([(0, 0), (.02, 1), (.93, 1), (1, 0)], n); r = np.random.default_rng(g)
    ph = 2 * np.pi * np.cumsum(f) / SR; y = sum(c * np.sin(h * ph) for h, c in ((1, 1), (2, .34), (3, .13), (4, .05), (5, .025))); b = r.normal(size=n); b = bande(b, 700, 6000); return (y + .028 * b / b.std() * (1 + .6 * np.sin(ph))) * a


def fx_flute(): return reverbe(souffleur([('D5', .42), ('F5', .30), ('G5', .30), ('A5', .72), ('C6', .22), ('B5', .22), ('G5', .30), ('A5', .95)], 1), salle(2.6, 3600, .03, 55), .6, .5, 1.0)


def fx_potion():
    y = np.zeros(int(1.25 * SR)); r = np.random.default_rng(16)
    for i, q in enumerate(np.sort(r.uniform(0, .75, 11))): d = r.uniform(.035, .075); tt = t(d); f0 = r.uniform(420, 900); x = np.sin(2 * np.pi * (f0 * tt + f0 * .9 * tt ** 2 / d / 2)) * np.sin(np.pi * tt / d) ** 1.2; j = int(q * SR); y[j:j + len(x)] += x * r.uniform(.4, .9)
    v = frappe(2350, .5, [(1, 1, .25), (1.93, .5, .14), (2.84, .35, .09), (4.1, .2, .05)], 17, battement=2, choc=.3); j = int(.72 * SR); y[j:j + len(v)] += .75 * v[:len(y) - j]; return reverbe(y, PIECE, .85, .3, .3)


def fx_plume():
    y = np.zeros(int(1.6 * SR)); r = np.random.default_rng(18)
    for k in range(6): d = .085; n = int(d * SR); x = bande(r.normal(size=n), 220, 2600) * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.4; i = int((.02 + .118 * k) * SR); y[i:i + n] += x * (.9 - .1 * k) * .55
    for q, d, a in ((.80, .30, 1.0), (1.18, .24, .7)): n = int(d * SR); x = voix(courbe([(0, 390), (.2, 470), (1, 365)], n), courbe([(0, 0), (.1, 1), (.7, .85), (1, 0)], n), 22, .25, ((1150, 330, 1), (1900, 450, .85), (3200, 700, .35)), .85, .5, 19); i = int(q * SR); y[i:i + n] += a * np.tanh(2.2 * x / np.abs(x).max()) * .8
    return reverbe(y, salle(1.8, 2800, .03, 56), .7, .35, .6)


def nappe(accord, d, g=0, brill=1500):
    y = np.zeros((int(d * SR), 2))
    for j, nn in enumerate(accord): x = corde(note(nn), d, 200 + g + j, brill); poser(y, x * courbe([(0, 0), (.25, 1), (.6, .85), (1, 0)], len(x)), 0, .22, (-.5, .5, -.2, .2, 0)[j % 5], False)
    return y


def fx_victoire_village():
    y = np.zeros((int(5.0 * SR), 2)); y += nappe(('G3', 'D4', 'B4', 'G4'), 5.0, 0, 1900)[:len(y)]
    for q, nn, a in ((0, 'G4', 1), (.28, 'B4', .9), (.56, 'D5', .95), (.98, 'G5', 1), (1.7, 'E5', .75), (2.05, 'D5', .75), (2.45, 'G4', .9), (2.45, 'B4', .8)): poser(y, frappe(note(nn), 2.5, CLOCHE, int(q * 100) + 3, choc=.2), q, .42 * a, rng.uniform(-.4, .4), False)
    return reverbe(y, salle(2.6, 3600, .02, 57), .8, .35, .6)


def fx_victoire_loups():
    y = np.zeros((int(5.8 * SR), 2)); r = np.random.default_rng(20)
    for q, a, f in ((0, 1, 82), (.55, .6, 98), (.82, .7, 98), (1.4, 1, 82), (1.95, .6, 98), (2.22, .75, 98), (2.8, 1, 82), (3.35, .7, 98), (3.62, .8, 98), (4.2, 1.15, 74)):
        tt = t(.7); x = np.sin(2 * np.pi * (f * tt + 2.4 * (1 - np.exp(-tt / .03)))) * np.exp(-tt / .20); x = bande(np.tanh(6 * x), 90, 700) * .9 + .25 * np.tanh(3 * x) + .55 * bande(r.normal(size=len(tt)), 220, 2200) * np.exp(-tt / .028) + .22 * np.sin(2 * np.pi * f * 2.3 * tt) * np.exp(-tt / .1); poser(y, x, q, a * .8, r.uniform(-.25, .25), False)
    h = reverbe(loup(415, 3.2, 21), VALLEE, .25, .8, 1.0); poser(y, h / np.abs(h).max(), .9, .62, 0, False); h = reverbe(loup(498, 2.6, 22, 1), VALLEE, .25, .8, 1.0); poser(y, h / np.abs(h).max(), 2.3, .5, .3, False)
    return reverbe(y, salle(2.4, 2400, .02, 58), .85, .28, .5)


def fx_victoire_solo():
    y = nappe(('D3', 'A3', 'F4', 'E4'), 5.2, 40, 1000)
    for q, nn in ((.1, 'D5'), (.55, 'A5'), (1.0, 'F5'), (1.7, 'E5'), (2.15, 'C#5'), (2.6, 'D5'), (3.5, 'A4')): poser(y, frappe(note(nn), 2.4, BOITE, int(q * 50) + 2, battement=.5, choc=.15), q, .55, rng.uniform(-.3, .3), False)
    return reverbe(y, salle(3.0, 3600, .03, 59), .7, .45, .7)


# ---------- Export ----------
def mesurer(f):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    fin = r[r.rfind('Summary'):]; g = lambda k: float(fin.split(k)[1].split()[0]) if k in fin else float('nan')
    return g('I:'), g('Peak:')


def ecrire(nom_, y, cible, debit, mono, boucle=None):
    y = np.asarray(y, float); y = np.stack([y, y], 1) if y.ndim == 1 else y; y = y - y.mean(0)
    if boucle: ext = int(.30 * SR); y = np.concatenate([y[-ext:], y, y[:ext]])
    else:
        y = sosfiltfilt(butter(2, 45, 'high', fs=SR, output='sos'), np.pad(y, ((0, 0), (0, 0))), axis=0); env = np.abs(y).max(1); fin = np.where(env > env.max() * .004)[0][-1]; y = bord(y[:fin + int(.02 * SR)], .002, min(.25, len(y) / SR * .15))
    if mono: y = y.mean(1, keepdims=True)
    y = y / np.abs(y).max() * .5
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'a.wav'); wavfile.write(w, SR, (y * 32767).astype(np.int16)); lufs, _ = mesurer(w)
        court = len(y) < .45 * SR; gain = db(cible - lufs) if not court and np.isfinite(lufs) else .7 / np.abs(y).max()
        z = y * gain; seuil = db(-4.0)
        if np.abs(z).max() > seuil:   # limiteur doux
            k = int(.004 * SR); e = np.abs(z).max(1); from_ = np.lib.stride_tricks.sliding_window_view(np.pad(e, k), 2 * k + 1).max(1); g = np.minimum(1, seuil / np.maximum(from_, 1e-9)); w2 = np.hanning(2 * k + 1); w2 /= w2.sum(); g = np.convolve(np.pad(g, k, 'edge'), w2, 'valid'); z = z * g[:, None]
        wavfile.write(w, SR, (np.clip(z, -1, 1) * 32767).astype(np.int16)); f = os.path.join(OUT, nom_)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-codec:a', 'libmp3lame', '-b:a', debit, *(['-joint_stereo', '1'] if not mono else []), f], check=True)
    lufs, pic = mesurer(f); print(f'{nom_:28s} {len(y) / SR:6.2f} s  {os.path.getsize(f) / 1024:6.0f} Ko  {lufs:6.1f} LUFS  crête {pic:5.1f} dB', flush=True); return len(y) / SR


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); fiche = os.path.join(OUT, 'sons.json'); S = json.load(open(fiche)) if os.path.exists(fiche) else {'ambiances': {}, 'effets': {}}
    for k, f in list(globals().items()):
        if k.startswith('amb_') and callable(f) and (not SEUL or k in SEUL):
            y, L = f(); ecrire(k + '.mp3', y, -28 if k == 'amb_mystere' else -30, '96k', False, L); S['ambiances'][k[4:]] = {'f': k + '.mp3', 'debut': .15, 'fin': round(.15 + int(L * SR) / SR, 6)}
        if k.startswith('fx_') and callable(f) and (not SEUL or k in SEUL):
            d = ecrire(k + '.mp3', f(), -18, '80k', True); S['effets'][k[3:]] = {'f': k + '.mp3', 'd': round(d, 3)}
    json.dump(S, open(fiche, 'w'), ensure_ascii=False, indent=1)
