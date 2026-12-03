import { RESSORT, reduit } from "../menus/motion";

const NB_ECLATS = 14;

/**
 * Vote enregistré : la carte choisie encaisse et s'illumine, l'autre recule un instant, et des
 * éclats partent du bouton. WAAPI et éléments temporaires `aria-hidden` seulement : aucun état
 * React, rien avec prefers-reduced-motion. Jamais rejoué au chargement ni au rafraîchissement.
 */
export function celebrerVote(bouton: HTMLElement | null, autre: HTMLElement | null) {
  if (!bouton || reduit()) return;
  const carte = bouton.closest("article");
  carte?.animate(
    [
      { scale: "1", boxShadow: "0 0 0 0 var(--accent-glow)" },
      { scale: "0.97", offset: 0.25 },
      { scale: "1.025", boxShadow: "0 0 0 6px var(--accent-glow)", offset: 0.6 },
      { scale: "1", boxShadow: "0 0 0 0 transparent" },
    ],
    { duration: 520, easing: "ease-out" },
  );
  autre?.closest("article")?.animate(
    [{ opacity: 1, scale: "1" }, { opacity: 0.55, scale: "0.98", offset: 0.35 }, { opacity: 1, scale: "1" }],
    { duration: 620, easing: "ease-out" },
  );
  bouton.animate([{ scale: "1" }, { scale: "1.08", offset: 0.4 }, { scale: "1" }], { duration: 360, easing: RESSORT });
  eclats(bouton);
}

/** Confettis rectangulaires qui jaillissent du bouton puis retombent. */
function eclats(source: HTMLElement) {
  const r = source.getBoundingClientRect();
  if (r.width === 0) return;
  const x0 = r.left + r.width / 2;
  const y0 = r.top + r.height / 2;
  for (let i = 0; i < NB_ECLATS; i++) {
    const el = document.createElement("span");
    el.setAttribute("aria-hidden", "true");
    const large = i % 3 === 0;
    Object.assign(el.style, {
      position: "fixed",
      left: `${x0}px`,
      top: `${y0}px`,
      width: large ? "10px" : "6px",
      height: large ? "5px" : "10px",
      marginLeft: "-4px",
      marginTop: "-4px",
      borderRadius: "2px",
      background: i % 2 === 0 ? "var(--accent)" : "var(--text)",
      pointerEvents: "none",
      zIndex: "200",
    });
    document.body.appendChild(el);
    // Éventail vers le haut (−160° à −20°), régulier avec un léger décalage : pas de Math.random visible au rendu.
    const angle = ((-160 + (140 * i) / (NB_ECLATS - 1) + (i % 2 ? 6 : -6)) * Math.PI) / 180;
    const portee = 60 + (i % 4) * 18;
    const dx = Math.cos(angle) * portee;
    const dy = Math.sin(angle) * portee;
    const tour = (i % 2 ? 1 : -1) * (180 + i * 25);
    const anim = el.animate(
      [
        { translate: "0 0", rotate: "0deg", opacity: 1 },
        { translate: `${dx}px ${dy}px`, rotate: `${tour / 2}deg`, opacity: 1, offset: 0.55 },
        { translate: `${dx * 1.15}px ${dy + 46}px`, rotate: `${tour}deg`, opacity: 0 },
      ],
      { duration: 760 + (i % 3) * 80, easing: "cubic-bezier(.2,.7,.4,1)" },
    );
    anim.onfinish = () => el.remove();
    anim.oncancel = () => el.remove();
  }
}
