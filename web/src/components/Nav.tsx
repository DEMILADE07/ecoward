"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Leaf } from "lucide-react";

// short labels are used on phones so the bar never pushes the page sideways
const links = [
  { href: "/", label: "Overview", short: "" },
  { href: "/dashboard", label: "Dashboard", short: "Dashboard" },
  { href: "/forecast", label: "Try the AI", short: "Try AI" },
  { href: "/insights", label: "Board insights", short: "Insights" },
  { href: "/data", label: "Data & sources", short: "Data" },
];

export default function Nav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/75 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-display text-[17px] font-semibold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-mint/15 text-mint"><Leaf size={16} /></span>
          EcoWard
        </Link>
        <nav className="flex min-w-0 items-center gap-0.5 text-[13px] sm:gap-1 sm:text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href}
              className={`${l.short ? "" : "hidden sm:block"} whitespace-nowrap rounded-lg px-2 py-1.5 transition sm:px-3 ${path === l.href ? "bg-white/8 text-ink" : "text-muted hover:text-ink"}`}>
              <span className="sm:hidden">{l.short}</span><span className="hidden sm:inline">{l.label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
