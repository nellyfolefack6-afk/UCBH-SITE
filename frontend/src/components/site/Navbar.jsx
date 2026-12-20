import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, Heart, Phone } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "../ui/sheet";
import { useLang } from "../../lib/i18n";
import { NAV, CONTACT } from "../../content/site";

export function Logo({ light = false }) {
  return (
    <Link to="/" data-testid="nav-logo" className="flex items-center gap-3 group">
      <span className={`grid place-items-center w-11 h-11 rounded-full transition-transform duration-500 group-hover:rotate-[20deg] ${light ? "bg-white p-1" : ""}`}>
        <img src="/brand/ucbh-symbol.png" alt="Logo UCBH" className="w-full h-full object-contain" />
      </span>
      <span className="leading-tight">
        <span className={`block font-extrabold tracking-tight ${light ? "text-white" : "text-[#1B2A4A]"}`}>UCBH</span>
        <span className={`block text-[11px] font-medium ${light ? "text-white/60" : "text-slate-500"}`}>London · Ontario</span>
      </span>
    </Link>
  );
}

export function LangToggle({ className = "" }) {
  const { lang, setLang } = useLang();
  return (
    <div className={`inline-flex p-1 rounded-full bg-slate-100 border border-slate-200 ${className}`} role="group" aria-label="Langue / Language">
      {["fr", "en"].map((l) => (
        <button
          key={l}
          data-testid={`lang-toggle-${l}`}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`px-3 py-1 text-xs font-bold rounded-full transition-colors duration-200 ${lang === l ? "bg-[#1B2A4A] text-white" : "text-slate-600 hover:text-[#1B2A4A]"}`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

const linkCls = ({ isActive }) =>
  `px-3 py-2 text-sm font-semibold rounded-full transition-colors duration-200 ${isActive ? "text-[#1B2A4A] bg-[#F3EEDF]" : "text-slate-600 hover:text-[#1B2A4A]"}`;

export function Navbar() {
  const { t, tr } = useLang();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 bg-[#FAF9F5]/90 backdrop-blur-xl border-b border-slate-200/70">
      <div className="container-x h-[72px] flex items-center justify-between gap-4">
        <Logo />
        <nav className="hidden lg:flex items-center gap-1" aria-label="Navigation principale">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={linkCls} data-testid={`nav-link-${n.to.slice(1)}`}>{t(n.label)}</NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LangToggle />
          <Link to="/don" data-testid="nav-donate-btn" className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#E5A93C] text-[#1B2A4A] text-sm font-bold hover:bg-[#d99a2b] transition-colors duration-200">
            <Heart className="w-4 h-4" /> {tr("Faire un don", "Donate")}
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button data-testid="nav-mobile-menu-btn" className="lg:hidden p-2 rounded-full hover:bg-slate-100" aria-label="Menu"><Menu className="w-6 h-6 text-[#1B2A4A]" /></button>
            </SheetTrigger>
            <SheetContent side="right" className="bg-[#FAF9F5] w-[86vw] max-w-sm">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <div className="mt-8 flex flex-col gap-1">
                {[{ to: "/", label: { fr: "Accueil", en: "Home" } }, ...NAV, { to: "/partenaires", label: { fr: "Partenaires", en: "Partners" } }, { to: "/faq", label: { fr: "FAQ", en: "FAQ" } }, { to: "/emplois", label: { fr: "Emplois", en: "Careers" } }].map((n) => (
                  <NavLink key={n.to} to={n.to} end onClick={() => setOpen(false)} data-testid={`mobile-nav-${n.to.slice(1) || "home"}`} className="px-3 py-3 text-lg font-semibold text-[#1B2A4A] rounded-xl hover:bg-white">{t(n.label)}</NavLink>
                ))}
                <Link to="/don" onClick={() => setOpen(false)} data-testid="mobile-nav-donate" className="mt-4 inline-flex justify-center items-center gap-2 px-4 py-3 rounded-full bg-[#E5A93C] text-[#1B2A4A] font-bold"><Heart className="w-4 h-4" /> {tr("Faire un don", "Donate")}</Link>
                <a href={`tel:${CONTACT.tel}`} className="mt-2 inline-flex justify-center items-center gap-2 px-4 py-3 rounded-full border border-slate-300 font-semibold text-[#1B2A4A]"><Phone className="w-4 h-4" /> {CONTACT.phone}</a>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
