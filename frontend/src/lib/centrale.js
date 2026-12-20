import { api } from "./api";

// When set, public forms are sent to the existing La Centrale UCBH (single inbox, no duplicate records).
export const CENTRALE_URL = (process.env.REACT_APP_CENTRALE_URL || "").replace(/\/$/, "");

const TYPE_MAP = { appointment: "rendez_vous", registration: "inscription", volunteer: "benevolat", partner: "partenariat",
  declic: "inscription", jeex: "accompagnement", relais: "accompagnement" };
const SERVICE_PROGRAM = { parentalis: "PAR", prevention: "DEP", passerelle: "TREM", silfa: "SILFA", "clic-et-vie": "CLICVIE" };
const TYPE_PROGRAM = { declic: "DECLIC", jeex: "JEEX", relais: "RELAIS" };
const SERVICE_NAME = { sias: "SIAS", parentalis: "PARENTALIS", prevention: "Prévention sociale et juridique", "dici-ailleurs": "D'ici & D'Ailleurs",
  passerelle: "PASSERELLE", silfa: "SILFA", "clic-et-vie": "Clic & Vie" };
const PROGRAM_LABEL = { declic: "DÉCLIC (TEVA)", jeex: "JEEX (TEVA)", relais: "RELAIS (TEVA)" };
const LABELS = { child_name: "Enfant", grade: "Année scolaire", situation: "Situation", availability: "Disponibilités",
  language: "Langue souhaitée", role: "Rôle", relais_kind: "Nature de la demande", student_info: "Renseignements sur l'élève (consentement confirmé)",
  service: "Service demandé" };

export function splitName(full) {
  const parts = (full || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return [parts[0] || "", "(non précisé)"];
  return [parts.slice(0, -1).join(" "), parts[parts.length - 1]];
}

export function toCentrale(p, ctx = {}) {
  const [first_name, last_name] = splitName(p.name);
  const program = TYPE_PROGRAM[p.type] || SERVICE_PROGRAM[p.service] || "";
  const lines = [];
  if (PROGRAM_LABEL[p.type]) lines.push(`Programme : ${PROGRAM_LABEL[p.type]}`);
  if (ctx.workshopTitle) lines.push(`Atelier : ${ctx.workshopTitle}`);
  if (ctx.sessionLabel) lines.push(`Séance : ${ctx.sessionLabel}`);
  Object.entries(LABELS).forEach(([k, l]) => { if (p[k]) lines.push(`${l} : ${k === "service" ? SERVICE_NAME[p[k]] || p[k] : p[k]}`); });
  if (p.message) lines.push("", p.message);
  const message = lines.join("\n").trim() || "Demande envoyée depuis le site ucbh-london.ca";
  return { type: TYPE_MAP[p.type], lang: p.lang, first_name: first_name.slice(0, 80), last_name: last_name.slice(0, 80),
    email: p.email || "", phone: (p.phone || "").slice(0, 30),
    preferred_contact: "courriel", organization: p.organization || "", program, preferred_date: ctx.sessionDate || "",
    message: (message.length >= 5 ? message : `${message} (site)`).slice(0, 4000), urgent: false, anonymous: false, consent: true, website: "",
    ...(ctx.activityId ? { activity_id: ctx.activityId } : {}) };
}

let tokenAt = 0;
let tokenPromise = null;
export function prefetchCentraleToken() {
  if (!CENTRALE_URL) return;
  if (!tokenPromise || Date.now() - tokenAt > 20 * 3600 * 1000) {
    tokenAt = Date.now();
    tokenPromise = fetch(`${CENTRALE_URL}/api/public/requests/form`).then((r) => r.json()).then((d) => d.token)
      .catch(() => { tokenPromise = null; return ""; });
  }
}

export async function submitRequest(payload, ctx) {
  if (!CENTRALE_URL) return (await api.post("/requests", { ...payload, consent: true })).data;
  prefetchCentraleToken();
  const token = await tokenPromise;
  const wait = 3500 - (Date.now() - tokenAt);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const res = await fetch(`${CENTRALE_URL}/api/public/requests`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...toCentrale(payload, ctx), token }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.detail || "Erreur"), { response: { status: res.status, data } });
  return { ...data, waitlisted: !!data.waitlisted };
}

export async function formsAvailable() {
  try {
    if (CENTRALE_URL) return (await fetch(`${CENTRALE_URL}/api/public/requests/form`)).ok;
    return (await api.get("/health")).data?.ok === true;
  } catch {
    return false;
  }
}

// DÉCLIC sessions: from La Centrale's public activities when connected, else from this site's server.
export async function declicSessions() {
  if (!CENTRALE_URL) return (await api.get("/programs/declic/sessions")).data;
  const res = await fetch(`${CENTRALE_URL}/api/public/activities?program=DECLIC`);
  const rows = res.ok ? await res.json() : [];
  if (!Array.isArray(rows)) return [];
  return rows.map((a) => ({ id: a.id, starts_at: a.start, location_fr: a.location, location_en: a.location,
    ...(a.seats_left === null ? {} : { seats_left: a.seats_left }), centrale: true }));
}
