/**
 * Bulle de bouclier (PUR) : paramètres du nuanceur de `rendu-shield.ts` selon la santé du bouclier. Bulle d'énergie translucide de la
 * couleur du joueur, bord lumineux (Fresnel), cœur presque transparent ; usée, elle s'opacifie un peu et vire au rouge, et palpite.
 */
export interface EtatBulle {
  /** 0 bouclier plein, 1 vide */
  usure: number;
  /** opacité du cœur de la bulle */
  coeur: number;
  /** intensité du bord (Fresnel) */
  bord: number;
  /** mélange vers le rouge d'alerte, 0..1 */
  alerte: number;
}

export function etatBulle(shield: number, sante: number, frame: number): EtatBulle {
  const usure = Math.min(1, Math.max(0, 1 - shield / Math.max(1e-6, sante)));
  const alerte = usure > 0.55 ? Math.min(1, (usure - 0.55) / 0.4) : 0;
  const pouls = alerte > 0 ? 0.5 + 0.5 * Math.sin(frame * (0.25 + 0.35 * alerte)) : 0;
  return { usure, coeur: 0.06 + 0.1 * usure + 0.05 * alerte * pouls, bord: 0.55 + 0.25 * usure + 0.2 * alerte * pouls, alerte };
}
