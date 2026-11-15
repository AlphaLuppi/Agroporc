#!/usr/bin/env node
/**
 * La Baston du Midi : planches des coups (atelier d'animation `/dev/baston-atelier`). Une planche par coup, 4 à 6 frames clés, modèle
 * plein à gauche et figure filaire à droite, hitboxes en rouge. Un Chromium headless + `next dev` sur un port libre (ou E2E_URL).
 * Planches écrites dans un dossier temporaire puis copiées dans E2E_OUT (défaut : docs/medias/baston-coups/<perso>/<coup>.webp) :
 * un fichier créé dans le dépôt pendant le scénario recharge `next dev`.
 *
 * Usage : node scripts/baston/captures_coups.mjs [perso] [coup…]   (sans perso : tous ; sans coup : tous les coups du perso)
 */
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SORTIE = process.env.E2E_OUT ?? join(RACINE, "docs/medias/baston-coups");
const TAMPON = join(tmpdir(), `pdj-captures-coups-${process.pid}`);
const TOUS = ["kirk", "elsa", "mijote", "durif", "trefle", "macron"];
const [persoArg, ...coupsArg] = process.argv.slice(2);
const PERSOS = persoArg ? [persoArg] : TOUS;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const portLibre = () => new Promise((ok, ko) => { const s = createServer(); s.once("error", ko); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); }); });

let enfant = null;
const arreter = () => { if (enfant) { try { process.kill(-enfant.pid, "SIGTERM"); } catch { /* parti */ } } };

async function main() {
  mkdirSync(TAMPON, { recursive: true });
  let pw = null;
  for (const base of [process.env.PLAYWRIGHT_DIR, RACINE].filter(Boolean)) { try { pw = createRequire(join(base, "x.js"))("playwright"); break; } catch { /* suivant */ } }
  if (!pw) throw new Error("playwright introuvable (npm i --no-save playwright, ou PLAYWRIGHT_DIR)");
  let url = process.env.E2E_URL;
  if (!url) {
    const port = await portLibre();
    url = `http://localhost:${port}`;
    enfant = spawn(process.execPath, [join(RACINE, "node_modules/next/dist/bin/next"), "dev", "-p", String(port)], { cwd: RACINE, detached: true, stdio: "ignore", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
    for (let i = 0; i < 480; i++) { try { if ((await fetch(`${url}/api`)).status < 500) break; } catch { /* pas prêt */ } await dormir(500); }
  }
  const nav = await pw.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await (await nav.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
  const erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  let n = 0;
  try {
    // chauffe : la première compilation de la page peut la recharger
    for (let essai = 0; essai < 3; essai++) {
      await page.goto(`${url}/dev/baston-atelier`, { waitUntil: "domcontentloaded", timeout: 180_000 });
      try { await page.waitForFunction(() => !!window.__bastonAtelier, null, { timeout: 120_000 }); break; } catch { /* recharge */ }
    }
    for (const perso of PERSOS) {
      const coups = coupsArg.length ? coupsArg : await page.evaluate((p) => window.__bastonAtelier.coups(p), perso);
      mkdirSync(join(TAMPON, perso), { recursive: true });
      let premier = true;
      for (const coup of coups) {
        await page.evaluate(([p, c]) => window.__bastonAtelier.charger(p, c), [perso, coup]);
        // modèles 3D : chargés une fois par perso
        await dormir(premier ? 4000 : 150);
        premier = false;
        const url64 = await page.evaluate(() => window.__bastonAtelier.planche());
        writeFileSync(join(TAMPON, perso, `${coup}.webp`), Buffer.from(url64.split(",")[1], "base64"));
        n++;
      }
      console.log(`OK ${perso} (${coups.length} coups)`);
    }
  } finally { await nav.close(); arreter(); }
  mkdirSync(SORTIE, { recursive: true });
  cpSync(TAMPON, SORTIE, { recursive: true });
  console.log(`${n} planches dans ${SORTIE}`);
  if (erreurs.length) { console.log("Erreurs :", erreurs.slice(0, 5).join("\n")); process.exit(1); }
}
main().catch((e) => { console.error(e); arreter(); process.exit(1); });
