/**
 * Charlie Kirk : base Falco de Project+ (P+ 3.x).
 * Source des chiffres : attributs du tableur P+ 3.2 de la communauté (Google Sheets 1cp8_dGoGHP5SqbFjqqdygDX2QMW8lNNDeYRbSiLG4xE),
 * coups (frames, IASA, landing lag L-cancelé, dégâts, angles, BKB, KBG, WDSK, tailles) de rukaidata.com, section P+, Falco.
 * Positions des hitboxes placées à la main sur notre squelette (spec § 4.1). Chiffres estimés : champ `estime` et MANQUES.md.
 * FICHIER GÉNÉRÉ par scripts/baston/generer_persos.py : ne pas éditer à la main.
 */
import type { Perso } from "./types";

/** estimés : hauteurEcb, largeurEcb, hurtboxes */
export const KIRK: Perso = {
  "id": "kirk",
  "nom": "Charlie Kirk",
  "sousTitre": "Un avis sur tout, et il compte bien te convaincre. Rapide, bavard, léger.",
  "base": "Falco",
  "source": "Project+ 3.x : attributs du tableur P+ 3.2 de la communauté ; coups de rukaidata.com (P+/Falco)",
  "attributs": {
    "poids": 80,
    "gravite": 0.17,
    "chuteMax": 3.1,
    "chuteRapide": 3.5,
    "jumpSquat": 5,
    "vitesseSaut0Court": 2.07,
    "vitesseSaut0Long": 4.27,
    "vitesseDoubleSaut": 3.8541,
    "sautsAir": 1,
    "vitesseSautH0": 0.7,
    "vitesseSautHMax": 1.7,
    "multElanSaut": 1,
    "multDoubleSautH": 0.94,
    "vitesseMarcheInit": 0.2,
    "accelMarche": 0.1,
    "vitesseMarcheMax": 1.4,
    "vitesseInitDash": 1.9,
    "accelCourseA": 0.1,
    "accelCourseB": 0.02,
    "vitesseCourse": 1.5,
    "dureeDash": 11,
    "framesDemiTour": 4,
    "friction": 0.08,
    "vitesseAirMax": 0.83,
    "mobiliteAir": 0.05,
    "mobiliteAirB": 0.02,
    "frictionAir": 0.02,
    "landingLag": 3,
    "landingLagVide": 4,
    "wavedashLag": 10,
    "hauteurEcb": 10.4,
    "largeurEcb": 6.5,
    "tailleShield": 8.9,
    "roulade": {
      "intangible": [
        4,
        19
      ],
      "total": 32
    },
    "esquive": {
      "intangible": [
        2,
        15
      ],
      "total": 25
    },
    "airdodge": {
      "intangible": [
        4,
        29
      ],
      "total": 51
    },
    "prise": {
      "sol": [
        9.45,
        3.91
      ],
      "dash": [
        8.59,
        3.91
      ],
      "pivot": [
        11.2,
        3.91
      ]
    },
    "rebord": {
      "releveVulnerable": 31,
      "releveTotal": 35,
      "rouladeVulnerable": 35,
      "rouladeTotal": 50,
      "sautH": 1,
      "sautV": 4.07
    }
  },
  "hurtboxes": [
    {
      "os": "piedD",
      "x1": 0,
      "y1": 1.56,
      "x2": 0,
      "y2": 5.85,
      "rayon": 1.69
    },
    {
      "os": "corps",
      "x1": 0,
      "y1": 5.85,
      "x2": 0,
      "y2": 9.75,
      "rayon": 2.34
    },
    {
      "os": "tete",
      "x1": 0,
      "y1": 11.44,
      "x2": 0,
      "y2": 11.44,
      "rayon": 1.56
    }
  ],
  "coups": {
    "jab1": {
      "id": "jab1",
      "nom": "Point d'ordre",
      "total": 18,
      "hitboxes": [
        {
          "id": 0,
          "debut": 2,
          "fin": 3,
          "os": "corps",
          "x": 7.05,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 4,
          "angle": 70,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 2,
          "fin": 3,
          "os": "corps",
          "x": 6.55,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 4,
          "angle": 70,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        }
      ],
      "iasa": 16
    },
    "jab2": {
      "id": "jab2",
      "nom": "Point d'ordre bis",
      "total": 21,
      "hitboxes": [
        {
          "id": 0,
          "debut": 3,
          "fin": 4,
          "os": "corps",
          "x": 9.32,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 4,
          "angle": 50,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 3,
          "fin": 4,
          "os": "corps",
          "x": 6.7,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 4,
          "angle": 50,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        }
      ],
      "iasa": 19
    },
    "jabRapide": {
      "id": "jabRapide",
      "nom": "Avalanche de questions",
      "total": 21,
      "hitboxes": [
        {
          "id": 0,
          "debut": 3,
          "fin": 3,
          "os": "corps",
          "x": 5.2,
          "y": 7.15,
          "rayon": 4,
          "degats": 1,
          "angle": 30,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 3,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 3,
          "fin": 3,
          "os": "corps",
          "x": 7.31,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 1,
          "angle": 50,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 3,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 3,
          "fin": 3,
          "os": "corps",
          "x": 9.42,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 1,
          "angle": 80,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 3,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 8,
          "fin": 8,
          "os": "corps",
          "x": 5.2,
          "y": 7.15,
          "rayon": 4,
          "degats": 1,
          "angle": 30,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 3,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 8,
          "fin": 8,
          "os": "corps",
          "x": 7.31,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 1,
          "angle": 50,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 3,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 8,
          "fin": 8,
          "os": "corps",
          "x": 9.42,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 1,
          "angle": 80,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 3,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 13,
          "fin": 13,
          "os": "corps",
          "x": 5.2,
          "y": 7.15,
          "rayon": 4,
          "degats": 1,
          "angle": 30,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 3,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 13,
          "fin": 13,
          "os": "corps",
          "x": 7.31,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 1,
          "angle": 50,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 3,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 13,
          "fin": 13,
          "os": "corps",
          "x": 9.42,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 1,
          "angle": 80,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 3,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 18,
          "fin": 20,
          "os": "corps",
          "x": 5.2,
          "y": 7.15,
          "rayon": 4,
          "degats": 1,
          "angle": 30,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 3,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 18,
          "fin": 20,
          "os": "corps",
          "x": 7.31,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 1,
          "angle": 50,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 3,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 18,
          "fin": 20,
          "os": "corps",
          "x": 9.42,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 1,
          "angle": 80,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 3,
          "effet": "coupe",
          "groupe": 0
        }
      ],
      "estime": [
        "jabRapide : taille des hitboxes (sous-programme absent de la fiche), reprise d'un coup voisin"
      ]
    },
    "ftilt": {
      "id": "ftilt",
      "nom": "Index accusateur",
      "total": 27,
      "hitboxes": [
        {
          "id": 0,
          "debut": 5,
          "fin": 9,
          "os": "piedD",
          "x": 10.36,
          "y": 5.85,
          "rayon": 2.73,
          "degats": 9,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 5,
          "fin": 9,
          "os": "piedD",
          "x": 8.43,
          "y": 5.85,
          "rayon": 3.13,
          "degats": 9,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 5,
          "fin": 9,
          "os": "piedD",
          "x": 8.66,
          "y": 5.85,
          "rayon": 2.34,
          "degats": 9,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 27
    },
    "utilt": {
      "id": "utilt",
      "nom": "Main levée",
      "total": 23,
      "hitboxes": [
        {
          "id": 0,
          "debut": 5,
          "fin": 11,
          "os": "piedD",
          "x": 1.43,
          "y": 11.77,
          "rayon": 3.91,
          "degats": 9,
          "angle": 97,
          "bkb": 30,
          "kbg": 120,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 5,
          "fin": 11,
          "os": "piedD",
          "x": 1.81,
          "y": 13.93,
          "rayon": 5.47,
          "degats": 9,
          "angle": 90,
          "bkb": 30,
          "kbg": 120,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 23
    },
    "dtilt": {
      "id": "dtilt",
      "nom": "Croche-pied de tribune",
      "total": 30,
      "hitboxes": [
        {
          "id": 0,
          "debut": 7,
          "fin": 9,
          "os": "corps",
          "x": 5.85,
          "y": 1.04,
          "rayon": 1.95,
          "degats": 13,
          "angle": 75,
          "bkb": 25,
          "kbg": 125,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 7,
          "fin": 9,
          "os": "corps",
          "x": 10.35,
          "y": 1.04,
          "rayon": 2.93,
          "degats": 13,
          "angle": 75,
          "bkb": 25,
          "kbg": 125,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 7,
          "fin": 9,
          "os": "corps",
          "x": 15.55,
          "y": 1.04,
          "rayon": 3.13,
          "degats": 13,
          "angle": 75,
          "bkb": 25,
          "kbg": 125,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        }
      ],
      "iasa": 28
    },
    "dash": {
      "id": "dash",
      "nom": "Course au pupitre",
      "total": 40,
      "hitboxes": [
        {
          "id": 1,
          "debut": 4,
          "fin": 7,
          "os": "piedD",
          "x": 7.78,
          "y": 5.85,
          "rayon": 4.3,
          "degats": 9,
          "angle": 72,
          "bkb": 35,
          "kbg": 90,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 8,
          "fin": 17,
          "os": "piedD",
          "x": 7.31,
          "y": 5.85,
          "rayon": 3.52,
          "degats": 6,
          "angle": 72,
          "bkb": 20,
          "kbg": 90,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 36
    },
    "fsmash": {
      "id": "fsmash",
      "nom": "Argument massue",
      "total": 41,
      "hitboxes": [
        {
          "id": 0,
          "debut": 13,
          "fin": 17,
          "os": "piedD",
          "x": 10.36,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 17,
          "angle": 361,
          "bkb": 40,
          "kbg": 90,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 13,
          "fin": 17,
          "os": "piedD",
          "x": 8.43,
          "y": 7.15,
          "rayon": 3.13,
          "degats": 17,
          "angle": 361,
          "bkb": 40,
          "kbg": 90,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 13,
          "fin": 17,
          "os": "piedD",
          "x": 8.66,
          "y": 7.15,
          "rayon": 2.34,
          "degats": 17,
          "angle": 361,
          "bkb": 40,
          "kbg": 90,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 18,
          "fin": 22,
          "os": "piedD",
          "x": 10.36,
          "y": 7.15,
          "rayon": 3.52,
          "degats": 14,
          "angle": 361,
          "bkb": 10,
          "kbg": 105,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 18,
          "fin": 22,
          "os": "piedD",
          "x": 8.43,
          "y": 7.15,
          "rayon": 3.13,
          "degats": 14,
          "angle": 361,
          "bkb": 10,
          "kbg": 105,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 18,
          "fin": 22,
          "os": "piedD",
          "x": 8.66,
          "y": 7.15,
          "rayon": 2.34,
          "degats": 14,
          "angle": 361,
          "bkb": 10,
          "kbg": 105,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "charge": 4
    },
    "usmash": {
      "id": "usmash",
      "nom": "Uppercut rhétorique",
      "total": 45,
      "hitboxes": [
        {
          "id": 0,
          "debut": 8,
          "fin": 11,
          "os": "piedD",
          "x": 0.0,
          "y": 12.35,
          "rayon": 3.33,
          "degats": 14,
          "angle": 95,
          "bkb": 25,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 8,
          "fin": 11,
          "os": "piedD",
          "x": 0.0,
          "y": 14.91,
          "rayon": 4.66,
          "degats": 14,
          "angle": 95,
          "bkb": 25,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 12,
          "fin": 17,
          "os": "piedD",
          "x": 0.0,
          "y": 12.35,
          "rayon": 3.33,
          "degats": 12,
          "angle": 361,
          "bkb": 10,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 12,
          "fin": 17,
          "os": "piedD",
          "x": 0.0,
          "y": 14.91,
          "rayon": 3.83,
          "degats": 12,
          "angle": 361,
          "bkb": 10,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "charge": 3
    },
    "dsmash": {
      "id": "dsmash",
      "nom": "Balayage de chaises pliantes",
      "total": 53,
      "hitboxes": [
        {
          "id": 0,
          "debut": 7,
          "fin": 11,
          "os": "piedD",
          "x": 9.37,
          "y": 0.78,
          "rayon": 4.69,
          "degats": 16,
          "angle": 25,
          "bkb": 20,
          "kbg": 70,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 7,
          "fin": 11,
          "os": "piedD",
          "x": 9.37,
          "y": 0.78,
          "rayon": 4.69,
          "degats": 16,
          "angle": 25,
          "bkb": 20,
          "kbg": 70,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 7,
          "fin": 11,
          "os": "piedD",
          "x": 10.07,
          "y": 0.78,
          "rayon": 3.52,
          "degats": 13,
          "angle": 80,
          "bkb": 20,
          "kbg": 70,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 3,
          "debut": 7,
          "fin": 11,
          "os": "piedD",
          "x": 12.19,
          "y": 0.78,
          "rayon": 3.52,
          "degats": 13,
          "angle": 80,
          "bkb": 20,
          "kbg": 70,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 47,
      "charge": 3
    },
    "nair": {
      "id": "nair",
      "nom": "Tourbillon de tracts",
      "total": 50,
      "hitboxes": [
        {
          "id": 0,
          "debut": 4,
          "fin": 7,
          "os": "piedD",
          "x": 0.0,
          "y": 6.5,
          "rayon": 3.5,
          "degats": 12,
          "angle": 361,
          "bkb": 10,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 4,
          "fin": 7,
          "os": "piedD",
          "x": -2.38,
          "y": 6.5,
          "rayon": 3.5,
          "degats": 12,
          "angle": 361,
          "bkb": 10,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 4,
          "fin": 7,
          "os": "piedD",
          "x": 2.24,
          "y": 6.5,
          "rayon": 2.99,
          "degats": 12,
          "angle": 361,
          "bkb": 10,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 8,
          "fin": 31,
          "os": "piedD",
          "x": 0.0,
          "y": 6.5,
          "rayon": 3.5,
          "degats": 9,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 8,
          "fin": 31,
          "os": "piedD",
          "x": -2.38,
          "y": 6.5,
          "rayon": 3.5,
          "degats": 9,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 8,
          "fin": 31,
          "os": "piedD",
          "x": 2.24,
          "y": 6.5,
          "rayon": 2.99,
          "degats": 9,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 42,
      "landingLag": 7,
      "landingLagNormal": 15,
      "autoCancel": [
        [
          1,
          3
        ],
        [
          37,
          50
        ]
      ]
    },
    "fair": {
      "id": "fair",
      "nom": "Pancarte en avant",
      "total": 59,
      "hitboxes": [
        {
          "id": 0,
          "debut": 6,
          "fin": 8,
          "os": "piedD",
          "x": 5.2,
          "y": 6.5,
          "rayon": 5.16,
          "degats": 9,
          "angle": 361,
          "bkb": 10,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 6,
          "fin": 8,
          "os": "piedD",
          "x": 10.05,
          "y": 4.74,
          "rayon": 5.16,
          "degats": 9,
          "angle": 361,
          "bkb": 10,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 16,
          "fin": 18,
          "os": "piedD",
          "x": 5.2,
          "y": 6.5,
          "rayon": 4.66,
          "degats": 7,
          "angle": 361,
          "bkb": 10,
          "kbg": 109,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 16,
          "fin": 18,
          "os": "piedD",
          "x": 10.05,
          "y": 4.74,
          "rayon": 4.66,
          "degats": 7,
          "angle": 361,
          "bkb": 10,
          "kbg": 109,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 24,
          "fin": 26,
          "os": "piedD",
          "x": 5.2,
          "y": 6.5,
          "rayon": 4.66,
          "degats": 7,
          "angle": 361,
          "bkb": 10,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 24,
          "fin": 26,
          "os": "piedD",
          "x": 10.05,
          "y": 4.74,
          "rayon": 4.66,
          "degats": 7,
          "angle": 361,
          "bkb": 10,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 33,
          "fin": 35,
          "os": "piedD",
          "x": 5.2,
          "y": 6.5,
          "rayon": 4.66,
          "degats": 4,
          "angle": 361,
          "bkb": 10,
          "kbg": 111,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 33,
          "fin": 35,
          "os": "piedD",
          "x": 10.05,
          "y": 4.74,
          "rayon": 4.66,
          "degats": 4,
          "angle": 361,
          "bkb": 10,
          "kbg": 111,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 43,
          "fin": 45,
          "os": "piedD",
          "x": 5.2,
          "y": 6.5,
          "rayon": 4.66,
          "degats": 3,
          "angle": 361,
          "bkb": 50,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 43,
          "fin": 45,
          "os": "piedD",
          "x": 9.24,
          "y": 5.03,
          "rayon": 4.66,
          "degats": 3,
          "angle": 361,
          "bkb": 50,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 53,
      "landingLag": 11,
      "landingLagNormal": 22,
      "autoCancel": [
        [
          1,
          4
        ],
        [
          50,
          59
        ]
      ]
    },
    "bair": {
      "id": "bair",
      "nom": "Revers de pancarte",
      "total": 40,
      "hitboxes": [
        {
          "id": 0,
          "debut": 4,
          "fin": 7,
          "os": "piedD",
          "x": -5.2,
          "y": 6.5,
          "rayon": 3.66,
          "degats": 15,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 4,
          "fin": 7,
          "os": "piedD",
          "x": -9.59,
          "y": 6.5,
          "rayon": 4.99,
          "degats": 15,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 4,
          "fin": 7,
          "os": "piedD",
          "x": -7.4,
          "y": 6.5,
          "rayon": 3.33,
          "degats": 9,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 8,
          "fin": 19,
          "os": "piedD",
          "x": -5.2,
          "y": 6.5,
          "rayon": 3.33,
          "degats": 9,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 8,
          "fin": 19,
          "os": "piedD",
          "x": -9.59,
          "y": 6.5,
          "rayon": 3.99,
          "degats": 9,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 8,
          "fin": 19,
          "os": "piedD",
          "x": -7.4,
          "y": 6.5,
          "rayon": 3.33,
          "degats": 9,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 38,
      "landingLag": 10,
      "landingLagNormal": 20,
      "autoCancel": [
        [
          1,
          3
        ],
        [
          23,
          40
        ]
      ]
    },
    "uair": {
      "id": "uair",
      "nom": "Effet d'annonce",
      "total": 40,
      "hitboxes": [
        {
          "id": 0,
          "debut": 8,
          "fin": 9,
          "os": "corps",
          "x": 0.0,
          "y": 14.07,
          "rayon": 3.13,
          "degats": 5,
          "angle": 90,
          "bkb": 40,
          "kbg": 22,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 8,
          "fin": 9,
          "os": "corps",
          "x": 0.0,
          "y": 15.79,
          "rayon": 3.91,
          "degats": 5,
          "angle": 90,
          "bkb": 30,
          "kbg": 22,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 8,
          "fin": 9,
          "os": "corps",
          "x": 0.0,
          "y": 17.04,
          "rayon": 3.91,
          "degats": 5,
          "angle": 90,
          "bkb": 30,
          "kbg": 22,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 11,
          "fin": 14,
          "os": "piedD",
          "x": 0.0,
          "y": 12.35,
          "rayon": 3.66,
          "degats": 10,
          "angle": 70,
          "bkb": 22,
          "kbg": 120,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 11,
          "fin": 14,
          "os": "piedD",
          "x": 0.0,
          "y": 13.21,
          "rayon": 5.47,
          "degats": 10,
          "angle": 70,
          "bkb": 22,
          "kbg": 120,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 11,
          "fin": 14,
          "os": "piedD",
          "x": 0.0,
          "y": 17.04,
          "rayon": 3.91,
          "degats": 10,
          "angle": 70,
          "bkb": 22,
          "kbg": 120,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        }
      ],
      "iasa": 36,
      "landingLag": 9,
      "landingLagNormal": 18,
      "autoCancel": [
        [
          1,
          7
        ],
        [
          26,
          40
        ]
      ]
    },
    "dair": {
      "id": "dair",
      "nom": "Coup de tampon",
      "total": 50,
      "hitboxes": [
        {
          "id": 0,
          "debut": 5,
          "fin": 14,
          "os": "piedD",
          "x": 0.0,
          "y": 0.0,
          "rayon": 5.99,
          "degats": 12,
          "angle": 290,
          "bkb": 10,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 15,
          "fin": 24,
          "os": "piedD",
          "x": 0.0,
          "y": 0.0,
          "rayon": 3.75,
          "degats": 8,
          "angle": 290,
          "bkb": 20,
          "kbg": 107,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "landingLag": 9,
      "landingLagNormal": 18,
      "autoCancel": [
        [
          1,
          4
        ],
        [
          30,
          50
        ]
      ]
    },
    "grab": {
      "id": "grab",
      "nom": "Prise de parole",
      "total": 31,
      "hitboxes": [],
      "prise": [
        7,
        8
      ]
    },
    "dashGrab": {
      "id": "dashGrab",
      "nom": "Prise de parole au vol",
      "total": 40,
      "hitboxes": [],
      "prise": [
        11,
        12
      ]
    },
    "pummel": {
      "id": "pummel",
      "nom": "Relance",
      "total": 24,
      "hitboxes": [
        {
          "id": 0,
          "debut": 5,
          "fin": 5,
          "os": "genouD",
          "x": 4.55,
          "y": 7.8,
          "rayon": 5.86,
          "degats": 3,
          "angle": 80,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 30,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        }
      ]
    },
    "fthrow": {
      "id": "fthrow",
      "nom": "Renvoi au fond de la salle",
      "total": 34,
      "hitboxes": [
        {
          "id": 0,
          "debut": 10,
          "fin": 10,
          "os": "mainD",
          "x": 5.2,
          "y": 6.5,
          "rayon": 4.69,
          "degats": 4,
          "angle": 60,
          "bkb": 60,
          "kbg": 180,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        }
      ],
      "lancer": {
        "frame": 11,
        "degats": 3,
        "angle": 45,
        "bkb": 35,
        "kbg": 135,
        "wdsk": 0,
        "effet": "normal"
      }
    },
    "bthrow": {
      "id": "bthrow",
      "nom": "Hors sujet",
      "total": 39,
      "hitboxes": [],
      "lancer": {
        "frame": 9,
        "degats": 2,
        "angle": 56,
        "bkb": 80,
        "kbg": 85,
        "wdsk": 0,
        "effet": "normal"
      },
      "apparitions": [
        13
      ]
    },
    "uthrow": {
      "id": "uthrow",
      "nom": "Lancement de débat",
      "total": 39,
      "hitboxes": [],
      "lancer": {
        "frame": 7,
        "degats": 2,
        "angle": 90,
        "bkb": 75,
        "kbg": 110,
        "wdsk": 0,
        "effet": "normal"
      },
      "apparitions": [
        13
      ]
    },
    "dthrow": {
      "id": "dthrow",
      "nom": "Mise au point",
      "total": 44,
      "hitboxes": [],
      "lancer": {
        "frame": 33,
        "degats": 1,
        "angle": 270,
        "bkb": 150,
        "kbg": 40,
        "wdsk": 0,
        "effet": "normal"
      },
      "apparitions": [
        21
      ]
    },
    "getupAttaque": {
      "id": "getupAttaque",
      "nom": "Réplique au sol",
      "total": 50,
      "hitboxes": [
        {
          "id": 0,
          "debut": 17,
          "fin": 19,
          "os": "corps",
          "x": 6.5,
          "y": 1.3,
          "rayon": 4.69,
          "degats": 6,
          "angle": 361,
          "bkb": 80,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 1,
          "debut": 17,
          "fin": 19,
          "os": "corps",
          "x": 8.85,
          "y": 1.3,
          "rayon": 3.91,
          "degats": 6,
          "angle": 361,
          "bkb": 80,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 2,
          "debut": 17,
          "fin": 19,
          "os": "corps",
          "x": 11.19,
          "y": 1.3,
          "rayon": 3.91,
          "degats": 6,
          "angle": 361,
          "bkb": 80,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 24,
          "fin": 26,
          "os": "corps",
          "x": -6.5,
          "y": 1.3,
          "rayon": 4.69,
          "degats": 6,
          "angle": 361,
          "bkb": 80,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 1,
          "debut": 24,
          "fin": 26,
          "os": "corps",
          "x": -8.85,
          "y": 1.3,
          "rayon": 3.91,
          "degats": 6,
          "angle": 361,
          "bkb": 80,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 2,
          "debut": 24,
          "fin": 26,
          "os": "corps",
          "x": -11.19,
          "y": 1.3,
          "rayon": 3.91,
          "degats": 6,
          "angle": 361,
          "bkb": 80,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        }
      ],
      "intangible": [
        [
          1,
          26
        ]
      ]
    },
    "ledgeAttaque": {
      "id": "ledgeAttaque",
      "nom": "Retour à la tribune",
      "total": 55,
      "hitboxes": [
        {
          "id": 0,
          "debut": 25,
          "fin": 32,
          "os": "piedD",
          "x": 6.5,
          "y": 2.6,
          "rayon": 4.69,
          "degats": 8,
          "angle": 361,
          "bkb": 70,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 1,
          "debut": 25,
          "fin": 32,
          "os": "piedD",
          "x": 9.31,
          "y": 2.6,
          "rayon": 4.69,
          "degats": 8,
          "angle": 361,
          "bkb": 70,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 2,
          "debut": 25,
          "fin": 32,
          "os": "piedD",
          "x": 12.13,
          "y": 2.6,
          "rayon": 4.69,
          "degats": 6,
          "angle": 361,
          "bkb": 70,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        }
      ],
      "intangible": [
        [
          1,
          21
        ]
      ]
    },
    "provocation": {
      "id": "provocation",
      "nom": "Change my mind",
      "total": 120,
      "hitboxes": [],
      "iasa": 105
    },
    "neutralB": {
      "id": "neutralB",
      "nom": "Question piège",
      "total": 60,
      "hitboxes": [],
      "apparitions": [
        4,
        24
      ],
      "special": "laser"
    },
    "neutralBAir": {
      "id": "neutralBAir",
      "nom": "Question piège en vol",
      "total": 44,
      "hitboxes": [],
      "apparitions": [
        4,
        14
      ],
      "special": "laser"
    },
    "sideB": {
      "id": "sideB",
      "nom": "Interruption",
      "total": 60,
      "hitboxes": [
        {
          "id": 0,
          "debut": 17,
          "fin": 20,
          "os": "corps",
          "x": 3.9,
          "y": 6.5,
          "rayon": 5.0,
          "degats": 7,
          "angle": 65,
          "bkb": 74,
          "kbg": 60,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "apparitions": [
        19
      ],
      "special": "phantasm",
      "estime": [
        "rayon de la hitbox du bond (5 u) et position"
      ]
    },
    "sideBAir": {
      "id": "sideBAir",
      "nom": "Interruption en vol",
      "total": 60,
      "hitboxes": [
        {
          "id": 0,
          "debut": 17,
          "fin": 20,
          "os": "corps",
          "x": 3.9,
          "y": 6.5,
          "rayon": 5.0,
          "degats": 7,
          "angle": 270,
          "bkb": 40,
          "kbg": 70,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "special": "phantasm",
      "estime": [
        "rayon de la hitbox du bond (5 u) et position"
      ]
    },
    "upB": {
      "id": "upB",
      "nom": "Envolée lyrique",
      "total": 73,
      "hitboxes": [
        {
          "id": 0,
          "debut": 20,
          "fin": 20,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 22,
          "fin": 22,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 24,
          "fin": 24,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 26,
          "fin": 26,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 28,
          "fin": 28,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 30,
          "fin": 30,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 32,
          "fin": 32,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 44,
          "fin": 65,
          "os": "corps",
          "x": 1.95,
          "y": 9.1,
          "rayon": 4,
          "degats": 16,
          "angle": 80,
          "bkb": 80,
          "kbg": 60,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "special": "firebird"
    },
    "upBAir": {
      "id": "upBAir",
      "nom": "Envolée lyrique",
      "total": 73,
      "hitboxes": [
        {
          "id": 0,
          "debut": 20,
          "fin": 20,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 22,
          "fin": 22,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 24,
          "fin": 24,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 26,
          "fin": 26,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 28,
          "fin": 28,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 30,
          "fin": 30,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 32,
          "fin": 32,
          "os": "corps",
          "x": 4.75,
          "y": 16.81,
          "rayon": 8.2,
          "degats": 1,
          "angle": 70,
          "bkb": 38,
          "kbg": 53,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 0,
          "debut": 44,
          "fin": 65,
          "os": "corps",
          "x": 1.95,
          "y": 9.1,
          "rayon": 4,
          "degats": 16,
          "angle": 80,
          "bkb": 80,
          "kbg": 60,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "special": "firebird"
    },
    "downB": {
      "id": "downB",
      "nom": "Droit de réponse",
      "total": 4,
      "hitboxes": [
        {
          "id": 0,
          "debut": 1,
          "fin": 1,
          "os": "corps",
          "x": 7.0,
          "y": 5.85,
          "rayon": 6,
          "degats": 8,
          "angle": 84,
          "bkb": 110,
          "kbg": 50,
          "wdsk": 0,
          "effet": "electrique",
          "groupe": 0
        }
      ],
      "special": "shine"
    },
    "downBAir": {
      "id": "downBAir",
      "nom": "Droit de réponse",
      "total": 4,
      "hitboxes": [
        {
          "id": 0,
          "debut": 1,
          "fin": 1,
          "os": "corps",
          "x": 7.0,
          "y": 5.85,
          "rayon": 6,
          "degats": 8,
          "angle": 84,
          "bkb": 110,
          "kbg": 50,
          "wdsk": 0,
          "effet": "electrique",
          "groupe": 0
        }
      ],
      "special": "shine"
    }
  },
  "projectiles": [
    {
      "id": "rugissement",
      "nom": "Question piège",
      "coup": "neutralB",
      "hitboxes": [
        {
          "id": 0,
          "debut": 1,
          "fin": 8,
          "os": "projectile",
          "x": 0,
          "y": 0,
          "rayon": 1.5,
          "degats": 3,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "feu",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 9,
          "fin": 24,
          "os": "projectile",
          "x": 0,
          "y": 0,
          "rayon": 1.5,
          "degats": 2,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "feu",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 25,
          "fin": 60,
          "os": "projectile",
          "x": 0,
          "y": 0,
          "rayon": 1.5,
          "degats": 1,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "feu",
          "groupe": 0
        }
      ],
      "vitesse": 5.0,
      "angle": 0,
      "gravite": 0,
      "duree": 60,
      "estime": [
        "vitesse (5 u/frame)",
        "durée (60 frames)",
        "âges des paliers de dégâts 3 / 2 / 1",
        "rayon (1,5 u)"
      ]
    }
  ],
  "lore": {
    "provocation": "Pose sa pancarte : « Change my mind. »",
    "victoire": "Prove me wrong.",
    "entree": "Arrive pancarte en main : « Change my mind. »",
    "bulles": {
      "fsmash": "Prove me wrong.",
      "fsmashMacron": "Débat terminé !",
      "attente": "(peaufine son argumentaire)",
      "ko": "Je demande un droit de réponse !",
      "downB": "Droit de réponse !",
      "lasso": "On peut en débattre ?"
    }
  }
};
