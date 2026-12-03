import styles from "./Bandeau.module.css";

/**
 * Bandeau défilant d'affiche de combat. Décoratif (`aria-hidden`) : les mêmes informations sont dites
 * ailleurs sur la page. Les lignes sont rendues deux fois pour une boucle sans couture. Immobile avec
 * prefers-reduced-motion.
 */
export default function Bandeau({ lignes, className }: { lignes: string[]; className?: string }) {
  const serie = (cle: string) => (
    <span className={styles.serie} key={cle}>
      {lignes.map((l, i) => (
        <span key={i} className={styles.ligne}>
          {l}
          <span className={styles.etoile}>★</span>
        </span>
      ))}
    </span>
  );
  return (
    <div className={`${styles.bandeau} ${className ?? ""}`} aria-hidden="true">
      <div className={styles.piste}>{[serie("1"), serie("2")]}</div>
    </div>
  );
}
