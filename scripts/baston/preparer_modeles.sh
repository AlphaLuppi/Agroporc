#!/usr/bin/env bash
# Prépare les modèles des persos de La Baston du Midi : public/baston/<id>.glb.
#
# Source : « Ultimate Animated Character Pack » de Quaternius (nov. 2019), https://quaternius.com/packs/ultimatedanimatedcharacter.html,
# licence CC0 1.0 (domaine public). Dossier glTF du Google Drive de l'auteur, téléchargé en zip.
#
# Usage : scripts/baston/preparer_modeles.sh [zip ou dossier glTF]
#   défaut : ~/Téléchargements/glTF-20261115T140217Z-1-001.zip
#
# Étapes (gltf-transform 4.1.1 via npx) : animations retirées du JSON (la pose vient de anim.ts), .gltf → .glb, prune, weld, meshopt.
# Les matériaux gardent leurs noms (Skin, Hair, Hat…) : lib/baston/peaux.ts recolore par nom.
set -euo pipefail

DEPOT="$(cd "$(dirname "$0")/../.." && pwd)"
SOURCE="${1:-$HOME/Téléchargements/glTF-20261115T140217Z-1-001.zip}"
SORTIE="$DEPOT/public/baston"
GT=(npx -y @gltf-transform/cli@4.1.1)
declare -A MODELES=([kirk]=Suit_Male [elsa]=Chef_Female [mijote]=Chef_Hat [trefle]=Chef_Male [durif]=Wizard)

TMP="$(mktemp -d "${TMPDIR:-/tmp}/baston-glb.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT
if [ -d "$SOURCE" ]; then GLTF="$SOURCE"; else
  [ -f "$SOURCE" ] || { echo "Source introuvable : $SOURCE" >&2; exit 1; }
  unzip -q "$SOURCE" -d "$TMP/zip"; GLTF="$(dirname "$(find "$TMP/zip" -name Suit_Male.gltf | head -1)")"
fi
mkdir -p "$SORTIE"

for id in "${!MODELES[@]}"; do
  src="$GLTF/${MODELES[$id]}.gltf"
  [ -f "$src" ] || { echo "Modèle absent : $src" >&2; exit 1; }
  node -e '
    const fs = require("fs"); const [s, d] = process.argv.slice(1);
    const j = JSON.parse(fs.readFileSync(s, "utf8")); delete j.animations; fs.writeFileSync(d, JSON.stringify(j));
  ' "$src" "$TMP/$id-0.gltf"
  "${GT[@]}" copy "$TMP/$id-0.gltf" "$TMP/$id-1.glb"
  "${GT[@]}" prune "$TMP/$id-1.glb" "$TMP/$id-2.glb" --keep-attributes true
  "${GT[@]}" weld "$TMP/$id-2.glb" "$TMP/$id-3.glb"
  "${GT[@]}" meshopt "$TMP/$id-3.glb" "$SORTIE/$id.glb" --level medium
  echo "Écrit : $SORTIE/$id.glb (${MODELES[$id]}, $(wc -c < "$SORTIE/$id.glb" | tr -d ' ') octets)"
done

# crédits : seul le bloc « Modèles » de CREDITS.txt est réécrit (le fichier crédite aussi les sons)
CREDITS="$SORTIE/CREDITS.txt"; touch "$CREDITS"
node -e '
const fs = require("fs"); const f = process.argv[1];
const bloc = `[modeles-debut]
Modèles des persos (sauf Macron, cf. public/macron/CREDITS.txt) : « Ultimate Animated Character Pack » par Quaternius (nov. 2019),
https://quaternius.com/packs/ultimatedanimatedcharacter.html, licence CC0 1.0 (domaine public). Animations retirées, géométrie
compressée (meshopt) par scripts/baston/preparer_modeles.sh.

kirk.glb — Suit_Male
elsa.glb — Chef_Female
mijote.glb — Chef_Hat
trefle.glb — Chef_Male
durif.glb — Wizard
[modeles-fin]`;
let t = fs.readFileSync(f, "utf8").replace(/\n*\[modeles-debut\][\s\S]*\[modeles-fin\]\n?/, "\n");
fs.writeFileSync(f, t.replace(/\n*$/, "\n\n") + bloc + "\n");
' "$CREDITS"
