"use client";

import { useEffect, useState } from "react";
import CombatDuJour from "@/app/menus/CombatDuJour";
import type { EtatDuel } from "@/lib/dilemme-serveur";

/**
 * La bannière « Combat du jour » de l'accueil, telle quelle, pour les lobbies des jeux du Palantir (arène, Rocket Muche). Le duel est lu
 * côté client par `GET /api/dilemme` : rien ne s'affiche avant la réponse, ni si le duel est indisponible ou clos.
 */
export default function CombatDuJourAuto({ className }: { className?: string }) {
  const [duel, setDuel] = useState<EtatDuel | null>(null);
  useEffect(() => {
    let annule = false;
    void (async () => {
      try {
        const res = await fetch("/api/dilemme", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as EtatDuel;
        if (!annule && data?.dilemme && data.ouvert) setDuel(data);
      } catch {
        /* hors ligne : pas de bannière */
      }
    })();
    return () => {
      annule = true;
    };
  }, []);
  if (!duel) return null;
  return (
    <div className={className}>
      <CombatDuJour duel={duel} />
    </div>
  );
}
