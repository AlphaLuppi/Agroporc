import type { Cote } from "@/lib/dilemme";

/** Éclair de bande dessinée à côté d'un VS (bannière de l'accueil et /dilemme). Décoratif. */
export default function Eclair({ cote, className }: { cote: Cote; className?: string }) {
  return (
    <svg className={className} data-cote={cote} viewBox="0 0 24 40" aria-hidden="true">
      <path d="M14 0 2 22h8l-4 18L22 14h-9l5-14z" fill="currentColor" stroke="var(--surface)" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
