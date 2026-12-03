#!/usr/bin/env python3
"""
Génère les tables de persos de La Baston du Midi (lib/baston/persos/<id>.ts) à partir des fiches publiques de P+ :
  - attributs : tableur P+ 3.2 de la communauté (export CSV, dossier FRAMEDATA) ;
  - coups : rukaidata.com, section P+ (pages des sous-actions téléchargées dans PAGES/<Base>/<Sous-action>.html).
Positions des hitboxes : placées à la main (ancre et direction par coup, décalages le long du membre lus dans la fiche),
comme le veut la spec § 4.1 ; aucun fichier de jeu n'est extrait.

Usage : python3 scripts/baston/generer_persos.py PAGES FRAMEDATA
"""
import csv, json, os, re, sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
from rukaidata_parse import parse  # noqa: E402
from habillage_persos import PERSOS  # noqa: E402

RACINE = os.path.dirname(os.path.dirname(ICI))
SORTIE = os.path.join(RACINE, "lib", "baston", "persos")

BASES = {
    "kirk": ("Falco", "Falco", "Falco"),
    "elsa": ("Link", "Link", "Link"),
    "mijote": ("Ganondorf", "Ganondorf", "Ganondorf"),
    "durif": ("Peach", "Peach", "Peach"),
    "trefle": ("Marth", "Marth", "Marth"),
    "macron": ("Captain Falcon", "Captain (Falcon)", "C. Falcon"),
}

# Tableau des sous-actions de P+ par coup. Une liste = sous-actions jouées à la suite.
COMMUN = {
    "jab1": ["Attack11"], "jab2": ["Attack12"], "jab3": ["Attack13"], "jabRapide": ["Attack100"],
    "ftilt": ["AttackS3S"], "utilt": ["AttackHi3"], "dtilt": ["AttackLw3"], "dash": ["AttackDash"],
    "fsmash": ["AttackS4Start", "AttackS4S"], "fsmash2": ["AttackS4S2"],
    "usmash": ["AttackHi4Start", "AttackHi4"], "dsmash": ["AttackLw4Start", "AttackLw4"],
    "nair": ["AttackAirN"], "fair": ["AttackAirF"], "bair": ["AttackAirB"], "uair": ["AttackAirHi"], "dair": ["AttackAirLw"],
    "grab": ["Catch"], "dashGrab": ["CatchDash"], "pummel": ["CatchAttack"],
    "fthrow": ["ThrowF"], "bthrow": ["ThrowB"], "uthrow": ["ThrowHi"], "dthrow": ["ThrowLw"],
    "getupAttaque": ["DownAttackU"], "ledgeAttaque": ["CliffAttackQuick"],
    "provocation": ["AppealHi", "AppealHiR"],  # la première qui existe
}
SPECIAUX = {
    "Falco": {
        "neutralB": ["SpecialNStart", "SpecialNLoop", "SpecialNEnd"], "neutralBAir": ["SpecialAirNStart", "SpecialAirNLoop", "SpecialAirNEnd"],
        "sideB": ["SpecialSStart", "SpecialS", "SpecialSEnd"], "sideBAir": ["SpecialAirSStart", "SpecialAirS", "SpecialAirSEnd"],
        "upB": ["SpecialHiHold", "SpecialHi"], "upBAir": ["SpecialHiHoldAir", "SpecialHi"],
        "downB": ["SpecialLw"], "downBAir": ["SpecialAirLw"],
    },
    "Link": {
        "neutralB": ["SpecialNStart", "SpecialNEnd"], "neutralBAir": ["SpecialAirNStart", "SpecialAirNEnd"],
        "sideB": ["SpecialS1"], "sideBAir": ["SpecialAirS1"],
        "upB": ["SpecialHi"], "upBAir": ["SpecialAirHi"],
        "downB": ["SpecialLw"], "downBAir": ["SpecialAirLw"],
    },
    "Ganondorf": {
        "neutralB": ["SpecialNPunch"], "neutralBAir": ["SpecialNPunch"],
        "sideB": ["SpecialSStart", "SpecialS"], "sideBAir": ["SpecialAirSStart", "SpecialAirS"],
        "upB": ["SpecialHi"], "upBAir": ["SpecialAirHi"],
        "downB": ["SpecialLw", "SpecialLwEnd"], "downBAir": ["SpecialAirLw"],
    },
    "Peach": {
        "neutralB": ["SpecialN"], "neutralBAir": ["SpecialAirN"],
        "sideB": ["SpecialSStart", "SpecialSJump", "SpecialSEnd"], "sideBAir": ["SpecialAirSStart", "SpecialSJump", "SpecialAirSEnd"],
        "upB": ["SpecialHiStart", "SpecialHiOpen"], "upBAir": ["SpecialAirHiStart", "SpecialHiOpen"],
        "downB": ["SpecialLw"], "downBAir": ["SpecialAirLw"],
    },
    "Marth": {
        "neutralB": ["SpecialNStart", "SpecialNEnd"], "neutralBAir": ["SpecialAirNStart", "SpecialAirNEnd"],
        "sideB": ["SpecialS1"], "sideBAir": ["SpecialAirS1"],
        "upB": ["SpecialHi"], "upBAir": ["SpecialAirHi"],
        "downB": ["SpecialLw"], "downBAir": ["SpecialAirLw"],
    },
    "Captain Falcon": {
        "neutralB": ["SpecialN"], "neutralBAir": ["SpecialAirN"],
        "sideB": ["SpecialSStart", "SpecialS"], "sideBAir": ["SpecialAirSStart", "SpecialAirS"],
        "upB": ["SpecialHi"], "upBAir": ["SpecialAirHi"],
        "downB": ["SpecialLw", "SpecialLwEnd"], "downBAir": ["SpecialAirLw"],
    },
}
# comportement propre de chaque spécial (lu par lib/baston/speciaux, tâche 8)
SPECIAL = {
    "Falco": {"neutralB": "laser", "sideB": "phantasm", "upB": "firebird", "downB": "shine"},
    "Link": {"neutralB": "fleche", "sideB": "boomerang", "upB": "tourbillon", "downB": "bombe", "grab": "grappin"},
    "Ganondorf": {"neutralB": "warlock", "sideB": "flameChoke", "upB": "darkDive", "downB": "wizardFoot"},
    "Peach": {"neutralB": "toad", "sideB": "bomber", "upB": "parasol", "downB": "navet"},
    "Marth": {"neutralB": "shieldbreaker", "sideB": "dancingBlade", "upB": "dolphinSlash", "downB": "counter"},
    "Captain Falcon": {"neutralB": "falconPunch", "sideB": "raptorBoost", "upB": "falconDive", "downB": "falconKick"},
}
OPTIONNELS = {"jab2", "jab3", "jabRapide", "fsmash2"}

# Taille estimée des persos (u), pour placer hurtboxes, ECB et ancres des coups. ESTIMÉ (aucune source publique lisible).
HAUTEUR = {"Falco": 13.0, "Link": 15.0, "Ganondorf": 17.0, "Peach": 15.0, "Marth": 15.0, "Captain Falcon": 15.5}

# Ancres placées à la main : (x en fraction de H devant le perso, y en fraction de H, direction du membre en degrés)
ANCRE = {
    "jab1": (0.35, 0.55, 0), "jab2": (0.4, 0.55, 0), "jab3": (0.45, 0.55, 0), "jabRapide": (0.4, 0.55, 0),
    "ftilt": (0.45, 0.45, 0), "utilt": (0.1, 0.85, 80), "dtilt": (0.45, 0.08, 0), "dash": (0.4, 0.45, 0),
    "fsmash": (0.45, 0.55, 0), "fsmash2": (0.4, 0.6, 30), "usmash": (0.0, 0.95, 90), "dsmash": (0.45, 0.06, 0),
    "nair": (0.0, 0.5, 0), "fair": (0.4, 0.5, -20), "bair": (-0.4, 0.5, 180), "uair": (0.0, 0.95, 90), "dair": (0.0, 0.05, -90),
    "neutralB": (0.45, 0.55, 0), "neutralBAir": (0.45, 0.55, 0), "sideB": (0.45, 0.5, 0), "sideBAir": (0.45, 0.5, 0),
    "upB": (0.15, 0.7, 70), "upBAir": (0.15, 0.7, 70), "downB": (0.0, 0.45, 0), "downBAir": (0.0, 0.45, 0),
    "pummel": (0.35, 0.6, 0), "fthrow": (0.4, 0.5, 0), "bthrow": (-0.4, 0.5, 180), "uthrow": (0.0, 0.9, 90), "dthrow": (0.3, 0.1, 0),
    "getupAttaque": (0.5, 0.1, 0), "ledgeAttaque": (0.5, 0.2, 0), "grab": (0.4, 0.5, 0), "dashGrab": (0.4, 0.5, 0), "provocation": (0, 0.5, 0),
}
# coups qui frappent des deux côtés : les fenêtres de frames alternent devant / derrière
DEUX_COTES = {"dsmash", "getupAttaque"}
# coups qui frappent tout autour du perso (tourbillon de Link) : hitboxes en anneau à hauteur du buste, devant, derrière et au centre
AUTOUR = {("Link", "upB"), ("Link", "upBAir")}


def autour(rang, H, air):
    """Position (x, y) d'une hitbox d'un coup qui frappe tout autour, selon le RANG de son id parmi ceux du coup (les ids ne
    commencent pas toujours à 0) : 0 devant, 1 derrière, 2 au centre, 3 au-dessus."""
    y = (0.55 if air else 0.5) * H
    return [(0.62 * H, y), (-0.62 * H, y), (0.0, y), (0.0, y + 0.35 * H)][min(3, rang)]

EFFETS = {"Normal": "normal", "Fire": "feu", "Electric": "electrique", "Slash": "coupe", "Bury": "planter",
          "Darkness": "tenebres", "Freezing": "glace", "Aura": "normal", "Magic": "normal"}
OS = {"Foot": "piedD", "Kick": "piedD", "Knee": "genouD", "Punch": "mainD", "Elbow": "mainD", "Head": "tete",
      "Sword": "arme", "Cutting": "arme", "Item": "arme", "Body": "corps", "Hip": "corps", "Energy": "corps",
      "Magic": "corps", "Fire": "corps", "Electric": "corps"}

R_HB = re.compile(r"hitbox_id: (\d+), set_id: (\d+), damage: Constant\(([\d.]+)\), trajectory: (-?\d+), wdsk: (\d+), kbg: (\d+), "
                  r"shield_damage: -?\d+, bkb: (\d+), size: ([\d.]+), x_offset: (-?[\d.]+), y_offset: (-?[\d.]+), z_offset: (-?[\d.]+), "
                  r"tripping_rate: [\d.]+, hitlag_mult: ([\d.]+), .*?sse_type: (\w+), clang: (\w+)")


def nombre(v):
    v = float(v)
    return int(v) if v == int(v) else round(v, 4)


def plages(txt):
    """'1-4, 50-59' -> [[1,4],[50,59]] ; '3' -> [[3,3]]"""
    out = []
    for p in (txt or "").split(","):
        p = p.strip()
        if not p or p == "None":
            continue
        a, _, b = p.partition("-")
        out.append([int(a), int(b or a)])
    return out


def arguments_script(script):
    res = []
    for l in script:
        m = R_HB.search(l)
        if m:
            g = m.groups()
            res.append(dict(id=int(g[0]), set=int(g[1]), dmg=float(g[2]), angle=int(g[3]), wdsk=int(g[4]), kbg=int(g[5]), bkb=int(g[6]),
                            size=float(g[7]), off=(float(g[8]), float(g[9]), float(g[10])), hitlag=float(g[11]), sse=g[12], clang=g[13] == "true"))
    return res


def frame_script(script, motif):
    """Frame (numérotation de rukaidata, 1 = première) du premier événement `motif`, en suivant les attentes. Ignore FrameSpeedModifier."""
    t = 0.0
    for l in script:
        m = re.match(r"AsyncWait\(([\d.]+)\)", l)
        if m:
            t = float(m.group(1)); continue
        m = re.match(r"SyncWait\(([\d.]+)\)", l)
        if m:
            t += float(m.group(1)); continue
        if motif in l:
            return int(t) + 1
    return None


def lire_attributs(framedata, nom_raw, nom_court, base):
    rows = list(csv.reader(open(os.path.join(framedata, "attr-raw.csv"))))
    hdr = rows[1]
    r = next(x for x in rows if x and x[0] == nom_raw)
    a = {h: v for h, v in zip(hdr, r)}
    f = lambda k: nombre(a[k])
    lag = {x[0]: x for x in csv.reader(open(os.path.join(framedata, "attr-lag.csv")))}
    grabt = {x[0]: x for x in csv.reader(open(os.path.join(framedata, "attr-grabt.csv")))}
    grabr = {x[0]: x for x in csv.reader(open(os.path.join(framedata, "attr-grabr.csv")))}
    ledge = {x[0]: x for x in csv.reader(open(os.path.join(framedata, "attr-ledge.csv")))}
    # tableau « Misc » du tableur (dash, esquive, airdodge, atterrissage à vide) recopié ici : cellules fusionnées, lecture à la main
    dash = {"Falco": 11, "Link": 12, "Ganondorf": 15, "Peach": 15, "Marth": 15, "Captain Falcon": 15}[base]
    esquive = {"Falco": (2, 15, 25), "Link": (2, 15, 25), "Ganondorf": (2, 15, 25), "Peach": (2, 18, 28), "Marth": (2, 18, 28),
               "Captain Falcon": (2, 21, 31)}[base]
    airdodge = (4, 19, 51) if base == "Peach" else (4, 29, 51)
    vide = 5 if base == "Ganondorf" else 4
    H = HAUTEUR[base]
    gr = grabr.get(nom_court) or grabr.get(base)
    led = ledge[nom_court]
    mult_v = f("V Air Jump Multiplier")
    estimes = ["hauteurEcb", "largeurEcb", "hurtboxes"]
    if mult_v == 0:  # Peach : double saut spécial (float), valeur de la fiche à 0
        double = 1.55
        estimes.append("vitesseDoubleSaut")
    else:
        double = round(f("Jump V Initial Velocity") * mult_v, 4)
    prise_link = base == "Link"
    if prise_link:
        prise = {"sol": [20.0, 4.0], "dash": [20.0, 4.0], "pivot": [20.0, 4.0]}
        estimes.append("prise")
    else:
        prise = {"sol": [nombre(gr[6]), nombre(gr[7])], "dash": [nombre(gr[8]), nombre(gr[9])], "pivot": [nombre(gr[10]), nombre(gr[11])]}
    attr = {
        "poids": f("Weight"), "gravite": f("Gravity"), "chuteMax": f("Terminal Velocity"), "chuteRapide": f("Fastfall Terminal Velocity"),
        "jumpSquat": f("Jump Startup Time"), "vitesseSaut0Court": f("Hop V Initial Velocity"), "vitesseSaut0Long": f("Jump V Initial Velocity"),
        "vitesseDoubleSaut": double, "sautsAir": f("Jumps") - 1,
        "vitesseSautH0": f("Jump H Initial Velocity"), "vitesseSautHMax": f("Jump H Maximum Velocity"),
        "multElanSaut": f("Ground to Air Jump Momentum Multiplier"), "multDoubleSautH": f("H Air Jump Multiplier"),
        "vitesseMarcheInit": f("Walk Initial Velocity"), "accelMarche": f("Walk Acceleration"), "vitesseMarcheMax": f("Walk Maximum Velocity"),
        "vitesseInitDash": f("Dash Initial Velocity"), "accelCourseA": f("Dash & Run Acceleration A"), "accelCourseB": f("Dash & Run Acceleration B"),
        "vitesseCourse": f("Dash & Run Terminal Velocity"), "dureeDash": dash, "framesDemiTour": f("Frames to Turn Around"),
        "friction": f("Ground Friction"), "vitesseAirMax": f("Maximum H Air Speed"), "mobiliteAir": f("Air Mobility A"),
        "mobiliteAirB": f("Air Mobility B"), "frictionAir": f("H Air Friction"),
        "landingLag": f("Normal Landing Lag"), "landingLagVide": vide, "wavedashLag": 10,
        "hauteurEcb": round(H * 0.8, 1), "largeurEcb": round(H * 0.5, 1), "tailleShield": f("Shield Size"),
        "roulade": {"intangible": [4, 19], "total": 32},
        "esquive": {"intangible": [esquive[0], esquive[1]], "total": esquive[2]},
        "airdodge": {"intangible": [airdodge[0], airdodge[1]], "total": airdodge[2]},
        "prise": prise,
        "rebord": {"releveVulnerable": int(led[1]), "releveTotal": int(led[3]), "rouladeVulnerable": int(led[4]), "rouladeTotal": int(led[6]),
                   "sautH": f("Edge Jump H Velocity"), "sautV": f("Edge Jump V Velocity")},
    }
    grab = grabt[nom_court]
    lc = lag[nom_court]
    return attr, estimes, {"grab": (int(grab[1]), int(grab[2])), "dashGrab": (int(grab[4]), int(grab[5]))}, lc


_INDEX = {}


def index_global(pages_dir):
    """Arguments de toutes les hitboxes de toutes les pages du perso (scripts passés par Goto ou sous-programme)."""
    if pages_dir not in _INDEX:
        tout = []
        for f in sorted(os.listdir(pages_dir)):
            tout += arguments_script(re.findall(r"HitBoxArguments \{[^}]*\}", open(os.path.join(pages_dir, f)).read()))
        _INDEX[pages_dir] = tout
    return _INDEX[pages_dir]


def hitboxes(id_coup, base, pages, offset, page, H, compteur):
    """Hitboxes d'une sous-action, frames décalées de `offset`."""
    args = arguments_script(page["script"])
    glob = index_global(pages)
    ax, ay, deg = ANCRE.get(id_coup, (0.3, 0.5, 0))
    import math
    dx, dy = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    out, fenetres = [], []
    for row in page["table"]:
        if row.get("Dmg") in (None, "Grab") or row.get("Effect") in ("None", ""):
            continue
        try:
            dmg = float(row["Dmg"])
        except ValueError:
            continue
        fr = plages(row["frames"])
        if not fr:
            continue
        a, b = fr[0]
        if (a, b) not in fenetres:
            fenetres.append((a, b))
        hid, hset, ang = int(row["ID"]), int(row.get("Set") or 0), int(row["Angle"])
        sc = next((s for s in args if s["id"] == hid and s["set"] == hset and abs(s["dmg"] - dmg) < 0.01 and s["angle"] == ang), None) \
            or next((s for s in args if s["id"] == hid and abs(s["dmg"] - dmg) < 0.01), None) \
            or next((s for s in glob if s["id"] == hid and abs(s["dmg"] - dmg) < 0.01 and s["angle"] == ang and s["kbg"] == int(row["KBG"]) and s["bkb"] == int(row["BKB"])), None) \
            or next((s for s in args if s["id"] == hid), None)
        rayon = sc["size"] if sc else 4.0
        if not sc:
            proche = next((s for s in glob if s["id"] == hid and s["angle"] == ang), None)
            rayon = proche["size"] if proche else 4.0
            msg = f"{id_coup} : taille des hitboxes (sous-programme absent de la fiche), reprise d'un coup voisin"
            if msg not in compteur:
                compteur.append(msg)
        if sc:
            le_long = max(sc["off"], key=abs)
            if le_long == 0:
                le_long = hid * rayon * 0.6
        else:
            le_long = hid * rayon * 0.6
        cote = -1 if (id_coup in DEUX_COTES and fenetres.index((a, b)) % 2 == 1) else 1
        x = round(cote * (ax * H + abs(le_long) * dx), 2)
        y = round(max(0.0, ay * H + abs(le_long) * dy), 2)
        # bornage : la portée de la base reste autour du perso (au plus 1,5 H au-dessus, 1,8 H devant)
        x = round(max(-1.8 * H, min(1.8 * H, x)), 2)
        y = round(min(1.5 * H, y), 2)
        if (base, id_coup) in AUTOUR:
            ids = sorted({int(r["ID"]) for r in page["table"] if r.get("ID", "").isdigit()})
            x, y = (round(v, 2) for v in autour(ids.index(hid) if hid in ids else hid, H, id_coup.endswith("Air")))
        if id_coup == "nair" or id_coup in ("downB", "downBAir") and base == "Falco":
            x = round(max(-1.8 * H, min(1.8 * H, abs(le_long) * (1 if hid % 2 == 0 else -1))), 2)
        wd = int(row["WDSK"]) if row.get("WDSK") not in (None, "") else (sc["wdsk"] if sc else 0)
        sse = sc["sse"] if sc else "Body"
        os_ = OS.get(sse, "corps")
        if os_ == "corps" and id_coup in ("neutralB", "neutralBAir", "sideB", "sideBAir") and base in ("Captain Falcon", "Ganondorf"):
            os_ = "mainD"
        if ang < 0:
            ang = ang % 360
        hb = {"id": hid, "debut": a + offset, "fin": b + offset, "os": os_, "x": x, "y": y, "rayon": nombre(rayon),
              "degats": nombre(dmg), "angle": ang, "bkb": int(row["BKB"]), "kbg": int(row["KBG"]), "wdsk": wd,
              "effet": EFFETS.get(row.get("Effect", "Normal"), "normal"), "groupe": hset}
        if sc and abs(sc["hitlag"] - 1) > 1e-6:
            hb["hitlag"] = nombre(sc["hitlag"])
        if sc and not sc["clang"]:
            hb["sansClank"] = True
        out.append(hb)
    # tipper : hitbox d'arme la plus forte d'une fenêtre où les dégâts diffèrent (pointe de la lame, base Marth)
    if base == "Marth":
        for (a, b) in fenetres:
            grp = [h for h in out if h["debut"] == a + offset and h["fin"] == b + offset and h["os"] == "arme"]
            if len({h["degats"] for h in grp}) > 1:
                m = max(h["degats"] for h in grp)
                for h in grp:
                    if h["degats"] == m:
                        h["tipper"] = True
                        h["os"] = "pointeArme"
    return out


def coup_sous(id_coup, base, pages_dir, noms, attr, grabs, H, manques):
    return coup(id_coup, base, pages_dir, attr, grabs, H, manques, noms=noms)


def coup(id_coup, base, pages_dir, attr, grabs, H, manques, noms=None):
    noms = noms or COMMUN.get(id_coup) or SPECIAUX[base][id_coup]
    if id_coup == "provocation":
        noms = [next(n for n in noms if os.path.exists(os.path.join(pages_dir, n + ".html")))]
    sous = [n for n in noms if os.path.exists(os.path.join(pages_dir, n + ".html"))]
    if not sous:
        return None
    total, hbs, offset = 0, [], 0
    st_dernier, intang, autoc, apparitions = {}, [], [], []
    charge = None
    lancer = None
    compteur = []
    for n in sous:
        p = parse(os.path.join(pages_dir, n + ".html"))
        t = p["total"] or 1
        st = p["stats"]
        if n.endswith("Start") and id_coup in ("fsmash", "usmash", "dsmash"):
            charge = offset + t
        hbs += hitboxes(id_coup, base, pages_dir, offset, p, H, compteur)
        for k in ("Fully Intangible", "Invincible"):
            for a, b in plages(st.get(k)):
                intang.append([a + offset, b + offset])
        for a, b in plages(st.get("Auto Cancel Window")):
            autoc.append([a + offset, b + offset])
        f_art = frame_script(p["script"], "GenerateArticle")
        if f_art:
            apparitions.append(f_art + offset)
        m = next((l for l in p["script"] if "throw_use: Throw," in l), None)
        if m and id_coup in ("fthrow", "bthrow", "uthrow", "dthrow"):
            g = re.search(r"damage: (\d+), trajectory: (-?\d+), kbg: (\d+), wdsk: (\d+), bkb: (\d+), effect: (\w+)", m)
            fr = frame_script(p["script"], "ApplyThrow") or t
            lancer = {"frame": min(fr + offset, offset + t), "degats": int(g.group(1)), "angle": int(g.group(2)) % 361 if int(g.group(2)) >= 0 else int(g.group(2)) % 360,
                      "bkb": int(g.group(5)), "kbg": int(g.group(3)), "wdsk": int(g.group(4)), "effet": EFFETS.get(g.group(6), "normal")}
            if any("FrameSpeedModifier" in l for l in p["script"]):
                manques.append(f"{id_coup} : frame de départ du lancer approchée (vitesse d'animation modifiée)")
        st_dernier = st
        total = offset + t
        offset += t
    c = {"id": id_coup, "nom": None, "total": total, "hitboxes": hbs}
    iasa = st_dernier.get("IASA")
    if iasa and iasa != "None":
        c["iasa"] = int(iasa) + (offset - (parse(os.path.join(pages_dir, sous[-1] + ".html"))["total"] or 1))
    if "Landing Lag (L-Cancel)" in st_dernier:
        c["landingLag"] = int(st_dernier["Landing Lag (L-Cancel)"])
        c["landingLagNormal"] = int(st_dernier["Landing Lag"])
    if autoc:
        c["autoCancel"] = autoc
    if intang:
        c["intangible"] = intang
    if charge:
        c["charge"] = charge
    if lancer:
        c["lancer"] = lancer
    if id_coup in grabs:
        c["prise"] = list(grabs[id_coup])
    if apparitions and id_coup not in ("provocation",):
        c["apparitions"] = sorted(set(apparitions))
    sp = SPECIAL[base].get(id_coup.replace("Air", ""))
    if sp:
        c["special"] = sp
    if compteur:
        c["estime"] = compteur
        manques.extend(compteur)
    return c


def hurtboxes(H):
    r = lambda v: round(v, 2)
    return [
        {"os": "piedD", "x1": 0, "y1": r(0.12 * H), "x2": 0, "y2": r(0.45 * H), "rayon": r(0.13 * H)},
        {"os": "corps", "x1": 0, "y1": r(0.45 * H), "x2": 0, "y2": r(0.75 * H), "rayon": r(0.18 * H)},
        {"os": "tete", "x1": 0, "y1": r(0.88 * H), "x2": 0, "y2": r(0.88 * H), "rayon": r(0.12 * H)},
    ]


def ts(v, ind=0):
    return json.dumps(v, ensure_ascii=False)


def generer(id_perso, pages_root, framedata):
    base, nom_raw, nom_court = BASES[id_perso]
    pages_dir = os.path.join(pages_root, base.replace(" ", "_"))
    attr, estimes, grabs, lc = lire_attributs(framedata, nom_raw, nom_court, base)
    H = HAUTEUR[base]
    manques = []
    hab = PERSOS[id_perso]
    coups = {}
    from_ids = list(COMMUN.keys()) + list(SPECIAUX[base].keys())
    for idc in from_ids:
        c = coup(idc, base, pages_dir, attr, grabs, H, manques)
        if c is None:
            if idc not in OPTIONNELS:
                raise SystemExit(f"{id_perso}: coup obligatoire {idc} introuvable")
            continue
        c["nom"] = hab["coups"].get(idc) or idc
        if idc not in hab["coups"]:
            raise SystemExit(f"{id_perso}: pas de nom pour {idc}")
        coups[idc] = c
    # landing lag des aériens : tableau « Landing Lag » du tableur (L-cancelé, puis normal) en priorité
    for i, idc in enumerate(["nair", "fair", "bair", "uair", "dair"]):
        coups[idc]["landingLag"] = int(lc[1 + i])
        coups[idc]["landingLagNormal"] = int(lc[7 + i])
    from completer_persos import completer
    projectiles = completer(id_perso, base, pages_dir, coups, H, manques, coup_de_page=lambda idc, pages: coup_sous(idc, base, pages_dir, pages, attr, grabs, H, manques))
    perso = {"id": id_perso, "nom": hab["nom"], "sousTitre": hab["sousTitre"], "base": base,
             "source": f"Project+ 3.x : attributs du tableur P+ 3.2 de la communauté ; coups de rukaidata.com (P+/{base})",
             "attributs": attr, "hurtboxes": hurtboxes(H), "coups": coups, "projectiles": projectiles, "lore": hab["lore"]}
    var = id_perso.upper()
    corps = (
        f"/**\n * {hab['nom']} : base {base} de Project+ (P+ 3.x).\n"
        f" * Source des chiffres : attributs du tableur P+ 3.2 de la communauté (Google Sheets 1cp8_dGoGHP5SqbFjqqdygDX2QMW8lNNDeYRbSiLG4xE),\n"
        f" * coups (frames, IASA, landing lag L-cancelé, dégâts, angles, BKB, KBG, WDSK, tailles) de rukaidata.com, section P+, {base}.\n"
        f" * Positions des hitboxes placées à la main sur notre squelette (spec § 4.1). Chiffres estimés : champ `estime` et MANQUES.md.\n"
        f" * FICHIER GÉNÉRÉ par scripts/baston/generer_persos.py : ne pas éditer à la main.\n */\n"
        f'import type {{ Perso }} from "./types";\n\n'
        f"/** estimés : {', '.join(estimes)} */\n"
        f"export const {var}: Perso = {json.dumps(perso, ensure_ascii=False, indent=2)};\n"
    )
    open(os.path.join(SORTIE, f"{id_perso}.ts"), "w").write(corps)
    return base, estimes, manques


if __name__ == "__main__":
    pages_root, framedata = sys.argv[1], sys.argv[2]
    rapport = {}
    for idp in BASES:
        rapport[idp] = generer(idp, pages_root, framedata)
    for idp, (base, est, man) in rapport.items():
        print(idp, base, "estimés:", est, "manques:", len(man))
        for m in man:
            print("   ", m)
