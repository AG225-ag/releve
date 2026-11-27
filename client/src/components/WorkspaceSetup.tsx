import { useState, type FormEvent } from "react";
import { ArrowDownLeft, ArrowUpRight, KeyRound, LoaderCircle, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useWorkspace } from "@/contexts/WorkspaceContext";

type User = { name?: string | null; email?: string | null };

export default function WorkspaceSetup({ user }: { user: User }) {
  const [teamName, setTeamName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const { refresh } = useWorkspace();
  const createTeam = trpc.releve.createTeam.useMutation({
    onSuccess: async () => { toast.success("Votre équipe est prête."); await refresh(); },
    onError: error => setFormError(error.message),
  });
  const joinTeam = trpc.releve.joinTeam.useMutation({
    onSuccess: async () => { toast.success("Vous avez rejoint l’équipe."); await refresh(); },
    onError: error => setFormError(error.message),
  });
  const busy = createTeam.isPending || joinTeam.isPending;
  const firstName = user.name?.trim().split(/\s+/)[0] || "Bonjour";

  const submitCreate = (event: FormEvent) => {
    event.preventDefault(); setFormError(null);
    createTeam.mutate({ name: teamName });
  };
  const submitJoin = (event: FormEvent) => {
    event.preventDefault(); setFormError(null);
    joinTeam.mutate({ code: inviteCode.trim() });
  };

  return (
    <main className="setup-screen">
      <div className="setup-head"><div className="brand-lockup"><span className="brand-mark" aria-hidden="true"><i /><i /></span><span>Relève</span></div><span className="setup-user">Connecté·e en tant que {user.email || firstName}</span></div>
      <section className="setup-intro"><span className="eyebrow">UN ESPACE, UNE ÉQUIPE</span><h1>On se retrouve de l’autre côté du relais.</h1><p>Crée ton espace de travail ou rejoins l’équipe qui t’a transmis son code.</p></section>
      {formError && <div className="form-alert" role="alert">{formError}</div>}
      <div className="setup-grid">
        <form className="setup-card setup-card-primary" onSubmit={submitCreate}>
          <div className="setup-card-icon"><UsersRound size={20} /></div><span className="eyebrow">POUR DÉMARRER</span><h2>Créer une équipe</h2><p>Donne un nom à l’espace où vos consignes seront partagées.</p>
          <label htmlFor="team-name">Nom de l’équipe</label><input id="team-name" className="text-input" value={teamName} onChange={event => setTeamName(event.target.value)} placeholder="Ex. Équipe du matin" maxLength={80} required minLength={2} />
          <button className="button button-primary button-full" type="submit" disabled={busy || teamName.trim().length < 2}>{busy ? <LoaderCircle size={16} className="spin" /> : <ArrowUpRight size={16} />}Créer mon espace</button>
        </form>
        <form className="setup-card" onSubmit={submitJoin}>
          <div className="setup-card-icon icon-muted"><KeyRound size={20} /></div><span className="eyebrow">DÉJÀ INVITÉ·E ?</span><h2>Rejoindre une équipe</h2><p>Colle le code que la personne responsable t’a partagé.</p>
          <label htmlFor="invite-code">Code d’équipe</label><input id="invite-code" className="text-input code-input" value={inviteCode} onChange={event => setInviteCode(event.target.value.toUpperCase().replace(/[^A-F0-9]/g, ""))} placeholder="A1B2C3D4" maxLength={8} required />
          <button className="button button-secondary button-full" type="submit" disabled={busy || inviteCode.trim().length !== 8}>{busy ? <LoaderCircle size={16} className="spin" /> : <ArrowDownLeft size={16} />}Rejoindre avec ce code</button>
        </form>
      </div>
      <p className="setup-footnote">Vos consignes sont privées et visibles uniquement par les membres de votre équipe.</p>
    </main>
  );
}
