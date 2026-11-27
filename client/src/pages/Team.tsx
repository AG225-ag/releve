import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  KeyRound,
  LoaderCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserRound,
  UsersRound,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

export default function Team() {
  const { data, refresh } = useWorkspace();
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [expiresInDays, setExpiresInDays] = useState<number | null>(7);
  const [showNewTeamForm, setShowNewTeamForm] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [joinCodeInput, setJoinCodeInput] = useState("");

  const team = data?.team;
  const members = data?.members ?? [];
  const isOwner = team?.isOwner;
  const isAdmin = team?.isAdmin;

  const regenMutation = trpc.releve.regenerateInviteCode.useMutation({
    onSuccess: async res => {
      await refresh();
      toast.success("Nouveau code d'invitation généré.");
      setShowRegenModal(false);
    },
    onError: err => toast.error(err.message),
  });

  const revokeMutation = trpc.releve.revokeInviteCode.useMutation({
    onSuccess: async () => {
      await refresh();
      toast.success("Code d'invitation révoqué.");
    },
    onError: err => toast.error(err.message),
  });

  const updateRoleMutation = trpc.releve.updateMemberRole.useMutation({
    onSuccess: async () => {
      await refresh();
      toast.success("Rôle du membre mis à jour.");
    },
    onError: err => toast.error(err.message),
  });

  const removeMemberMutation = trpc.releve.removeMember.useMutation({
    onSuccess: async () => {
      await refresh();
      toast.success("Membre retiré de l'équipe.");
    },
    onError: err => toast.error(err.message),
  });

  const createTeamMutation = trpc.releve.createTeam.useMutation({
    onSuccess: async () => {
      await refresh();
      toast.success("Nouvelle équipe créée.");
      setShowNewTeamForm(false);
      setNewTeamName("");
    },
    onError: err => toast.error(err.message),
  });

  const joinTeamMutation = trpc.releve.joinTeam.useMutation({
    onSuccess: async () => {
      await refresh();
      toast.success("Équipe rejointe avec succès.");
      setJoinCodeInput("");
    },
    onError: err => toast.error(err.message),
  });

  const copyCode = async () => {
    if (!team) return;
    try {
      await navigator.clipboard.writeText(team.inviteCode);
      setCopied(true);
      toast.success("Code copié dans le presse-papier.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("La copie a échoué. Sélectionnez le code manuellement.");
    }
  };

  const isCodeExpired =
    team?.inviteCodeExpiresAt && new Date(team.inviteCodeExpiresAt) < new Date();

  return (
    <main className="page-content space-y-6">
      <div className="page-heading team-heading flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow">ORGANISATION & SÉCURITÉ</span>
          <h1 className="text-2xl md:text-3xl font-bold text-[#14382c] tracking-tight">
            {team?.name ?? "Mon équipe"}
          </h1>
          <p className="text-sm text-stone-600">
            Gestion des membres, contrôle d'accès basé sur les rôles (RBAC) et codes d'invitation
            sécurisés.
          </p>
        </div>
        <div className="team-member-count flex items-center gap-2 p-2.5 rounded-xl bg-stone-100 border border-stone-200">
          <UsersRound size={17} className="text-stone-700" />
          <strong className="text-stone-900">{members.length}</strong>
          <span className="text-xs text-stone-600">{members.length > 1 ? "membres" : "membre"}</span>
        </div>
      </div>

      {/* Invite Code Control Block */}
      <section className="team-panel bg-white border border-[#e8e2d5] rounded-2xl p-6 shadow-sm space-y-6">
        <div className="team-panel-heading flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-stone-100 flex items-center justify-center text-stone-700">
              <KeyRound size={20} />
            </div>
            <div>
              <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                Accès & Inscription
              </span>
              <h2 className="text-base font-bold text-stone-900">Code d'invitation sécurisé</h2>
            </div>
          </div>
          {team?.inviteCodeRevoked ? (
            <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-red-100 text-red-800 font-medium">
              <XCircle size={13} /> Révoqué
            </span>
          ) : isCodeExpired ? (
            <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-medium">
              <Clock size={13} /> Expiré
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-medium">
              <ShieldCheck size={13} /> Actif
            </span>
          )}
        </div>

        <div className="team-invite-block bg-stone-50 p-4 rounded-xl border border-stone-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-stone-600">
                Partagez ce code avec les personnes devant rejoindre l'équipe.
              </p>
              {team?.inviteCodeExpiresAt && (
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Expiration : {new Date(team.inviteCodeExpiresAt).toLocaleDateString("fr-FR")} à{" "}
                  {new Date(team.inviteCodeExpiresAt).toLocaleTimeString("fr-FR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <code className="text-lg font-mono font-bold tracking-widest bg-white px-3 py-1.5 rounded-lg border border-stone-300 text-stone-900">
                {team?.inviteCode ?? "--------"}
              </code>
              <button
                type="button"
                className="button button-secondary text-xs flex items-center gap-1.5 py-2 px-3"
                onClick={copyCode}
                disabled={!team || team.inviteCodeRevoked || Boolean(isCodeExpired)}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                <span>{copied ? "Copié" : "Copier"}</span>
              </button>
            </div>
          </div>

          {/* Admin & Owner Controls */}
          {isAdmin && (
            <div className="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRegenModal(true)}
                className="button button-secondary text-xs flex items-center gap-1.5 py-1.5 px-3"
              >
                <RefreshCw size={13} />
                <span>Régénérer avec expiration</span>
              </button>
              {!team?.inviteCodeRevoked && (
                <button
                  type="button"
                  onClick={() => revokeMutation.mutate({})}
                  disabled={revokeMutation.isPending}
                  className="button bg-stone-200 hover:bg-red-100 text-red-700 text-xs flex items-center gap-1.5 py-1.5 px-3 rounded-lg"
                >
                  <ShieldAlert size={13} />
                  <span>Révoquer le code</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Member List with RBAC Management */}
        <div className="member-section space-y-3">
          <div className="member-section-title flex items-center justify-between pb-2 border-b border-stone-100">
            <h3 className="text-sm font-bold text-stone-800">Membres et habilitations</h3>
            <span className="text-xs text-stone-500">{members.length} inscrits</span>
          </div>

          <div className="divide-y divide-stone-100">
            {members.map(member => (
              <div
                className="member-row py-3 flex flex-wrap items-center justify-between gap-3"
                key={member.id}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#14382c] text-white flex items-center justify-center font-bold text-xs">
                    {member.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <strong className="text-xs font-semibold text-stone-900 block">{member.name}</strong>
                    <span className="text-[11px] text-stone-500">{member.email || "Compte lié"}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Role Tag or Role Switcher for Owner */}
                  {isOwner && member.id !== user?.id ? (
                    <select
                      value={member.role}
                      onChange={e =>
                        updateRoleMutation.mutate({
                          targetUserId: member.id,
                          role: e.target.value as any,
                        })
                      }
                      className="text-xs p-1.5 rounded-lg border border-stone-200 bg-stone-50 font-medium"
                    >
                      <option value="admin">Gestionnaire (Admin)</option>
                      <option value="member">Équipier opérationnel</option>
                      <option value="viewer">Observateur (Lecture)</option>
                    </select>
                  ) : (
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                        member.role === "owner"
                          ? "bg-purple-100 text-purple-800"
                          : member.role === "admin"
                          ? "bg-blue-100 text-blue-800"
                          : member.role === "viewer"
                          ? "bg-stone-100 text-stone-600"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {member.role === "owner"
                        ? "Responsable d'équipe"
                        : member.role === "admin"
                        ? "Gestionnaire"
                        : member.role === "viewer"
                        ? "Observateur"
                        : "Équipier"}
                    </span>
                  )}

                  {/* Remove member button for owner/admin */}
                  {isAdmin && member.id !== user?.id && member.role !== "owner" && (
                    <button
                      type="button"
                      onClick={() => removeMemberMutation.mutate({ targetUserId: member.id })}
                      className="text-stone-400 hover:text-red-600 p-1 rounded"
                      title="Retirer le membre"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Multi-Team Workspace Management */}
      <section className="bg-white border border-[#e8e2d5] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
              Multi-Équipes SaaS
            </span>
            <h2 className="text-base font-bold text-stone-900">
              Créer ou rejoindre une autre équipe
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowNewTeamForm(!showNewTeamForm)}
            className="button button-secondary text-xs flex items-center gap-1.5 py-1.5 px-3"
          >
            <Plus size={14} />
            <span>{showNewTeamForm ? "Fermer" : "Nouvelle équipe"}</span>
          </button>
        </div>

        {showNewTeamForm && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-stone-100">
            {/* Create Team Form */}
            <form
              onSubmit={e => {
                e.preventDefault();
                if (newTeamName.trim().length >= 2) {
                  createTeamMutation.mutate({ name: newTeamName.trim() });
                }
              }}
              className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-3"
            >
              <h3 className="text-xs font-bold text-stone-800">Créer une nouvelle équipe</h3>
              <input
                type="text"
                placeholder="Ex. Équipe Maintenance Nuit"
                value={newTeamName}
                onChange={e => setNewTeamName(e.target.value)}
                className="text-input w-full text-xs"
                minLength={2}
                required
              />
              <button
                type="submit"
                disabled={createTeamMutation.isPending || newTeamName.trim().length < 2}
                className="button button-primary text-xs w-full"
              >
                {createTeamMutation.isPending ? "Création..." : "Créer cette équipe"}
              </button>
            </form>

            {/* Join Team with Code Form */}
            <form
              onSubmit={e => {
                e.preventDefault();
                if (joinCodeInput.trim().length >= 4) {
                  joinTeamMutation.mutate({ code: joinCodeInput.trim() });
                }
              }}
              className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-3"
            >
              <h3 className="text-xs font-bold text-stone-800">Rejoindre avec un code d'invitation</h3>
              <input
                type="text"
                placeholder="Ex. 4B8F9A1C"
                value={joinCodeInput}
                onChange={e => setJoinCodeInput(e.target.value.toUpperCase())}
                className="text-input w-full text-xs font-mono"
                required
              />
              <button
                type="submit"
                disabled={joinTeamMutation.isPending || joinCodeInput.trim().length < 4}
                className="button button-secondary text-xs w-full"
              >
                {joinTeamMutation.isPending ? "Recherche..." : "Rejoindre l'équipe"}
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Regenerate Invite Code Modal */}
      {showRegenModal && (
        <div className="modal-backdrop" role="presentation">
          <div className="task-modal max-w-md w-full p-6 bg-white rounded-2xl shadow-xl space-y-4">
            <h3 className="font-bold text-base text-stone-900">
              Renouveler le code d'invitation
            </h3>
            <p className="text-xs text-stone-600">
              L'ancien code deviendra immédiatement caduc. Choisissez une durée de validité :
            </p>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="expiry"
                  checked={expiresInDays === 1}
                  onChange={() => setExpiresInDays(1)}
                />
                <span>Expire dans 24 heures (Sécurité renforcée)</span>
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="expiry"
                  checked={expiresInDays === 7}
                  onChange={() => setExpiresInDays(7)}
                />
                <span>Expire dans 7 jours (Recommandé)</span>
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="expiry"
                  checked={expiresInDays === 30}
                  onChange={() => setExpiresInDays(30)}
                />
                <span>Expire dans 30 jours</span>
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="expiry"
                  checked={expiresInDays === null}
                  onChange={() => setExpiresInDays(null)}
                />
                <span>Sans expiration (Permanent)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
              <button
                type="button"
                onClick={() => setShowRegenModal(false)}
                className="button button-quiet text-xs"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => regenMutation.mutate({ expiresInDays })}
                disabled={regenMutation.isPending}
                className="button button-primary text-xs"
              >
                {regenMutation.isPending ? "Génération..." : "Générer le nouveau code"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
