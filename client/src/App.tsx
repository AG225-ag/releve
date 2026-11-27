import { useState } from "react";
import { ArrowRight, Check, ClipboardList, LoaderCircle, LogIn, ShieldCheck } from "lucide-react";
import { Route, Switch } from "wouter";

import { useAuth } from "./_core/hooks/useAuth";
import { WorkspaceProvider, useWorkspace } from "./contexts/WorkspaceContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import ErrorBoundary from "./components/ErrorBoundary";
import DashboardLayout from "./components/DashboardLayout";
import WorkspaceSetup from "./components/WorkspaceSetup";
import Home from "./pages/Home";
import History from "./pages/History";
import Team from "./pages/Team";
import NotFound from "./pages/NotFound";
import "./releve.css";

function LoginScreen() {
  const [loginError, setLoginError] = useState<string | null>(null);
  const login = () => {
    try {
      startLogin();
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Connexion indisponible pour le moment.");
    }
  };

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="brand-lockup auth-brand"><span className="brand-mark" aria-hidden="true"><i /><i /></span><span>Relève</span></div>
        <p className="eyebrow">PASSATION D’ÉQUIPE, SANS FLOU</p>
        <h1>La suite commence ici.</h1>
        <p className="auth-copy">Les informations importantes restent visibles, assignées et suivies jusqu’à leur clôture.</p>
        <div className="auth-proof"><ShieldCheck size={18} /><span>Votre espace d’équipe reste privé.</span></div>
        <button className="button button-primary auth-login" onClick={login}>
          <LogIn size={17} /> Se connecter avec Google <ArrowRight size={16} />
        </button>
        {loginError && <p className="form-error" role="alert">{loginError}</p>}
        <p className="auth-footnote">Utilisez votre compte Manus pour accéder à vos consignes.</p>
        <div className="auth-decoration" aria-hidden="true"><span /><span /><span /></div>
      </section>
      <aside className="auth-side">
        <div className="auth-side-note"><ClipboardList size={18} /><span>Un passage de relais clair, à chaque fois.</span></div>
        <div className="auth-side-quote"><p>“La bonne information,<br />à la bonne personne,<br />au bon moment.”</p><div className="quote-line" /></div>
        <div className="auth-side-checks"><span><Check size={15} /> Une vue partagée</span><span><Check size={15} /> Des responsabilités claires</span><span><Check size={15} /> Un historique fiable</span></div>
      </aside>
    </main>
  );
}

function WorkspaceContent({ user }: { user: NonNullable<ReturnType<typeof useAuth>["user"]> }) {
  const { data, isLoading, errorMessage, refresh } = useWorkspace();
  if (isLoading) {
    return <div className="loading-screen"><LoaderCircle className="spin" size={28} /><span>Préparation de votre espace…</span></div>;
  }
  if (errorMessage) {
    return <div className="loading-screen"><div className="error-panel"><strong>Impossible de charger votre espace.</strong><span>{errorMessage}</span><button className="button button-secondary" onClick={() => void refresh()}>Réessayer</button></div></div>;
  }
  if (!data?.team) return <WorkspaceSetup user={user} />;

  return (
    <DashboardLayout>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/historique" component={History} />
        <Route path="/equipe" component={Team} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </DashboardLayout>
  );
}

function AuthenticatedApp({ user }: { user: NonNullable<ReturnType<typeof useAuth>["user"]> }) {
  return <WorkspaceProvider><WorkspaceContent user={user} /></WorkspaceProvider>;
}

function AppContent() {
  const auth = useAuth();
  if (auth.loading) return <div className="loading-screen"><LoaderCircle className="spin" size={28} /><span>Connexion sécurisée…</span></div>;
  if (!auth.user) return <LoginScreen />;
  return <AuthenticatedApp user={auth.user} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <TooltipProvider>
        <Toaster position="top-right" />
        <AppContent />
      </TooltipProvider>
    </ErrorBoundary>
  );
}
