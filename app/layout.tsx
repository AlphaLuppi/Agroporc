import Link from "next/link";
import type { Metadata } from "next";
import "./globals.css";
import { ClientScripts } from "./components/ClientScripts";
import { MyrtilleEasterEgg } from "./components/MyrtilleEasterEgg";
import { MacronEasterEgg } from "./components/MacronEasterEgg";
import { FondChatEasterEgg } from "./components/FondChatEasterEgg";
import { TigreCourant } from "./components/TigreCourant";
import { PubsLaterales } from "./components/PubsLaterales";
import { ParticulesSaison } from "./components/saisons/ParticulesSaison";
import { SelecteurSaison } from "./components/saisons/SelecteurSaison";
import { scriptSaison } from "@/lib/saisons/calendrier";
import { AccessoiresSaison, cssSaisons, SymbolesSaison } from "@/lib/saisons/accessoires-svg";

/** Accessoire de saison sur le smiley du logo : posé sur le haut du crâne, un peu penché. */
const PLACE_ACCESSOIRE_LOGO = { x: "50%", y: "13%", largeur: "84%", rotation: "-12deg" };

export const metadata: Metadata = {
  title: "Agroporc",
  description: "Les plats du jour évalués chaque matin",
  icons: {
    icon: "/favicon.png",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" data-theme="normal" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Karla:wght@300;400;500;600;700&family=Playfair+Display:wght@400;600;700&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var d=document.documentElement,t=localStorage.getItem('pdj-theme')||'normal';d.setAttribute('data-theme',t);addEventListener('load',function(){setTimeout(function(){d.setAttribute('data-pdj-pret','')},120)})})()`,
          }}
        />
        {/* Saison festive (lib/saisons/) : posée avant le premier rendu, d'après la date du visiteur. */}
        <script dangerouslySetInnerHTML={{ __html: scriptSaison() }} />
        <style dangerouslySetInnerHTML={{ __html: cssSaisons() }} />
      </head>
      <body>
        <nav className="sticky top-0 z-50 border-b border-[var(--border)] backdrop-blur-xl" style={{ background: "var(--nav-bg)" }}>
          <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-4 px-4 sm:px-8">
            <div className="nav-left flex items-center gap-4 sm:gap-6 lg:gap-10 min-w-0">
              <Link href="/" className="pdj-logo flex items-center gap-2 text-lg sm:text-xl font-bold text-[var(--accent)] no-underline tracking-wide shrink-0" style={{ fontFamily: "var(--font-heading)" }}>
                <span className="pdj-logo-tete relative inline-block shrink-0">
                  <img src="/logo.jpg" alt="Logo Agroporc" className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover" />
                  <AccessoiresSaison place={PLACE_ACCESSOIRE_LOGO} />
                </span>
                <span>Agroporc</span>
              </Link>
              <div className="nav-links hidden xl:flex items-center gap-1.5" data-nav-links>
                <Link href="/" className="whitespace-nowrap text-[var(--text-secondary)] no-underline text-sm font-medium px-1.5 lg:px-3 py-2 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                  Aujourd&apos;hui
                </Link>
                <Link href="/aide-moi-a-choisir" className="whitespace-nowrap text-[var(--text-secondary)] no-underline text-sm font-medium px-1.5 lg:px-3 py-2 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                  Aide-moi à choisir
                </Link>
                <Link href="/recettes" className="whitespace-nowrap text-[var(--text-secondary)] no-underline text-sm font-medium px-1.5 lg:px-3 py-2 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                  Recettes
                </Link>
                <Link href="/dilemme" className="whitespace-nowrap text-[var(--text-secondary)] no-underline text-sm font-medium px-1.5 lg:px-3 py-2 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                  Dilemme
                </Link>
                <div className="nav-menu" data-menu-groupe>
                  <button
                    id="nav-plus-btn"
                    type="button"
                    className="nav-plus-btn inline-flex items-center gap-1 min-h-10 whitespace-nowrap text-[var(--text-secondary)] text-sm font-medium px-1.5 lg:px-3 py-2 rounded-lg border-none bg-transparent cursor-pointer transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]"
                    aria-expanded="false"
                    aria-controls="nav-plus-menu"
                    data-menu-btn
                  >
                    Plus
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                  <div id="nav-plus-menu" className="nav-menu-panel hidden" style={{ left: 0 }}>
                    <Link href="/idees" className="flex items-center min-h-10 whitespace-nowrap text-[var(--text-secondary)] no-underline text-sm font-medium px-3 py-2 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                      Idées
                    </Link>
                    <Link href="/ia" className="flex items-center min-h-10 whitespace-nowrap text-[var(--text-secondary)] no-underline text-sm font-medium px-3 py-2 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                      IA
                    </Link>
                    <Link href="/admin/photos" className="flex items-center min-h-10 whitespace-nowrap text-[var(--text-secondary)] no-underline text-sm font-medium px-3 py-2 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                      Photos
                    </Link>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
            <div className="nav-menu hidden xl:block" data-menu-groupe>
              <button
                id="theme-menu-btn"
                type="button"
                className="nav-icone-btn"
                aria-label="Apparence"
                title="Apparence"
                aria-expanded="false"
                aria-controls="theme-menu"
                data-menu-btn
              >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="nav-theme-ico nav-theme-ico-normal pdj-soleil-theme w-4 h-4">
                    <circle cx="12" cy="12" r="5" />
                    <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
                  </svg>
                  {/* Saison festive : son symbole remplace le soleil (thème normal seulement). */}
                  <SymbolesSaison className="nav-theme-ico w-4 h-4" />
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="nav-theme-ico nav-theme-ico-tigre w-4 h-4">
                    <path d="M3 7c3-3 7-4 9-2s1 6-2 9" />
                    <path d="M21 7c-3-3-7-4-9-2s-1 6 2 9" />
                    <circle cx="12" cy="16" r="5" />
                    <path d="M12 11v2" />
                    <circle cx="10" cy="15" r="0.5" fill="currentColor" />
                    <circle cx="14" cy="15" r="0.5" fill="currentColor" />
                  </svg>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="nav-theme-ico nav-theme-ico-terrasse w-4 h-4">
                    <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                    <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                    <line x1="6" y1="2" x2="6" y2="4" />
                    <line x1="10" y1="2" x2="10" y2="4" />
                    <line x1="14" y1="2" x2="14" y2="4" />
                  </svg>
              </button>
              <div id="theme-menu" className="nav-menu-panel hidden" role="group" aria-label="Apparence" style={{ right: 0 }}>
                  <button
                    type="button"
                    className="theme-btn flex w-full items-center justify-start gap-2.5 px-3 py-2 border-none rounded-lg bg-transparent text-[var(--text-muted)] text-sm font-medium cursor-pointer transition-all min-h-10"
                    data-theme="normal"
                    aria-label="Thème normal"
                    aria-pressed="false"
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
                      <circle cx="12" cy="12" r="5" />
                      <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
                    </svg>
                    <span>Normal</span>
                  </button>
                  <button
                    type="button"
                    className="theme-btn flex w-full items-center justify-start gap-2.5 px-3 py-2 border-none rounded-lg bg-transparent text-[var(--text-muted)] text-sm font-medium cursor-pointer transition-all min-h-10"
                    data-theme="tigre"
                    aria-label="Thème tigre"
                    aria-pressed="false"
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
                      <path d="M3 7c3-3 7-4 9-2s1 6-2 9" />
                      <path d="M21 7c-3-3-7-4-9-2s-1 6 2 9" />
                      <circle cx="12" cy="16" r="5" />
                      <path d="M12 11v2" />
                      <circle cx="10" cy="15" r="0.5" fill="currentColor" />
                      <circle cx="14" cy="15" r="0.5" fill="currentColor" />
                    </svg>
                    <span>Tigre</span>
                  </button>
                  <button
                    type="button"
                    className="theme-btn flex w-full items-center justify-start gap-2.5 px-3 py-2 border-none rounded-lg bg-transparent text-[var(--text-muted)] text-sm font-medium cursor-pointer transition-all min-h-10"
                    data-theme="terrasse"
                    aria-label="Thème terrasse"
                    aria-pressed="false"
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
                      <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                      <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                      <line x1="6" y1="2" x2="6" y2="4" />
                      <line x1="10" y1="2" x2="10" y2="4" />
                      <line x1="14" y1="2" x2="14" y2="4" />
                    </svg>
                    <span>Terrasse</span>
                  </button>
              </div>
            </div>
              {/* Icône panier */}
              <button
                id="cart-btn"
                aria-label="Panier"
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "2.5rem",
                  height: "2.5rem",
                  borderRadius: "var(--radius)",
                  border: "1px solid var(--border-control)",
                  background: "var(--surface)",
                  color: "var(--text-secondary)",
                  cursor: "pointer",
                  transition: "border-color 0.15s, color 0.15s",
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: "1rem", height: "1rem" }}>
                  <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>
                <span
                  id="cart-badge"
                  style={{
                    display: "none",
                    position: "absolute",
                    top: "-6px",
                    right: "-6px",
                    minWidth: "1.1rem",
                    height: "1.1rem",
                    borderRadius: "999px",
                    background: "var(--accent)",
                    color: "var(--accent-text)",
                    fontSize: "0.65rem",
                    fontWeight: 700,
                    lineHeight: "1.1rem",
                    textAlign: "center",
                    padding: "0 3px",
                  }}
                >0</span>
              </button>
            {/* Bouton burger — mobile uniquement */}
            <button
              id="mobile-menu-btn"
              type="button"
              aria-label="Menu"
              aria-expanded="false"
              aria-controls="mobile-menu"
              className="xl:hidden flex items-center justify-center w-10 h-10 rounded-[var(--radius)] border border-[var(--border-control)] bg-[var(--surface)] text-[var(--text-secondary)] cursor-pointer transition-colors"
            >
              <svg id="burger-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
              <svg id="burger-close-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 hidden">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
            </div>
          </div>

          {/* Panneau menu mobile */}
          <div
            id="mobile-menu"
            className="xl:hidden hidden border-t border-[var(--border)] px-3 py-3"
            style={{ background: "var(--nav-bg)" }}
          >
            <div className="flex flex-col gap-1 mb-3" data-nav-links>
              <Link href="/" className="text-[var(--text-secondary)] no-underline text-sm font-medium px-3 py-2.5 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                Aujourd&apos;hui
              </Link>
              <Link href="/aide-moi-a-choisir" className="text-[var(--text-secondary)] no-underline text-sm font-medium px-3 py-2.5 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                Aide-moi à choisir
              </Link>
              <Link href="/recettes" className="text-[var(--text-secondary)] no-underline text-sm font-medium px-3 py-2.5 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                Recettes
              </Link>
              <Link href="/dilemme" className="text-[var(--text-secondary)] no-underline text-sm font-medium px-3 py-2.5 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                Dilemme
              </Link>
              <Link href="/idees" className="text-[var(--text-secondary)] no-underline text-sm font-medium px-3 py-2.5 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                Idées
              </Link>
              <Link href="/ia" className="text-[var(--text-secondary)] no-underline text-sm font-medium px-3 py-2.5 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                IA
              </Link>
              <Link href="/admin/photos" className="text-[var(--text-secondary)] no-underline text-sm font-medium px-3 py-2.5 rounded-lg transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]">
                Photos
              </Link>
            </div>
            <div className="theme-selector flex items-center justify-between gap-1 bg-[var(--surface)] border border-[var(--border)] rounded-full p-[3px]">
              <button
                className="theme-btn flex flex-1 items-center justify-center gap-1.5 px-3 py-1.5 border-none rounded-full bg-transparent text-[var(--text-muted)] text-xs font-semibold cursor-pointer transition-all min-h-10"
                data-theme="normal"
                aria-label="Thème normal"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3.5 h-3.5">
                  <circle cx="12" cy="12" r="5" />
                  <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
                </svg>
                <span>Normal</span>
              </button>
              <button
                className="theme-btn flex flex-1 items-center justify-center gap-1.5 px-3 py-1.5 border-none rounded-full bg-transparent text-[var(--text-muted)] text-xs font-semibold cursor-pointer transition-all min-h-10"
                data-theme="tigre"
                aria-label="Thème tigre"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="w-3.5 h-3.5">
                  <path d="M3 7c3-3 7-4 9-2s1 6-2 9" />
                  <path d="M21 7c-3-3-7-4-9-2s-1 6 2 9" />
                  <circle cx="12" cy="16" r="5" />
                  <path d="M12 11v2" />
                  <circle cx="10" cy="15" r="0.5" fill="currentColor" />
                  <circle cx="14" cy="15" r="0.5" fill="currentColor" />
                </svg>
                <span>Tigre</span>
              </button>
              <button
                className="theme-btn flex flex-1 items-center justify-center gap-1.5 px-3 py-1.5 border-none rounded-full bg-transparent text-[var(--text-muted)] text-xs font-semibold cursor-pointer transition-all min-h-10"
                data-theme="terrasse"
                aria-label="Thème terrasse"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                  <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                  <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                  <line x1="6" y1="2" x2="6" y2="4" />
                  <line x1="10" y1="2" x2="10" y2="4" />
                  <line x1="14" y1="2" x2="14" y2="4" />
                </svg>
                <span>Terrasse</span>
              </button>
            </div>
          </div>
        </nav>

        {/* Overlay panier */}
        <div
          id="cart-overlay"
          style={{
            display: "none",
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.45)",
            zIndex: 100,
          }}
        />

        {/* Drawer panier */}
        <aside
          id="cart-drawer"
          inert
          style={{
            position: "fixed",
            top: 0,
            right: 0,
            bottom: 0,
            width: "100%",
            maxWidth: "420px",
            background: "var(--surface)",
            borderLeft: "1px solid var(--border)",
            zIndex: 101,
            display: "flex",
            flexDirection: "column",
            transform: "translateX(100%)",
            transition: "transform 0.25s cubic-bezier(.4,0,.2,1)",
          }}
        >
          {/* Header drawer */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "1rem 1.25rem", borderBottom: "1px solid var(--border)" }}>
            <span style={{ fontFamily: "var(--font-heading)", fontWeight: 700, fontSize: "1rem", color: "var(--text)" }}>
              Mon panier
            </span>
            <button
              id="cart-close"
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", width: "2.5rem", height: "2.5rem", marginRight: "-0.6rem", display: "flex", alignItems: "center", justifyContent: "center" }}
              aria-label="Fermer"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: "1.1rem", height: "1.1rem" }}>
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {/* Corps du panier */}
          <div id="cart-body" style={{ flex: 1, overflowY: "auto", padding: "1rem 1.25rem" }} />

          {/* Footer : total + actions */}
          <div id="cart-footer" style={{ padding: "1rem 1.25rem", borderTop: "1px solid var(--border)" }} />
        </aside>

        {/* Modal login admin */}
        <div
          id="login-modal"
          style={{
            display: "none",
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            zIndex: 200,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            padding: "1.75rem",
            width: "100%",
            maxWidth: "340px",
            margin: "0 1rem",
          }}>
            <h3 style={{ fontFamily: "var(--font-heading)", fontWeight: 700, marginBottom: "1rem", fontSize: "1rem" }}>
              Connexion admin requise
            </h3>
            <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "1rem" }}>
              Seuls les admins peuvent passer commande.
            </p>
            <input
              id="login-password"
              type="password"
              placeholder="Mot de passe"
              aria-label="Mot de passe"
              style={{
                width: "100%",
                padding: "0.5rem 0.75rem",
                background: "var(--surface-hover)",
                border: "1px solid var(--border-control)",
                borderRadius: "var(--radius)",
                color: "var(--text)",
                fontSize: "0.875rem",
                marginBottom: "0.75rem",
                boxSizing: "border-box",
              }}
            />
            <p id="login-error" style={{ color: "var(--bad)", fontSize: "0.75rem", marginBottom: "0.75rem", display: "none" }}>Mot de passe incorrect</p>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                id="login-cancel"
                style={{
                  flex: 1,
                  minHeight: "2.5rem",
                  padding: "0.5rem",
                  background: "var(--surface-hover)",
                  border: "1px solid var(--border-control)",
                  borderRadius: "var(--radius)",
                  cursor: "pointer",
                  color: "var(--text-secondary)",
                  fontSize: "0.875rem",
                }}
              >
                Annuler
              </button>
              <button
                id="login-submit"
                style={{
                  flex: 1,
                  minHeight: "2.5rem",
                  padding: "0.5rem",
                  background: "var(--accent)",
                  border: "none",
                  borderRadius: "var(--radius)",
                  cursor: "pointer",
                  color: "var(--accent-text)",
                  fontWeight: 600,
                  fontSize: "0.875rem",
                }}
              >
                Se connecter
              </button>
            </div>
          </div>
        </div>

        {/* Modal résultat commande */}
        <div
          id="order-result-modal"
          style={{
            display: "none",
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            zIndex: 200,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            padding: "1.75rem",
            width: "100%",
            maxWidth: "380px",
            margin: "0 1rem",
          }}>
            <div id="order-result-content" />
            <button
              id="order-result-close"
              style={{
                marginTop: "1rem",
                width: "100%",
                padding: "0.5rem",
                background: "var(--surface-hover)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius)",
                cursor: "pointer",
                color: "var(--text-secondary)",
                fontSize: "0.875rem",
              }}
            >
              Fermer
            </button>
          </div>
        </div>
        <div className="pdj-page relative z-[2] mx-auto max-w-[860px] px-3 py-5 sm:px-6 sm:py-10">{children}</div>
        <div className="pdj-page-pied relative z-[1] text-center text-[var(--text-muted)] text-xs py-8 px-4 border-t border-[var(--border)] mt-8 flex flex-col items-center gap-3">
          <div>Agroporc &mdash; Mis à jour automatiquement chaque matin</div>
          <a
            href="https://github.com/ThomasSatory/Agroporc"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] no-underline text-xs font-medium transition-colors hover:text-[var(--text)] hover:bg-[var(--surface-hover)]"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
              <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.11-.75.41-1.26.74-1.55-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.25 5.69.42.36.79 1.08.79 2.18 0 1.57-.01 2.84-.01 3.23 0 .31.21.68.8.56C20.22 21.38 23.5 17.07 23.5 12 23.5 5.73 18.27.5 12 .5Z" />
            </svg>
            <span>Le projet est open source &mdash; viens contribuer sur GitHub&nbsp;!</span>
          </a>
        </div>
        {/* après le pied de page (même z-index) : les pubs passent au-dessus de lui, sous le contenu */}
        <PubsLaterales />
        <ClientScripts />
        <MyrtilleEasterEgg />
        <MacronEasterEgg />
        <FondChatEasterEgg />
        <TigreCourant />
        <ParticulesSaison />
        {process.env.NODE_ENV !== "production" && <SelecteurSaison />}
      </body>
    </html>
  );
}
