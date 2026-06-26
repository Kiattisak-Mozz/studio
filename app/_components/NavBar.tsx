"use client";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Jobs", match: (p: string) => p === "/" || p.startsWith("/jobs") },
  { href: "/guide", label: "คู่มือ", match: (p: string) => p.startsWith("/guide") },
  { href: "/manual", label: "Manual Render", match: (p: string) => p.startsWith("/manual") },
  { href: "/notes", label: "Notes", match: (p: string) => p.startsWith("/notes") },
];

export default function NavBar() {
  const pathname = usePathname() ?? "/";

  return (
    <header
      className="sticky top-0"
      style={{
        zIndex: "var(--z-sticky)" as React.CSSProperties["zIndex"],
        background: "color-mix(in oklch, var(--surface) 88%, transparent)",
        borderBottom: "1px solid var(--outline-subtle)",
        backdropFilter: "blur(10px)",
      }}
    >
      <div className="flex items-center h-12 px-4 sm:px-5 gap-3">
        {/* Brand mark — aperture-style ring nods to the cinematic register */}
        <a href="/" className="flex items-center gap-2.5 shrink-0 group" aria-label="Studio — หน้าแรก">
          <span
            className="grid place-items-center rounded-md transition-transform group-hover:scale-105"
            style={{ width: 22, height: 22, background: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 7h9l5 5-5 5H5z" fill="currentColor" />
            </svg>
          </span>
          <span className="font-semibold" style={{ color: "var(--ink)", fontSize: 14.5, letterSpacing: "-0.02em" }}>
            Studio
          </span>
        </a>

        <span style={{ width: 1, height: 16, background: "var(--outline-subtle)" }} />

        <nav className="flex items-center gap-0.5">
          {LINKS.map((link) => {
            const active = link.match(pathname);
            return (
              <a
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className="btn btn-sm btn-ghost"
                style={active ? { background: "var(--raised)", color: "var(--ink)" } : undefined}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        <a href="/jobs/new" className="btn btn-sm btn-primary ml-auto">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          New Job
        </a>
      </div>
    </header>
  );
}
