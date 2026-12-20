import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { api, API } from "../../lib/api";
import { useLang } from "../../lib/i18n";

export function Gallery({ albums, title, color = "#15803D", testid = "gallery" }) {
  const { tr, pick } = useLang();
  const [open, setOpen] = useState(null);
  const { data = [] } = useQuery({ queryKey: ["gallery"], queryFn: async () => (await api.get("/gallery")).data, staleTime: 300000 });
  const { lang } = useLang();
  const photos = data.filter((p) => albums.includes(p.album));
  if (!photos.length) return null;
  const groups = [];
  photos.forEach((p) => {
    const key = `${p.event_date || ""}|${p.event_title_fr || ""}`;
    let g = groups.find((x) => x.key === key);
    if (!g) groups.push((g = { key, date: p.event_date, title: pick(p, "event_title") || p.event_title_fr, photos: [] }));
    g.photos.push(p);
  });
  groups.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const label = (g) => [g.title, g.date && new Date(`${g.date}T12:00:00`).toLocaleDateString(lang === "en" ? "en-CA" : "fr-CA", { dateStyle: "long" })].filter(Boolean).join(" · ");
  return (
    <section className="container-x pb-20" data-testid={testid}>
      <h2 className="text-2xl sm:text-3xl font-bold text-[#1B2A4A]">{title || tr("En images", "In pictures")}</h2>
      {groups.map((g) => (
      <div key={g.key} className="mt-10" data-testid={`gallery-album-${g.date || "sans-date"}-${groups.indexOf(g)}`}>
      {label(g) && <h3 className="text-lg font-bold text-[#1B2A4A] flex items-center gap-3"><span className="w-8 h-1 rounded-full" style={{ background: color }} />{label(g)}</h3>}
      <div className="mt-5 columns-1 sm:columns-2 lg:columns-3 gap-5 [&>*]:mb-5">
        {g.photos.map((p) => (
          <button key={p.id} onClick={() => setOpen(p)} className="block w-full break-inside-avoid rounded-3xl overflow-hidden bg-white border border-slate-200 text-left group" data-testid={`gallery-photo-${p.id}`}>
            <img src={`${API}/gallery/${p.id}/image`} alt={pick(p, "caption") || ""} loading="lazy" className="block w-full h-auto transition-transform duration-500 group-hover:scale-[1.02]" />
            {pick(p, "caption") && <p className="px-5 py-3 text-sm text-slate-700 border-t-4" style={{ borderColor: color }}>{pick(p, "caption")}</p>}
          </button>
        ))}
      </div>
      </div>
      ))}
      {open && (
        <div className="fixed inset-0 z-50 bg-black/85 p-4 sm:p-10 flex flex-col items-center justify-center" onClick={() => setOpen(null)} data-testid="gallery-lightbox">
          <button className="absolute top-4 right-4 text-white p-2" aria-label={tr("Fermer", "Close")} data-testid="gallery-lightbox-close"><X className="w-7 h-7" /></button>
          <img src={`${API}/gallery/${open.id}/image`} alt={pick(open, "caption") || ""} className="max-h-[80vh] max-w-full w-auto h-auto rounded-xl" />
          {pick(open, "caption") && <p className="mt-4 text-white/90 text-center max-w-2xl">{pick(open, "caption")}</p>}
        </div>
      )}
    </section>
  );
}
