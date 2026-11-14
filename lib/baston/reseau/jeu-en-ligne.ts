/**
 * Source de monde du jeu en ligne (PUR : le réseau est injecté) : prédiction + horloge + envoi des entrées. À chaque image, le jeu donne
 * l'entrée locale lue maintenant ; elle part pour la frame affichée + délai d'entrée (0 à 4, comme Slippi), avec les 5 précédentes en
 * redondance ; le monde prédit avance jusqu'à la frame affichée (au plus un rollback par image, depuis le dernier instantané).
 */
import { entreeNulle, type EntreeFrame } from "../contrat";
import type { EvenementMatch, MondeBaston } from "../match";
import { creerPredicteur } from "./prediction";
import { creerHorloge, type Horloge } from "./horloge";
import { ecrireTrameEntrees } from "./serialisation";
import { RESEAU_BASTON, TRAME } from "./protocole";
import type { DebutBaston } from "./lobby-en-ligne";

export interface LienReseau { envoyerTrame(t: Uint8Array): void }

export interface SourceEnLigne {
  readonly monde: MondeBaston;
  readonly horloge: Horloge;
  readonly port: number;
  /** trame binaire `snap` reçue */
  recevoirSnap(trame: Uint8Array, maintenantMs: number): void;
  /** une image : entrée locale lue maintenant ; rend les événements des frames nouvelles */
  image(maintenantMs: number, locale: EntreeFrame): EvenementMatch[];
  stats(): { rollbacks: number; ping: number; frame: number; autoritaire: number; derniereEnvoyee: number };
}

/** Frame d'un instantané (premier entier du monde, après l'en-tête de trame). */
export const frameDuSnap = (t: Uint8Array): number => new DataView(t.buffer, t.byteOffset + 2, 4).getInt32(0, true);

export function creerSourceEnLigne(o: { debut: DebutBaston; moi: number; delai: number; lien: LienReseau; horloge?: Horloge }): SourceEnLigne {
  const port = o.debut.ports[o.moi];
  const pred = creerPredicteur(o.debut.config, o.debut.graine, port);
  const horloge = o.horloge ?? creerHorloge();
  const delai = Math.max(0, Math.min(4, Math.round(o.delai)));
  const envoyees = new Map<number, EntreeFrame>();
  let derniere = 0;
  return {
    monde: pred.monde,
    horloge,
    port,
    recevoirSnap(t, ms) {
      if (t.length < 6 || t[0] !== TRAME.snap || t[1] !== (o.debut.numero & 0xff)) return;
      const f = frameDuSnap(t);
      horloge.snap(f, ms);
      pred.recevoirSnap(t.subarray(2), f);
    },
    image(ms, locale) {
      const affichee = Math.max(pred.monde.frame, horloge.frameAffichee(ms));
      // les frames nouvelles reçoivent l'entrée lue maintenant, décalée du délai d'entrée
      for (let f = Math.max(1, derniere + 1, affichee + delai - 8); f <= affichee + delai; f++) {
        envoyees.set(f, locale);
        pred.entreeLocale(f, locale);
        derniere = f;
      }
      if (derniere > 0) {
        const n = Math.min(RESEAU_BASTON.redondance, derniere);
        const red = Array.from({ length: n }, (_, k) => envoyees.get(derniere - (n - 1 - k)) ?? entreeNulle());
        o.lien.envoyerTrame(ecrireTrameEntrees(o.debut.numero, derniere, red));
      }
      for (const k of envoyees.keys()) if (k < derniere - RESEAU_BASTON.tampon) envoyees.delete(k);
      return pred.avancerJusqua(affichee);
    },
    stats: () => ({ rollbacks: pred.rollbacks, ping: Math.round(horloge.rtt()), frame: pred.monde.frame, autoritaire: pred.frameAutoritaire, derniereEnvoyee: derniere }),
  };
}
