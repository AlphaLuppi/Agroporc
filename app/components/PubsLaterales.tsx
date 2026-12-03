"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ANNONCES } from "@/lib/agroparc3d/pubs";
import { CHARACTERS } from "@/lib/characters";
import { ecouterCode } from "@/lib/code-secret";
import { CLE_PUBS, CODE_PUBS, delaiRotationMs, tirerPub, vuesPub, type PubSite } from "@/lib/pubs-site";
import { RESTAURANTS } from "@/lib/restaurants";
import s from "./PubsLaterales.module.css";

/**
 * Fausses pubs latérales, cachées par défaut : taper « pub » au clavier (hors champ de saisie) les affiche, le retaper les enlève, et le
 * choix est gardé dans ce navigateur (`localStorage` `pdj-pubs`). Une colonne de chaque côté du contenu, dans l'espace libre des écrans larges (rien en dessous de 1280 px de
 * large ou de 560 px de haut, ni à côté d'une vue qui déborde du conteneur tant que l'écran ne fait pas 1560 px). Pubs tirées au hasard
 * dans `lib/pubs-site.ts`, renouvelées toutes les 14 à 26 s, jamais le même restaurant ni la même mise en page des deux côtés. Un clic passe à la suivante.
 * Décoratif : `aria-hidden`, aucun élément focalisable. Rien n'est rendu côté serveur (tirage au montage).
 */

const REQUETE = "(min-width: 1280px) and (min-height: 560px)";
const VISAGES = CHARACTERS.filter((c) => c.image).map((c) => c.image as string);
const RESTO = new Map(RESTAURANTS.map((r) => [r.slug, r]));
const COULEUR = new Map(ANNONCES.map((a) => [a.cle, a.couleur]));

interface Affichee {
  pub: PubSite;
  visage: string;
  /** change à chaque tirage : rejoue l'animation d'entrée */
  n: number;
}

type Cote = 0 | 1;

function tirer(precedente: Affichee | null, autre: Affichee | null): Affichee {
  const pub = tirerPub(Math.random, {
    ids: precedente ? [precedente.pub.id] : [],
    restos: [precedente?.pub.resto, autre?.pub.resto].filter((x): x is string => !!x),
    gabarits: autre ? [autre.pub.gabarit] : [],
  });
  const visages = VISAGES.filter((v) => v !== autre?.visage && v !== precedente?.visage);
  const visage = visages[Math.floor(Math.random() * visages.length)] ?? VISAGES[0];
  return { pub, visage, n: (precedente?.n ?? 0) + 1 };
}

export function PubsLaterales() {
  const [large, setLarge] = useState(false);
  const [actif, setActif] = useState(false);
  const [pubs, setPubs] = useState<[Affichee | null, Affichee | null]>([null, null]);
  const minuteurs = useRef<[number, number]>([0, 0]);

  useEffect(() => {
    const mq = window.matchMedia(REQUETE);
    const maj = () => setLarge(mq.matches);
    maj();
    mq.addEventListener("change", maj);
    return () => mq.removeEventListener("change", maj);
  }, []);

  useEffect(() => {
    try {
      setActif(localStorage.getItem(CLE_PUBS) === "1");
    } catch {
      // stockage indisponible : les pubs restent cachées jusqu'au code
    }
    return ecouterCode(CODE_PUBS, () =>
      setActif((a) => {
        try {
          if (a) localStorage.removeItem(CLE_PUBS);
          else localStorage.setItem(CLE_PUBS, "1");
        } catch {
          // navigation privée : le choix vaut pour la page seulement
        }
        return !a;
      }),
    );
  }, []);

  const visible = large && actif;

  const suivante = useCallback((cote: Cote) => {
    setPubs((p) => {
      const q: [Affichee | null, Affichee | null] = [p[0], p[1]];
      q[cote] = tirer(p[cote], p[cote === 0 ? 1 : 0]);
      return q;
    });
  }, []);

  const armer = useCallback((cote: Cote) => {
    window.clearTimeout(minuteurs.current[cote]);
    minuteurs.current[cote] = window.setTimeout(() => {
      // onglet caché : on ne tire pas dans le vide, on réessaie plus tard
      if (!document.hidden) suivante(cote);
      armer(cote);
    }, delaiRotationMs(Math.random));
  }, [suivante]);

  useEffect(() => {
    if (!visible) return;
    setPubs((p) => {
      const g = p[0] ?? tirer(null, null);
      return [g, p[1] ?? tirer(null, g)];
    });
    armer(0);
    armer(1);
    const m = minuteurs.current;
    return () => {
      window.clearTimeout(m[0]);
      window.clearTimeout(m[1]);
    };
  }, [visible, armer]);

  if (!visible) return null;
  return (
    <>
      {([0, 1] as const).map((cote) => {
        const a = pubs[cote];
        if (!a) return null;
        return (
          <aside key={cote} className={`${s.cote} ${cote === 0 ? s.gauche : s.droite}`} aria-hidden="true" data-pub-laterale={a.pub.id}>
            <Pub
              key={a.n}
              a={a}
              onClick={() => {
                suivante(cote);
                armer(cote);
              }}
            />
          </aside>
        );
      })}
    </>
  );
}

function Picto({ slug, className }: { slug: string; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      // Chaînes constantes internes (lib/resto-pictos.ts), jamais de contenu utilisateur.
      dangerouslySetInnerHTML={{ __html: RESTO.get(slug)?.picto ?? "" }}
    />
  );
}

function Fleche() {
  return (
    <svg className={s.fleche} viewBox="0 0 60 40" aria-hidden="true">
      <path d="M2 14h30V2l26 18-26 18V26H2z" fill="#ff1a1a" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

function Etoile() {
  return (
    <svg className={s.etoile} viewBox="0 0 100 100" aria-hidden="true">
      <polygon
        fill="currentColor"
        points={Array.from({ length: 32 }, (_, i) => {
          const r = i % 2 ? 36 : 50, t = (i * Math.PI) / 16;
          return `${(50 + r * Math.sin(t)).toFixed(1)},${(50 - r * Math.cos(t)).toFixed(1)}`;
        }).join(" ")}
      />
    </svg>
  );
}

function Pub({ a, onClick }: { a: Affichee; onClick: () => void }) {
  const { pub, visage } = a;
  const nom = RESTO.get(pub.resto)?.nom ?? "";
  const mot = Math.max(...pub.accroche.split(/[\s-]+/).map((m) => m.length));
  const style = { "--c": COULEUR.get(pub.resto) ?? "#f5b301", "--mot": mot } as CSSProperties;
  const visageImg = <img className={s.visage} src={visage} alt="" loading="lazy" draggable={false} />;
  return (
    <div className={`${s.pub} ${s[pub.gabarit]}`} style={style} onClick={onClick} title="Fausse pub. Vraie faim.">
      <div className={s.interieur}>
        <span className={s.tag}>PUB</span>

        {pub.gabarit === "miniature" && (
          <>
            <div className={s.vignette}>
              <span className={s.rayons} />
              <Picto slug={pub.resto} className={s.pictoGeant} />
              <span className={s.cercle} />
              <Fleche />
              {visageImg}
              <span className={s.duree}>10:01</span>
            </div>
            <span className={s.badge}>{pub.badge}</span>
            <p className={s.accroche}>{pub.accroche}</p>
            <p className={s.sous}>{pub.sous}</p>
            <p className={s.chaine}>
              <Picto slug={pub.resto} className={s.pictoMini} />
              <span>{nom} · {vuesPub(pub.id)}</span>
            </p>
          </>
        )}

        {pub.gabarit === "choc" && (
          <>
            <div className={s.bandeChoc}><span className={s.point} />{pub.badge}</div>
            <Picto slug={pub.resto} className={s.filigrane} />
            <p className={s.accroche}>{pub.accroche}</p>
            <div className={s.defilant}>
              <span>{`${nom.toUpperCase()} ★ DERNIÈRE MINUTE ★ `.repeat(4)}</span>
            </div>
            <p className={s.sous}>{pub.sous}</p>
          </>
        )}

        {pub.gabarit === "promo" && (
          <>
            <p className={s.nomPromo}>{nom}</p>
            <div className={s.eclat}>
              <Etoile />
              <span className={s.eclatTexte}>{pub.badge}</span>
            </div>
            <p className={s.accroche}>{pub.accroche}</p>
            <p className={s.sous}>{pub.sous}</p>
            <Picto slug={pub.resto} className={s.pictoPromo} />
          </>
        )}

        {pub.gabarit === "temoin" && (
          <>
            <span className={s.badge}>{pub.badge}</span>
            <div className={s.portrait}>
              {visageImg}
              <span className={s.verifie}>✓</span>
            </div>
            <p className={s.etoiles}>★★★★★</p>
            <p className={s.accroche}>{pub.accroche}</p>
            <p className={s.sous}>{pub.sous}</p>
            <p className={s.chaine}>
              <Picto slug={pub.resto} className={s.pictoMini} />
              <span>{nom}</span>
            </p>
          </>
        )}

        <span className={s.cta}>{pub.cta} ▸</span>
        <span className={s.reflet} />
      </div>
    </div>
  );
}
