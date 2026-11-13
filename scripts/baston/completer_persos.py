# Compléments des tables de persos : spéciaux dont la fiche rukaidata n'a pas de hitbox (hitbox posée par un article ou
# un sous-programme), parades, enchaînements, smash avant à variantes et projectiles des persos.
# Chiffres (dégâts, angles, BKB, KBG, WDSK) : dragdown.wiki/wiki/PPlus/<Base>/Data (« Imported Articles » et coups).
# Champ absent sur Dragdown = valeur par défaut : angle 361, BKB / KBG / WDSK 0.
# Frames d'activité, vitesses, durées et tailles des projectiles : non publiées, ESTIMÉES (listées dans MANQUES.md).
import os
from rukaidata_parse import parse


def hb(debut, fin, x, y, rayon, degats, angle=361, bkb=0, kbg=0, wdsk=0, effet="normal", os_="corps", hid=0, groupe=0):
    return {"id": hid, "debut": debut, "fin": fin, "os": os_, "x": x, "y": y, "rayon": rayon, "degats": degats,
            "angle": angle, "bkb": bkb, "kbg": kbg, "wdsk": wdsk, "effet": effet, "groupe": groupe}


def total(pages_dir, nom):
    return parse(os.path.join(pages_dir, nom + ".html"))["total"] or 1


def estime(c, manques, msg):
    c.setdefault("estime", []).append(msg)
    manques.append(f"{c['id']} : {msg}")


def projectile(id_, nom, coup, hitboxes, vitesse, angle, gravite, duree, est, **extra):
    p = {"id": id_, "nom": nom, "coup": coup, "hitboxes": hitboxes, "vitesse": vitesse, "angle": angle, "gravite": gravite,
         "duree": duree, "estime": est}
    p.update(extra)
    return p


def completer(id_perso, base, pages_dir, coups, H, manques, coup_de_page):
    projectiles = []
    if base == "Falco":
        # bond griffu : la hitbox est posée pendant le déplacement (SpecialS, 4 frames) ; Dragdown SpecialSMoveGround / Air
        for idc, start, deplacement, ang, kbg, bkb in (("sideB", "SpecialSStart", "SpecialS", 65, 60, 74),
                                                       ("sideBAir", "SpecialAirSStart", "SpecialAirS", 270, 70, 40)):
            c = coups[idc]
            d = total(pages_dir, start)
            f = d + total(pages_dir, deplacement)
            c["hitboxes"] = [hb(d + 1, f, round(0.3 * H, 2), round(0.5 * H, 2), 5.0, 7, ang, bkb, kbg, os_="corps")]
            estime(c, manques, "rayon de la hitbox du bond (5 u) et position")
        projectiles.append(projectile(
            "rugissement", "Rugissement laser", "neutralB",
            [hb(1, 8, 0, 0, 1.5, 3, 361, 0, 100, effet="feu", os_="projectile"),
             hb(9, 24, 0, 0, 1.5, 2, 361, 0, 100, effet="feu", os_="projectile"),
             hb(25, 60, 0, 0, 1.5, 1, 361, 0, 100, effet="feu", os_="projectile")],
            5.0, 0, 0, 60, ["vitesse (5 u/frame)", "durée (60 frames)", "âges des paliers de dégâts 3 / 2 / 1", "rayon (1,5 u)"]))
    if base == "Link":
        projectiles.append(projectile(
            "frite", "Frite", "neutralB", [hb(1, 90, 0, 0, 1.2, 5, 30, 8, 50, os_="projectile")],
            2.0, 0, 0.03, 90, ["vitesse min / max (2 à 6 u/frame selon la charge)", "gravité", "durée", "rayon"], vitesseMax=6.0))
        projectiles.append(projectile(
            "burger", "Burger boomerang", "sideB",
            [hb(1, 12, 0, 0, 2.5, 11, 70, 55, 42, os_="projectile"), hb(13, 70, 0, 0, 2.5, 6, 65, 55, 30, os_="projectile")],
            3.2, 0, 0, 120, ["vitesse (3,2 u/frame)", "durée (120 frames)", "âges des deux paliers (frames 1 à 12, puis 13 à 70)", "rayon"],
            retour=True, objet=True, retourHitboxes=[hb(1, 50, 0, 0, 2.5, 3, 70, 25, 26, os_="projectile")]))
        projectiles.append(projectile(
            "cocotte", "Cocotte-minute", "downB", [hb(1, 1, 0, 0, 6.0, 6, 361, 40, 80, effet="feu", os_="projectile")],
            0, 0, 0.1, 180, ["mèche (180 frames)", "rayon de l'explosion (6 u)", "gravité"], objet=True))
    if base == "Peach":
        # smash avant : trois ustensiles tirés au hasard (Dragdown AttackS4S-1/-2/-3) ; frames d'activité estimées
        c = coups["fsmash"]
        d = (c.get("charge") or 0) + 3
        x, y = round(0.6 * H, 2), round(0.5 * H, 2)
        poele = [hb(d, d + 3, round(x * 0.5, 2), y, 3.5, 13, 361, 20, 80, os_="arme", hid=0),
                 hb(d, d + 3, round(x * 0.8, 2), y, 4.0, 15, 361, 25, 80, os_="arme", hid=1),
                 hb(d, d + 3, x, y, 4.5, 17, 361, 30, 80, os_="pointeArme", hid=2)]
        c["variantes"] = [
            {"nom": "Poêle bio", "hitboxes": poele},
            {"nom": "Pendule cosmique", "hitboxes": [hb(d, d + 3, x, y, 4.5, 18, 85, 40, 80, os_="arme")]},
            {"nom": "Raquette de méditation", "hitboxes": [hb(d, d + 3, x, y, 4.5, 13, 29, 50, 60, os_="arme")]},
        ]
        c["hitboxes"] = poele
        estime(c, manques, "frames d'activité (4 frames après la charge) et tailles des trois ustensiles")
        # plongeon du Grand Monarque : hitbox pendant le saut (SpecialSJump), chiffres de SpecialAirSEnd_1
        for idc, start in (("sideB", "SpecialSStart"), ("sideBAir", "SpecialAirSStart")):
            c = coups[idc]
            d = total(pages_dir, start)
            c["hitboxes"] = [hb(d + 1, d + 25, round(0.3 * H, 2), round(0.5 * H, 2), 6.0, 16, 32, 25, 83, os_="tete")]
            estime(c, manques, "frames actives du plongeon (25 frames du saut) et rayon")
        # halo cosmique : contre (fenêtre = intangibilité de la fiche), riposte = pluie de spores
        for idc, hit in (("neutralB", "SpecialNHit"), ("neutralBAir", "SpecialAirNHit")):
            c = coups[idc]
            r = coup_de_page(idc, [hit])
            r["nom"] = "Pluie de spores cosmiques"
            c["contre"] = {"fenetre": [10, 14], "riposte": r}
            estime(c, manques, "fenêtre de contre = intangibilité 10 à 14 de la fiche")
        projectiles.append(projectile(
            "spore", "Spore cosmique", "neutralB", [hb(1, 20, 0, 0, 3.0, 3, 55, 65, 105, os_="projectile")],
            1.0, 0, 0, 20, ["vitesse, durée et rayon des spores"]))
        commune = hb(1, 120, 0, 0, 2.5, 6, 361, 25, 60, os_="projectile")
        projectiles.append(projectile(
            "carotte", "Carotte bio", "downB", [commune], 3.0, 0, 0.1, 600,
            ["vitesse de lancer", "gravité", "poids des tirages (proportions de Melee reprises par P+)", "rayon"],
            objet=True,
            tirages=[
                {"id": "souriante", "nom": "Carotte souriante", "poids": 70, "hitbox": commune},
                {"id": "endormie", "nom": "Carotte endormie", "poids": 15, "hitbox": dict(commune, degats=2)},
                {"id": "louche", "nom": "Carotte qui louche", "poids": 10, "hitbox": dict(commune, degats=12)},
                {"id": "cousue", "nom": "Carotte cousue main", "poids": 2, "hitbox": dict(commune, degats=22)},
                {"id": "cristal", "nom": "Cristal de guérison", "poids": 2, "objet": True,
                 "hitbox": hb(1, 120, 0, 0, 2.5, 3, 361, 10, 50, os_="projectile")},
                {"id": "pierreDeLune", "nom": "Pierre de lune", "poids": 1, "objet": True,
                 "hitbox": hb(1, 1, 0, 0, 8.0, 25, 361, 30, 90, effet="feu", os_="projectile")},
            ]))
    if base == "Marth":
        for idc, hit in (("downB", "SpecialLwHit"), ("downBAir", "SpecialAirLwHit")):
            c = coups[idc]
            r = coup_de_page(idc, [hit])
            r["nom"] = "Riposte à la planche"
            c["contre"] = {"fenetre": [5, 29], "riposte": r}
            estime(c, manques, "fenêtre de parade 5 à 29")
        for idc, air in (("sideB", ""), ("sideBAir", "Air")):
            suites = {}
            for k in ("S2Hi", "S2Lw", "S3Hi", "S3S", "S3Lw", "S4Hi", "S4S", "S4Lw"):
                s = coup_de_page(idc, [f"Special{air}{k}"])
                s["nom"] = {"S2": "Deuxième tranche", "S3": "Troisième tranche", "S4": "Tranche finale"}[k[:2]] + \
                    {"Hi": " vers le haut", "S": "", "Lw": " vers le bas"}[k[2:]]
                suites[k] = s
            coups[idc]["suites"] = suites
    return projectiles
