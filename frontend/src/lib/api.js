import axios from "axios";

const BACKEND_URL = (process.env.REACT_APP_BACKEND_URL || "").trim().replace(/\/$/, "");
export const API = `${BACKEND_URL}/api`;
export const api = axios.create({ baseURL: API, timeout: 15000 });

// a static host may answer /api/* with index.html: treat any non-JSON answer as "server unavailable"
api.interceptors.response.use((res) => {
  const type = res.headers?.["content-type"] || "";
  if (res.config.responseType !== "blob" && !type.includes("json")) {
    return Promise.reject(Object.assign(new Error("Server unavailable"), { unavailable: true, response: undefined }));
  }
  return res;
});

export function isUnavailable(err) {
  const type = String(err?.response?.headers?.["content-type"] || "");
  return !!err?.unavailable || !err?.response || err.response.status >= 502 || !type.includes("json");
}

export const PHONE = "(226) 985-8816";
export const EMAIL = "ucbh.equipe@gmail.com";

export function errorMessage(err, tr) {
  if (isUnavailable(err)) return tr(`Ce formulaire est temporairement indisponible. Appelez le ${PHONE} ou écrivez à ${EMAIL}.`, `This form is temporarily unavailable. Call ${PHONE} or write to ${EMAIL}.`);
  if (err?.response?.status === 429) return tr("Trop de demandes. Réessayez dans quelques minutes.", "Too many requests. Please try again in a few minutes.");
  if (err?.response?.status === 422) return tr("Vérifiez les champs du formulaire (courriel valide, nom complet).", "Please check the form fields (valid email, full name).");
  return tr(`Une erreur est survenue. Réessayez ou appelez le ${PHONE}.`, `Something went wrong. Try again or call ${PHONE}.`);
}
