import axios from "axios";

export const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
export const api = axios.create({ baseURL: API });

export function errorMessage(err, tr) {
  if (err?.response?.status === 429) return tr("Trop de demandes. Réessayez dans quelques minutes.", "Too many requests. Please try again in a few minutes.");
  if (err?.response?.status === 422) return tr("Vérifiez les champs du formulaire (courriel valide, nom complet).", "Please check the form fields (valid email, full name).");
  return tr("Une erreur est survenue. Réessayez ou appelez le (226) 985-8816.", "Something went wrong. Try again or call (226) 985-8816.");
}
