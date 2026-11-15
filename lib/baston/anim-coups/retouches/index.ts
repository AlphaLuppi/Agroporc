/** Retouches par coup, fusionnées par-dessus les poses de la famille (un fichier par perso). */
import type { IdPerso } from "../../persos/types";
import type { Retouche } from "../types";

export const RETOUCHES: Partial<Record<IdPerso, Partial<Record<string, Retouche>>>> = {};
