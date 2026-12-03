"use client";

import { useState, useSyncExternalStore } from "react";
import { formatCompteARebours, secondesAvantMinuitParis } from "@/lib/dilemme-hype";

function abonner(cb: () => void) {
  const id = setInterval(cb, 1000);
  return () => clearInterval(id);
}
const seconde = () => Math.floor(Date.now() / 1000);
const auServeur = () => null;

/**
 * Temps restant avant la fin des votes (minuit à Paris), mis à jour chaque seconde. L'échéance est
 * fixée au montage et le reste se recalcule depuis l'horloge : un onglet en arrière-plan ne prend pas
 * de retard. Null au rendu serveur et au premier rendu. Arrivé à 0, il y reste : l'appelant masque
 * alors le compte et le rappel, le duel affiché étant clos.
 */
export function useFinDesVotes(): number | null {
  const maintenant = useSyncExternalStore(abonner, seconde, auServeur);
  const [echeance] = useState(() => (typeof window === "undefined" ? 0 : seconde() + secondesAvantMinuitParis(new Date())));
  if (maintenant === null || echeance === 0) return null;
  return Math.max(0, echeance - maintenant);
}

export default function CompteARebours({ restant, className }: { restant: number | null; className?: string }) {
  return (
    <time className={className} role="timer" aria-live="off" style={{ fontVariantNumeric: "tabular-nums" }}>
      {restant === null ? "--:--:--" : formatCompteARebours(restant)}
    </time>
  );
}
