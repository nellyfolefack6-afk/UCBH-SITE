import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/react";
import { toast } from "sonner";
import { Upload, Trash2, Eye, EyeOff, Loader2 } from "lucide-react";
import { useAdminApi, AdminTitle } from "./adminKit";
import { api } from "../../lib/api";
import { field, primaryBtn } from "./dossierKit";

const ALBUMS = { evenements: "Événements", cafe: "Café des Générations", maya: "Jardin M.A.Y.A" };
const MAX = 8 * 1024 * 1024;

async function compress(file) {
  if (file.size < 1.5 * 1024 * 1024) return file;
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(img.width, img.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * scale), height: Math.round(img.height * scale) });
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.88));
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

function Thumb({ id }) {
  const { getToken } = useAuth();
  const [url, setUrl] = useState("");
  useEffect(() => {
    let u = "";
    (async () => {
      const res = await api.get(`/admin/gallery/${id}/image`, { responseType: "blob", headers: { Authorization: `Bearer ${await getToken()}` } });
      u = URL.createObjectURL(res.data);
      setUrl(u);
    })().catch(() => {});
    return () => u && URL.revokeObjectURL(u);
  }, [id, getToken]);
  return url ? <img src={url} alt="" className="block w-full h-auto" /> : <div className="aspect-[4/3] bg-slate-100 animate-pulse" />;
}

function UploadForm() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  const [f, setF] = useState({ album: "evenements", caption_fr: "", caption_en: "", event_title_fr: "", event_title_en: "", event_date: "", consent: false, file: null });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!f.file) return;
    setBusy(true);
    try {
      const file = await compress(f.file);
      if (file.size > MAX) throw new Error("big");
      const fd = new FormData();
      Object.entries({ album: f.album, caption_fr: f.caption_fr, caption_en: f.caption_en, event_title_fr: f.event_title_fr, event_title_en: f.event_title_en, event_date: f.event_date, consent: f.consent }).forEach(([k, v]) => fd.append(k, v));
      fd.append("file", file);
      await api.post("/admin/gallery", fd, { headers: { Authorization: `Bearer ${await getToken()}` } });
      toast.success("Photo ajoutée");
      setF({ ...f, caption_fr: "", caption_en: "", consent: false, file: null });
      e.target.reset();
      qc.invalidateQueries({ queryKey: ["admin", "gallery"] });
      qc.invalidateQueries({ queryKey: ["gallery"] });
    } catch (err) {
      const code = err?.response?.status;
      toast.error(err.message === "big" || code === 413 ? "Image trop lourde (8 Mo maximum)" : code === 415 ? "Formats acceptés : JPG, PNG, WEBP" : code === 507 ? "Stockage plein ou crédits épuisés" : "Échec de l'envoi");
    } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="rounded-2xl bg-white border border-slate-200 p-5 grid gap-3 md:grid-cols-2" data-testid="gallery-upload-form">
      <input type="file" accept="image/jpeg,image/png,image/webp" required onChange={(e) => setF({ ...f, file: e.target.files[0] || null })} className={field} data-testid="gallery-file-input" />
      <select className={field} value={f.album} onChange={(e) => setF({ ...f, album: e.target.value })} data-testid="gallery-album-select">
        {Object.entries(ALBUMS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      <input className={field} placeholder="Événement (ex. Café des Générations de mars)" value={f.event_title_fr} onChange={(e) => setF({ ...f, event_title_fr: e.target.value })} data-testid="gallery-event-fr" />
      <input className={field} placeholder="Event (English)" value={f.event_title_en} onChange={(e) => setF({ ...f, event_title_en: e.target.value })} data-testid="gallery-event-en" />
      <label className="text-xs text-slate-500 md:col-span-2">Date de l'événement (pour regrouper les photos en album)<input type="date" className={field} value={f.event_date} onChange={(e) => setF({ ...f, event_date: e.target.value })} data-testid="gallery-event-date" /></label>
      <input className={field} placeholder="Légende (français)" value={f.caption_fr} onChange={(e) => setF({ ...f, caption_fr: e.target.value })} data-testid="gallery-caption-fr" />
      <input className={field} placeholder="Caption (English)" value={f.caption_en} onChange={(e) => setF({ ...f, caption_en: e.target.value })} data-testid="gallery-caption-en" />
      <label className="md:col-span-2 flex items-start gap-3 text-sm"><input type="checkbox" required checked={f.consent} onChange={() => setF({ ...f, consent: !f.consent })} className="mt-0.5 w-4 h-4" data-testid="gallery-consent-checkbox" />J'ai obtenu le consentement des personnes reconnaissables sur cette photo (ou de leurs parents pour les mineurs) pour sa publication sur le site.</label>
      <button className={`${primaryBtn} md:col-span-2 justify-self-start`} disabled={busy} data-testid="gallery-upload-btn">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}Publier la photo</button>
    </form>
  );
}

export default function GalleryAdmin() {
  const call = useAdminApi();
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["admin", "gallery"], queryFn: () => call("get", "/admin/gallery") });
  const act = useMutation({
    mutationFn: ({ method, id, body }) => call(method, `/admin/gallery/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "gallery"] }); qc.invalidateQueries({ queryKey: ["gallery"] }); },
    onError: () => toast.error("Action refusée"),
  });
  return (
    <div data-testid="admin-gallery">
      <AdminTitle title="Galerie photos" text="Les photos publiées apparaissent sur la page Événements et sur la page D'ici & D'Ailleurs (jardin M.A.Y.A et Café)." />
      <UploadForm />
      <div className="mt-8 columns-1 sm:columns-2 xl:columns-3 gap-5 [&>*]:mb-5">
        {data.map((p) => (
          <div key={p.id} className={`break-inside-avoid rounded-2xl bg-white border overflow-hidden ${p.active ? "border-slate-200" : "border-dashed border-slate-300 opacity-60"}`} data-testid={`gallery-admin-${p.id}`}>
            <Thumb id={p.id} />
            <div className="p-4 text-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-[#B7791F]">{ALBUMS[p.album]}{p.event_title_fr && ` · ${p.event_title_fr}`}{p.event_date && ` · ${p.event_date}`}</p>
              <p className="mt-1 text-[#1B2A4A]">{p.caption_fr || <span className="text-slate-400">Sans légende</span>}</p>
              <div className="mt-3 flex gap-2">
                <button onClick={() => act.mutate({ method: "patch", id: p.id, body: { active: !p.active } })} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs font-bold" data-testid={`gallery-toggle-${p.id}`}>{p.active ? <><EyeOff className="w-3.5 h-3.5" />Masquer</> : <><Eye className="w-3.5 h-3.5" />Afficher</>}</button>
                <button onClick={() => window.confirm("Retirer définitivement cette photo du site ?") && act.mutate({ method: "delete", id: p.id })} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-rose-200 text-rose-700 text-xs font-bold" data-testid={`gallery-delete-${p.id}`}><Trash2 className="w-3.5 h-3.5" />Retirer</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {data.length === 0 && <p className="mt-8 text-slate-500" data-testid="gallery-admin-empty">Aucune photo pour l'instant.</p>}
    </div>
  );
}
