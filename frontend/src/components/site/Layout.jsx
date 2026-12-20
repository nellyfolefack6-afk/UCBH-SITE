import { Link, Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Mail, Phone, MapPin } from "lucide-react";
import { Navbar, Logo } from "./Navbar";
import { useLang } from "../../lib/i18n";
import { CONTACT } from "../../content/site";
import { SERVICES } from "../../content/services";

function Footer() {
  const { t, tr } = useLang();
  const cols = [
    { title: tr("Services et programmes", "Services and programs"), links: SERVICES.map((s) => ({ to: `/services/${s.slug}`, label: t(s.name) })) },
    { title: tr("L'UCBH", "UCBH"), links: [
      { to: "/qui-sommes-nous", label: tr("Qui sommes-nous", "About us") },
      { to: "/partenaires", label: tr("Partenaires", "Partners") },
      { to: "/emplois", label: tr("Emplois", "Careers") },
      { to: "/faq", label: "FAQ" },
      { to: "/documents", label: tr("Documents à préparer", "Documents to bring") },
    ] },
    { title: tr("Participer", "Get involved"), links: [
      { to: "/ateliers", label: tr("Ateliers", "Workshops") },
      { to: "/evenements", label: tr("Événements", "Events") },
      { to: "/contact?type=volunteer", label: tr("Devenir bénévole", "Volunteer") },
      { to: "/contact?type=partner", label: tr("Devenir partenaire", "Become a partner") },
      { to: "/don", label: tr("Faire un don", "Donate") },
    ] },
  ];
  return (
    <footer className="bg-[#1B2A4A] text-white grain" data-testid="site-footer">
      <div className="container-x py-16 grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Logo light />
          <p className="serif italic mt-6 text-xl text-white/90">« {tr("Brisé mais pas perdu", "Broken, but never lost")} »</p>
          <div className="mt-6 space-y-2 text-sm text-white/70">
            <a href={`mailto:${CONTACT.email}`} className="flex items-center gap-2 hover:text-white"><Mail className="w-4 h-4" />{CONTACT.email}</a>
            <a href={`tel:${CONTACT.tel}`} className="flex items-center gap-2 hover:text-white"><Phone className="w-4 h-4" />{CONTACT.phone}</a>
            <p className="flex items-center gap-2"><MapPin className="w-4 h-4" />{CONTACT.city}</p>
          </div>
        </div>
        {cols.map((c) => (
          <div key={c.title} className="lg:col-span-2 lg:first-of-type:col-start-6">
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#E5A93C]">{c.title}</h3>
            <ul className="mt-4 space-y-2">
              {c.links.map((l) => (
                <li key={l.to}><Link to={l.to} className="text-sm text-white/75 hover:text-white link-underline">{l.label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="container-x py-6 flex flex-col sm:flex-row gap-3 justify-between text-xs text-white/50">
          <p>© {new Date().getFullYear()} UCBH, {tr("Unité Communautaire pour le Bien-être Holistique. Organisme sans but lucratif.", "Community Unit for Holistic Wellbeing. Non-profit organization.")}</p>
          <Link to="/admin" data-testid="footer-staff-link" className="hover:text-white">{tr("Espace équipe", "Staff area")}</Link>
        </div>
      </div>
    </footer>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5]">
      <Navbar />
      <main className="flex-1"><Outlet /></main>
      <Footer />
    </div>
  );
}
