import { ensureTable, getWeekPdj, getCartesDisponibles, platImagesExistantes, getAllIaProfiles } from "@/lib/db";
import { avatarsDesProfils, type AvatarIa } from "@/lib/characters";
import type { PdjEntry } from "@/lib/db";
import { clesSemaine, imagesDeSemaine } from "@/lib/plat-image-cle";
import type { ImagesPlats } from "@/lib/plat-image";
import { lireEtatDuel, type EtatDuel } from "@/lib/dilemme-serveur";
import { jourParDefaut } from "@/lib/menus-vue";
import { aujourdhuiParis } from "@/lib/recettes";
import MenusClient from "./menus/MenusClient";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ semaine?: string }> }) {
  await ensureTable();
  const params = await searchParams;
  const monday = resolveMonday(params.semaine);
  const mondayStr = monday.toLocaleDateString("en-CA");
  const weekPdj = await getWeekPdj(mondayStr);
  const semaine = buildFullWeek(weekPdj, monday);
  // Clés des plats, calculées une fois : images et recettes s'y rattachent.
  const cles = clesSemaine(semaine);
  // Cartes, images et avatars en parallèle : requêtes indépendantes.
  const [cartes, images, avatars] = await Promise.all([getCartesDisponibles(), chargerImages(cles), chargerAvatars()]);
  // Après les trois autres : le pool pg n'a que 3 connexions.
  const duel = await chargerDuel();
  const prev = new Date(monday); prev.setDate(monday.getDate() - 7);
  const next = new Date(monday); next.setDate(monday.getDate() + 7);

  const prevHref = `/?semaine=${prev.toLocaleDateString("en-CA")}`;
  const nextHref = `/?semaine=${next.toLocaleDateString("en-CA")}`;

  const today = aujourdhuiParis();
  const isCurrentWeek = mondayStr === resolveMonday().toLocaleDateString("en-CA");

  return (
    <MenusClient
      semaine={semaine}
      cartes={cartes.map((c) => c.slug)}
      today={today}
      defaultIdx={jourParDefaut(semaine.map((p) => p.date), today, isCurrentWeek)}
      weekLabel={formatWeekRange(semaine[0].date, semaine[semaine.length - 1].date)}
      prevHref={prevHref}
      nextHref={nextHref}
      isCurrentWeek={isCurrentWeek}
      images={images}
      clesPlats={Object.fromEntries(cles)}
      avatars={avatars}
      duel={duel}
    />
  );
}

/** Images IA (POC) des plats de la semaine ; jamais bloquant : sans table ou en erreur, aucune image. */
async function chargerImages(cles: Map<string, string>): Promise<ImagesPlats> {
  try {
    return imagesDeSemaine(cles, await platImagesExistantes([...new Set(cles.values())]));
  } catch (e) {
    console.error("[accueil] images des plats indisponibles", e);
    return {};
  }
}

/** Photos des personnages IA en base (ajoutées depuis /ia) ; en erreur, la liste statique suffit. */
async function chargerAvatars(): Promise<Record<string, AvatarIa>> {
  try {
    return avatarsDesProfils(await getAllIaProfiles());
  } catch (e) {
    console.error("[accueil] profils IA indisponibles", e);
    return {};
  }
}

/** Duel du jour (bannière « Combat du jour ») ; jamais bloquant : vivier vide ou erreur, pas de bannière. */
async function chargerDuel(): Promise<EtatDuel | null> {
  try {
    const r = await lireEtatDuel(null, null);
    return r.ok ? r.etat : null;
  } catch (e) {
    console.error("[accueil] duel du jour indisponible", e);
    return null;
  }
}

function resolveMonday(semaine?: string): Date {
  if (semaine && /^\d{4}-\d{2}-\d{2}$/.test(semaine)) {
    const d = new Date(semaine + "T12:00:00");
    const dow = d.getDay();
    const diff = dow === 0 ? -6 : 1 - dow;
    d.setDate(d.getDate() + diff);
    return d;
  }
  // Jour de Paris : le serveur est en UTC, il serait encore la veille entre minuit et 1 h ou 2 h.
  const now = new Date(aujourdhuiParis() + "T12:00:00");
  const dayOfWeek = now.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  return monday;
}

function buildFullWeek(existingPdj: PdjEntry[], monday: Date): PdjEntry[] {
  const existingByDate = new Map(existingPdj.map((p) => [p.date, p]));

  const week: PdjEntry[] = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dateStr = d.toLocaleDateString('en-CA');
    const existing = existingByDate.get(dateStr);
    if (existing) {
      week.push(existing);
    } else {
      week.push({ date: dateStr, plats: [], erreur: "Pas encore de données pour ce jour" });
    }
  }
  return week;
}

const MOIS_FR = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** « 12 au 16 oct. 2026 » ; « 29 sept. au 3 oct. 2026 » quand la semaine chevauche deux mois. */
function formatWeekRange(startIso: string, endIso: string): string {
  const s = new Date(startIso + "T12:00:00");
  const e = new Date(endIso + "T12:00:00");
  const sameMonth = s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear();
  if (sameMonth) {
    return `${s.getDate()} au ${e.getDate()} ${MOIS_FR[e.getMonth()]} ${e.getFullYear()}`;
  }
  return `${s.getDate()} ${MOIS_FR[s.getMonth()]} au ${e.getDate()} ${MOIS_FR[e.getMonth()]} ${e.getFullYear()}`;
}
