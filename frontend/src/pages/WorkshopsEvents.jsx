import { Gallery } from "../components/site/Gallery";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, MapPin, Repeat, Leaf, Star } from "lucide-react";
import { api } from "../lib/api";
import EVENTS_FALLBACK from "../content/events.fallback.json";
import { useLang, formatDate } from "../lib/i18n";
import { PageHero } from "../components/site/PageBits";
import { WorkshopGrid, useWorkshops } from "../components/site/Workshops";
import { Reveal } from "../components/site/Reveal";

export function WorkshopsPage() {
  const { tr } = useLang();
  return (
    <>
      <PageHero eyebrow={tr("Ateliers", "Workshops")} title={tr("Des ateliers pour comprendre, oser et avancer", "Workshops to understand, dare and move forward")}
        text={tr("Impôts, droits, ARC, parentalité, numérique : des séances pratiques, en français, animées avec patience et sans jugement. L'inscription est gratuite.", "Taxes, rights, CRA, parenting, digital life: practical sessions, in French, led with patience and without judgment. Registration is free.")} />
      <section className="container-x py-20"><WorkshopGrid /></section>
    </>
  );
}

const KIND_ICON = { recurrent: Repeat, saisonnier: Leaf, ponctuel: Star };

export function EventsPage() {
  const { tr, pick, lang } = useLang();
  const eq = useQuery({ queryKey: ["events"], queryFn: async () => (await api.get("/events")).data });
  const events = (eq.isError ? EVENTS_FALLBACK : eq.data) || [];
  const { data: workshops = [] } = useWorkshops();
  const dated = workshops.flatMap((w) => (w.sessions || []).map((s) => ({ ...s, w }))).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const kindLabel = { recurrent: tr("Récurrent", "Recurring"), saisonnier: tr("Saisonnier", "Seasonal"), ponctuel: tr("Ponctuel", "One-time") };

  return (
    <>
      <PageHero eyebrow={tr("Événements", "Events")} title={tr("Se rencontrer, vraiment", "Meeting, for real")}
        text={tr("Rencontres, jardin, ateliers à date fixe : les rendez-vous de la communauté UCBH.", "Gatherings, garden, scheduled workshops: the UCBH community calendar.")} bg="#F0FDF4" color="#166534" />
      <section className="container-x py-20 grid gap-12 lg:grid-cols-12">
        {events.length > 0 && (
          <div className={dated.length ? "lg:col-span-6" : "lg:col-span-12"}>
            <h2 className="text-2xl font-bold text-[#1B2A4A]">{tr("Rendez-vous communautaires", "Community gatherings")}</h2>
            <div className="mt-6 space-y-5">
              {events.map((e, i) => {
                const K = KIND_ICON[e.kind] || Star;
                return (
                  <Reveal key={e.id} delay={i * 0.06}>
                    <article className="rounded-3xl bg-white border border-slate-200 p-7" data-testid={`event-card-${e.id}`}>
                      <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#166534]"><K className="w-4 h-4" />{kindLabel[e.kind]}</span>
                      <h3 className="mt-3 text-xl font-bold text-[#1B2A4A]">{pick(e, "title")}</h3>
                      <p className="mt-2 text-slate-600 leading-relaxed">{pick(e, "description")}</p>
                      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
                        {pick(e, "when") && <span className="flex items-center gap-2"><CalendarDays className="w-4 h-4" />{pick(e, "when")}</span>}
                        {e.location && <span className="flex items-center gap-2"><MapPin className="w-4 h-4" />{e.location}</span>}
                      </div>
                    </article>
                  </Reveal>
                );
              })}
            </div>
          </div>
        )}
        {dated.length > 0 && (
          <div className={events.length ? "lg:col-span-6" : "lg:col-span-12"}>
            <h2 className="text-2xl font-bold text-[#1B2A4A]">{tr("Ateliers à date fixe", "Scheduled workshops")}</h2>
            <ul className="mt-6 divide-y divide-slate-200 rounded-3xl bg-white border border-slate-200">
              {dated.map((s) => (
                <li key={s.id} className="p-6 flex gap-5" data-testid={`event-session-${s.id}`}>
                  <div className="shrink-0 w-16 text-center rounded-2xl bg-[#F3EEDF] py-2">
                    <p className="text-xs font-bold uppercase text-[#B7791F]">{new Date(s.starts_at).toLocaleString(lang === "en" ? "en-CA" : "fr-CA", { month: "short" })}</p>
                    <p className="text-2xl font-extrabold text-[#1B2A4A]">{new Date(s.starts_at).getDate()}</p>
                  </div>
                  <div>
                    <h3 className="font-bold text-[#1B2A4A]">{pick(s.w, "title")}</h3>
                    <p className="mt-1 text-sm text-slate-600">{formatDate(s.starts_at, lang)}</p>
                    <p className="text-sm text-slate-500">{pick(s, "location")}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      <Gallery albums={["evenements", "cafe"]} title={tr("Nos événements en images", "Our events in pictures")} testid="events-gallery" />
    </>
  );
}
