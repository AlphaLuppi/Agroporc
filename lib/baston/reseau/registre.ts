/**
 * Registre des salles de La Baston du Midi (PUR) : codes à 4 lettres sans ambiguïté, plafonds (salles, salles par adresse), liste des
 * salons ouverts, nettoyage des salles vides ou inactives. Adapté de `lib/rocket/reseau/registre.ts`.
 */
import { normaliserCode, RESEAU_BASTON, type ResumeSalle } from "./protocole";
import { SalleBaston } from "./salle";

export interface RegistreBaston {
  creer(ip: string, ms: number): { ok: true; salle: SalleBaston } | { ok: false; raison: "limite" };
  salle(code: unknown): SalleBaston | null;
  lister(): ResumeSalle[];
  toutes(): SalleBaston[];
  nettoyer(ms: number): SalleBaston[];
}

export function creerRegistre(opts: { graine: number; sallesMax?: number; sallesParIp?: number }): RegistreBaston {
  let a = opts.graine >>> 0 || 1;
  const alea = () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; };
  const salles = new Map<string, SalleBaston>();
  const ipDe = new Map<string, string>();
  const max = opts.sallesMax ?? RESEAU_BASTON.sallesMax, parIp = opts.sallesParIp ?? RESEAU_BASTON.sallesParIp;
  const tirer = () => {
    for (let k = 0; k < 500; k++) {
      let c = "";
      for (let i = 0; i < RESEAU_BASTON.longueurCode; i++) c += RESEAU_BASTON.alphabetCode[Math.floor(alea() * RESEAU_BASTON.alphabetCode.length)];
      if (!salles.has(c)) return c;
    }
    return null;
  };
  return {
    creer(ip, ms) {
      if (salles.size >= max || [...ipDe.values()].filter((x) => x === ip).length >= parIp) return { ok: false, raison: "limite" };
      const code = tirer();
      if (!code) return { ok: false, raison: "limite" };
      const s = new SalleBaston(code, Math.floor(alea() * 4294967296), ms);
      salles.set(code, s); ipDe.set(code, ip);
      return { ok: true, salle: s };
    },
    salle(code) { const c = normaliserCode(code); return c ? salles.get(c) ?? null : null; },
    lister() { return [...salles.values()].filter((s) => s.phase === "salon" && s.reglages.visible).map((s) => s.resume()).filter((r) => r.joueurs < r.places); },
    toutes() { return [...salles.values()]; },
    nettoyer(ms) {
      const out = [...salles.values()].filter((s) => s.vide() || (s.phase === "salon" && ms - s.activiteMs > RESEAU_BASTON.salonInactifMs));
      for (const s of out) { salles.delete(s.code); ipDe.delete(s.code); }
      return out;
    },
  };
}
