/**
 * Sylvain Durif : base Peach de Project+ (P+ 3.x).
 * Source des chiffres : attributs du tableur P+ 3.2 de la communauté (Google Sheets 1cp8_dGoGHP5SqbFjqqdygDX2QMW8lNNDeYRbSiLG4xE),
 * coups (frames, IASA, landing lag L-cancelé, dégâts, angles, BKB, KBG, WDSK, tailles) de rukaidata.com, section P+, Peach.
 * Positions des hitboxes placées à la main sur notre squelette (spec § 4.1). Chiffres estimés : champ `estime` et MANQUES.md.
 * FICHIER GÉNÉRÉ par scripts/baston/generer_persos.py : ne pas éditer à la main.
 */
import type { Perso } from "./types";

/** estimés : hauteurEcb, largeurEcb, hurtboxes, vitesseDoubleSaut */
export const DURIF: Perso = {
  "id": "durif",
  "nom": "Sylvain Durif",
  "sousTitre": "Le Grand Monarque. Flotte, arrache des carottes, plane en cape blanche.",
  "base": "Peach",
  "source": "Project+ 3.x : attributs du tableur P+ 3.2 de la communauté ; coups de rukaidata.com (P+/Peach)",
  "attributs": {
    "poids": 90,
    "gravite": 0.08,
    "chuteMax": 1.5,
    "chuteRapide": 2,
    "jumpSquat": 5,
    "vitesseSaut0Court": 1.68,
    "vitesseSaut0Long": 2.28,
    "vitesseDoubleSaut": 1.55,
    "sautsAir": 1,
    "vitesseSautH0": 0.7,
    "vitesseSautHMax": 1.1,
    "multElanSaut": 0.7,
    "multDoubleSautH": 0.9,
    "vitesseMarcheInit": 0.2,
    "accelMarche": 0.1,
    "vitesseMarcheMax": 0.85,
    "vitesseInitDash": 1.2,
    "accelCourseA": 0.1,
    "accelCourseB": 0.02,
    "vitesseCourse": 1.3,
    "dureeDash": 15,
    "framesDemiTour": 5,
    "friction": 0.1,
    "vitesseAirMax": 1.1,
    "mobiliteAir": 0.06,
    "mobiliteAirB": 0.01,
    "frictionAir": 0.005,
    "landingLag": 3,
    "landingLagVide": 4,
    "wavedashLag": 10,
    "hauteurEcb": 12.0,
    "largeurEcb": 7.5,
    "tailleShield": 9.2,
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
        18
      ],
      "total": 28
    },
    "airdodge": {
      "intangible": [
        4,
        19
      ],
      "total": 51
    },
    "prise": {
      "sol": [
        8.09,
        3.91
      ],
      "dash": [
        8.09,
        3.91
      ],
      "pivot": [
        12.22,
        3.91
      ]
    },
    "rebord": {
      "releveVulnerable": 31,
      "releveTotal": 33,
      "rouladeVulnerable": 32,
      "rouladeTotal": 51,
      "sautH": 1,
      "sautV": 2.28
    }
  },
  "hurtboxes": [
    {
      "os": "piedD",
      "x1": 0,
      "y1": 1.8,
      "x2": 0,
      "y2": 6.75,
      "rayon": 1.95
    },
    {
      "os": "corps",
      "x1": 0,
      "y1": 6.75,
      "x2": 0,
      "y2": 11.25,
      "rayon": 2.7
    },
    {
      "os": "tete",
      "x1": 0,
      "y1": 13.2,
      "x2": 0,
      "y2": 13.2,
      "rayon": 1.8
    }
  ],
  "coups": {
    "jab1": {
      "id": "jab1",
      "nom": "Bénédiction du plat de la main",
      "total": 28,
      "hitboxes": [
        {
          "id": 0,
          "debut": 2,
          "fin": 3,
          "os": "corps",
          "x": 6.6,
          "y": 8.25,
          "rayon": 3.91,
          "degats": 3,
          "angle": 78,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 20,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 2,
          "fin": 3,
          "os": "corps",
          "x": 6.42,
          "y": 8.25,
          "rayon": 1.95,
          "degats": 3,
          "angle": 78,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 20,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 2,
          "fin": 3,
          "os": "corps",
          "x": 8.53,
          "y": 8.25,
          "rayon": 2.73,
          "degats": 3,
          "angle": 78,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 20,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 3,
          "debut": 2,
          "fin": 3,
          "os": "corps",
          "x": 9.46,
          "y": 8.25,
          "rayon": 2.34,
          "degats": 3,
          "angle": 78,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 20,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 16
    },
    "jab2": {
      "id": "jab2",
      "nom": "Seconde bénédiction",
      "total": 20,
      "hitboxes": [
        {
          "id": 0,
          "debut": 2,
          "fin": 3,
          "os": "corps",
          "x": 7.35,
          "y": 8.25,
          "rayon": 3.91,
          "degats": 2,
          "angle": 361,
          "bkb": 30,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 2,
          "fin": 3,
          "os": "corps",
          "x": 7.17,
          "y": 8.25,
          "rayon": 1.95,
          "degats": 2,
          "angle": 361,
          "bkb": 30,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 2,
          "fin": 3,
          "os": "corps",
          "x": 9.28,
          "y": 8.25,
          "rayon": 2.73,
          "degats": 2,
          "angle": 361,
          "bkb": 30,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 3,
          "debut": 2,
          "fin": 3,
          "os": "corps",
          "x": 10.21,
          "y": 8.25,
          "rayon": 2.34,
          "degats": 2,
          "angle": 361,
          "bkb": 30,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 17
    },
    "ftilt": {
      "id": "ftilt",
      "nom": "Coup de pied ascensionnel",
      "total": 39,
      "hitboxes": [
        {
          "id": 0,
          "debut": 5,
          "fin": 8,
          "os": "piedD",
          "x": 7.51,
          "y": 6.75,
          "rayon": 3.13,
          "degats": 13,
          "angle": 90,
          "bkb": 35,
          "kbg": 85,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 5,
          "fin": 8,
          "os": "piedD",
          "x": 9.89,
          "y": 6.75,
          "rayon": 3.52,
          "degats": 11,
          "angle": 100,
          "bkb": 35,
          "kbg": 85,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 5,
          "fin": 8,
          "os": "piedD",
          "x": 13.49,
          "y": 6.75,
          "rayon": 2.34,
          "degats": 10,
          "angle": 90,
          "bkb": 35,
          "kbg": 85,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 9,
          "fin": 14,
          "os": "piedD",
          "x": 7.51,
          "y": 6.75,
          "rayon": 3.13,
          "degats": 6,
          "angle": 90,
          "bkb": 55,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 9,
          "fin": 14,
          "os": "piedD",
          "x": 8.55,
          "y": 6.75,
          "rayon": 2.73,
          "degats": 6,
          "angle": 90,
          "bkb": 55,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 9,
          "fin": 14,
          "os": "piedD",
          "x": 11.24,
          "y": 6.75,
          "rayon": 2.34,
          "degats": 6,
          "angle": 90,
          "bkb": 55,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 34
    },
    "utilt": {
      "id": "utilt",
      "nom": "Main vers les étoiles",
      "total": 40,
      "hitboxes": [
        {
          "id": 0,
          "debut": 9,
          "fin": 13,
          "os": "corps",
          "x": 5.29,
          "y": 22.5,
          "rayon": 8,
          "degats": 12,
          "angle": 80,
          "bkb": 50,
          "kbg": 66,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 1,
          "debut": 9,
          "fin": 13,
          "os": "corps",
          "x": 3.93,
          "y": 22.5,
          "rayon": 4.1,
          "degats": 12,
          "angle": 80,
          "bkb": 50,
          "kbg": 66,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 35
    },
    "dtilt": {
      "id": "dtilt",
      "nom": "Effleurement cosmique",
      "total": 27,
      "hitboxes": [
        {
          "id": 0,
          "debut": 12,
          "fin": 13,
          "os": "corps",
          "x": 9.0,
          "y": 1.2,
          "rayon": 4.3,
          "degats": 12,
          "angle": 270,
          "bkb": 60,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 12,
          "fin": 13,
          "os": "corps",
          "x": 9.0,
          "y": 1.2,
          "rayon": 4.3,
          "degats": 12,
          "angle": 80,
          "bkb": 15,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 12,
          "fin": 13,
          "os": "corps",
          "x": 10.51,
          "y": 1.2,
          "rayon": 3.13,
          "degats": 12,
          "angle": 270,
          "bkb": 60,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 3,
          "debut": 12,
          "fin": 13,
          "os": "corps",
          "x": 12.38,
          "y": 1.2,
          "rayon": 3.13,
          "degats": 12,
          "angle": 270,
          "bkb": 60,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 26
    },
    "dash": {
      "id": "dash",
      "nom": "Pas de danse sacré",
      "total": 38,
      "hitboxes": [
        {
          "id": 0,
          "debut": 6,
          "fin": 8,
          "os": "corps",
          "x": 6.9,
          "y": 6.75,
          "rayon": 3.91,
          "degats": 12,
          "angle": 80,
          "bkb": 70,
          "kbg": 70,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 6,
          "fin": 8,
          "os": "corps",
          "x": 14.98,
          "y": 6.75,
          "rayon": 4.69,
          "degats": 9,
          "angle": 361,
          "bkb": 50,
          "kbg": 70,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 9,
          "fin": 20,
          "os": "corps",
          "x": 6.9,
          "y": 6.75,
          "rayon": 2.73,
          "degats": 8,
          "angle": 80,
          "bkb": 20,
          "kbg": 70,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 9,
          "fin": 20,
          "os": "corps",
          "x": 15.43,
          "y": 6.75,
          "rayon": 3.52,
          "degats": 7,
          "angle": 361,
          "bkb": 20,
          "kbg": 70,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 36
    },
    "fsmash": {
      "id": "fsmash",
      "nom": "Coup du cristal",
      "total": 50,
      "hitboxes": [
        {
          "id": 0,
          "debut": 13,
          "fin": 16,
          "os": "arme",
          "x": 4.5,
          "y": 7.5,
          "rayon": 3.5,
          "degats": 13,
          "angle": 361,
          "bkb": 20,
          "kbg": 80,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 13,
          "fin": 16,
          "os": "arme",
          "x": 7.2,
          "y": 7.5,
          "rayon": 4.0,
          "degats": 15,
          "angle": 361,
          "bkb": 25,
          "kbg": 80,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 13,
          "fin": 16,
          "os": "pointeArme",
          "x": 9.0,
          "y": 7.5,
          "rayon": 4.5,
          "degats": 17,
          "angle": 361,
          "bkb": 30,
          "kbg": 80,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "iasa": 41,
      "charge": 10,
      "variantes": [
        {
          "nom": "Poêle bio",
          "hitboxes": [
            {
              "id": 0,
              "debut": 13,
              "fin": 16,
              "os": "arme",
              "x": 4.5,
              "y": 7.5,
              "rayon": 3.5,
              "degats": 13,
              "angle": 361,
              "bkb": 20,
              "kbg": 80,
              "wdsk": 0,
              "effet": "normal",
              "groupe": 0
            },
            {
              "id": 1,
              "debut": 13,
              "fin": 16,
              "os": "arme",
              "x": 7.2,
              "y": 7.5,
              "rayon": 4.0,
              "degats": 15,
              "angle": 361,
              "bkb": 25,
              "kbg": 80,
              "wdsk": 0,
              "effet": "normal",
              "groupe": 0
            },
            {
              "id": 2,
              "debut": 13,
              "fin": 16,
              "os": "pointeArme",
              "x": 9.0,
              "y": 7.5,
              "rayon": 4.5,
              "degats": 17,
              "angle": 361,
              "bkb": 30,
              "kbg": 80,
              "wdsk": 0,
              "effet": "normal",
              "groupe": 0
            }
          ]
        },
        {
          "nom": "Pendule cosmique",
          "hitboxes": [
            {
              "id": 0,
              "debut": 13,
              "fin": 16,
              "os": "arme",
              "x": 9.0,
              "y": 7.5,
              "rayon": 4.5,
              "degats": 18,
              "angle": 85,
              "bkb": 40,
              "kbg": 80,
              "wdsk": 0,
              "effet": "normal",
              "groupe": 0
            }
          ]
        },
        {
          "nom": "Raquette de méditation",
          "hitboxes": [
            {
              "id": 0,
              "debut": 13,
              "fin": 16,
              "os": "arme",
              "x": 9.0,
              "y": 7.5,
              "rayon": 4.5,
              "degats": 13,
              "angle": 29,
              "bkb": 50,
              "kbg": 60,
              "wdsk": 0,
              "effet": "normal",
              "groupe": 0
            }
          ]
        }
      ],
      "estime": [
        "frames d'activité (4 frames après la charge) et tailles des trois ustensiles"
      ]
    },
    "usmash": {
      "id": "usmash",
      "nom": "Élévation",
      "total": 46,
      "hitboxes": [
        {
          "id": 0,
          "debut": 14,
          "fin": 23,
          "os": "corps",
          "x": 0.0,
          "y": 14.25,
          "rayon": 3.52,
          "degats": 19,
          "angle": 90,
          "bkb": 40,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 14,
          "fin": 23,
          "os": "corps",
          "x": 0.0,
          "y": 17.06,
          "rayon": 4.69,
          "degats": 15,
          "angle": 90,
          "bkb": 40,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 14,
          "fin": 23,
          "os": "corps",
          "x": 0.0,
          "y": 22.5,
          "rayon": 2.34,
          "degats": 8,
          "angle": 75,
          "bkb": 30,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 3,
          "debut": 14,
          "fin": 23,
          "os": "corps",
          "x": 0.0,
          "y": 22.5,
          "rayon": 2.34,
          "degats": 8,
          "angle": 75,
          "bkb": 30,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        }
      ],
      "charge": 10
    },
    "dsmash": {
      "id": "dsmash",
      "nom": "Tourbillon de tunique",
      "total": 41,
      "hitboxes": [
        {
          "id": 0,
          "debut": 6,
          "fin": 7,
          "os": "corps",
          "x": 15.73,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 13,
          "angle": 140,
          "bkb": 40,
          "kbg": 86,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 6,
          "fin": 7,
          "os": "corps",
          "x": 15.73,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 13,
          "angle": 140,
          "bkb": 40,
          "kbg": 86,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 6,
          "fin": 7,
          "os": "corps",
          "x": 10.34,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 11,
          "angle": 140,
          "bkb": 35,
          "kbg": 87,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 3,
          "debut": 6,
          "fin": 7,
          "os": "corps",
          "x": 10.34,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 11,
          "angle": 140,
          "bkb": 35,
          "kbg": 87,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 10,
          "fin": 11,
          "os": "corps",
          "x": -15.73,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 13,
          "angle": 140,
          "bkb": 40,
          "kbg": 86,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 10,
          "fin": 11,
          "os": "corps",
          "x": -15.73,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 13,
          "angle": 140,
          "bkb": 40,
          "kbg": 86,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 10,
          "fin": 11,
          "os": "corps",
          "x": -10.34,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 11,
          "angle": 140,
          "bkb": 35,
          "kbg": 87,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 3,
          "debut": 10,
          "fin": 11,
          "os": "corps",
          "x": -10.34,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 11,
          "angle": 140,
          "bkb": 35,
          "kbg": 87,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 14,
          "fin": 15,
          "os": "corps",
          "x": 15.73,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 11,
          "angle": 140,
          "bkb": 40,
          "kbg": 99,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 14,
          "fin": 15,
          "os": "corps",
          "x": 15.73,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 11,
          "angle": 140,
          "bkb": 40,
          "kbg": 99,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 14,
          "fin": 15,
          "os": "corps",
          "x": 10.34,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 9,
          "angle": 140,
          "bkb": 34,
          "kbg": 102,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 3,
          "debut": 14,
          "fin": 15,
          "os": "corps",
          "x": 10.34,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 9,
          "angle": 140,
          "bkb": 34,
          "kbg": 102,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 18,
          "fin": 19,
          "os": "corps",
          "x": -15.73,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 11,
          "angle": 140,
          "bkb": 40,
          "kbg": 99,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 18,
          "fin": 19,
          "os": "corps",
          "x": -15.73,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 11,
          "angle": 140,
          "bkb": 40,
          "kbg": 99,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 18,
          "fin": 19,
          "os": "corps",
          "x": -10.34,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 9,
          "angle": 140,
          "bkb": 34,
          "kbg": 102,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 3,
          "debut": 18,
          "fin": 19,
          "os": "corps",
          "x": -10.34,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 9,
          "angle": 140,
          "bkb": 34,
          "kbg": 102,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 22,
          "fin": 23,
          "os": "corps",
          "x": 15.73,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 11,
          "angle": 140,
          "bkb": 40,
          "kbg": 99,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 22,
          "fin": 23,
          "os": "corps",
          "x": 15.73,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 11,
          "angle": 140,
          "bkb": 40,
          "kbg": 99,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 22,
          "fin": 23,
          "os": "corps",
          "x": 10.34,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 9,
          "angle": 140,
          "bkb": 34,
          "kbg": 102,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 3,
          "debut": 22,
          "fin": 23,
          "os": "corps",
          "x": 10.34,
          "y": 0.9,
          "rayon": 3.5156,
          "degats": 9,
          "angle": 140,
          "bkb": 34,
          "kbg": 102,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "charge": 3
    },
    "nair": {
      "id": "nair",
      "nom": "Aura du Monarque",
      "total": 42,
      "hitboxes": [
        {
          "id": 0,
          "debut": 3,
          "fin": 6,
          "os": "corps",
          "x": 0.0,
          "y": 7.5,
          "rayon": 2.34,
          "degats": 14,
          "angle": 361,
          "bkb": 20,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0.9
        },
        {
          "id": 1,
          "debut": 3,
          "fin": 6,
          "os": "corps",
          "x": -1.4,
          "y": 7.5,
          "rayon": 2.34,
          "degats": 14,
          "angle": 361,
          "bkb": 20,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0.9
        },
        {
          "id": 2,
          "debut": 3,
          "fin": 6,
          "os": "corps",
          "x": 4.22,
          "y": 7.5,
          "rayon": 3.52,
          "degats": 14,
          "angle": 361,
          "bkb": 20,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0.9
        },
        {
          "id": 0,
          "debut": 7,
          "fin": 23,
          "os": "corps",
          "x": 0.0,
          "y": 7.5,
          "rayon": 2.34,
          "degats": 10,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0.9
        },
        {
          "id": 1,
          "debut": 7,
          "fin": 23,
          "os": "corps",
          "x": -1.4,
          "y": 7.5,
          "rayon": 2.34,
          "degats": 10,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0.9
        },
        {
          "id": 2,
          "debut": 7,
          "fin": 23,
          "os": "corps",
          "x": 4.22,
          "y": 7.5,
          "rayon": 3.52,
          "degats": 9,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0.9
        }
      ],
      "landingLag": 8,
      "landingLagNormal": 17,
      "autoCancel": [
        [
          1,
          2
        ],
        [
          36,
          42
        ]
      ]
    },
    "fair": {
      "id": "fair",
      "nom": "Couronne de lumière",
      "total": 52,
      "hitboxes": [
        {
          "id": 0,
          "debut": 16,
          "fin": 20,
          "os": "corps",
          "x": 6.0,
          "y": 7.5,
          "rayon": 3.13,
          "degats": 15,
          "angle": 361,
          "bkb": 60,
          "kbg": 70,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 16,
          "fin": 20,
          "os": "corps",
          "x": 7.76,
          "y": 6.86,
          "rayon": 3.13,
          "degats": 15,
          "angle": 361,
          "bkb": 60,
          "kbg": 70,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 16,
          "fin": 20,
          "os": "corps",
          "x": 6.47,
          "y": 7.33,
          "rayon": 3.13,
          "degats": 16,
          "angle": 361,
          "bkb": 60,
          "kbg": 70,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 1.1
        }
      ],
      "landingLag": 12,
      "landingLagNormal": 25,
      "autoCancel": [
        [
          1,
          15
        ],
        [
          39,
          52
        ]
      ]
    },
    "bair": {
      "id": "bair",
      "nom": "Fessée karmique",
      "total": 38,
      "hitboxes": [
        {
          "id": 0,
          "debut": 6,
          "fin": 9,
          "os": "corps",
          "x": -6.0,
          "y": 7.5,
          "rayon": 5.08,
          "degats": 14,
          "angle": 361,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 10,
          "fin": 22,
          "os": "corps",
          "x": -6.0,
          "y": 7.5,
          "rayon": 5.08,
          "degats": 10,
          "angle": 361,
          "bkb": 10,
          "kbg": 90,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "landingLag": 7,
      "landingLagNormal": 15,
      "autoCancel": [
        [
          1,
          5
        ],
        [
          23,
          38
        ]
      ]
    },
    "uair": {
      "id": "uair",
      "nom": "Main tendue au soleil",
      "total": 34,
      "hitboxes": [
        {
          "id": 0,
          "debut": 7,
          "fin": 11,
          "os": "piedD",
          "x": 0.0,
          "y": 14.25,
          "rayon": 4.16,
          "degats": 14,
          "angle": 80,
          "bkb": 0,
          "kbg": 120,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 7,
          "fin": 11,
          "os": "piedD",
          "x": 0.0,
          "y": 16.45,
          "rayon": 3.66,
          "degats": 12,
          "angle": 80,
          "bkb": 0,
          "kbg": 120,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 2,
          "debut": 7,
          "fin": 11,
          "os": "piedD",
          "x": 0.0,
          "y": 17.06,
          "rayon": 2.34,
          "degats": 11,
          "angle": 361,
          "bkb": 0,
          "kbg": 120,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "landingLag": 7,
      "landingLagNormal": 15,
      "autoCancel": [
        [
          1,
          6
        ],
        [
          22,
          34
        ]
      ]
    },
    "dair": {
      "id": "dair",
      "nom": "Pédalage astral",
      "total": 36,
      "hitboxes": [
        {
          "id": 0,
          "debut": 12,
          "fin": 13,
          "os": "piedD",
          "x": 0.0,
          "y": 0.75,
          "rayon": 5.08,
          "degats": 3,
          "angle": 90,
          "bkb": 16,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 12,
          "fin": 13,
          "os": "piedD",
          "x": 0.0,
          "y": 0.0,
          "rayon": 4.69,
          "degats": 3,
          "angle": 90,
          "bkb": 12,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 18,
          "fin": 19,
          "os": "piedD",
          "x": 0.0,
          "y": 0.75,
          "rayon": 5.08,
          "degats": 3,
          "angle": 90,
          "bkb": 16,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 18,
          "fin": 19,
          "os": "piedD",
          "x": 0.0,
          "y": 0.0,
          "rayon": 4.69,
          "degats": 3,
          "angle": 90,
          "bkb": 12,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 24,
          "fin": 25,
          "os": "piedD",
          "x": 0.0,
          "y": 0.75,
          "rayon": 5.08,
          "degats": 3,
          "angle": 90,
          "bkb": 16,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 24,
          "fin": 25,
          "os": "piedD",
          "x": 0.0,
          "y": 0.0,
          "rayon": 4.69,
          "degats": 3,
          "angle": 90,
          "bkb": 12,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 30,
          "fin": 31,
          "os": "piedD",
          "x": 0.0,
          "y": 0.75,
          "rayon": 5.08,
          "degats": 3,
          "angle": 90,
          "bkb": 16,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 30,
          "fin": 31,
          "os": "piedD",
          "x": 0.0,
          "y": 0.0,
          "rayon": 4.69,
          "degats": 3,
          "angle": 90,
          "bkb": 12,
          "kbg": 50,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "landingLag": 7,
      "landingLagNormal": 15,
      "autoCancel": [
        [
          1,
          11
        ],
        [
          32,
          36
        ]
      ]
    },
    "grab": {
      "id": "grab",
      "nom": "Étreinte cosmique",
      "total": 31,
      "hitboxes": [],
      "prise": [
        7,
        8
      ]
    },
    "dashGrab": {
      "id": "dashGrab",
      "nom": "Étreinte cosmique en courant",
      "total": 41,
      "hitboxes": [],
      "prise": [
        7,
        8
      ]
    },
    "pummel": {
      "id": "pummel",
      "nom": "Imposition des mains",
      "total": 27,
      "hitboxes": [
        {
          "id": 0,
          "debut": 9,
          "fin": 11,
          "os": "piedD",
          "x": 6.15,
          "y": 9.0,
          "rayon": 5.86,
          "degats": 3,
          "angle": 80,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 30,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 1,
          "debut": 9,
          "fin": 11,
          "os": "piedD",
          "x": 8.77,
          "y": 9.0,
          "rayon": 5.86,
          "degats": 3,
          "angle": 80,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 30,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        },
        {
          "id": 2,
          "debut": 9,
          "fin": 11,
          "os": "piedD",
          "x": 9.94,
          "y": 9.0,
          "rayon": 3.91,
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
      "nom": "Envoi vers l'Ouest",
      "total": 34,
      "hitboxes": [
        {
          "id": 0,
          "debut": 14,
          "fin": 14,
          "os": "corps",
          "x": 6.0,
          "y": 7.5,
          "rayon": 4.3,
          "degats": 2,
          "angle": 80,
          "bkb": 10,
          "kbg": 200,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        }
      ],
      "lancer": {
        "frame": 15,
        "degats": 8,
        "angle": 45,
        "bkb": 10,
        "kbg": 170,
        "wdsk": 0,
        "effet": "normal"
      }
    },
    "bthrow": {
      "id": "bthrow",
      "nom": "Renvoi karmique",
      "total": 50,
      "hitboxes": [
        {
          "id": 0,
          "debut": 20,
          "fin": 20,
          "os": "corps",
          "x": -14.09,
          "y": 7.5,
          "rayon": 5.08,
          "degats": 2,
          "angle": 70,
          "bkb": 10,
          "kbg": 200,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        }
      ],
      "lancer": {
        "frame": 21,
        "degats": 9,
        "angle": 45,
        "bkb": 80,
        "kbg": 40,
        "wdsk": 0,
        "effet": "normal"
      }
    },
    "uthrow": {
      "id": "uthrow",
      "nom": "Ascension",
      "total": 50,
      "hitboxes": [
        {
          "id": 0,
          "debut": 20,
          "fin": 24,
          "os": "corps",
          "x": 0.0,
          "y": 13.5,
          "rayon": 3.13,
          "degats": 2,
          "angle": 80,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 20,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        }
      ],
      "lancer": {
        "frame": 25,
        "degats": 6,
        "angle": 88,
        "bkb": 70,
        "kbg": 56,
        "wdsk": 0,
        "effet": "normal"
      }
    },
    "dthrow": {
      "id": "dthrow",
      "nom": "Retour sur terre",
      "total": 65,
      "hitboxes": [
        {
          "id": 0,
          "debut": 33,
          "fin": 42,
          "os": "corps",
          "x": 4.5,
          "y": 1.5,
          "rayon": 3.13,
          "degats": 0,
          "angle": 270,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 20,
          "effet": "normal",
          "groupe": 0,
          "sansClank": true
        }
      ],
      "lancer": {
        "frame": 43,
        "degats": 7,
        "angle": 72,
        "bkb": 60,
        "kbg": 30,
        "wdsk": 0,
        "effet": "normal"
      }
    },
    "getupAttaque": {
      "id": "getupAttaque",
      "nom": "Résurrection",
      "total": 50,
      "hitboxes": [
        {
          "id": 0,
          "debut": 17,
          "fin": 19,
          "os": "piedD",
          "x": 7.5,
          "y": 1.5,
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
          "id": 1,
          "debut": 17,
          "fin": 19,
          "os": "piedD",
          "x": 9.85,
          "y": 1.5,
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
          "os": "piedD",
          "x": 12.19,
          "y": 1.5,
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
          "debut": 25,
          "fin": 27,
          "os": "piedD",
          "x": -7.5,
          "y": 1.5,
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
          "id": 1,
          "debut": 25,
          "fin": 27,
          "os": "piedD",
          "x": -9.85,
          "y": 1.5,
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
          "debut": 25,
          "fin": 27,
          "os": "piedD",
          "x": -12.19,
          "y": 1.5,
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
          27
        ]
      ]
    },
    "ledgeAttaque": {
      "id": "ledgeAttaque",
      "nom": "Remontée du bord du monde",
      "total": 55,
      "hitboxes": [
        {
          "id": 0,
          "debut": 10,
          "fin": 14,
          "os": "corps",
          "x": 7.5,
          "y": 3.0,
          "rayon": 5.47,
          "degats": 7,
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
          6
        ]
      ]
    },
    "provocation": {
      "id": "provocation",
      "nom": "Bras en croix",
      "total": 110,
      "hitboxes": [],
      "iasa": 81
    },
    "neutralB": {
      "id": "neutralB",
      "nom": "Halo cosmique",
      "total": 65,
      "hitboxes": [],
      "intangible": [
        [
          10,
          14
        ]
      ],
      "apparitions": [
        1
      ],
      "special": "toad",
      "contre": {
        "fenetre": [
          10,
          14
        ],
        "riposte": {
          "id": "neutralB",
          "nom": "Pluie de spores cosmiques",
          "total": 66,
          "hitboxes": [],
          "intangible": [
            [
              1,
              8
            ]
          ],
          "special": "toad"
        }
      },
      "estime": [
        "fenêtre de contre = intangibilité 10 à 14 de la fiche"
      ]
    },
    "neutralBAir": {
      "id": "neutralBAir",
      "nom": "Halo cosmique",
      "total": 65,
      "hitboxes": [],
      "intangible": [
        [
          10,
          14
        ]
      ],
      "apparitions": [
        1
      ],
      "special": "toad",
      "contre": {
        "fenetre": [
          10,
          14
        ],
        "riposte": {
          "id": "neutralBAir",
          "nom": "Pluie de spores cosmiques",
          "total": 66,
          "hitboxes": [],
          "intangible": [
            [
              1,
              8
            ]
          ],
          "special": "toad"
        }
      },
      "estime": [
        "fenêtre de contre = intangibilité 10 à 14 de la fiche"
      ]
    },
    "sideB": {
      "id": "sideB",
      "nom": "Plongeon du Grand Monarque",
      "total": 87,
      "hitboxes": [
        {
          "id": 0,
          "debut": 23,
          "fin": 47,
          "os": "tete",
          "x": 4.5,
          "y": 7.5,
          "rayon": 6.0,
          "degats": 16,
          "angle": 32,
          "bkb": 25,
          "kbg": 83,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "special": "bomber",
      "estime": [
        "frames actives du plongeon (25 frames du saut) et rayon"
      ]
    },
    "sideBAir": {
      "id": "sideBAir",
      "nom": "Plongeon du Grand Monarque",
      "total": 91,
      "hitboxes": [
        {
          "id": 0,
          "debut": 33,
          "fin": 57,
          "os": "tete",
          "x": 4.5,
          "y": 7.5,
          "rayon": 6.0,
          "degats": 16,
          "angle": 32,
          "bkb": 25,
          "kbg": 83,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "special": "bomber",
      "estime": [
        "frames actives du plongeon (25 frames du saut) et rayon"
      ]
    },
    "upB": {
      "id": "upB",
      "nom": "Cape blanche",
      "total": 57,
      "hitboxes": [
        {
          "id": 0,
          "debut": 6,
          "fin": 9,
          "os": "corps",
          "x": 2.25,
          "y": 10.5,
          "rayon": 4.3,
          "degats": 4,
          "angle": 85,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 150,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 6,
          "fin": 9,
          "os": "corps",
          "x": 3.17,
          "y": 13.04,
          "rayon": 3.52,
          "degats": 4,
          "angle": 85,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 150,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 10,
          "fin": 27,
          "os": "corps",
          "x": 2.56,
          "y": 11.35,
          "rayon": 4.69,
          "degats": 1,
          "angle": 85,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 115,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0
        },
        {
          "id": 1,
          "debut": 10,
          "fin": 27,
          "os": "corps",
          "x": 3.43,
          "y": 13.73,
          "rayon": 3.52,
          "degats": 1,
          "angle": 85,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 65,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0
        },
        {
          "id": 0,
          "debut": 28,
          "fin": 29,
          "os": "corps",
          "x": 2.56,
          "y": 11.35,
          "rayon": 4.69,
          "degats": 1,
          "angle": 72,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 60,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0
        },
        {
          "id": 1,
          "debut": 28,
          "fin": 29,
          "os": "corps",
          "x": 3.43,
          "y": 13.73,
          "rayon": 3.52,
          "degats": 1,
          "angle": 78,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 90,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0
        },
        {
          "id": 0,
          "debut": 51,
          "fin": 56,
          "os": "corps",
          "x": 3.73,
          "y": 14.58,
          "rayon": 2.5,
          "degats": 3,
          "angle": 80,
          "bkb": 30,
          "kbg": 40,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        }
      ],
      "intangible": [
        [
          3,
          3
        ]
      ],
      "apparitions": [
        1
      ],
      "special": "parasol"
    },
    "upBAir": {
      "id": "upBAir",
      "nom": "Cape blanche",
      "total": 57,
      "hitboxes": [
        {
          "id": 0,
          "debut": 6,
          "fin": 9,
          "os": "corps",
          "x": 2.25,
          "y": 10.5,
          "rayon": 4.3,
          "degats": 4,
          "angle": 85,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 150,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 1,
          "debut": 6,
          "fin": 9,
          "os": "corps",
          "x": 3.17,
          "y": 13.04,
          "rayon": 3.52,
          "degats": 4,
          "angle": 85,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 150,
          "effet": "normal",
          "groupe": 0
        },
        {
          "id": 0,
          "debut": 10,
          "fin": 27,
          "os": "corps",
          "x": 2.56,
          "y": 11.35,
          "rayon": 4.69,
          "degats": 1,
          "angle": 85,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 115,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0
        },
        {
          "id": 1,
          "debut": 10,
          "fin": 27,
          "os": "corps",
          "x": 3.43,
          "y": 13.73,
          "rayon": 3.52,
          "degats": 1,
          "angle": 85,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 65,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0
        },
        {
          "id": 0,
          "debut": 28,
          "fin": 29,
          "os": "corps",
          "x": 2.56,
          "y": 11.35,
          "rayon": 4.69,
          "degats": 1,
          "angle": 72,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 60,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0
        },
        {
          "id": 1,
          "debut": 28,
          "fin": 29,
          "os": "corps",
          "x": 3.43,
          "y": 13.73,
          "rayon": 3.52,
          "degats": 1,
          "angle": 78,
          "bkb": 0,
          "kbg": 100,
          "wdsk": 90,
          "effet": "normal",
          "groupe": 0,
          "hitlag": 0
        },
        {
          "id": 0,
          "debut": 51,
          "fin": 56,
          "os": "corps",
          "x": 3.73,
          "y": 14.58,
          "rayon": 2.5,
          "degats": 3,
          "angle": 80,
          "bkb": 30,
          "kbg": 40,
          "wdsk": 0,
          "effet": "coupe",
          "groupe": 0
        }
      ],
      "intangible": [
        [
          3,
          3
        ]
      ],
      "special": "parasol"
    },
    "downB": {
      "id": "downB",
      "nom": "Carotte bio arrachée",
      "total": 22,
      "hitboxes": [],
      "special": "navet"
    },
    "downBAir": {
      "id": "downBAir",
      "nom": "Carotte bio arrachée",
      "total": 17,
      "hitboxes": [],
      "special": "navet"
    }
  },
  "projectiles": [
    {
      "id": "spore",
      "nom": "Spore cosmique",
      "coup": "neutralB",
      "hitboxes": [
        {
          "id": 0,
          "debut": 1,
          "fin": 20,
          "os": "projectile",
          "x": 0,
          "y": 0,
          "rayon": 3.0,
          "degats": 3,
          "angle": 55,
          "bkb": 65,
          "kbg": 105,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "vitesse": 1.0,
      "angle": 0,
      "gravite": 0,
      "duree": 20,
      "estime": [
        "vitesse, durée et rayon des spores"
      ]
    },
    {
      "id": "carotte",
      "nom": "Carotte bio",
      "coup": "downB",
      "hitboxes": [
        {
          "id": 0,
          "debut": 1,
          "fin": 120,
          "os": "projectile",
          "x": 0,
          "y": 0,
          "rayon": 2.5,
          "degats": 6,
          "angle": 361,
          "bkb": 25,
          "kbg": 60,
          "wdsk": 0,
          "effet": "normal",
          "groupe": 0
        }
      ],
      "vitesse": 3.0,
      "angle": 0,
      "gravite": 0.1,
      "duree": 600,
      "estime": [
        "vitesse de lancer",
        "gravité",
        "poids des tirages (proportions de Melee reprises par P+)",
        "rayon"
      ],
      "objet": true,
      "tirages": [
        {
          "id": "souriante",
          "nom": "Carotte souriante",
          "poids": 70,
          "hitbox": {
            "id": 0,
            "debut": 1,
            "fin": 120,
            "os": "projectile",
            "x": 0,
            "y": 0,
            "rayon": 2.5,
            "degats": 6,
            "angle": 361,
            "bkb": 25,
            "kbg": 60,
            "wdsk": 0,
            "effet": "normal",
            "groupe": 0
          }
        },
        {
          "id": "endormie",
          "nom": "Carotte endormie",
          "poids": 15,
          "hitbox": {
            "id": 0,
            "debut": 1,
            "fin": 120,
            "os": "projectile",
            "x": 0,
            "y": 0,
            "rayon": 2.5,
            "degats": 2,
            "angle": 361,
            "bkb": 25,
            "kbg": 60,
            "wdsk": 0,
            "effet": "normal",
            "groupe": 0
          }
        },
        {
          "id": "louche",
          "nom": "Carotte qui louche",
          "poids": 10,
          "hitbox": {
            "id": 0,
            "debut": 1,
            "fin": 120,
            "os": "projectile",
            "x": 0,
            "y": 0,
            "rayon": 2.5,
            "degats": 12,
            "angle": 361,
            "bkb": 25,
            "kbg": 60,
            "wdsk": 0,
            "effet": "normal",
            "groupe": 0
          }
        },
        {
          "id": "cousue",
          "nom": "Carotte cousue main",
          "poids": 2,
          "hitbox": {
            "id": 0,
            "debut": 1,
            "fin": 120,
            "os": "projectile",
            "x": 0,
            "y": 0,
            "rayon": 2.5,
            "degats": 22,
            "angle": 361,
            "bkb": 25,
            "kbg": 60,
            "wdsk": 0,
            "effet": "normal",
            "groupe": 0
          }
        },
        {
          "id": "cristal",
          "nom": "Cristal de guérison",
          "poids": 2,
          "objet": true,
          "hitbox": {
            "id": 0,
            "debut": 1,
            "fin": 120,
            "os": "projectile",
            "x": 0,
            "y": 0,
            "rayon": 2.5,
            "degats": 3,
            "angle": 361,
            "bkb": 10,
            "kbg": 50,
            "wdsk": 0,
            "effet": "normal",
            "groupe": 0
          }
        },
        {
          "id": "pierreDeLune",
          "nom": "Pierre de lune",
          "poids": 1,
          "objet": true,
          "hitbox": {
            "id": 0,
            "debut": 1,
            "fin": 1,
            "os": "projectile",
            "x": 0,
            "y": 0,
            "rayon": 8.0,
            "degats": 25,
            "angle": 361,
            "bkb": 30,
            "kbg": 90,
            "wdsk": 0,
            "effet": "feu",
            "groupe": 0
          }
        }
      ]
    }
  ],
  "lore": {
    "provocation": "Bras en croix, le halo cosmique s'allume.",
    "victoire": "Je suis le Christ cosmique.",
    "entree": "Descend du ciel bras en croix, halo allumé.",
    "bulles": {
      "neutralB": "Halo !",
      "downB": "Carotte bio !",
      "carotteRare": "Cristal !",
      "pierreLune": "Pierre de lune !",
      "sideB": "Grand Monarque !",
      "ko": "Retour au cosmos.",
      "flotte": "Lévitation cosmique"
    }
  }
};
