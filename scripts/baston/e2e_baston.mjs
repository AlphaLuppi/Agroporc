#!/usr/bin/env node
/**
 * La Baston du Midi : bout en bout de l'entraînement local. Un Chromium headless + `next dev` sur un port libre, aucun serveur-fps :
 * « myrtille » → « La Baston du Midi » → Lancer l'entraînement → décompte → déplacement, saut, attaque qui touche l'adversaire immobile,
 * KO forcé, pause (Échap) / Reprendre, fin, « Quitter ». Captures dans E2E_OUT (défaut : docs/medias/baston/), écrites d'abord dans un
 * dossier temporaire (un fichier créé dans le dépôt pendant le scénario recharge `next dev`).
 *
 * Usage : node scripts/baston/e2e_baston.mjs   (Playwright : `npm i --no-save playwright`, ou PLAYWRIGHT_DIR=/dossier/avec/node_modules)
 *         E2E_URL=http://localhost:3000 pour un site déjà lancé ; E2E_DEBUG=1 pour la trace.
 */
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SORTIE = process.env.E2E_OUT ?? join(RACINE, "docs/medias/baston");
const TAMPON = join(tmpdir(), `pdj-e2e-baston-${process.pid}`);
const PAGE = process.env.E2E_PAGE ?? "/arene-e2e-introuvable";

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
const trace = (...a) => { if (process.env.E2E_DEBUG) console.log(`    [${((Date.now() - T0) / 1000).toFixed(1)}s]`, ...a); };
function verifier(cond, msg) { if (!cond) throw new Error(msg); }
const portLibre = () => new Promise((ok, ko) => { const s = createServer(); s.once("error", ko); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); }); });
function chargerPlaywright() {
  for (const base of [process.env.PLAYWRIGHT_DIR, RACINE, process.cwd()].filter(Boolean)) {
    try { return createRequire(join(base, "x.js"))("playwright"); } catch { /* suivant */ }
  }
  throw new Error("Playwright introuvable : `npm i --no-save playwright` ou PLAYWRIGHT_DIR");
}
async function attendreHttp(url, ms) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) { try { const r = await fetch(url); if (r.status < 500) return; } catch { /* pas prêt */ } await dormir(400); }
  throw new Error(`site injoignable (${url}) après ${ms / 1000} s`);
}
async function jusqua(fn, { ms = 15_000, pas = 150, quoi = "condition" } = {}) {
  const fin = Date.now() + ms;
  let d;
  while (Date.now() < fin) { try { d = await fn(); if (d) return d; } catch (e) { d = e; } await dormir(pas); }
  throw new Error(`délai dépassé (${ms} ms) : ${quoi}${d instanceof Error ? ` (${d.message})` : ""}`);
}

let enfant = null;
const erreurs = [];
const resultats = [];
async function etape(nom, fn) {
  try { const r = await fn(); console.log(`OK     ${nom}`); resultats.push([nom, true]); return r; }
  catch (e) { console.log(`ÉCHEC  ${nom}\n         ${String(e.message).split("\n").join("\n         ")}`); resultats.push([nom, false]); return null; }
}
function arreter() { if (enfant) { try { process.kill(-enfant.pid, "SIGTERM"); } catch { /* déjà parti */ } } }

const etat = (page) => page.evaluate(() => window.__baston.etat());
const avancer = (page, n) => page.evaluate((n) => window.__baston.avancer(n), n);
const entrees = (page, port, e) => page.evaluate(([p, x]) => window.__baston.entrees(p, x), [port, e]);
const E = (o = {}) => ({ sx: 0, sy: 0, cx: 0, cy: 0, l: 0, r: 0, b: 0, ...o });
async function capture(page, nom) { await page.screenshot({ path: join(TAMPON, `${nom}.png`) }); trace("capture", nom); }

/** Ouvre la vue Palantir (code « myrtille »), le panneau « La Baston du Midi », choisit le perso et lance l'entraînement. */
export async function lancerEntrainement(page, url, perso = "Charlie Kirk") {
  const ouvert = () => page.evaluate(() => !!document.querySelector("aside[aria-label='La Baston du Midi']")).catch(() => false);
  for (let tour = 1; tour <= 6 && !(await ouvert()); tour++) {
    await page.goto(`${url}${PAGE}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await dormir(2500);
    await page.keyboard.type("myrtille", { delay: 60 });
    const bouton = page.getByRole("button", { name: /^La Baston du Midi/ }).first();
    if (!(await bouton.waitFor({ state: "visible", timeout: 60_000 }).then(() => true, () => false))) continue;
    await bouton.evaluate((e) => e.click()).catch(() => null);
    await dormir(1500);
  }
  verifier(await ouvert(), "le panneau « La Baston du Midi » ne s'ouvre pas");
  const lobby = page.locator("aside[aria-label='La Baston du Midi']");
  await lobby.getByRole("radio", { name: new RegExp(`^${perso}`) }).evaluate((e) => e.click());
  await lobby.getByRole("radio", { name: "Parking Sud" }).evaluate((e) => e.click());
  await lobby.getByRole("button", { name: /^Lancer/ }).click();
  await jusqua(() => page.evaluate(() => !!window.__baston), { ms: 60_000, quoi: "window.__baston (le jeu ne se monte pas)" });
  await page.evaluate(() => window.__baston.geler(true));
}

async function main() {
  mkdirSync(TAMPON, { recursive: true });
  const { chromium } = chargerPlaywright();
  let url = process.env.E2E_URL;
  if (!url) {
    const port = await portLibre();
    url = `http://localhost:${port}`;
    enfant = spawn(process.execPath, [join(RACINE, "node_modules/next/dist/bin/next"), "dev", "-p", String(port)], {
      cwd: RACINE, env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" }, detached: true, stdio: ["ignore", "pipe", "pipe"],
    });
    const journal = [];
    enfant.stdout.on("data", (b) => journal.push(b.toString()));
    enfant.stderr.on("data", (b) => journal.push(b.toString()));
    await attendreHttp(`${url}${PAGE}`, 240_000).catch((e) => { throw new Error(`${e.message}\n${journal.join("").slice(-1500)}`); });
  }
  console.log(`Site ${url}${PAGE} · captures ${SORTIE}\n`);
  const navigateur = await chromium.launch({
    headless: !process.env.E2E_HEADED,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
  });
  const ctx = await navigateur.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => erreurs.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource|404|WebSocket connection to/.test(m.text())) erreurs.push(`console: ${m.text()}`); });

  try {
    await etape("1. lancement de l'entraînement depuis la vue Palantir", async () => {
      await lancerEntrainement(page, url);
      const s = await etat(page);
      verifier(s.phase === "decompte", `phase ${s.phase}`);
      verifier(s.persos.length === 2, `${s.persos.length} persos`);
      await capture(page, "01-decompte");
    });
    await etape("2. décompte puis jeu", async () => {
      await avancer(page, 185);
      const s = await etat(page);
      verifier(s.phase === "jeu", `phase ${s.phase}`);
    });
    await etape("3. course, saut, attaque qui touche l'adversaire", async () => {
      const s0 = await etat(page);
      const cible = s0.persos[1];
      await page.evaluate(([x]) => window.__baston.teleporter(0, x - 14, 0), [cible.x]);
      await entrees(page, 0, E({ b: 4 }));
      await avancer(page, 1);
      await entrees(page, 0, E());
      await avancer(page, 30);
      const kirk = await etat(page);
      verifier(kirk.persos[0].action !== "attente" || kirk.persos[0].y === 0, "le saut ne part pas");
      await page.evaluate(([x]) => window.__baston.teleporter(0, x - 10, 0), [cible.x]);
      await avancer(page, 20);
      await entrees(page, 0, E({ b: 1, sx: 60 }));
      await avancer(page, 1);
      await entrees(page, 0, E());
      await avancer(page, 25);
      const s = await etat(page);
      verifier(s.persos[1].pourcent > 0, `aucun dégât (${s.persos[1].pourcent})`);
      await capture(page, "02-touche");
    });
    await etape("4. KO forcé : stock perdu et réapparition", async () => {
      await page.evaluate(() => { const m = window.__baston.monde(); const e = m.persos[1]; e.y = -400; e.auSol = false; e.sol = -1; });
      await avancer(page, 2);
      const s = await etat(page);
      verifier(s.persos[1].stocks === 3, `stocks ${s.persos[1].stocks}`);
      await avancer(page, 90);
      await capture(page, "03-respawn");
    });
    await etape("5. pause par Échap puis Reprendre", async () => {
      await page.evaluate(() => window.__baston.geler(false));
      await page.keyboard.down("Escape");
      await dormir(300);
      await page.keyboard.up("Escape");
      await jusqua(() => page.getByRole("dialog", { name: "Pause" }).isVisible(), { quoi: "menu pause" });
      await capture(page, "04-pause");
      await page.getByRole("button", { name: "Reprendre" }).click();
      await jusqua(async () => !(await page.getByRole("dialog", { name: "Pause" }).isVisible()), { quoi: "reprise" });
      await page.evaluate(() => window.__baston.geler(true));
    });
    await etape("6. fin du match et retour", async () => {
      await page.evaluate(() => { const m = window.__baston.monde(); m.persos[1].stocks = 1; const e = m.persos[1]; e.action = "chute"; e.fa = 0; e.y = -400; });
      await avancer(page, 3);
      const s = await etat(page);
      verifier(s.phase === "fin", `phase ${s.phase}`);
      await jusqua(() => page.getByRole("dialog", { name: "Fin du match" }).isVisible(), { quoi: "écran de fin" });
      await capture(page, "05-fin");
      await page.getByRole("button", { name: "Quitter" }).click();
      await jusqua(() => page.evaluate(() => !window.__baston), { quoi: "jeu démonté" });
    });
    await etape("7. aucune erreur dans la console", async () => { verifier(erreurs.length === 0, erreurs.slice(0, 5).join("\n")); });
  } finally {
    await navigateur.close();
    arreter();
  }
  mkdirSync(SORTIE, { recursive: true });
  for (const f of readdirSync(TAMPON)) cpSync(join(TAMPON, f), join(SORTIE, f));
  const ko = resultats.filter(([, ok]) => !ok).length;
  console.log(`\n${resultats.length - ko}/${resultats.length} étapes OK`);
  process.exit(ko ? 1 : 0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch((e) => { console.error(e); arreter(); process.exit(1); });
