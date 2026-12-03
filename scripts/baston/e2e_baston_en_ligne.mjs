#!/usr/bin/env node
/**
 * La Baston du Midi EN LIGNE : bout en bout. `serveur-fps` + `next dev` sur des ports libres (jamais 8787), deux Chromium headless (Alice,
 * Bob) : « myrtille » → panneau → En ligne → Alice crée, Bob rejoint par le code → choix de perso, 1 stock, Parking Sud → lancement →
 * Alice court vers Bob et le frappe (dégâts vus chez les deux) → Bob se jette dans le vide (KO, fin du match chez les deux) → revanche
 * unanime (nouveau décompte) → pastille réseau → Quitter. Captures dans E2E_OUT (défaut docs/medias/baston/), écrites dans un dossier
 * temporaire puis copiées à la fin (un fichier créé dans le dépôt pendant le scénario recharge `next dev`).
 *
 * Usage : node scripts/baston/e2e_baston_en_ligne.mjs   (Playwright : `npm i --no-save playwright`, ou PLAYWRIGHT_DIR)
 *         E2E_DEBUG=1 pour la trace, E2E_HEADED=1 pour voir les fenêtres.
 */
import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SORTIE = process.env.E2E_OUT ?? join(RACINE, "docs/medias/baston");
const TAMPON = join(tmpdir(), `pdj-e2e-baston-ligne-${process.pid}`);
const PAGE = "/arene-e2e-introuvable";

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
const trace = (...a) => { if (process.env.E2E_DEBUG) console.log(`    [${((Date.now() - T0) / 1000).toFixed(1)}s]`, ...a); };
function verifier(cond, msg) { if (!cond) throw new Error(msg); }
const portLibre = () => new Promise((ok, ko) => {
  const s = createServer(); s.once("error", ko);
  s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => (port === 8787 ? portLibre().then(ok, ko) : ok(port))); });
});
function chargerPlaywright() {
  for (const base of [process.env.PLAYWRIGHT_DIR, RACINE, process.cwd()].filter(Boolean)) {
    try { return createRequire(join(base, "x.js"))("playwright"); } catch { /* suivant */ }
  }
  throw new Error("Playwright introuvable : `npm i --no-save playwright` ou PLAYWRIGHT_DIR");
}
async function attendreHttp(url, ms) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) { try { const r = await fetch(url); if (r.status < 500) return; } catch { /* pas prêt */ } await dormir(400); }
  throw new Error(`injoignable (${url}) après ${ms / 1000} s`);
}
async function jusqua(fn, { ms = 15_000, pas = 150, quoi = "condition" } = {}) {
  const fin = Date.now() + ms;
  let d;
  while (Date.now() < fin) { try { d = await fn(); if (d) return d; } catch (e) { d = e; } await dormir(pas); }
  throw new Error(`délai dépassé (${ms} ms) : ${quoi}${d instanceof Error ? ` (${d.message})` : ""}`);
}

const enfants = [];
const erreurs = [];
const resultats = [];
let arret = false;
async function etape(nom, fn) {
  if (arret) { console.log(`SAUTÉ  ${nom}`); resultats.push([nom, false]); return null; }
  try { const r = await fn(); console.log(`OK     ${nom}`); resultats.push([nom, true]); return r; }
  catch (e) { console.log(`ÉCHEC  ${nom}\n         ${String(e.message).split("\n").join("\n         ")}`); resultats.push([nom, false]); arret = true; return null; }
}
function arreter() { for (const e of enfants) { try { process.kill(-e.pid, "SIGTERM"); } catch { /* déjà parti */ } } }
process.on("exit", arreter);

const etat = (page) => page.evaluate(() => window.__baston?.etat() ?? null);
const imposer = (page, port, e) => page.evaluate(([p, x]) => window.__baston.entrees(p, x), [port, e]);
const E = (o = {}) => ({ sx: 0, sy: 0, cx: 0, cy: 0, l: 0, r: 0, b: 0, ...o });
async function capture(page, nom) { await page.screenshot({ path: join(TAMPON, `${nom}.png`) }); trace("capture", nom); }

/** Vue Palantir, panneau de la Baston, mode En ligne, nom saisi ; rend le lobby en ligne. */
async function ouvrirEnLigne(page, url, nom) {
  const lobby = page.locator("aside[aria-label='La Baston du Midi en ligne']");
  const ouvert = () => lobby.isVisible().catch(() => false);
  for (let tour = 1; tour <= 6 && !(await ouvert()); tour++) {
    await page.goto(`${url}${PAGE}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await dormir(2500);
    await page.keyboard.type("myrtille", { delay: 60 });
    const bouton = page.getByRole("button", { name: /^La Baston du Midi/ }).first();
    if (!(await bouton.waitFor({ state: "visible", timeout: 60_000 }).then(() => true, () => false))) continue;
    await bouton.evaluate((e) => e.click()).catch(() => null);
    await dormir(1000);
    await page.getByRole("radio", { name: "En ligne" }).evaluate((e) => e.click()).catch(() => null);
    await dormir(1500);
  }
  verifier(await ouvert(), "le lobby en ligne ne s'ouvre pas");
  await jusqua(() => lobby.getByText("Connecté au serveur.").isVisible(), { ms: 30_000, quoi: "connexion au serveur" });
  await lobby.getByLabel("Ton nom").fill(nom);
  return lobby;
}

async function main() {
  mkdirSync(TAMPON, { recursive: true });
  const { chromium } = chargerPlaywright();

  // serveur-fps
  const build = spawnSync(process.execPath, ["scripts/build.mjs"], { cwd: join(RACINE, "serveur-fps"), encoding: "utf8" });
  verifier(build.status === 0, `build de serveur-fps : ${build.stderr}`);
  const portWs = await portLibre();
  const serveur = spawn(process.execPath, ["dist/index.js"], {
    cwd: join(RACINE, "serveur-fps"), detached: true, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(portWs), SCENE_JSON: join(RACINE, "public/agroparc/scene.json"), PDJ_FPS_POLICE: "off", PDJ_FPS_ZOMBIES_PATROUILLE: "off" },
  });
  enfants.push(serveur);
  await attendreHttp(`http://localhost:${portWs}/sante`, 30_000);

  // next dev pointé sur ce serveur
  const port = await portLibre();
  const url = `http://localhost:${port}`;
  const next = spawn(process.execPath, [join(RACINE, "node_modules/next/dist/bin/next"), "dev", "-p", String(port)], {
    cwd: RACINE, detached: true, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_FPS_WS_URL: `ws://localhost:${portWs}`, NEXT_PUBLIC_BASTON_WS_URL: `ws://localhost:${portWs}/baston` },
  });
  enfants.push(next);
  const journal = [];
  next.stdout.on("data", (b) => journal.push(b.toString()));
  next.stderr.on("data", (b) => journal.push(b.toString()));
  await attendreHttp(`${url}${PAGE}`, 240_000).catch((e) => { throw new Error(`${e.message}\n${journal.join("").slice(-1500)}`); });
  console.log(`Site ${url} · serveur ws://localhost:${portWs}/baston · captures ${SORTIE}\n`);

  const navigateur = await chromium.launch({
    headless: !process.env.E2E_HEADED,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
  });
  const pages = [];
  for (const nom of ["Alice", "Bob"]) {
    const ctx = await navigateur.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => erreurs.push(`${nom} pageerror: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource|404|WebSocket connection to/.test(m.text())) erreurs.push(`${nom} console: ${m.text()}`); });
    pages.push(page);
  }
  const [alice, bob] = pages;
  let code = "", portA = -1, portB = -1;

  try {
    await etape("1. Alice crée une partie", async () => {
      const lobby = await ouvrirEnLigne(alice, url, "Alice");
      await lobby.getByRole("button", { name: "Créer une partie" }).click();
      code = await jusqua(() => alice.locator("[data-baston-code]").getAttribute("data-baston-code"), { quoi: "code du salon" });
      verifier(/^[A-Z]{4}$/.test(code), `code ${code}`);
      trace("code", code);
    });
    await etape("2. Bob rejoint par le code, persos choisis", async () => {
      const lobby = await ouvrirEnLigne(bob, url, "Bob");
      await lobby.getByLabel("Code de la partie").fill(code);
      await lobby.getByRole("button", { name: "Rejoindre", exact: true }).click();
      await jusqua(async () => (await alice.locator("[data-baston-joueur]").count()) === 2, { quoi: "deux joueurs chez Alice" });
      await bob.locator("aside[aria-label='La Baston du Midi en ligne']").getByRole("radio", { name: /^Macron/ }).evaluate((e) => e.click());
      await jusqua(async () => (await alice.locator("[data-baston-joueur]").filter({ hasText: "Bob" }).filter({ hasText: /Macron/ }).count()) === 1, { quoi: "perso de Bob vu par Alice" });
      await capture(alice, "en-ligne-01-salon");
    });
    await etape("3. l'hôte règle (1 stock, Parking Sud) et lance", async () => {
      const lobby = alice.locator("aside[aria-label='La Baston du Midi en ligne']");
      await lobby.getByRole("radio", { name: "Parking Sud" }).evaluate((e) => e.click());
      await lobby.getByLabel("Stocks").fill("1");
      await jusqua(async () => (await bob.locator("aside[aria-label='La Baston du Midi en ligne']").getByLabel("Stocks").inputValue()) === "1", { quoi: "réglages vus par Bob" });
      await lobby.getByRole("button", { name: "Lancer la partie" }).click();
      for (const p of pages) await jusqua(() => p.evaluate(() => !!window.__baston && !!window.__bastonReseau), { ms: 60_000, quoi: "jeu en ligne monté" });
      const sa = await etat(alice), sb = await etat(bob);
      verifier(sa.persos.length === 2 && sb.persos.length === 2, "deux persos");
      const moiA = await alice.evaluate(() => window.__bastonReseau.stats());
      verifier(moiA.connexion === "ouverte", `connexion ${moiA.connexion}`);
      // ports : 0 pour le premier arrivé (Alice), 1 pour Bob
      portA = 0; portB = 1;
      verifier(sb.persos[1].perso === "macron", `perso de Bob ${sb.persos[1].perso}`);
    });
    await etape("4. décompte puis jeu chez les deux", async () => {
      for (const p of pages) await jusqua(async () => (await etat(p))?.phase === "jeu", { ms: 30_000, quoi: "phase jeu" });
    });
    await etape("5. Alice court vers Bob et le frappe (vu chez les deux)", async () => {
      await jusqua(async () => {
        const s = await etat(alice);
        const a = s.persos[portA], b = s.persos[portB];
        const dx = b.x - a.x;
        trace("A", a.action, a.x.toFixed(1), a.y.toFixed(1), "B", b.action, b.x.toFixed(1), b.pourcent, "frame", s.frame);
        // course de loin, marche (tournée vers Bob) de près : on ne le dépasse pas, et le jab part dans sa direction
        if (Math.abs(dx) > 40) await imposer(alice, portA, E({ sx: Math.sign(dx) * 80 }));
        else if (Math.abs(dx) > 11 || a.action === "course" || a.action === "dash") await imposer(alice, portA, E({ sx: Math.abs(dx) > 11 ? Math.sign(dx) * 30 : 0 }));
        else {
          await imposer(alice, portA, E({ b: 1 }));
          await dormir(60);
          await imposer(alice, portA, E());
        }
        const vuBob = await etat(bob);
        return vuBob.persos[portB].pourcent > 0 && s.persos[portB].pourcent > 0;
      }, { ms: 40_000, pas: 80, quoi: "dégâts sur Bob" });
      await imposer(alice, portA, E());
      await capture(alice, "en-ligne-02-coup");
    });
    await etape("6. Bob se jette dans le vide : KO, fin du match chez les deux", async () => {
      await jusqua(async () => {
        const s = await etat(bob);
        if (s.phase === "fin") return true;
        const b = s.persos[portB];
        const sens = b.x >= 0 ? 1 : -1;
        await imposer(bob, portB, E({ sx: sens * 80, sy: Math.abs(b.x) > 85 ? -80 : 0 }));
        return false;
      }, { ms: 40_000, pas: 100, quoi: "fin du match" });
      await imposer(bob, portB, E());
      for (const p of pages) await jusqua(() => p.getByRole("dialog", { name: "Fin du match" }).isVisible(), { ms: 20_000, quoi: "écran de fin" });
      verifier(await alice.getByRole("dialog", { name: "Fin du match" }).getByText("Alice").isVisible(), "Alice gagnante");
      await capture(alice, "en-ligne-03-fin");
    });
    await etape("7. revanche unanime : nouveau décompte", async () => {
      for (const p of pages) await p.getByRole("button", { name: "Revanche" }).click();
      for (const p of pages) await jusqua(async () => (await etat(p))?.phase === "decompte", { ms: 30_000, quoi: "nouveau match" });
    });
    await etape("8. pastille réseau", async () => {
      const ping = await jusqua(() => alice.locator("[data-baston-reseau]").getAttribute("data-ping").then((v) => (v !== null && Number(v) >= 0 ? v : null)), { quoi: "data-ping" });
      verifier(Number(ping) < 1000, `ping ${ping}`);
      verifier((await alice.locator("[data-baston-reseau]").getAttribute("data-etat")) === "ouverte", "état ouvert");
    });
    await etape("9. Quitter ramène au panneau", async () => {
      await alice.keyboard.down("Escape"); await dormir(200); await alice.keyboard.up("Escape");
      await jusqua(() => alice.getByRole("dialog", { name: "Pause" }).isVisible(), { quoi: "menu pause en ligne" });
      await alice.getByRole("dialog", { name: "Pause" }).getByRole("button", { name: "Quitter" }).click();
      await jusqua(() => alice.evaluate(() => !window.__baston), { quoi: "jeu démonté" });
    });
    await etape("10. aucune erreur dans la console", async () => { verifier(erreurs.length === 0, erreurs.slice(0, 5).join("\n")); });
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

main().catch((e) => { console.error(e); arreter(); process.exit(1); });
