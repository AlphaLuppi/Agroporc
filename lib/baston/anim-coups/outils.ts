/** Outils partagés des animations de coups (PURS). */
import type { P2 } from "../anim";

export const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Frames de la détente d'un coup (le membre part de l'armement et arrive sur la hitbox). */
export const framesDetente = (debut: number): number => (debut <= 3 ? Math.max(1, debut - 1) : borne(Math.round(debut * 0.4), 2, 5));
export const P = (x: number, y: number): P2 => ({ x, y });
export const plus = (a: P2, b: P2): P2 => ({ x: a.x + b.x, y: a.y + b.y });
export const moins = (a: P2, b: P2): P2 => ({ x: a.x - b.x, y: a.y - b.y });
export const fois = (a: P2, k: number): P2 => ({ x: a.x * k, y: a.y * k });
export const mel = (a: P2, b: P2, k: number): P2 => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
export const tourner = (v: P2, a: number): P2 => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
export const angleDe = (v: P2) => Math.atan2(v.y, v.x);
