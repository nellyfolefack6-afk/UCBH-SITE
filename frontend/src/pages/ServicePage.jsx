import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Info } from "lucide-react";
import { useLang } from "../lib/i18n";
import { serviceBySlug, LEGACY_SLUGS } from "../content/services";
import SiasPage from "./SiasPage";
import { PasserelleMap } from "../components/site/PasserelleMap";
import { Gallery } from "../components/site/Gallery";
import { Reveal } from "../components/site/Reveal";
import { Icon } from "../components/site/Icon";
import { RequestForm } from "../components/site/RequestForm";
import { WorkshopGrid } from "../components/site/Workshops";
import { ServicesSection } from "./Home";

export function ServicesIndex() {
  return <ServicesSection />;
}

function Steps({ s }) {
  const { t, tr } = useLang();
  return (
    <section className="container-x py-20">
      <h2 className="text-2xl sm:text-3xl font-bold text-[#1B2A4A]">{t(s.stepsTitle)}</h2>
      <ol className={`mt-10 grid gap-5 sm:grid-cols-2 ${s.steps.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        {s.steps.map((st, i) => (
          <Reveal key={i} delay={i * 0.08}>
            <li className="relative h-full rounded-3xl bg-white border border-slate-200 p-7" data-testid={`service-step-${i}`}>
              <span className="grid place-items-center w-10 h-10 rounded-full text-white font-bold" style={{ background: s.color }}>{i + 1}</span>
              <h3 className="mt-5 text-lg font-bold text-[#1B2A4A]">{t(st.title)}</h3>
              <p className="mt-2 text-slate-600 leading-relaxed">{t(st.text)}</p>
              {st.to && <Link to={st.to} className="mt-4 inline-flex items-center gap-1 text-sm font-bold" style={{ color: s.text }} data-testid={`service-step-link-${i}`}>{tr("Découvrir", "Discover")} <ArrowRight className="w-4 h-4" /></Link>}
            </li>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

function Features({ s }) {
  const { t } = useLang();
  return (
    <section className="container-x py-20 space-y-16">
      {s.features.map((f, i) => (
        <Reveal key={f.id}>
          <div className={`grid gap-10 lg:grid-cols-2 items-center ${i % 2 ? "lg:[&>*:first-child]:order-2" : ""}`} data-testid={`feature-${f.id}`}>
            <div className="rounded-[2rem] overflow-hidden bg-white shadow-[0_20px_50px_-30px_rgba(27,42,74,0.4)]"><img src={f.image} alt={t(f.title)} loading="lazy" className="block w-full h-auto" /></div>
            <div>
              <span className="grid place-items-center w-12 h-12 rounded-2xl" style={{ background: s.light, color: s.color }}><Icon name={f.icon} className="w-6 h-6" /></span>
              <h2 className="mt-5 text-2xl sm:text-3xl font-bold text-[#1B2A4A]">{t(f.title)}</h2>
              <p className="mt-2 serif italic text-lg" style={{ color: s.text }}>{t(f.tagline)}</p>
              <p className="mt-5 text-slate-700 leading-relaxed">{t(f.text)}</p>
            </div>
          </div>
        </Reveal>
      ))}
    </section>
  );
}

export default function ServicePage() {
  const { slug } = useParams();
  const { t, tr } = useLang();
  const s = serviceBySlug(slug);
  if (LEGACY_SLUGS[slug]) return <Navigate to={`/services/${LEGACY_SLUGS[slug]}`} replace />;
  if (!s) return <Navigate to="/services" replace />;
  if (s.slug === "sias") return <SiasPage />;
  const formType = s.volunteerCta ? "volunteer" : "appointment";

  return (
    <div data-testid={`service-page-${s.slug}`}>
      <section style={{ background: s.light }} className="grain">
        <div className="container-x pt-10 pb-16 lg:pb-24">
          <Link to="/services" data-testid="service-back-link" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#1B2A4A]"><ArrowLeft className="w-4 h-4" />{tr("Tous les services", "All services")}</Link>
          <div className="mt-8 grid gap-12 lg:grid-cols-12 items-center">
            <Reveal className="lg:col-span-7">
              <span className="eyebrow" style={{ color: s.text }}><Icon name={s.icon} className="w-4 h-4" />{t(s.name)}{s.subtitle && ` · ${t(s.subtitle)}`}</span>
              <h1 className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#1B2A4A] leading-[1.06]">{t(s.title)}</h1>
              {s.intro.map((p, i) => <p key={i} className="mt-6 text-base md:text-lg text-slate-700 leading-relaxed">{t(p)}</p>)}
              <a href="#rendez-vous" data-testid="service-cta-btn" className="mt-8 inline-flex items-center gap-2 px-7 py-4 rounded-full text-white font-bold transition-opacity duration-200 hover:opacity-90" style={{ background: s.color }}>
                {s.volunteerCta ? tr("Devenir bénévole", "Become a volunteer") : tr("Prendre rendez-vous", "Book an appointment")}
              </a>
            </Reveal>
            <Reveal className="lg:col-span-5" delay={0.1}>
              <div className="rounded-[2rem] overflow-hidden bg-white shadow-[0_30px_60px_-30px_rgba(27,42,74,0.45)]" data-testid="service-hero-image"><img src={s.image} alt={t(s.name)} className="block w-full h-auto" /></div>
            </Reveal>
          </div>
        </div>
      </section>

      {s.steps && <Steps s={s} />}
      {s.note && <div className="container-x -mt-8 mb-4"><p className="flex items-start gap-3 rounded-2xl border p-5 text-sm" style={{ borderColor: s.color + "40", background: s.light, color: s.text }}><Info className="w-5 h-5 shrink-0" />{t(s.note)}</p></div>}
      {s.features && <Features s={s} />}
      {s.slug === "passerelle" && <PasserelleMap />}
      {s.slug === "dici-ailleurs" && <Gallery albums={["maya", "cafe"]} title={tr("Le jardin M.A.Y.A et le Café en images", "The M.A.Y.A garden and the Café in pictures")} color={s.color} testid="service-gallery" />}

      {s.blocks && (
        <section className="container-x pb-20 grid gap-6 lg:grid-cols-2">
          {s.blocks.map((b, i) => (
            <Reveal key={i} delay={i * 0.08}>
              <article className="h-full rounded-3xl bg-white border border-slate-200 p-8" data-testid={`service-block-${i}`}>
                <span className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: s.text }}>{t(b.label)}</span>
                <h3 className="mt-3 text-xl font-bold text-[#1B2A4A]">{t(b.title)}</h3>
                <p className="mt-3 text-slate-600 leading-relaxed">{t(b.text)}</p>
              </article>
            </Reveal>
          ))}
        </section>
      )}

      {s.gains && (
        <section className="container-x pb-20">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#1B2A4A]">{tr("Ce que le participant gagne", "What participants gain")}</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {s.gains.map((g, i) => (
              <div key={i} className="rounded-3xl p-7 border" style={{ background: s.light, borderColor: s.color + "30" }}>
                <h3 className="font-bold text-[#1B2A4A]">{t(g.title)}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t(g.text)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {s.extraImages && (
        <section className="container-x pb-20">
          <div className={`grid gap-6 ${s.extraImages.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {s.extraImages.map((im, i) => (
              <Reveal key={im.src} delay={i * 0.08}>
                <figure className="rounded-[2rem] overflow-hidden bg-white border border-slate-200" data-testid={`service-extra-image-${i}`}>
                  <img src={im.src} alt={t(im.alt)} loading="lazy" className="block w-full h-auto" />
                  <figcaption className="px-6 py-4 text-sm font-semibold text-[#1B2A4A] border-t-4" style={{ borderColor: s.color }}>{t(im.alt)}</figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {s.siasList && (
        <section className="container-x pb-20">
          <div className="rounded-3xl border p-8 grid gap-6 lg:grid-cols-3" style={{ background: s.light, borderColor: s.color + "30" }} data-testid="service-sias-list">
            <div>
              <span className="eyebrow text-[#8A5A12]">{tr("Un dispositif du SIAS", "A SIAS program")}</span>
              <h2 className="mt-3 text-xl font-bold text-[#1B2A4A]">{tr("Ce que nous faisons avec vous", "What we do with you")}</h2>
              <Link to="/services/sias" className="mt-4 inline-block text-sm font-bold underline text-[#1B2A4A]">{tr("Découvrir le SIAS", "Discover SIAS")}</Link>
            </div>
            <ul className="lg:col-span-2 grid gap-3 sm:grid-cols-2">{t(s.siasList).map((x) => <li key={x} className="flex gap-2 text-slate-700"><span className="mt-2 w-1.5 h-1.5 rounded-full shrink-0" style={{ background: s.color }} />{x}</li>)}</ul>
          </div>
        </section>
      )}

      {s.showWorkshops && (
        <section className="container-x pb-20">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#1B2A4A]">{tr("Nos ateliers d'éducation sociale et juridique", "Our social and legal education workshops")}</h2>
          <div className="mt-8"><WorkshopGrid /></div>
        </section>
      )}

      {s.quote && (
        <section className="container-x pb-20">
          <blockquote className="serif italic text-2xl sm:text-3xl leading-snug text-[#1B2A4A] max-w-3xl border-l-4 pl-6" style={{ borderColor: s.color }}>« {t(s.quote)} »</blockquote>
        </section>
      )}

      <section id="rendez-vous" className="bg-white border-t border-slate-200 scroll-mt-20">
        <div className="container-x py-20 grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1B2A4A]">{t(s.cta.title)}</h2>
            <p className="mt-4 text-slate-600 leading-relaxed">{t(s.cta.text)}</p>
          </div>
          <div className="lg:col-span-8 rounded-3xl bg-[#FAF9F5] border border-slate-200 p-6 sm:p-10">
            <RequestForm type={formType} defaultService={s.slug} />
          </div>
        </div>
      </section>
    </div>
  );
}
