import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import { Toaster } from "./components/ui/sonner";
import ClerkAuthProvider from "./components/auth/ClerkAuthProvider";
import { LangProvider } from "./lib/i18n";
import { ErrorBoundary } from "./components/site/ErrorBoundary";
import Layout from "./components/site/Layout";
import Home from "./pages/Home";
import ServicePage, { ServicesIndex } from "./pages/ServicePage";
import { WorkshopsPage, EventsPage } from "./pages/WorkshopsEvents";
import { AboutPage, PartnersPage, FaqPage, JobsPage } from "./pages/InfoPages";
import { ContactPage, DonatePage, PaymentSuccess, PaymentCancel, NotFound } from "./pages/ActionPages";
import { SignInPage, SignUpPage } from "./pages/AuthPages";
import DocumentsPage from "./pages/DocumentsPage";
import TevaPage, { TevaAxisPage } from "./pages/TevaPage";
import Gallery from "./pages/admin/GalleryAdmin";
import Complaints, { ComplaintDetail } from "./pages/admin/Complaints";
import HrRecords, { HrDetail } from "./pages/admin/HrRecords";
import Schools from "./pages/admin/Schools";
import { ImpactReport, Backups } from "./pages/admin/Reports";
import AdminLayout from "./pages/admin/AdminLayout";
import Dashboard from "./pages/admin/Dashboard";
import Requests from "./pages/admin/Requests";
import ContentManager from "./pages/admin/ContentManager";
import { Donations, Team, Audit, Journal } from "./pages/admin/AdminMisc";
import Dossiers from "./pages/admin/Dossiers";
import DossierDetail from "./pages/admin/DossierDetail";

const PrivateShell = () => <ClerkAuthProvider><Outlet /></ClerkAuthProvider>;

export default function App() {
  return (
    <LangProvider>
      <BrowserRouter>
        <ErrorBoundary>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/services" element={<ServicesIndex />} />
              <Route path="/services/:slug" element={<ServicePage />} />
              <Route path="/sias" element={<Navigate to="/services/sias" replace />} />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route path="/services/passerelle/teva" element={<TevaPage />} />
              <Route path="/services/passerelle/teva/:axis" element={<TevaAxisPage />} />
              <Route path="/teva" element={<Navigate to="/services/passerelle/teva" replace />} />
              <Route path="/ateliers" element={<WorkshopsPage />} />
              <Route path="/evenements" element={<EventsPage />} />
              <Route path="/qui-sommes-nous" element={<AboutPage />} />
              <Route path="/partenaires" element={<PartnersPage />} />
              <Route path="/faq" element={<FaqPage />} />
              <Route path="/emplois" element={<JobsPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/don" element={<DonatePage />} />
              <Route path="/payment/success" element={<PaymentSuccess />} />
              <Route path="/payment/cancel" element={<PaymentCancel />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route element={<PrivateShell />}>
            <Route path="/sign-in/*" element={<SignInPage />} />
            <Route path="/sign-up/*" element={<SignUpPage />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="demandes" element={<Requests />} />
              <Route path="dossiers" element={<Dossiers />} />
              <Route path="dossiers/:id" element={<DossierDetail />} />
              <Route path="documents" element={<ContentManager key="documents" resource="documents" />} />
              <Route path="journal" element={<Journal />} />
              <Route path="galerie" element={<Gallery />} />
              <Route path="plaintes" element={<Complaints />} />
              <Route path="rh" element={<HrRecords />} />
              <Route path="rh/:id" element={<HrDetail />} />
              <Route path="ecoles" element={<Schools />} />
              <Route path="bilan" element={<ImpactReport />} />
              <Route path="sauvegardes" element={<Backups />} />
              <Route path="plaintes/:id" element={<ComplaintDetail />} />
              <Route path="ateliers" element={<ContentManager key="workshops" resource="workshops" />} />
              <Route path="dates" element={<ContentManager key="sessions" resource="sessions" />} />
              <Route path="evenements" element={<ContentManager key="events" resource="events" />} />
              <Route path="emplois" element={<ContentManager key="jobs" resource="jobs" />} />
              <Route path="dons" element={<Donations />} />
              <Route path="equipe" element={<Team />} />
              <Route path="audit" element={<Audit />} />
            </Route>
            </Route>
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
      <Toaster position="bottom-right" richColors />
    </LangProvider>
  );
}
