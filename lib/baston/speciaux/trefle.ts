/**
 * Spéciaux du chef du Bistrot Trèfle (base Marth) : coup de couteau chargé (shieldbreaker), enchaînement en quatre temps
 * (dancing blade : suites S2 / S3 / S4 en haut, de côté ou en bas), parade à la planche (counter : riposte), taillade montante
 * (dolphin slash). Pur.
 */
import { enchainerCoup } from "../attaques";
import { decoller, finRemontee, type Comportement } from "./commun";
import { CHARGE_SPECIALE } from "./regles";

/** Estimés : frame tenue pendant la charge (fin de NStart), montée de la taillade et ses frames. */
export const ESTIME_TREFLE = { frameCharge: 12, taillade: 4, tailladeDebut: 5, tailladeFin: 15 } as const;

const shieldbreaker: Comportement = {
  frame(e, l, f) {
    if (f === ESTIME_TREFLE.frameCharge && l.bTenu && e.charge < CHARGE_SPECIALE.shieldbreaker.max) { e.charge++; return { tenir: true }; }
  },
};

/** Suite suivante de l'enchaînement selon le stick ; aucune après la quatrième. */
function suite(coup: string, sy: number): string | null {
  const [base, s] = coup.split(":");
  const rang = s ? Number(s[1]) : 1;
  if (rang >= 4) return null;
  const n = rang + 1;
  const sens = sy >= 0.5 ? "Hi" : sy <= -0.5 ? "Lw" : n === 2 ? "Hi" : "S";
  return `${base}:S${n}${sens}`;
}

const dancingBlade: Comportement = {
  frame(e, l, f, c) {
    const fin = Math.max(0, ...c.hitboxes.map((h) => h.fin));
    if (l.b && f > fin && f <= c.total) {
      const s = suite(e.coup, l.sy);
      if (s) enchainerCoup(e, s);
    }
    if (!e.auSol && e.speciauxAir === 0) { e.vy = Math.max(e.vy, 0.5); e.speciauxAir = 1; }
  },
};

/** Parade à la planche : la riposte part vers l'attaquant. */
const counter: Comportement = {
  contrer(vic, att) {
    vic.dir = att.x >= vic.x ? 1 : -1;
    enchainerCoup(vic, `${vic.coup}:riposte`);
  },
};

const dolphinSlash: Comportement = {
  frame(e, l, f) {
    if (f >= ESTIME_TREFLE.tailladeDebut && f <= ESTIME_TREFLE.tailladeFin) {
      decoller(e);
      e.vy = ESTIME_TREFLE.taillade; e.vx = e.dir * 0.3 + l.sx * 0.6;
      return { dirige: true };
    }
  },
  fin: finRemontee,
};

export const SPECIAUX_TREFLE: Record<string, Comportement> = { shieldbreaker, dancingBlade, counter, dolphinSlash };
