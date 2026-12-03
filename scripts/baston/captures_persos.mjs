#!/usr/bin/env node
/**
 * La Baston du Midi : captures des six persos en jeu (garde, jab, tourné à gauche, saut), chacun contre son double d'une autre couleur.
 * Un Chromium headless + `next dev` sur un port libre. Captures écrites dans un dossier temporaire puis copiées dans
 * E2E_OUT (défaut : docs/medias/baston-persos/) : un fichier créé dans le dépôt pendant le scénario recharge `next dev`.
 *
 * Usage : node scripts/baston/captures_persos.mjs [kirk elsa …]   (E2E_URL=http://localhost:3000 pour un site déjà lancé)
 */
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { lancerEntrainement } from "./e2e_baston.mjs";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SORTIE = process.env.E2E_OUT ?? join(RACINE, "docs/medias/baston-persos");
const TAMPON = join(tmpdir(), `pdj-captures-baston-${process.pid}`);
const NOMS = { kirk: "Charlie Kirk", elsa: "Elsa", mijote: "Le chef de La Mijote", durif: "Sylvain Durif", trefle: "Le chef du Bistrot Trèfle", macron: "Macron" };
const PERSOS = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(NOMS);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const portLibre = () => new Promise((ok, ko) => { const s = createServer(); s.once("error", ko); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const E = (o = {}) => ({ sx: 0, sy: 0, cx: 0, cy: 0, l: 0, r: 0, b: 0, ...o });

let enfant = null;
const arreter = () => { if (enfant) { try { process.kill(-enfant.pid, "SIGTERM"); } catch { /* parti */ } } };

async function main() {
  mkdirSync(TAMPON, { recursive: true });
  let pw = null;
  for (const base of [process.env.PLAYWRIGHT_DIR, RACINE].filter(Boolean)) { try { pw = createRequire(join(base, "x.js"))("playwright"); break; } catch { /* suivant */ } }
  let url = process.env.E2E_URL;
  if (!url) {
    const port = await portLibre();
    url = `http://localhost:${port}`;
    enfant = spawn(process.execPath, [join(RACINE, "node_modules/next/dist/bin/next"), "dev", "-p", String(port)], { cwd: RACINE, detached: true, stdio: "ignore", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
    for (let i = 0; i < 480; i++) { try { if ((await fetch(`${url}/api`)).status < 500) break; } catch { /* pas prêt */ } await dormir(500); }
  }
  const nav = await pw.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await (await nav.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  try {
    for (const id of PERSOS) {
      // le perso contre son double (couleur du port 1)
      await page.goto(`${url}/api`, { waitUntil: "domcontentloaded", timeout: 120_000 });
      await page.evaluate((id) => localStorage.setItem("pdj-baston-config", JSON.stringify({ perso: id, adversaires: [id], stage: "parking" })), id);
      await page.evaluate(() => window.__baston?.quitter?.());
      await lancerEntrainement(page, url, NOMS[id]);
      const av = (n) => page.evaluate((n) => window.__baston.avancer(n), n);
      const ent = (e) => page.evaluate((e) => window.__baston.entrees(0, e), e);
      await av(185);
      // modèles chargés : quelques images réelles
      await page.evaluate(() => window.__baston.geler(false)); await dormir(2500); await page.evaluate(() => window.__baston.geler(true));
      await av(2); await dormir(400);
      await page.screenshot({ path: join(TAMPON, `${id}-1-garde.png`) });
      await ent(E({ b: 1 })); await av(4); await ent(E()); await dormir(400);
      await page.screenshot({ path: join(TAMPON, `${id}-2-jab.png`) });
      await av(30); await ent(E({ sx: -80 })); await av(8); await ent(E()); await av(20); await dormir(400);
      await page.screenshot({ path: join(TAMPON, `${id}-3-gauche.png`) });
      await ent(E({ b: 4 })); await av(10); await ent(E()); await av(6); await dormir(400);
      await page.screenshot({ path: join(TAMPON, `${id}-4-saut.png`) });
      console.log(`OK ${id}`);
    }
  } finally { await nav.close(); arreter(); }
  mkdirSync(SORTIE, { recursive: true });
  for (const f of readdirSync(TAMPON)) cpSync(join(TAMPON, f), join(SORTIE, f));
  if (erreurs.length) { console.log("Erreurs :", erreurs.slice(0, 5).join("\n")); process.exit(1); }
}
main().catch((e) => { console.error(e); arreter(); process.exit(1); });
