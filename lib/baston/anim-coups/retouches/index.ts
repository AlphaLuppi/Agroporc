/** Retouches par coup, fusionnées par-dessus les poses de la famille (un fichier par perso). */
import type { IdPerso } from "../../persos/types";
import type { Retouche } from "../types";
import { RETOUCHES_ELSA } from "./elsa";
import { RETOUCHES_MACRON } from "./macron";

export const RETOUCHES: Partial<Record<IdPerso, Partial<Record<string, Retouche>>>> = {
  elsa: RETOUCHES_ELSA,
  macron: RETOUCHES_MACRON,
};
