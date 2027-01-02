#!/usr/bin/env python3
"""Compose et monte les bruitages, les musiques et les ambiances du jeu.

De vrais enregistrements libres (loups, cloches, portes, orages…) et un vrai orchestre joué note à note, en stéréo.
Usage : SOURCES=/dossier/des/sons python3 outils/fabriquer_sons.py [nom ...]
SOURCES contient vsco/ (sgossner/VSCO-2-CE), vcsl/ (sgossner/VCSL), esc50/ et esc-git/ (extraits ESC-50), antum/ (AntumMT/mod-sounds), et coqs/ (trois chants de coq d'ESC-50, déjà coupés).
Les auteurs et licences sont dans CREDITS.md. Demande numpy, scipy, soundfile et ffmpeg.
"""
import json, sys
from orchestre import *

ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio'); SEUL = set(sys.argv[1:])
F, NIVEAU = {}, {}
def fx(cible=-13.0, debit='112k'):
    def d(f): F[f.__name__] = f; NIVEAU[f.__name__] = (cible, debit); return f
    return d

# Comme au cinéma, mais court : au-delà, le son s'éteint en douceur et la partie continue.
COURT = {'mort': 3.7, 'hurlement': 4.6, 'hurlement2': 4.8, 'aube': 4.9, 'cloche': 3.0, 'tocsin': 3.9, 'grogne': 2.7, 'fusil': 2.4, 'gong': 2.7, 'volets': 2.6, 'flute': 3.3, 'potion': 2.2, 'plume': 1.9, 'verdict': 2.8, 'revele': 2.4, 'chouette': 2.2, 'reussi': 2.7, 'rate': 2.5,
         'victoire_village': 8.0, 'victoire_loups': 8.0, 'victoire_solo': 7.6, 'fete_an': 5.4, 'fete_halloween': 5.2, 'fete_noel': 5.2, 'fete_amour': 5.2}
def abreger(n, x): d = COURT.get(n); return x if not d or len(x) <= d * SR else fondu(x[:int(d * SR)], .0005, d * .36)

# ---------- Briques ----------
def coup(g=1.0, cymbale=.5, grave=1.0, queue=2.4):   # le grand coup : grosse caisse, poussée grave, cuivres très brefs au loin, cymbale
    y = toile(queue); poser(y, a_niveau(fondu(coupe(attaque(perc('bdrum_fff_1')), 0, queue), .001, .6), -12, .1), 0, g); poser(y, sous(1.5, 84, 36), 0, grave * g)
    if cymbale: poser(y, a_niveau(fondu(coupe(attaque(perc('susCymb1-hit_f_rr1')), 0, queue), .001, 1.0), -24, .2), 0, cymbale * g)
    return y
def montee(d, force=1.0, notes=(38, 45, 50)):   # un roulement et des cordes qui enflent, puis plus rien
    y = toile(d); r = a_niveau(coupe(perc('bdrum_roll_long1'), 2, 2 + d), -18); poser(y, courbe(r, (0, .05), (d * .6, .4), (d, 1)), 0, force)
    for k, n in enumerate(notes): x = (CELLOS_T if n < 55 else VIOLONS_T)(n, d, 2); poser(y, courbe(x, (0, .04), (d * .55, .3), (d, 1)), 0, .5 * force, (-.35, .3, 0)[k % 3])
    c = a_niveau(perc('susCymb1-cresc-Short'), -20); i = int(np.argmax(np.abs(bande(c, 2000)).max(1))); c = c[max(0, i - int(d * SR)):i]; poser(y, c, d - len(c) / SR, .55 * force); return fondu(y, .02, .015)
def envol(x, d): r = envers(coupe(attaque(x), 0, d)); return fondu(courbe(r, (0, 0), (d * .7, .35), (d, 1)), .02, .006)   # le son joué à l'envers : il aspire, puis éclate
def loup(h=0, g=-16): return a_niveau(fondu(bande(hauteur(antum('wolf_howl'), h), 170, 7000), .03, .5), g)
def glas(h=0, g=-15): return a_niveau(fondu(hauteur(coupe(esc('5-219044-A'), 1.53, 5.0), h), .003, 1.4), g, .3)
def porte(h=0, k='door_close_01'): return a_niveau(attaque(hauteur(antum(k), h)), -12, .08)
def accord(y, t, notes, d, g=.5, force=None, familles=None):
    for k, n in enumerate(notes): i = (BASSE if n < 38 else CELLOS if n < 55 else ALTOS if n < 64 else VIOLONS) if familles is None else familles[k % len(familles)]; poser(y, i(n, d, force, lache=.5, prise=.06), t, g, (-.45, -.15, .2, .5, 0)[k % 5])

# ---------- La nuit ----------
def _nuit(h, seconde):
    y = toile(7.2)
    for n, p, g in ((33, -.1, .7), (38, -.4, .55), (45, .35, .45)): poser(y, courbe((BASSE_T if n < 36 else CELLOS_T)(n, 5.6, 1, lache=1.2), (0, .15), (1.6, 1), (4, .7), (6.8, 0)), 0, g, p)
    poser(y, vallee(loup(h), .55), .35, 1.25, -.35)
    if seconde: poser(y, vallee(bande(loup(h + 3, -24), 260, 2400), 1.1, .5), 2.9, .9, .6)
    for t, n, d in ((3.1, 62, .9), (4.0, 65, .9), (4.9, 64, 1.5)): poser(y, echo(CORS(n, d, 1, lache=.4, prise=.05), 2.6, .8, 2600), t, .34, .2)
    return fondu(y, .05, 1.5)
@fx(-14)
def hurlement(): return [_nuit(0, 1), _nuit(-3, 1)]
@fx(-13)
def hurlement2():   # la meute répond de toutes parts
    y = toile(8)
    for t, h, g, p in ((0, -3, 1, -.5), (1.3, 1, .8, .55), (2.5, -6, .9, 0), (3.4, 3, .5, -.7)): poser(y, vallee(loup(h), .6), t, g, p)
    for n in (26 + 12, 45, 46): poser(y, courbe(CELLOS_T(n, 6, 2, lache=1.5), (0, .05), (3.2, 1), (7.5, 0)), 0, .4)
    return fondu(y, .03, 1.6)
@fx(-12)
def volets():   # les volets grincent, claquent, et la nuit tombe d'un coup
    l = []
    for a, h in ((.35, 0), (.9, -2)):
        y = toile(3.4); g = a_niveau(fondu(coupe(bande(hauteur(antum('door_creak'), h), 160), a, a + 1.0), .05, .05), -16); poser(y, g, 0, .9, -.6); poser(y, hauteur(g, 2), .1, .6, .6)
        for t, p, k in ((.96, -.7, -2), (1.2, .7, -4)): poser(y, porte(k), t, 1, p); poser(y, porte(k - 5, 'door_close_02'), t, .7, p); poser(y, sous(.6, 90, 45), t, .45)
        poser(y, coup(.4, .2, .6, 2.1), 1.2); poser(y, glas(-7, -22), 1.25, .5); l.append(fondu(echo(y, 1.8, .22)[:int(3.4 * SR)], .01, .9))
    return l
@fx(-15)
def chouette(): return vallee(a_niveau(fondu(bande(antum('owl_hoot'), 200), .01, .2), -16), .4)[:int(2.6 * SR)]
@fx(-13)
def grogne():   # une bête énorme, tout près
    y = toile(4.2); a, b, c = antum('bear_01'), antum('bear_02'), antum('lion_bellow'); poser(y, a_niveau(fondu(hauteur(a, -5)), -15), 0, 1, -.3); poser(y, a_niveau(fondu(hauteur(b, -6)), -14), 1.3, 1, .3); poser(y, a_niveau(fondu(coupe(hauteur(c, -4), 0, 3), .05, .6), -19), .1, .8)
    for n in (26, 27): poser(y, courbe(hauteur(TROMBONE(n + 12, 3, 1, lache=.8), -12 if n == 26 else -12), (0, 0), (1.4, 1), (3.8, 0)), 0, .4)
    return fondu(echo(y, 1.6, .25, 3000)[:int(4.2 * SR)], .01, .8)

# ---------- Les cloches ----------
@fx(-13)
def cloche():
    l = []
    for x in (glas(), a_niveau(fondu(hauteur(coupe(esc('2-59565-A'), .96, 2.75), -3), .003, .9), -15, .3)): y = toile(4.4); poser(y, x, 0); poser(y, sous(1.0, 70, 42), 0, .5); poser(y, CELLOS_S(38, None, 2), 0, .5); l.append(fondu(echo(y, 2.8, .4, 4000)[:int(4.4 * SR)], .002, 1.5))
    return l
@fx(-15)
def tocsin():   # la cloche s'affole, les tambours suivent
    y = toile(5.8); x = a_niveau(fondu(coupe(esc('2-59565-A'), .96, 2.72), .003, .5), -16, .2)
    for k in range(10): t = .05 + k * .46; poser(y, x, t, .85 + .2 * (k % 2 == 0), -.3 if k % 2 else .3); poser(y, a_niveau(attaque(perc('bdrum_f_1')), -16, .1), t, .45 + .05 * k)
    for n in (50, 57, 62): poser(y, courbe((CELLOS_T if n < 55 else VIOLONS_T)(n, 4.6, 2), (0, .1), (4.4, .9), (5.4, 0)), 0, .35)
    return fondu(echo(y, 2, .2)[:int(5.8 * SR)], .004, 1.0)

# ---------- Le jour ----------
@fx(-14, '128k')
def aube():   # le coq, puis la lumière monte dans les cordes
    l = []
    for i, k in enumerate(('', '2', '3')):
        y = toile(7.0); poser(y, vallee(a_niveau(fondu(lire(f'{S}/coqs/coq{k}.wav'), .01, .4), -15), .2), .1, 1.0, (-.25, .25, 0)[i])
        for n, t, d in ((50, .9, 5), (57, 1.3, 4.6), (62, 1.8, 4.1), (66, 2.4, 3.5), (69, 3.0, 2.9), (74, 3.5, 2.4)): poser(y, courbe((CELLOS if n < 55 else ALTOS if n < 64 else VIOLONS)(n, d, 1, lache=1.1, prise=.6), (0, .2), (d * .7, 1), (d + 1, .2)), t, .34, (n - 62) / 30)
        for j, n in enumerate((62, 66, 69, 74, 78, 81)): poser(y, HARPE(n, 2.2), 2.6 + j * .16, .34, -.5 + j * .2)
        poser(y, FLUTE(81 + 5 * (i == 1), 1.5, lache=.5, prise=.08), 4.1, .26, .3); l.append(fondu(echo(y, 2.4, .3, 7000)[:int(7 * SR)], .01, 1.5))
    return l

# ---------- La mort ----------
@fx(-11, '128k')
def mort():   # un coup qui arrête le cœur, puis le glas
    l = []
    for k in range(3):
        y = toile(5.6); poser(y, envol(perc('gongHit_f'), .55), 0, 2.2); t = .55; poser(y, coup(1, .7, 1.1, 3), t)
        for n, g in ((38, .9), (39, .7), (45, .6), (51, .45)): poser(y, TROMBONE_S(n, .5, 4, lache=.35), t, g, (n - 44) / 9)
        poser(y, TUBA(33 + k % 2, 1.6, 3, lache=.8), t, .8); poser(y, fondu(coupe(attaque(perc('gongHit_fff')), 0, 4.8), .002, 2), t, .5)
        for n in (38, 44, 50): poser(y, courbe(CELLOS_T(n, 2.6, 1, lache=1), (0, 1), (3.2, 0)), t + .1, .3)
        poser(y, vallee(glas(-5 - 2 * (k == 2), -17), .4), t + 1.5, .95)
        if k == 0: c = a_niveau(bande(antum('crow_caw'), 300), -20); poser(y, vallee(c, .6), t + 2.3, .7, -.6); poser(y, vallee(hauteur(c, -1), .6), t + 2.95, .5, .6)
        if k == 1: poser(y, a_niveau(fondu(bande(coupe(esc('5-157204-A'), .5, 4.4), 150), 1.0, 1.2), -23), t + .7, .9)
        if k == 2: poser(y, vallee(a_niveau(hauteur(bande(antum('owl_hoot'), 200), -2), -20), .6), t + 2.5, .8, .5)
        l.append(fondu(echo(y, 2.2, .16)[:int(5.6 * SR)], .004, 1.5))
    return l
@fx(-10)
def fusil():   # le coup, puis la vallée le renvoie
    l = []
    for n in ('rifle_fire_03', 'rifle_fire_01'):
        x = a_niveau(attaque(antum(n)), -9, .05); y = toile(3.6); poser(y, fondu(x, .001, .4), 0); poser(y, a_niveau(attaque(antum('explosion_02')), -14, .08), 0, .55); poser(y, sous(.7, 120, 45), 0, .9)
        for t, g, p in ((.42, .3, .8), (.95, .17, -.8), (1.6, .1, .5)): poser(y, bande(x, 150, 1500), t, g, p)
        l.append(fondu(echo(y, 2.6, .3, 2600)[:int(3.6 * SR)], .0005, 1.2))
    return l

# ---------- Le temps et le verdict ----------
@fx(-17)
def tic():   # chaque seconde compte : un tic, et un cœur
    y = toile(.62); a = a_niveau(fondu(coupe(attaque(esc('1-62849-A')), 0, .12), .001, .05), -15, .03); poser(y, bande(a, 400), 0, 1.3); poser(y, a_niveau(fondu(coupe(attaque(perc('bdrum_muted_mp_1')), 0, .5), .001, .2), -16, .08), 0, .8); return y
@fx(-11)
def gong(): y = toile(4.6); poser(y, fondu(coupe(attaque(perc('gongHit_fff')), 0, 4.6), .001, 2.4), 0, 2.4); poser(y, coup(.7, .2, .9, 2.4), 0); return y
@fx(-13)
def suspense(): return montee(2.9, 1, (38, 45, 51, 62, 63))   # avant le nom du condamné
@fx(-11)
def verdict():   # le nom tombe
    y = toile(3.4); poser(y, coup(1, .8, 1, 3.2), 0)
    for n, g in ((38, .9), (45, .8), (50, .7), (53, .6)): poser(y, TROMBONE_S(n, .6, 4, lache=.5), 0, g, (n - 45) / 10)
    for n in (62, 65): poser(y, VIOLONS_S(n, None, 2), 0, .8)
    poser(y, CORS(50, 1.4, 3, lache=.9), 0, .6, -.3); return fondu(echo(y, 2.2, .25)[:int(3.4 * SR)], .001, 1.2)
@fx(-14)
def revele():   # une carte se retourne : l'air est aspiré, puis la harpe éclate
    y = toile(3.2); poser(y, envol(perc('susCymb1-hit_mp_rr1'), .6), 0, 1.6); poser(y, souffle(.5, 300, 6000, .8), .1, .5); t = .6; poser(y, coup(.45, .2, .5, 1.8), t)
    for j, n in enumerate((50, 57, 62, 65, 69, 74, 77, 81)): poser(y, HARPE(n, 2), t + j * .034, .5, -.6 + j * .17)
    return fondu(echo(y, 2, .3, 8000)[:int(3.2 * SR)], .01, 1.2)
@fx(-15)
def coeur(): y = toile(1.1); battement(y, .01, 1); return y

# ---------- Les pouvoirs ----------
@fx(-15)
def flute():   # le charme : flûte et harpe
    y = toile(5.6); t = .05
    for n, d in ((74, .5), (77, .3), (76, .3), (81, 1.5), (79, .35), (77, .35), (74, 1.6)): poser(y, FLUTE(n, d, lache=.3, prise=.04), t, .8, .15); t += d
    for j, n in enumerate((50, 57, 62, 65)): poser(y, HARPE(n, 3), .05 + j * .09, .5, -.4); poser(y, HARPE(n - 2, 3), 2.5 + j * .09, .45, -.4)
    return fondu(echo(y, 2.4, .4, 7000)[:int(5.6 * SR)], .01, 1.2)
@fx(-15)
def potion():   # le verre, le liquide, et quelque chose qui scintille
    l = []
    for i, (e, a, z) in enumerate((('1-50625-A', .72, 2.5), ('5-205589-A', .42, 2.4))):
        y = toile(3.0); poser(y, a_niveau(fondu(coupe(esc(e), a, z), .02, .35), -17), 0, 1, -.2); poser(y, a_niveau(attaque(perc('bubbles')), -22), .9, .8, .3); poser(y, a_niveau(perc('glock_fx_up_pentatonic_med_0' + str(i + 1)), -23), .7, .6, .5); poser(y, a_niveau(attaque(perc('Triangle6-HitFM_v1')), -25, .2), 0, .5); l.append(fondu(echo(y, 1.8, .25, 9000)[:int(3 * SR)], .005, .9))
    return l
@fx(-18)
def plume(): y = toile(2.5); p = fondu(antum('pencil_write'), .01, .05); poser(y, a_niveau(p, -17), 0); poser(y, a_niveau(coupe(p, .2, .9), -17), 1.35); poser(y, souffle(.3, 800, 6000), 1.1, .2); return fondu(y, .01, .2)
@fx(-14)
def toc(): x = a_niveau(fondu(coupe(attaque(esc('2-133889-A')), 0, .32), .001, .1), -12, .06); y = toile(.5); poser(y, x, 0); poser(y, a_niveau(attaque(hauteur(antum('door_knock_01'), -2))[:int(.2 * SR)], -16, .05), 0, .6); return fondu(y, .001, .1)

# ---------- Les mini-jeux ----------
@fx(-13)
def reussi():   # une petite fanfare, et la foule
    y = toile(3.8)
    for t, l, d in ((0, (62, 66, 69), .16), (.18, (62, 66, 69), .16), (.36, (66, 69, 74), 1.1)):
        for n in l: poser(y, CORS_S(n - 12, None, 3) if d < .5 else CORS(n - 12, d, 3, lache=.5), t, .6, (n - 68) / 12); poser(y, VIOLONS_S(n, None, 2), t, .6)
    for j, n in enumerate((74, 78, 81, 86)): poser(y, HARPE(n, 1.6), .36 + j * .05, .5, .3)
    poser(y, a_niveau(attaque(perc('bdrum_f_1')), -15, .1), .36, .8); poser(y, a_niveau(fondu(coupe(esc('5-221567-A'), .2, 3.6), .4, 1.4), -19), .3, .8); return fondu(echo(y, 1.6, .2)[:int(3.8 * SR)], .002, 1.2)
@fx(-14)
def rate():   # le trombone s'effondre, et quelqu'un ricane
    y = toile(3.6); t = 0
    for n, d in ((58, .3), (57, .3), (56, .3)): poser(y, TROMBONE_V(n, d, 2, lache=.08), t, 1, -.15); t += d + .05
    n = 55; x = TROMBONE_V(n, 1.2, 2, lache=.3); i = np.cumsum(2 ** (-np.linspace(0, 1, len(x)) ** 2 * 3.5 / 12)); i = i[i < len(x) - 1]; poser(y, fondu(np.stack([np.interp(i, np.arange(len(x)), x[:, k]) for k in (0, 1)], 1), .005, .3), t, 1, -.15)
    poser(y, a_niveau(fondu(antum('laugh_evil_02'), .01, .2), -18), 1.7, .8, .4); return fondu(echo(y, 1.3, .18)[:int(3.6 * SR)], .004, .6)

# ---------- La fin ----------
@fx(-16, '128k')
def victoire_village():   # le thème en majeur, les cloches et la foule
    y = toile(9.2); c = a_niveau(esc('5-201170-A'), -18)
    for t, l, d in ((0, (50, 57, 62, 66), .8), (.85, (54, 57, 62, 69), .4), (1.27, (52, 57, 61, 64), .4), (1.7, (50, 57, 66, 69), 1.7), (3.45, (55, 59, 62, 67), .8), (4.3, (57, 61, 64, 69), .8), (5.15, (50, 57, 62, 66, 69, 74), 2.6)):
        accord(y, t, l, d, .5, 2); [poser(y, CORS(n, d, 3, lache=.4, prise=.02), t, .5, (n - 60) / 20) for n in l[1:3]]; poser(y, a_niveau(attaque(perc('bdrum_f_1')), -16, .1), t, .7); poser(y, TUBA(l[0] - 12, d, 2, lache=.3), t, .5)
    for t, n, d in ((0, 74, .8), (.85, 78, .4), (1.27, 76, .4), (1.7, 81, 1.7), (3.45, 83, .8), (4.3, 81, .8), (5.15, 86, 2.6)): poser(y, VIOLONS(n, d, 2, lache=.4, prise=.03), t, .7, .2)
    poser(y, a_niveau(fondu(coupe(attaque(perc('susCymb1-hit_f_rr2')), 0, 4), .001, 2), -22, .3), 5.15, .8); poser(y, fondu(c, .1, 1), 1.7, .6, -.4); poser(y, fondu(c, .1, 1.5), 4.9, .6, .4); poser(y, a_niveau(fondu(esc('5-221568-A'), .8, 2), -20), 3.6, .9); return fondu(echo(y, 2.4, .25, 7000)[:int(9.2 * SR)], .004, 2)
@fx(-14.5, '128k')
def victoire_loups():   # le même thème, en bas et de travers, et toute la meute
    y = toile(9.4); poser(y, a_niveau(fondu(antum('wolf_snarl'), .02, .4), -16), 0, .8, -.4)
    for t, n, d in ((.5, 38, .9), (1.4, 41, .45), (1.85, 40, .45), (2.3, 45, 1.5), (3.8, 46, .9), (4.7, 45, .9), (5.6, 38, 2.2)):
        poser(y, TROMBONE(n, d, 3, lache=.3, prise=.01), t, .8, -.2); poser(y, CORS(n + 12, d, 3, lache=.3, prise=.02), t, .55, .3); poser(y, TUBA(max(29, n - 12), d, 3, lache=.3), t, .7); poser(y, a_niveau(attaque(perc('bdrum_ff_1')), -14, .1), t, .8); poser(y, CELLOS_T(n, d, 2, lache=.3), t, .5, .5)
    poser(y, coup(1, .8, 1, 3), 5.6)
    for t, h, g, p in ((2.4, -3, .9, -.6), (3.4, 0, .7, .6), (4.5, -6, .8, 0), (5.7, 2, .8, -.3), (6.2, -2, .9, .5)): poser(y, vallee(loup(h), .5), t, g, p)
    return fondu(echo(y, 2.2, .18, 5000)[:int(9.4 * SR)], .01, 2)
@fx(-14, '128k')
def victoire_solo():   # un seul rit : l'orgue, le tonnerre
    y = toile(8.4); orgue = lambda n, d: fondu(ORGUE(n, d), .01, .3)
    for t, l, d in ((0, (38, 50, 53, 57, 62), .5), (.55, (38, 50, 53, 57, 62), .2), (.8, (41, 50, 56, 59, 65), 1.1), (2.0, (38, 50, 53, 57, 62, 69), 3.2)):
        for n in l: poser(y, orgue(n, d), t, .5, (n - 52) / 30)
        poser(y, a_niveau(attaque(perc('bdrum_ff_1')), -15, .1), t, .6)
    poser(y, a_niveau(fondu(antum('thunder_01'), .02, 1.5), -15), 2.0, .9); poser(y, a_niveau(fondu(antum('laugh_evil_01'), .01, .2), -12), 2.8, 1, .1); poser(y, coup(.9, .6, 1, 3), 2.0); return fondu(echo(y, 2.8, .3, 5000)[:int(8.4 * SR)], .004, 2)
def _orgue():
    l = []
    for f in sorted(glob.glob(f'{V}/Keys/Organ/Loud/*Man3*.wav')) or sorted(glob.glob(f'{V}/Keys/Organ/Loud/*.wav')): l.append((mesurer(lire(f)), f))
    return l
_tuyaux = []
def ORGUE(n, d):
    if not _tuyaux: _tuyaux.extend(_orgue())
    a, f = min(_tuyaux, key=lambda q: abs(q[0] - n)); return a_niveau(hauteur(attaque(lire(f)), n - a)[:int((d + .3) * SR)], -20, .5)

# ---------- Les doigts sur l'écran ----------
@fx(-20)
def clic(): y = toile(.16); poser(y, a_niveau(fondu(coupe(attaque(perc('Claves1_Hit_v1_rr1')), 0, .1), .0005, .07), -18, .03), 0, .35); poser(y, a_niveau(fondu(coupe(attaque(perc('LogDrumLo_MedM_v1_rr1')), 0, .15), .0005, .08), -14, .04), 0, 1); return y
@fx(-20)
def papier(): return [fondu(np.concatenate([souffle(.26, 900, 7000, .4, g), np.zeros((int(.05 * SR), 2))]), .004, .05) for g in (3, 9)]   # une page tourne
@fx(-16)
def volet():   # un volet s'ouvre d'une main
    l = []
    for h in (0, 2): y = toile(.9); poser(y, a_niveau(fondu(coupe(bande(hauteur(antum('door_creak'), 3 + h), 200), .4, .62), .02, .05), -24), 0, .8, -.4); poser(y, a_niveau(attaque(hauteur(antum('door_close_03'), 1 + h)), -15, .06), .16, .9, -.5); poser(y, a_niveau(attaque(hauteur(antum('door_close_03'), h)), -15, .06), .23, .7, .5); l.append(fondu(echo(y, .9, .16)[:int(.9 * SR)], .004, .3))
    return l
@fx(-13)
def croc():   # la gueule du loup se referme
    y = toile(1.5); g = antum('wolf_snarl'); poser(y, a_niveau(fondu(coupe(attaque(hauteur(g, -3)), 0, .6), .01, .25), -15), 0, .9); t = .2; poser(y, a_niveau(attaque(perc('Claves1_Hit_v3_rr1')), -16, .05), t, .8, -.4); poser(y, a_niveau(attaque(perc('Claves1_Hit_v3_rr2')), -16, .05), t + .035, .8, .4); poser(y, a_niveau(attaque(antum('door_close_02')), -14, .07), t, .7); poser(y, sous(.6, 110, 48), t, .8); poser(y, souffle(.5, 250, 3000, .3), t + .12, .25); return fondu(echo(y, 1.1, .16)[:int(1.4 * SR)], .004, .5)
@fx(-18)
def allume(): y = toile(1.3); poser(y, a_niveau(fondu(antum('match_ignite'), .004, .3), -16), 0, 1); poser(y, a_niveau(attaque(perc('Triangle3-HitFM_v1')), -28, .2), .18, .6); return fondu(y[:int(1.2 * SR)], .003, .5)
@fx(-14)
def accueil():   # les volets s'ouvrent sur la lune : la signature du jeu
    y = toile(6.2); poser(y, envol(perc('gongHit_mf'), 1.0), 0, 1.6); poser(y, montee(1.0, .5, (38, 45)), 0); t = 1.0; poser(y, coup(.9, .5, 1, 3), t)
    for a, n, d in ((0, 50, .5), (.5, 53, .25), (.75, 52, .25), (1.0, 57, 2.4)): poser(y, CORS(n, d, 2, lache=.5, prise=.02), t + a, .8, -.2); poser(y, CELLOS(n, d, 3, lache=.4, prise=.02), t + a, .6, .3); poser(y, VIOLONS_T(n + 24, d, 1, lache=.5), t + a, .3, .5)
    for n in (38, 45): poser(y, courbe(CELLOS_T(n, 3.8, 1, lache=1), (0, .8), (4.6, 0)), t, .4)
    poser(y, vallee(loup(-1, -17), .6), t + 1.5, .9, .3); return fondu(echo(y, 2.4, .28)[:int(6.2 * SR)], .01, 1.6)

# ---------- Soirées à thème ----------
@fx(-13)
def fete_an():
    y = toile(7.4); loin, pres, fin = esc('2-117615-D'), esc('2-117617-A'), esc('5-160614-H')
    for x, t, g, p in ((loin, 0, -20, -.6), (pres, 1.1, -14, .2), (loin, 2.6, -17, .6), (fin, 3.8, -16, -.3)): poser(y, vallee(a_niveau(fondu(x, .05, .8), g), .2), t, 1, p)
    for t, l in ((1.2, (62, 66, 69, 74)), (2.2, (64, 67, 71, 76)), (3.2, (66, 69, 74, 78, 81))): accord(y, t, l, 1.0 if t < 3 else 2.6, .4, 2); [poser(y, HARPE(n + 12, 2), t + j * .05, .3, .4) for j, n in enumerate(l)]
    poser(y, a_niveau(fondu(esc('5-221568-A'), .8, 2), -20), 3.2, .8); return fondu(y, .01, 1.6)
@fx(-13)
def fete_halloween():
    y = toile(7); poser(y, a_niveau(fondu(bande(esc('5-157204-A'), 120), 1.0, 1.4), -22), 0); poser(y, vallee(a_niveau(fondu(hauteur(bande(antum('door_creak'), 150), -2), .05, .2), -17), .4), .4, .9, -.6); poser(y, vallee(a_niveau(fondu(hauteur(antum('laugh_evil_02'), -2), .02, .3), -14), .5), 3.1, 1, .2)
    for t, n in ((.3, 50), (.75, 56), (1.2, 55), (1.65, 61), (2.1, 60), (2.55, 66)): poser(y, CELLOS_P(n, None, 2), t, .7, .4); poser(y, BASSON_S(n - 12, None, 2), t, .6, -.3)
    for n in (62, 63): poser(y, courbe(VIOLONS_T(n + 12, 4.6, 2, lache=1), (0, 0), (3, 1), (5.4, 0)), .6, .4, .5)
    return fondu(y, .2, 1.4)
@fx(-14)
def fete_noel():
    d = 'Idiophones/Struck Idiophones/'; y = toile(6.8); poser(y, a_niveau(fondu(coupe(vcsl(d + 'Sleigh Bells/sleighbell2_shake1.wav'), 0, 5.4), .8, 1.8), -22), 0, .9); G = {79: ('G5', 0), 84: ('C6', 0), 86: ('C6', 2), 88: ('G6', -3), 91: ('G6', 0)}
    for m, t, v in ((79, .4, .8), (84, .72, .9), (88, 1.04, 1), (86, 1.36, .85), (84, 1.68, .85), (91, 2.2, 1), (88, 2.52, .8), (84, 3.0, .9)): k, h = G[m]; poser(y, a_niveau(attaque(hauteur(lire(f'{S}/vcsl/{d}Glockenspiel/glock_medium_{k}_01.wav'), h))[:3 * SR], -20, .2), t, v * .8, .3); poser(y, VIOLONS_P(m - 12, None, 2), t, .6, -.3)
    accord(y, .4, (48, 55, 60, 64), 1.8, .3, 1); accord(y, 2.2, (53, 57, 60, 65), .8, .3, 1); accord(y, 3.0, (48, 55, 60, 64, 72), 2.2, .32, 1); return fondu(echo(y, 2, .25, 9000)[:int(6.8 * SR)], .05, 1.6)
@fx(-15)
def fete_amour():
    y = toile(6.8)
    for j, n in enumerate((41, 48, 53, 57, 64, 69, 72, 76, 79, 84)): poser(y, HARPE(n, 4), .05 + j * .13, .6, -.5 + j * .1)
    for t, n, d in ((1.5, 76, .9), (2.4, 77, .3), (2.7, 76, .3), (3.0, 72, 2.4)): poser(y, VIOLON(n + 12 * 0, d, lache=.5, prise=.06), t, .6, .2)
    accord(y, 1.4, (53, 57, 60, 64), 3.6, .3, 1); return fondu(echo(y, 2.4, .35, 7000)[:int(6.8 * SR)], .004, 2)
@fx(-13, '128k')
def minuit():   # le compte à rebours : un chiffre par seconde, puis les cloches et le feu d'artifice (outils/fabriquer_voix.py homme compte)
    import fabriquer_voix as FV; c, q = FV.Cache('homme'), FV.VOIX['homme']; v = {f'n{10 - k}': FV.propre(c.lire(t), q) for k, t in enumerate(FV.COMPTE)}; v['voeu'] = FV.propre(c.lire('Bonne année !'), q); deux = lambda x: np.repeat(np.asarray(x, dtype=float)[:, None], 2, 1); y = toile(25.5)
    for k in range(10): poser(y, a_niveau(deux(v[f'n{10 - k}']), -13), .02 + k); poser(y, a_niveau(attaque(perc('bdrum_mp_1')), -19, .1), k, .5 + .06 * k)
    poser(y, montee(4.5, .5), 5.5); poser(y, a_niveau(deux(v['voeu']), -11), 10.1); c = glas(0, -17); poser(y, coup(.9, .7, 1, 3), 10)
    for k in range(9): poser(y, c, 10 + k * 1.45, .9 if k else 1.1, (-.3, .3)[k % 2])
    for t, l, d in ((11.8, (50, 57, 62, 66), 1.3), (13.2, (55, 59, 62, 67), 1.3), (14.6, (57, 61, 64, 69), 1.3), (16, (50, 57, 62, 66, 74), 3.4)): accord(y, t, l, d, .45, 2)
    for f, t, g, p in (('2-117617-A', 11.6, -16, -.4), ('5-160614-B', 15.6, -17, .4), ('5-160614-H', 19.4, -18, 0)): poser(y, a_niveau(fondu(esc(f), .2, .8), g), t, 1, p)
    poser(y, a_niveau(fondu(esc('5-221568-A'), .3, 1.6), -18), 11.8, .9); return fondu(y, .002, 3.2)

# ---------- Ambiances : des boucles dont le début et la fin se rejoignent ----------
A = {}
def amb(f): A[f.__name__] = f; return f
def nappe(L, prises, grain=3.6, chevauche=1.2):   # un fond régulier : des morceaux de vraies prises, fondus l'un dans l'autre
    y = toile(L); n = int(round(L / (grain - chevauche))); pas = L / n; g, c = int((pas + chevauche) * SR), int(chevauche * SR); f = np.ones(g); f[:c] = np.sin(np.linspace(0, np.pi / 2, c)); f[-c:] = np.cos(np.linspace(0, np.pi / 2, c))
    for cote in (0, 1):   # une suite de morceaux différente pour chaque oreille : le lieu s'élargit
        for k in range(n):
            x = prises[(k + cote) % len(prises)]; m = x[rng.integers(0, max(1, len(x) - g)):][:g]
            if len(m) < g: m = np.pad(m, ((0, g - len(m)), (0, 0)), mode='wrap')
            rond(y, place(m * f[:, None], (-.75, .75)[cote]), k * pas + cote * pas / 2, .75)
    return y
def boucle(nom, y, cible=-31.0, debit='112k'):
    a, z = int(.15 * SR), int(.45 * SR); y = relief(bande(np.concatenate([y[-SR:], y, y[:SR]]), 35, 16000), .3)[SR:-SR]; e = np.sqrt((bande(y, 120, None, 1).mean(1) ** 2).mean()); y = limiteur(y * 10 ** (cible / 20) / e, .7); mp3(np.concatenate([y[-a:], y, y[:z]]), f'{ICI}/{nom}.mp3', debit); return {'f': nom + '.mp3', 'debut': .15, 'fin': round(.15 + len(y) / SR, 4)}
def bourdon(L, notes, g=.3, i=CELLOS, force=1, d=9.0):   # une note tenue sans fin, archet après archet
    y = toile(L); n = int(round(L / (d - 2.5))); pas = L / n
    for q, note in enumerate(notes):
        for k in range(n): rond(y, fondu(i(note, pas + 2.3, force, lache=.2), 2.0, 2.3), (k + q * .5) * pas, g, (-.5, .5, 0)[q % 3])
    return y
def mouille(y, duree=3.0, part=.4, aigu=5000):   # l'écho d'une boucle tourne avec elle
    r = salle(duree, aigu); z = np.zeros_like(y); z[:len(r)] = r; return y + part * np.stack([np.fft.irfft(np.fft.rfft(y[:, k]) * np.fft.rfft(z[:, k]), len(y)) for k in (0, 1)], 1)
def ici(x, db): return a_niveau(x, db, 1.0)
@amb
def foret():
    L = 56; y = nappe(L, [ici(esc(i), -27) for i in ('4-181362-A', '4-195707-A', '4-202749-A')], 4.4, 1.6) + .9 * nappe(L, [ici(bande(esc('3-136608-A'), 90), -27)], 4.2, 1.8) + bourdon(L, (38, 45), .055)
    for t, d, g, p in ((9, 0, .6, -.7), (12.2, 0, .5, .6), (31, -3, .5, .8), (34.6, -3, .4, -.5), (47, 1, .3, .2)): rond(y, vallee(a_niveau(fondu(hauteur(bande(antum('owl_hoot'), 200), d), .02, .2), -20), .6), t, g, p)
    rond(y, vallee(bande(loup(-2, -28), 200, 1600), .9), 22, .8, .5); return boucle('amb_foret', y)
@amb
def feu():
    L = 48; c = lambda x: ici(bande(x, 75), -25); y = nappe(L, [c(antum('fire_crackle'))], 5, 1.4) + .5 * nappe(L, [c(esc('4-170247-A')), c(esc('4-170247-B'))], 4.2, 1.2) + .3 * nappe(L, [ici(esc('4-195707-A'), -28)], 4.4, 1.6) + mouille(bourdon(L, (41, 48, 57), .05)); return boucle('amb_feu', y)
@amb
def orage():
    L = 60; y = nappe(L, [ici(antum('rain_medium'), -25)], 6, 2) + .5 * nappe(L, [ici(bande(antum('wind'), 80), -25)], 7, 2.5) + bourdon(L, (33, 38), .07, BASSE)
    for t, n, d, g, p in ((6, 'thunder_03', 0, 1, -.5), (27, 'thunder_01', -2, .8, .6), (43, 'thunder_02', -3, .9, -.2)): rond(y, a_niveau(fondu(bande(hauteur(antum(n), d), 30, 3400), .03, 1.5), -15), t, g, p)
    return boucle('amb_orage', y)
@amb
def pluie(): L = 52; return boucle('amb_pluie', nappe(L, [ici(bande(antum('rain_light'), 120), -25)], 6, 2.2) + .25 * nappe(L, [ici(bande(esc('4-195707-A'), 1500), -28)], 4.4, 1.6) + mouille(bourdon(L, (45, 52, 57), .045, CELLOS)))
@amb
def vent():
    L = 60; v = [ici(bande(esc(i), 90), -25) for i in ('5-157204-A', '5-157204-B', '5-217186-A', '5-217186-B')]; y = nappe(L, [bande(q, 220) for q in v], 4.6, 2.2) + bourdon(L, (38, 44), .025); c = a_niveau(bande(antum('tree_creak'), 120), -18)
    for t, a, z, g, p in ((13, 0, 2.4, .5, -.7), (38, 3, 5.6, .45, .7)): rond(y, vallee(fondu(coupe(c, a, z), .2, .5), .4), t, g, p)
    return boucle('amb_vent', y)
@amb
def marais(): L = 56; return boucle('amb_marais', .8 * nappe(L, [ici(bande(esc(i), 150), -26) for i in ('4-99193-A', '4-99193-B', '5-187201-A', '5-187201-B')], 4.4, 2) + .7 * nappe(L, [ici(esc('4-181362-A'), -27)], 4.4, 1.6) + bourdon(L, (36, 42), .05))
@amb
def jour2():
    L = 56; o = lambda *l: [ici(bande(esc(i), 250), -27) for i in l]; y = nappe(L, o('4-187769-B', '1-54918-B'), 4.4, 2) + .5 * nappe(L, [ici(bande(esc('3-136608-A'), 90), -28)], 4.2, 1.8)
    for t, p in ((18, -.6), (41, .6)): rond(y, fondu(ici(bande(esc('3-136288-A'), 250), -27), .8, 1.2), t, .6, p)
    return boucle('amb_jour2', y, -33)
@amb
def jour(): L = 56; o = lambda *l: [ici(bande(esc(i), 300), -27) for i in l]; return boucle('amb_jour', nappe(L, o('4-187769-A', '4-187769-B'), 4.4, 1.8) + .55 * nappe(L, o('1-54918-A', '1-54918-B', '2-108761-A'), 4.6, 2), -33)
@amb
def mystere():   # la musique de la nuit : harpe, violoncelles, flûte et violon
    L = 64; y = toile(L); ac = ((38, (50, 57, 62, 65)), (34, (50, 53, 58, 65)), (43, (50, 55, 58, 62)), (33, (49, 52, 57, 64)), (38, (50, 57, 62, 69)), (41, (48, 53, 57, 65)), (34, (50, 53, 58, 62)), (33, (49, 55, 57, 61)))
    for k, (b, l) in enumerate(ac):
        t = k * 8; rond(y, fondu((BASSE if b < 38 else CELLOS)(b, 8.2, 1, lache=1.2), 1.0, 1.4), t, .5)
        for q, n in enumerate(l[:3]): rond(y, fondu((CELLOS if n < 55 else ALTOS)(n, 7.8, 1, lache=1.2), 1.6, 1.6), t, .17, (-.5, .4, 0)[q])
        for j in range(8):
            if j == 7 and k % 2: continue
            rond(y, HARPE(l[(0, 2, 1, 3, 2, 1, 3, 2)[j]], 3.4), t + j + rng.normal(0, .012), .42 + .1 * (j % 4 == 0), -.35)
    for i, t, n, d in ((FLUTE, 4, 74, 2.6), (FLUTE, 7, 77, .9), (FLUTE, 8, 76, 3.4), (VIOLON, 18, 82, 1.8), (VIOLON, 20, 79, 3.4), (VIOLON, 28, 76, 3.2), (FLUTE, 36, 81, 1.8), (FLUTE, 38, 79, 1.6), (FLUTE, 40, 77, 4), (VIOLON, 50, 77, 1.7), (VIOLON, 52, 74, 3), (FLUTE, 58, 73, 3.6)): rond(y, i(n, d, 1, lache=.8, prise=.15), t, .3, .35 if i is FLUTE else -.2)
    return boucle('amb_mystere', mouille(y, 3.2, .5), -29)
@amb
def tension():   # la fin du débat, le vote : un cœur, et des cordes qui ne lâchent pas
    B = 60 / 92; L = 32 * B; y = toile(L); suite = (38, 38, 41, 38, 38, 38, 43, 38)
    for m in range(4):
        for j in range(8):
            t = (m * 8 + j) * B; n = suite[j] + (0, 0, 1, -1)[m]; rond(y, CELLOS_S(n, None, 1, k=j), t, .75, -.3); rond(y, CELLOS_S(n + 12, None, 1, k=j + 1), t + B / 2, .42, .3)
            if j % 2 == 0: battement(y if t + 1 < L else y, t, .55) if t + 1 < L else None
        rond(y, courbe(VIOLONS_T((74, 74, 75, 73)[m], 8 * B, 1, lache=.5), (0, .3), (6 * B, 1), (8 * B, .4)), m * 8 * B, .28, .5); rond(y, courbe(ALTOS_T((57, 58, 58, 57)[m], 8 * B, 1, lache=.5), (0, .5), (6 * B, 1), (8 * B, .5)), m * 8 * B, .25, -.5)
    return boucle('amb_tension', mouille(y, 1.8, .22), -26)
@amb
def village():   # l'accueil : la nuit, le vent, et le thème à la harpe
    L = 48; y = .55 * nappe(L, [ici(bande(esc('3-136608-A'), 90), -28)], 4.2, 1.8) + .35 * nappe(L, [ici(esc('4-181362-A'), -28)], 4.4, 1.6) + bourdon(L, (38, 45), .16)
    for k, r in enumerate(((50, 53, 52, 57), (50, 53, 52, 45), (46, 50, 53, 58), (45, 49, 52, 57))):
        t = k * 12
        for j, n in enumerate(r): rond(y, HARPE(n + 12, 4), t + (0, 1.5, 2.25, 3)[j], .5, -.3); rond(y, HARPE(n, 4), t + (0, 1.5, 2.25, 3)[j], .35, .3)
        for j, n in enumerate((62, 65, 69, 74, 69, 65)): rond(y, HARPE(n - (0, 0, 4, 1)[k], 3), t + 6 + j * .75, .28, .4)
        rond(y, CORS((57, 62, 58, 57)[k], 4.5, 1, lache=1.2, prise=.6), t + 3, .2, .1)
    rond(y, vallee(bande(loup(-2, -26), 200, 1800), .9), 30, .8, -.5); return boucle('amb_village', mouille(y, 3, .45), -30)

if __name__ == '__main__':
    p = f'{ICI}/sons.json'; c = json.load(open(p))
    for n, f in F.items():
        if SEUL and n not in SEUL: continue
        r = f(); r = r if isinstance(r, list) else [r]; fs = [f'fx_{n}{k + 1 if k else ""}' for k in range(len(r))]; cible, debit = NIVEAU[n]
        if n == 'hurlement': fs = ['fx_hurlement', 'fx_hurlement_b']
        d = [mp3(finir(abreger(n, x), cible), f'{ICI}/{a}.mp3', debit) for a, x in zip(fs, r)]; c['effets'][n] = {'f': [a + '.mp3' for a in fs] if len(fs) > 1 else fs[0] + '.mp3', 'd': max(d)}; print(n, d, flush=True)
    for n, f in A.items():
        if SEUL and n not in SEUL: continue
        c['ambiances'][n] = f(); print(n, c['ambiances'][n], flush=True)
    c['v'] = c.get('v', 1) + 1; json.dump(c, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
