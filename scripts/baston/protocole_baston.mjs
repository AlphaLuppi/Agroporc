#!/usr/bin/env node
/**
 * La Baston du Midi en ligne : vérification AU NIVEAU DU PROTOCOLE contre le vrai `serveur-fps` (construit puis lancé sur un port libre,
 * jamais 8787), sans navigateur. Clients WebSocket nus (`ws`) ; la sérialisation est celle du dépôt, compilée à la volée par `esbuild`
 * dans un dossier temporaire hors du dépôt.
 *
 *  1. /sante.baston, version erronée (erreur{version}), premier message autre que « bonjour »
 *  2. création, liste, code inconnu, rejoindre, perso, réglages et lancement réservés à l'hôte, lancement refusé à 1 joueur
 *  3. lancement : `debut` identique chez les deux, instantanés à 20 Hz (±15 %), entrées de A qui font bouger son perso chez B
 *  4. coupure de B + reprise par jeton : `session`, `debut`, instantané ; jeton faux refusé
 *  5. `quitter` en match : le match finit (il ne reste qu'un camp), `fin` reçue, revanche à un joueur impossible
 *  6. PDJ_BASTON=off : `upgrade` refusé, l'arène répond toujours
 *
 * Usage : node scripts/baston/protocole_baston.mjs. BASTON_DEBUG=1 pour les traces. Code de sortie : 0 si tout passe.
 */
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(join(RACINE, "serveur-fps/package.json"));
const WebSocket = require("ws");
const esbuild = require("esbuild");

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0;
const ok = (c, m) => { console.log(`${c ? "OK  " : "ÉCHEC"} ${m}`); if (!c) echecs++; return c; };
const trace = (...a) => { if (process.env.BASTON_DEBUG) console.log("    ·", ...a); };
const titre = (t) => console.log(`\n== ${t}`);

const DOSSIER_TMP = mkdtempSync(join(tmpdir(), "pdj-baston-proto-"));
process.on("exit", () => { try { rmSync(DOSSIER_TMP, { recursive: true, force: true }); } catch { /* tant pis */ } });
const SORTIE_LIB = join(DOSSIER_TMP, "lib.mjs");
await esbuild.build({
  stdin: {
    contents: [
      'export { ecrireTrameEntrees, lireSnap } from "lib/baston/reseau/serialisation";',
      'export { VERSION_BASTON, TRAME, RESEAU_BASTON } from "lib/baston/reseau/protocole";',
      'export { entreeNulle } from "lib/baston/contrat";',
      'export { DECOMPTE } from "lib/baston/match";',
    ].join("\n"),
    resolveDir: RACINE, sourcefile: "entree.ts", loader: "ts",
  },
  bundle: true, platform: "node", format: "esm", target: "node20", outfile: SORTIE_LIB, logLevel: "error",
  alias: { lib: join(RACINE, "lib") },
});
const L = await import(pathToFileURL(SORTIE_LIB).href);

const portLibre = () => new Promise((r) => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => r(p === 8787 ? portLibre() : p)); }); });
const build = spawnSync(process.execPath, ["scripts/build.mjs"], { cwd: join(RACINE, "serveur-fps"), encoding: "utf8" });
if (build.status !== 0) throw new Error(`build de serveur-fps en échec :\n${build.stdout}${build.stderr}`);

const serveurs = [];
async function lancerServeur(env = {}) {
  const port = await portLibre();
  const sortie = [];
  const proc = spawn(process.execPath, ["dist/index.js"], {
    cwd: join(RACINE, "serveur-fps"), stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), SCENE_JSON: join(RACINE, "public/agroparc/scene.json"), PDJ_FPS_POLICE: "off", PDJ_FPS_ZOMBIES_PATROUILLE: "off", ...env },
  });
  proc.stdout.on("data", (d) => sortie.push(String(d)));
  proc.stderr.on("data", (d) => { sortie.push(String(d)); if (process.env.BASTON_DEBUG) process.stderr.write(d); });
  const s = { port, proc, sortie, url: `ws://localhost:${port}/baston`, http: `http://localhost:${port}` };
  serveurs.push(s);
  for (let i = 0; i < 150; i++) {
    if (await fetch(`${s.http}/sante`).then((r) => r.ok, () => false)) return s;
    await attendre(100);
  }
  throw new Error(`serveur-fps injoignable sur ${port}\n${sortie.join("")}`);
}
process.on("exit", () => { for (const s of serveurs) s.proc.kill(); });

function client(serveur, nom, { bonjour = true, reprise, version = L.VERSION_BASTON } = {}) {
  const ws = new WebSocket(serveur.url);
  const c = { nom, ws, recus: [], snaps: [], fermeture: null, id: null, jeton: null, code: null, debut: null, ouverte: false };
  ws.on("open", () => {
    c.ouverte = true;
    if (bonjour) ws.send(JSON.stringify({ t: "bonjour", v: version, nom, ...(reprise ? { reprise } : {}) }));
  });
  ws.on("message", (d, binaire) => {
    if (binaire) {
      const o = new Uint8Array(d);
      if (o[0] === L.TRAME.snap && c.debut) { const s = L.lireSnap(o, c.debut.config); if (s) c.snaps.push({ t: Date.now(), monde: s.monde }); }
      return;
    }
    const m = JSON.parse(String(d));
    trace(nom, "<-", m.t, m.t === "refus" || m.t === "erreur" ? m.raison : "");
    c.recus.push(m);
    if (m.t === "bienvenue") c.id = m.joueur;
    if (m.t === "session") { c.jeton = m.jeton; c.code = m.code; c.id = m.joueur; }
    if (m.t === "debut") c.debut = m;
  });
  ws.on("close", (code) => { c.fermeture = code; });
  ws.on("error", (e) => { c.erreur = String(e.message); if (c.fermeture === null) c.fermeture = -1; });
  c.envoyer = (m) => ws.send(JSON.stringify(m));
  c.attendre = async (pred, ms = 3000) => {
    const fin = Date.now() + ms;
    while (Date.now() < fin) { const m = c.recus.find(pred); if (m) return m; await attendre(20); }
    return null;
  };
  c.dernier = (t) => [...c.recus].reverse().find((m) => m.t === t) ?? null;
  return c;
}

const A_SERVEUR = await lancerServeur({});

titre("1. santé, version, bonjour");
{
  const s = await fetch(`${A_SERVEUR.http}/sante`).then((r) => r.json());
  ok(s.baston && s.baston.salles === 0 && typeof s.baston.ticMaxMs === "number", "/sante.baston présent");
  const v = client(A_SERVEUR, "Vieux", { version: 99 });
  ok(!!(await v.attendre((m) => m.t === "erreur" && m.raison === "version")), "version différente : erreur{version}");
  await attendre(200);
  ok(v.fermeture === 4001, `socket fermée en 4001 (${v.fermeture})`);
  const b = client(A_SERVEUR, "Muet", { bonjour: false });
  while (!b.ouverte) await attendre(10);
  b.envoyer({ t: "liste" });
  await attendre(300);
  ok(b.fermeture === 4002, `premier message autre que bonjour : fermé (${b.fermeture})`);
}

titre("2. salon");
const A = client(A_SERVEUR, "Alice");
const B = client(A_SERVEUR, "Bob");
await A.attendre((m) => m.t === "bienvenue");
await B.attendre((m) => m.t === "bienvenue");
{
  B.envoyer({ t: "rejoindre", code: "ZZZZ" });
  ok(!!(await B.attendre((m) => m.t === "refus" && m.raison === "inconnue")), "code inconnu refusé");
  A.envoyer({ t: "creer", reglages: { stocks: 1, dureeMin: 2, stage: "parking" } });
  const ses = await A.attendre((m) => m.t === "session");
  ok(!!ses && /^[A-Z]{4}$/.test(ses.code), `salon créé (${ses?.code})`);
  const salon = await A.attendre((m) => m.t === "salon" && m.salon.reglages.stocks === 1);
  ok(!!salon && salon.salon.reglages.stage === "parking", "réglages de la création appliqués");
  B.envoyer({ t: "liste" });
  const liste = await B.attendre((m) => m.t === "liste" && m.salles.some((s) => s.code === A.code));
  ok(!!liste, "salon dans la liste");
  A.envoyer({ t: "lancer" });
  ok(!!(await A.attendre((m) => m.t === "refus" && m.raison === "joueurs")), "lancement refusé à 1 joueur");
  B.envoyer({ t: "rejoindre", code: A.code.toLowerCase() });
  ok(!!(await B.attendre((m) => m.t === "session" && m.code === A.code)), "B rejoint (code en minuscules)");
  B.envoyer({ t: "perso", perso: "macron" });
  ok(!!(await A.attendre((m) => m.t === "salon" && m.salon.joueurs.some((j) => j.nom === "Bob" && j.perso === "macron"))), "perso de B vu par A");
  B.envoyer({ t: "reglages", reglages: { stocks: 9 } });
  ok(!!(await B.attendre((m) => m.t === "refus" && m.quoi === "reglages" && m.raison === "hote")), "réglages réservés à l'hôte");
  B.envoyer({ t: "lancer" });
  ok(!!(await B.attendre((m) => m.t === "refus" && m.quoi === "lancer" && m.raison === "hote")), "lancement réservé à l'hôte");
  A.envoyer({ t: "ping", c: 1 });
  ok(!!(await A.attendre((m) => m.t === "pong" && m.c === 1)), "ping au salon");
}

titre("3. match");
{
  A.envoyer({ t: "lancer" });
  const da = await A.attendre((m) => m.t === "debut");
  const db = await B.attendre((m) => m.t === "debut");
  ok(!!da && !!db && JSON.stringify(da) === JSON.stringify(db), "debut identique chez A et B");
  const portA = da.ports[A.id];
  ok(portA !== undefined && da.ports[B.id] !== undefined, "ports attribués");
  const t0 = Date.now();
  await attendre(1500);
  const n = B.snaps.filter((s) => s.t >= t0).length;
  ok(n >= 25 && n <= 35, `instantanés à ~20 Hz (${n} en 1,5 s)`);
  // A court à droite après le décompte
  const xAvant = B.snaps.at(-1).monde.persos.find((p) => p.port === portA).x;
  let frame = B.snaps.at(-1).monde.frame;
  const debutCourse = Date.now();
  while (Date.now() - debutCourse < 2500 + (L.DECOMPTE * 1000) / 60) {
    frame = Math.max(frame, B.snaps.at(-1).monde.frame) + 2;
    const e = { ...L.entreeNulle(), sx: 80 };
    A.ws.send(L.ecrireTrameEntrees(da.numero, frame, [e, e, e, e, e, e]));
    await attendre(16);
  }
  const xApres = B.snaps.at(-1).monde.persos.find((p) => p.port === portA).x;
  ok(xApres - xAvant > 10, `le perso de A a couru chez B (${xAvant.toFixed(1)} → ${xApres.toFixed(1)})`);
}

titre("4. reprise");
{
  const jeton = B.jeton, code = B.code, ancien = B.id;
  B.ws.terminate();
  await attendre(300);
  const faux = client(A_SERVEUR, "Bob", { reprise: { code, joueur: ancien, jeton: "00".repeat(16) } });
  ok(!!(await faux.attendre((m) => m.t === "refus" && m.quoi === "reprise")), "jeton faux refusé");
  faux.ws.close(1000);
  const B2 = client(A_SERVEUR, "Bob", { reprise: { code, joueur: ancien, jeton } });
  ok(!!(await B2.attendre((m) => m.t === "session" && m.code === code)), "reprise : session");
  ok(!!(await B2.attendre((m) => m.t === "debut")), "reprise : debut renvoyé");
  await attendre(400);
  ok(B2.snaps.length > 0, "reprise : instantanés");
  ok(!!(await A.attendre((m) => m.t === "salon" && m.salon.joueurs.every((j) => j.connecte), 2000)), "B de nouveau connecté chez A");

  titre("5. départ en match");
  B2.envoyer({ t: "quitter" });
  ok(!!(await B2.attendre((m) => m.t === "ferme")), "B a quitté");
  const fin = await A.attendre((m) => m.t === "fin", 4000);
  ok(!!fin && fin.resultat.gagnants.length === 1, "fin : A seul en lice gagne");
  A.envoyer({ t: "revanche" });
  await attendre(300);
  const revanche = A.recus.filter((m) => m.t === "debut").length;
  ok(revanche >= 1, "revanche seul (tous les connectés ont voté)");
  B2.ws.close(1000);
  A.ws.close(1000);
}

titre("6. PDJ_BASTON=off");
{
  const S = await lancerServeur({ PDJ_BASTON: "off" });
  const c = client(S, "X");
  await attendre(500);
  ok(c.id === null && /404/.test(c.erreur ?? ""), `upgrade /baston refusé (${c.erreur})`);
  ok(await fetch(`${S.http}/sante`).then((r) => r.ok), "l'arène répond toujours");
}

console.log(echecs ? `\n${echecs} échec(s)` : "\nTout est vert.");
process.exit(echecs ? 1 : 0);
