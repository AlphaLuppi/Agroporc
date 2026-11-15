"use client";
/**
 * Atelier d'animation des coups de La Baston du Midi (développement) : un perso et un coup, frame par frame, hitboxes affichées,
 * modèle plein à gauche et figure filaire à droite, famille et retouche du coup. Crochet `window.__bastonAtelier` pour les captures
 * (`scripts/baston/captures_coups.mjs`). three et le rendu sont chargés à la demande.
 */
import { useEffect, useRef, useState } from "react";
import type { IdPerso } from "@/lib/baston/persos/types";
import { ID_PERSOS } from "@/lib/baston/persos/types";

type Atelier = typeof import("@/lib/baston/atelier");
type Rendu = import("@/lib/baston/rendu").RenduBaston;

interface CrochetAtelier {
  charger(perso: IdPerso, coup: string, opts?: { air?: boolean; charge?: number }): void;
  frame(n: number): void;
  etat(): { perso: IdPerso; coup: string; frame: number; total: number; debut: number; fin: number; famille: string | null; retouche: boolean };
  coups(perso: IdPerso): string[];
  framesCles(): number[];
  planche(frames?: number[]): Promise<string>;
}
declare global { interface Window { __bastonAtelier?: CrochetAtelier } }

const VITESSES = [1, 0.25, 0.1];

export default function AtelierBaston() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pret, setPret] = useState(false);
  const [perso, setPerso] = useState<IdPerso>("elsa");
  const [coup, setCoup] = useState("jab1");
  const [frame, setFrame] = useState(0);
  const [air, setAir] = useState<boolean | null>(null);
  const [hitboxes, setHitboxes] = useState(true);
  const [lecture, setLecture] = useState(false);
  const [vitesse, setVitesse] = useState(0.25);
  const mods = useRef<{ atelier: Atelier; rendu: typeof import("@/lib/baston/rendu"); camera: typeof import("@/lib/baston/camera"); stages: typeof import("@/lib/baston/stages") } | null>(null);
  const scene = useRef<{ rendu: Rendu; perso: IdPerso } | null>(null);
  const etat = useRef({ perso: "elsa" as IdPerso, coup: "jab1", frame: 0, air: null as boolean | null, hitboxes: true, charge: 0 });

  // dessine l'état courant (monde reconstruit à chaque frame : quelques dizaines de poses, négligeable)
  const dessiner = () => {
    const m = mods.current, c = canvasRef.current;
    if (!m || !c) return;
    const s = etat.current;
    if (!scene.current || scene.current.perso !== s.perso) {
      scene.current?.rendu.dispose();
      const { monde } = m.atelier.etatAtelier(s.perso, s.coup, 0);
      scene.current = { rendu: m.rendu.creerRendu(c, monde, false, { filaire: [1], conserver: true, sansHurtboxes: true, opaciteHitbox: 0.2 }), perso: s.perso };
      scene.current.rendu.redimensionner(c.clientWidth || 960, c.clientHeight || 600);
    }
    const { monde, poses } = m.atelier.etatAtelier(s.perso, s.coup, s.frame, { air: s.air ?? undefined, charge: s.charge });
    // cadre fixe et serré sur les deux persos (la caméra du jeu ne descend pas si près)
    const cadre = { x: 6, y: monde.persos[0].y + 7, distance: 76 };
    scene.current.rendu.rendre(monde, poses, poses, 1, cadre, s.hitboxes);
  };

  useEffect(() => {
    let vivant = true;
    Promise.all([import("@/lib/baston/atelier"), import("@/lib/baston/rendu"), import("@/lib/baston/camera"), import("@/lib/baston/stages")]).then(([atelier, rendu, camera, stages]) => {
      if (!vivant) return;
      mods.current = { atelier, rendu, camera, stages };
      setPret(true);
    });
    return () => { vivant = false; scene.current?.rendu.dispose(); scene.current = null; };
  }, []);

  // boucle d'affichage (les modèles arrivent en différé)
  useEffect(() => {
    if (!pret) return;
    let raf = 0, t0 = performance.now(), acc = 0;
    const image = (t: number) => {
      raf = requestAnimationFrame(image);
      const s = etat.current;
      if (lecture && mods.current) {
        acc += ((t - t0) / 1000) * 60 * vitesse;
        const total = mods.current.atelier.infoAtelier(s.perso, s.coup).total;
        while (acc >= 1) { acc -= 1; s.frame = s.frame >= total ? 0 : s.frame + 1; }
        setFrame(s.frame);
      }
      t0 = t;
      dessiner();
    };
    raf = requestAnimationFrame(image);
    return () => cancelAnimationFrame(raf);
  }, [pret, lecture, vitesse]);

  useEffect(() => { Object.assign(etat.current, { perso, coup, frame, air, hitboxes }); }, [perso, coup, frame, air, hitboxes]);

  useEffect(() => {
    if (!pret) return;
    const m = mods.current!;
    const crochet: CrochetAtelier = {
      charger(p, c, o = {}) {
        Object.assign(etat.current, { perso: p, coup: c, frame: 0, air: o.air ?? null, charge: o.charge ?? 0 });
        setPerso(p); setCoup(c); setFrame(0); setAir(o.air ?? null);
        dessiner();
      },
      frame(n) { etat.current.frame = n; setFrame(n); dessiner(); },
      etat() { const s = etat.current; return { perso: s.perso, coup: s.coup, frame: s.frame, ...m.atelier.infoAtelier(s.perso, s.coup) }; },
      coups: (p) => m.atelier.coupsDe(p),
      framesCles() { const s = etat.current; return m.atelier.framesClesDe(s.perso, s.coup); },
      async planche(frames) {
        const s = etat.current, c = canvasRef.current!;
        const l = frames ?? crochet.framesCles();
        const w = 480, h = 300, cols = 2, rows = Math.ceil(l.length / cols);
        const out = document.createElement("canvas");
        out.width = w * cols; out.height = h * rows;
        const g = out.getContext("2d")!;
        g.fillStyle = "#0b0f14"; g.fillRect(0, 0, out.width, out.height);
        const info = m.atelier.infoAtelier(s.perso, s.coup);
        l.forEach((f, i) => {
          s.frame = f; dessiner();
          const x = (i % cols) * w, y = Math.floor(i / cols) * h;
          g.drawImage(c, x, y, w, h);
          g.fillStyle = f >= info.debut && f <= info.fin && info.debut !== info.fin ? "#ff6b6b" : "#e8eef2";
          g.font = "bold 18px sans-serif";
          g.fillText(`${s.perso} ${s.coup}  f${f}/${info.total}  ${info.famille ?? "repli"}${info.retouche ? " +retouche" : ""}`, x + 10, y + 26);
          g.strokeStyle = "#334"; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        });
        setFrame(s.frame);
        return out.toDataURL("image/webp", 0.82);
      },
    };
    window.__bastonAtelier = crochet;
    return () => { delete window.__bastonAtelier; };
  }, [pret]);

  const at = mods.current?.atelier;
  const info = at ? at.infoAtelier(perso, coup) : null;
  const coups = at ? at.coupsDe(perso) : [];
  const champ = { background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border-control)", borderRadius: 6, padding: "6px 8px", minHeight: 40 } as const;

  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: 16, color: "var(--text)" }}>
      <h1 style={{ fontSize: 22, marginBottom: 12 }}>Atelier d&apos;animation (Baston du Midi)</h1>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 12 }}>
        <label>Perso{" "}
          <select style={champ} value={perso} onChange={(e) => { const p = e.target.value as IdPerso; setPerso(p); setCoup("jab1"); setFrame(0); }}>
            {ID_PERSOS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label>Coup{" "}
          <select style={champ} value={coup} onChange={(e) => { setCoup(e.target.value); setFrame(0); }}>
            {coups.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <button style={champ} onClick={() => setFrame((f) => Math.max(0, f - 1))} aria-label="Frame précédente">◀</button>
        <button style={champ} onClick={() => setFrame((f) => Math.min(info?.total ?? 0, f + 1))} aria-label="Frame suivante">▶</button>
        <button style={champ} onClick={() => setLecture((l) => !l)}>{lecture ? "Pause" : "Lecture"}</button>
        <label>Vitesse{" "}
          <select style={champ} value={vitesse} onChange={(e) => setVitesse(Number(e.target.value))}>
            {VITESSES.map((v) => <option key={v} value={v}>{v === 1 ? "1" : `1/${Math.round(1 / v)}`}</option>)}
          </select>
        </label>
        <label><input type="checkbox" checked={hitboxes} onChange={(e) => setHitboxes(e.target.checked)} /> Hitboxes</label>
        <label><input type="checkbox" checked={air ?? (at ? at.coupEnAir(coup) : false)} onChange={(e) => setAir(e.target.checked)} /> En l&apos;air</label>
      </div>
      <input type="range" min={0} max={info?.total ?? 0} value={frame} onChange={(e) => setFrame(Number(e.target.value))} style={{ width: "100%" }} aria-label="Frame" />
      <p style={{ margin: "8px 0" }}>
        Frame {frame} / {info?.total ?? "?"} · actives {info ? `${info.debut} à ${info.fin}` : "?"} · famille {info?.famille ?? "repli (ancienne animation)"}{info?.retouche ? " · retouchée" : ""}
      </p>
      <canvas ref={canvasRef} style={{ width: "100%", aspectRatio: "16 / 10", display: "block", border: "1px solid var(--border)" }} />
    </main>
  );
}
