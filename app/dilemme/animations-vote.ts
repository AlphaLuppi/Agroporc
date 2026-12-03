import { RESSORT, reduit } from "../menus/motion";

const NB_ECLATS = 14;
const ONOMATOPEES = ["PAF !", "BOUM !", "POW !", "SBAM !", "K.O. !"];
let coup = 0;

/**
 * Vote enregistré : le ring tremble, la carte choisie encaisse et s'illumine, l'autre recule un
 * instant, une onomatopée surgit au-dessus du bouton et des éclats en partent. WAAPI et éléments temporaires `aria-hidden` seulement : aucun état
 * React, rien avec prefers-reduced-motion. Jamais rejoué au chargement ni au rafraîchissement.
 */
export function celebrerVote(bouton: HTMLElement | null, autre: HTMLElement | null) {
  if (!bouton || reduit()) return;
  const carte = bouton.closest("article");
  carte?.closest("[data-duel]")?.animate(
    [
      { translate: "0 0" },
      { translate: "-7px 2px", offset: 0.15 },
      { translate: "6px -2px", offset: 0.35 },
      { translate: "-4px 1px", offset: 0.55 },
      { translate: "2px 0", offset: 0.75 },
      { translate: "0 0" },
    ],
    { duration: 420, easing: "ease-out" },
  );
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
  onomatopee(bouton);
}

/** Onomatopée de bande dessinée frappée au-dessus du bouton, qui monte puis s'efface. Tour à tour. */
function onomatopee(source: HTMLElement) {
  const r = source.getBoundingClientRect();
  if (r.width === 0) return;
  const el = document.createElement("span");
  el.setAttribute("aria-hidden", "true");
  el.textContent = ONOMATOPEES[coup++ % ONOMATOPEES.length];
  Object.assign(el.style, {
    position: "fixed",
    left: `${r.left + r.width / 2}px`,
    top: `${r.top - 6}px`,
    translate: "-50% -100%",
    whiteSpace: "nowrap",
    fontFamily: "var(--font-heading)",
    fontWeight: "900",
    fontStyle: "italic",
    fontSize: "2.6rem",
    lineHeight: "1",
    color: "var(--accent)",
    webkitTextStroke: "2px var(--bg)",
    paintOrder: "stroke fill",
    textShadow: "0 4px 0 rgba(0, 0, 0, 0.35)",
    pointerEvents: "none",
    zIndex: "201",
  });
  document.body.appendChild(el);
  const pivot = coup % 2 ? -10 : 8;
  const anim = el.animate(
    [
      { opacity: 0, scale: "0.3", rotate: `${pivot * 3}deg`, translate: "-50% -100%" },
      { opacity: 1, scale: "1.25", rotate: `${pivot}deg`, translate: "-50% -100%", offset: 0.2 },
      { opacity: 1, scale: "1", rotate: `${pivot}deg`, translate: "-50% -120%", offset: 0.65 },
      { opacity: 0, scale: "1", rotate: `${pivot}deg`, translate: "-50% -170%" },
    ],
    { duration: 900, easing: "cubic-bezier(.2,.7,.4,1)" },
  );
  anim.onfinish = () => el.remove();
  anim.oncancel = () => el.remove();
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
