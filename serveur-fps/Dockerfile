# Serveur temps réel de l'arène FPS. Contexte de build = RACINE du dépôt :
#   docker build -f serveur-fps/Dockerfile -t pdj-fps .
# (le serveur regroupe lib/fps, lib/agroparc3d et lib/rocket, partagés avec le site, et lit public/agroparc/scene.json et cachettes.json)

# ---- 1. build : esbuild regroupe src/index.ts + lib/fps/* + ws en un seul dist/index.js ----
FROM node:22-alpine AS build
WORKDIR /depot/serveur-fps
COPY serveur-fps/package.json serveur-fps/package-lock.json ./
RUN npm ci
COPY serveur-fps/tsconfig.json ./
COPY serveur-fps/scripts ./scripts
COPY serveur-fps/src ./src
COPY lib/fps /depot/lib/fps
COPY lib/agroparc3d /depot/lib/agroparc3d
# Rocket Muche en ligne : moteur de jeu pur et lib/rocket/reseau (le dossier contient aussi des fichiers de rendu que le bundle n'importe pas :
# esbuild et tsc ne suivent que les imports)
COPY lib/rocket /depot/lib/rocket
# La Baston du Midi en ligne : moteur pur et lib/baston/reseau (rendu, sons et jeu présents mais jamais importés par le bundle)
COPY lib/baston /depot/lib/baston
# tirage des répliques (sans dépendance), partagé avec le lasso du thème Tigre : importé par lib/fps/vendeuses.ts
COPY lib/repliques-lasso.ts /depot/lib/repliques-lasso.ts
RUN npm run typecheck && npm run build

# ---- 2. exécution : Node seul, aucun node_modules, utilisateur non-root ----
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=8787 \
    SCENE_JSON=/app/scene.json \
    CACHETTES_JSON=/app/cachettes.json \
    PDJ_FPS_BR_STATS=/donnees/stats-br.json
WORKDIR /app
COPY --from=build /depot/serveur-fps/dist/index.js ./index.js
COPY public/agroparc/scene.json ./scene.json
COPY public/agroparc/cachettes.json ./cachettes.json
# Statistiques du Battle Royale (TOP 1 cumulés) : dossier à l'utilisateur node, monté sur le volume nommé `pdj-fps-donnees` par docker-compose
# (jamais de `docker compose down -v`, il emporterait les stats)
RUN mkdir -p /donnees && chown node:node /donnees
VOLUME /donnees
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/sante" > /dev/null || exit 1
CMD ["node", "index.js"]
