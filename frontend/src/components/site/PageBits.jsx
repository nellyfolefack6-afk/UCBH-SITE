import { Link } from "react-router-dom";
import { CalendarCheck, Heart, HandHeart, Building2, ArrowRight } from "lucide-react";
import { useLang } from "../../lib/i18n";

export function PageHero({ eyebrow, title, text, color = "#B7791F", bg = "#F3EEDF", children }) {
  return (
    <section className="relative overflow-hidden grain" style={{ background: bg }}>
      <div className="container-x py-16 sm:py-20 lg:py-24">
        <span className="eyebrow" style={{ color }}>{eyebrow}</span>
        <h1 className="mt-4 max-w-3xl text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#1B2A4A] leading-[1.08]">{title}</h1>
        {text && <p className="mt-6 max-w-2xl text-base md:text-lg text-slate-700 leading-relaxed">{text}</p>}
        {children}
      </div>
    </section>
  );
}

export function GetInvolved() {
  const { tr } = useLang();
  const items = [
    { to: "/contact", icon: CalendarCheck, id: "appointment", title: tr("Prendre rendez-vous", "Book an appointment"), text: tr("Un premier échange confidentiel et gratuit.", "A first confidential, free conversation.") },
    { to: "/don", icon: Heart, id: "donate", title: tr("Faire un don", "Make a donation"), text: tr("Chaque don répare un lien de plus.", "Every donation mends one more bond.") },
    { to: "/contact?type=volunteer", icon: HandHeart, id: "volunteer", title: tr("Devenir bénévole", "Become a volunteer"), text: tr("Accueil, ateliers, traduction, événements : une place pour chaque talent.", "Welcome desk, workshops, translation, events: a place for every talent.") },
    { to: "/contact?type=partner", icon: Building2, id: "partner", title: tr("Devenir partenaire", "Become a partner"), text: tr("Organismes, employeurs, bailleurs de fonds : construisons ensemble.", "Organizations, employers, funders: let's build together.") },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((i) => (
        <Link key={i.id} to={i.to} data-testid={`involve-${i.id}`} className="group rounded-3xl bg-white/5 border border-white/10 p-6 hover:bg-white/10 transition-colors duration-300">
          <i.icon className="w-7 h-7 text-[#E5A93C]" />
          <h3 className="mt-5 text-lg font-bold text-white">{i.title}</h3>
          <p className="mt-2 text-sm text-white/70 leading-relaxed">{i.text}</p>
          <ArrowRight className="mt-5 w-5 h-5 text-white/40 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-white" />
        </Link>
      ))}
    </div>
  );
}
