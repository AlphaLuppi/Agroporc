"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ANNONCES } from "@/lib/agroparc3d/pubs";
import { CHARACTERS } from "@/lib/characters";
import { ecouterCode } from "@/lib/code-secret";
import {
  CLE_PUBS,
  CODE_PUBS,
  PUBS_PARTENAIRES,
  PUBS_SITE,
  delaiRotationMs,
  partenaireDe,
  poolPubs,
  tirerCote,
  vuesPub,
  type Partenaire,
  type PubSite,
} from "@/lib/pubs-site";
import { RESTAURANTS } from "@/lib/restaurants";
import s from "./PubsLaterales.module.css";

/**
 * Pubs latérales : une colonne de chaque côté du contenu, dans l'espace libre des écrans larges. Rien en dessous de 1280 px de large ou
 * de 560 px de haut, ni à côté d'une vue qui déborde du conteneur tant que l'écran ne fait pas 1560 px.
 * - Par défaut, seules les pubs des sites partenaires tournent (`PUBS_PARTENAIRES`). Leur bouton est un vrai lien vers le site, ouvert
 *   dans un nouvel onglet.
 * - Taper « pub » au clavier (hors champ de saisie) ajoute au tirage les fausses pubs des restaurants, et le retaper les retire. Le choix
 *   est gardé dans ce navigateur (`localStorage` `pdj-pubs`). À chaque bascule, les deux côtés changent aussitôt : pubs de restaurants
 *   à l'ajout, pubs partenaires au retrait.
 * Pubs tirées dans `lib/pubs-site.ts`, renouvelées toutes les 14 à 26 s, jamais le même annonceur ni la même mise en page des deux
 * côtés. Un clic sur la carte, hors du bouton d'une pub partenaire, passe à la pub suivante. Une pub de restaurant est décorative
 * (`aria-hidden`, rien de focalisable). Une pub partenaire expose son texte et son lien aux lecteurs d'écran. Rien n'est rendu côté
 * serveur (tirage au montage).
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
type Paire = [Affichee | null, Affichee | null];

function tirer(precedente: Affichee | null, autre: Affichee | null, catalogue: readonly PubSite[]): Affichee {
  const pub = tirerCote(Math.random, precedente?.pub ?? null, autre?.pub ?? null, catalogue);
  const n = (precedente?.n ?? 0) + 1;
  const auteur = partenaireDe(pub)?.visage;
  // La miniature d'un partenaire montre l'auteur du site. Les autres pubs tirent un visage absent de l'autre côté.
  if (auteur && pub.gabarit === "miniature") return { pub, visage: auteur, n };
  const visages = VISAGES.filter((v) => v !== autre?.visage && v !== precedente?.visage && v !== auteur);
  return { pub, visage: visages[Math.floor(Math.random() * visages.length)] ?? VISAGES[0], n };
}

/** Tire à nouveau les deux côtés, dans `catalogue`. */
function tirerPaire(p: Paire, catalogue: readonly PubSite[]): Paire {
  const gauche = tirer(p[0], p[1], catalogue);
  return [gauche, tirer(p[1], gauche, catalogue)];
}

export function PubsLaterales() {
  const [large, setLarge] = useState(false);
  const [avecRestos, setAvecRestos] = useState(false);
  const [pubs, setPubs] = useState<Paire>([null, null]);
  const minuteurs = useRef<[number, number]>([0, 0]);
  // Pool lu par les minuteurs au moment du tirage, tenu à jour par un effet.
  const pool = useRef(poolPubs(false));
  // Valeur d'`avecRestos` au dernier tirage visible : sert à reconnaître une bascule du code.
  const tireAvecRestos = useRef<boolean | null>(null);

  useEffect(() => {
    const mq = window.matchMedia(REQUETE);
    const maj = () => setLarge(mq.matches);
    maj();
    mq.addEventListener("change", maj);
    return () => mq.removeEventListener("change", maj);
  }, []);

  useEffect(() => {
    try {
      setAvecRestos(localStorage.getItem(CLE_PUBS) === "1");
    } catch {
      // stockage indisponible : les pubs des restaurants restent hors du tirage jusqu'au code
    }
    return ecouterCode(CODE_PUBS, () =>
      setAvecRestos((a) => {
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

  useEffect(() => {
    pool.current = poolPubs(avecRestos);
  }, [avecRestos]);

  const suivante = useCallback((cote: Cote) => {
    setPubs((p) => {
      const q: Paire = [p[0], p[1]];
      q[cote] = tirer(p[cote], p[cote === 0 ? 1 : 0], pool.current);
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
    if (!large) return;
    // Le code a basculé depuis le dernier tirage : les deux côtés changent aussitôt, avec les pubs des restaurants quand elles
    // entrent au tirage, avec celles des partenaires quand les restaurants en sortent.
    const bascule = tireAvecRestos.current !== null && tireAvecRestos.current !== avecRestos;
    tireAvecRestos.current = avecRestos;
    setPubs((p) => {
      if (bascule) return tirerPaire(p, avecRestos ? PUBS_SITE : PUBS_PARTENAIRES);
      return p[0] && p[1] ? p : tirerPaire(p, poolPubs(avecRestos));
    });
    armer(0);
    armer(1);
    const m = minuteurs.current;
    return () => {
      window.clearTimeout(m[0]);
      window.clearTimeout(m[1]);
    };
  }, [large, avecRestos, armer]);

  if (!large) return null;
  return (
    <>
      {([0, 1] as const).map((cote) => {
        const a = pubs[cote];
        if (!a) return null;
        const partenaire = partenaireDe(a.pub);
        return (
          <aside
            key={cote}
            className={`${s.cote} ${cote === 0 ? s.gauche : s.droite}`}
            aria-hidden={partenaire ? undefined : true}
            aria-label={partenaire ? "Publicité" : undefined}
            data-pub-laterale={a.pub.id}
          >
            <Pub
              key={a.n}
              a={a}
              partenaire={partenaire}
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

function Picto({ svg, className }: { svg: string; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      // Chaînes constantes internes (lib/resto-pictos.ts, lib/pubs-site.ts), jamais de contenu utilisateur.
      dangerouslySetInnerHTML={{ __html: svg }}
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

/** « ÉCOUTER LA SUITE » devient « Écouter la suite » : un lecteur d'écran épelle parfois un mot en capitales. */
function enPhrase(texte: string): string {
  return texte.charAt(0) + texte.slice(1).toLowerCase();
}

function Pub({ a, partenaire, onClick }: { a: Affichee; partenaire: Partenaire | undefined; onClick: () => void }) {
  const { pub, visage } = a;
  const resto = RESTO.get(pub.annonceur);
  // Une pub partenaire affiche le domaine du site là où une pub de restaurant affiche le nom du restaurant.
  const nom = partenaire?.domaine ?? resto?.nom ?? "";
  const picto = partenaire?.picto ?? resto?.picto ?? "";
  const mot = Math.max(...pub.accroche.split(/[\s-]+/).map((m) => m.length));
  // Flèche du bouton : sortie vers un autre site pour un partenaire, simple décor pour un restaurant.
  const bouton = `${pub.cta} ${partenaire ? "↗" : "▸"}`;
  const style = {
    "--c": partenaire?.couleur ?? COULEUR.get(pub.annonceur) ?? "#f5b301",
    "--mot": mot,
    "--cta": bouton.length,
  } as CSSProperties;
  const visageImg = <img className={s.visage} src={visage} alt="" loading="lazy" draggable={false} />;
  const cta = partenaire ? (
    <a
      className={s.cta}
      href={partenaire.url}
      target="_blank"
      rel="noopener"
      aria-label={`${enPhrase(pub.cta)} : ${partenaire.nom}, ${partenaire.domaine} (nouvel onglet)`}
      // Le bouton ouvre le site. Il ne fait pas passer à la pub suivante.
      onClick={(e) => e.stopPropagation()}
    >
      {bouton}
    </a>
  ) : (
    <span className={s.cta}>{bouton}</span>
  );
  return (
    <div
      className={`${s.pub} ${s[pub.gabarit]}`}
      style={style}
      onClick={onClick}
      title={partenaire ? "Vraie pub. Vrai site." : "Fausse pub. Vraie faim."}
    >
      <div className={s.interieur}>
        <span className={s.tag} aria-hidden="true">PUB</span>

        {pub.gabarit === "miniature" && (
          <>
            <div className={s.vignette} aria-hidden="true">
              <span className={s.rayons} />
              <Picto svg={picto} className={s.pictoGeant} />
              <span className={s.cercle} />
              <Fleche />
              {visageImg}
              <span className={s.duree}>10:01</span>
            </div>
            <span className={s.badge}>{pub.badge}</span>
            <p className={s.accroche}>{pub.accroche}</p>
            <p className={s.sous}>{pub.sous}</p>
            <p className={s.chaine}>
              <Picto svg={picto} className={s.pictoMini} />
              <span>{partenaire ? nom : `${nom} · ${vuesPub(pub.id)}`}</span>
            </p>
          </>
        )}

        {pub.gabarit === "choc" && (
          <>
            <div className={s.bandeChoc}><span className={s.point} />{pub.badge}</div>
            <Picto svg={picto} className={s.filigrane} />
            <p className={s.accroche}>{pub.accroche}</p>
            <div className={s.defilant} aria-hidden="true">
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
            <Picto svg={picto} className={s.pictoPromo} />
          </>
        )}

        {pub.gabarit === "temoin" && (
          <>
            <span className={s.badge}>{pub.badge}</span>
            <div className={s.portrait} aria-hidden="true">
              {visageImg}
              <span className={s.verifie}>✓</span>
            </div>
            <p className={s.etoiles} aria-hidden="true">★★★★★</p>
            <p className={s.accroche}>{pub.accroche}</p>
            <p className={s.sous}>{pub.sous}</p>
            <p className={s.chaine}>
              <Picto svg={picto} className={s.pictoMini} />
              <span>{nom}</span>
            </p>
          </>
        )}

        {cta}
        <span className={s.reflet} />
      </div>
    </div>
  );
}
