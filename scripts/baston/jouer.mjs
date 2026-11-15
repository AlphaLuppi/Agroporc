#!/usr/bin/env node
/**
 * La Baston du Midi : lance le jeu pour y jouer à la main. Démarre `next dev` (et `serveur-fps` avec --en-ligne), ouvre un Chromium
 * avec le vrai GPU, tape « myrtille » et ouvre le panneau « La Baston du Midi » : il ne reste qu'à choisir son perso et lancer.
 * Tout s'arrête à la fermeture de la fenêtre ou sur Ctrl+C.
 *
 * Usage : node scripts/baston/jouer.mjs [--en-ligne] [--port 3000]
 *         BASTON_URL=http://localhost:3000 pour un site déjà lancé.
 * Sans Playwright (`npm i --no-save playwright`), le script affiche l'adresse : ouvrir la page, taper « myrtille », cliquer le bouton.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const enLigne = args.includes("--en-ligne");
const port = Number(args[args.indexOf("--port") + 1]) || 3000;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const enfants = [];
function lancer(cmd, argv, cwd, nom) {
  const e = spawn(cmd, argv, { cwd, detached: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
  const dire = (b) => { for (const l of b.toString().split("\n")) if (/error|erreur|EADDRINUSE/i.test(l)) console.log(`[${nom}] ${l}`); };
  e.stdout.on("data", dire); e.stderr.on("data", dire);
  enfants.push(e);
  return e;
}
let fini = false;
function arreter() {
  if (fini) return;
  fini = true;
  for (const e of enfants) { try { process.kill(-e.pid, "SIGTERM"); } catch { /* déjà parti */ } }
}
process.on("SIGINT", () => { arreter(); process.exit(0); });
process.on("SIGTERM", () => { arreter(); process.exit(0); });

let url = process.env.BASTON_URL;
if (!url) {
  url = `http://localhost:${port}`;
  // un site répond déjà sur ce port (autre `next dev` resté ouvert) : on s'en sert au lieu d'en lancer un second
  const dejaLa = await fetch(`${url}/api`).then((r) => r.status < 500, () => false);
  if (dejaLa) console.log(`Site déjà lancé sur ${url} : je l'utilise.`);
  else {
    console.log(`Démarrage du site sur ${url}…`);
    lancer(process.execPath, [join(RACINE, "node_modules/next/dist/bin/next"), "dev", "-p", String(port)], RACINE, "site");
  }
}
if (enLigne) {
  console.log("Démarrage de serveur-fps (ws://localhost:8787)…");
  lancer("npm", ["run", "dev"], join(RACINE, "serveur-fps"), "serveur");
}
// Page sans base de données (la vue 3D est dans le layout) : l'accueil plante sans `.env.local`.
const pageJeu = `${url.replace(/\/$/, "")}/api`;
const limite = Date.now() + 240_000;
let pret = false;
while (Date.now() < limite && !pret) { try { pret = (await fetch(pageJeu)).status < 500; } catch { /* pas prêt */ } if (!pret) await dormir(500); }
if (!pret) { console.error(`Le site ne répond pas sur ${url}.`); arreter(); process.exit(1); }

let chromium = null;
for (const base of [process.env.PLAYWRIGHT_DIR, RACINE, process.cwd()].filter(Boolean)) {
  try { ({ chromium } = createRequire(join(base, "x.js"))("playwright")); break; } catch { /* suivant */ }
}
if (!chromium) {
  console.log(`\nPlaywright introuvable. Ouvre ${pageJeu}, tape « myrtille » puis clique « La Baston du Midi ».\nCtrl+C pour tout arrêter.`);
  await new Promise(() => undefined);
}
const navigateur = await chromium.launch({ headless: false, args: ["--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required", "--start-maximized"] });
const page = await (await navigateur.newContext({ viewport: null })).newPage();
navigateur.on("disconnected", () => { arreter(); process.exit(0); });
const ouvert = () => page.evaluate(() => !!document.querySelector("aside[aria-label='La Baston du Midi']")).catch(() => false);
for (let tour = 1; tour <= 5 && !(await ouvert()); tour++) {
  await page.goto(pageJeu, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await dormir(2000);
  await page.keyboard.type("myrtille", { delay: 60 });
  const bouton = page.getByRole("button", { name: /^La Baston du Midi/ }).first();
  if (!(await bouton.waitFor({ state: "visible", timeout: 60_000 }).then(() => true, () => false))) continue;
  await bouton.evaluate((e) => e.click()).catch(() => null);
  await dormir(1200);
}
console.log((await ouvert())
  ? `\nPanneau ouvert : choisis ton perso et lance${enLigne ? " (radio « En ligne » pour jouer à plusieurs)" : ""}.\nFerme la fenêtre ou Ctrl+C pour tout arrêter.`
  : "\nLe panneau ne s'est pas ouvert tout seul : tape « myrtille » dans la page puis clique « La Baston du Midi ».");
await new Promise(() => undefined);
