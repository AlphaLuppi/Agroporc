/**
 * Fiches légères des persos pour l'interface (nom, sous-titre, réplique de victoire) : la vue Palantir les importe statiquement sans
 * charger les tables de frame data. Copie des champs de `lib/baston/persos/<id>.ts`, vérifiée par `ui-baston.test.ts`. PUR.
 */
import { ID_PERSOS, type IdPerso } from "./types";

export interface FichePerso { id: IdPerso; nom: string; sousTitre: string; victoire: string }

export const FICHES: Readonly<Record<IdPerso, FichePerso>> = {
  kirk: { id: "kirk", nom: "Charlie Kirk", sousTitre: "Un avis sur tout, et il compte bien te convaincre. Rapide, bavard, léger.", victoire: "Prove me wrong." },
  elsa: { id: "elsa", nom: "Elsa", sousTitre: "Du Truck Muche. Elle sert, elle lance, elle ne rend pas la monnaie.", victoire: "Formule du jour !" },
  mijote: { id: "mijote", nom: "Le chef de La Mijote", sousTitre: "Pas de plat du jour. Mais une cocotte en fonte.", victoire: "Y a que la carte." },
  durif: { id: "durif", nom: "Sylvain Durif", sousTitre: "Le Grand Monarque. Flotte, arrache des carottes, plane en cape blanche.", victoire: "Je suis le Christ cosmique." },
  trefle: { id: "trefle", nom: "Le chef du Bistrot Trèfle", sousTitre: "Couteau de chef, portée de cantine. La pointe fait Goulaf.", victoire: "Commande passée !" },
  macron: { id: "macron", nom: "Macron", sousTitre: "En marche ! Très rapide, très punitif, un peu trop sûr de lui.", victoire: "Jupiter !" },
};

export const FICHES_ORDONNEES: readonly FichePerso[] = ID_PERSOS.map((id) => FICHES[id]);
