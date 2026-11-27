import { useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronRight,
  Circle,
  CircleCheck,
  Clock3,
  FileText,
  History as HistoryIcon,
  LoaderCircle,
  Paperclip,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  UserRound,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useWorkspace, type HandoffItem, type TeamMember } from "@/contexts/WorkspaceContext";
import { useAuth } from "@/_core/hooks/useAuth";

const statusLabels = {
  pending: "À prendre en charge",
  acknowledged: "Prise en charge",
  completed: "Terminée",
  cancelled: "Annulée",
} as const;

const priorityConfig = {
  low: { label: "Basse", color: "bg-stone-100 text-stone-600 border-stone-200" },
  normal: { label: "Normale", color: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  high: { label: "Haute", color: "bg-amber-50 text-amber-800 border-amber-200 font-semibold" },
  urgent: { label: "🚨 Urgente", color: "bg-red-100 text-red-800 border-red-300 font-bold animate-pulse" },
};

const dateTime = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export default function TaskCard({
  item,
  members,
  readOnly = false,
}: {
  item: HandoffItem;
  members: TeamMember[];
  readOnly?: boolean;
}) {
  const { refresh } = useWorkspace();
  const { user } = useAuth();
  const [error, setError] = useState<string | null>(null);

  // Modals state
  const [showAcknowledgeModal, setShowAcknowledgeModal] = useState(false);
  const [certifiedCheckbox, setCertifiedCheckbox] = useState(false);
  const [signatureNote, setSignatureNote] = useState("");

  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [reopenReason, setReopenReason] = useState("");

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const statusMutation = trpc.releve.setStatus.useMutation({
    onSuccess: async () => {
      await refresh();
      toast.success("État mis à jour avec succès.");
      setShowAcknowledgeModal(false);
      setShowCancelModal(false);
    },
    onError: issue => setError(issue.message),
  });

  const reopenMutation = trpc.releve.reopenItem.useMutation({
    onSuccess: async () => {
      await refresh();
      toast.success("Consigne réouverte.");
      setShowReopenModal(false);
    },
    onError: issue => setError(issue.message),
  });

  const assignMutation = trpc.releve.assignItem.useMutation({
    onSuccess: async () => {
      await refresh();
      toast.success("Responsable mis à jour.");
    },
    onError: issue => setError(issue.message),
  });

  const { data: events, isLoading: eventsLoading } = trpc.releve.getItemEvents.useQuery(
    { itemId: item.id },
    { enabled: showHistoryModal }
  );

  const isPending =
    statusMutation.isPending || assignMutation.isPending || reopenMutation.isPending;

  const next =
    item.status === "pending"
      ? "acknowledged"
      : item.status === "acknowledged"
      ? "completed"
      : null;

  const StatusIcon =
    item.status === "completed"
      ? CircleCheck
      : item.status === "acknowledged"
      ? Check
      : item.status === "cancelled"
      ? XCircle
      : Circle;

  const handleNextClick = () => {
    setError(null);
    if (next === "acknowledged") {
      // Require certified read receipt modal
      setShowAcknowledgeModal(true);
    } else if (next === "completed") {
      statusMutation.mutate({ itemId: item.id, status: "completed" });
    }
  };

  const confirmCertifiedAcknowledge = () => {
    if (!certifiedCheckbox) return;
    const certText = `Certifié lu par ${user?.name || "Équipier"} le ${dateTime.format(new Date())}${
      signatureNote.trim() ? ` — Note: ${signatureNote.trim()}` : ""
    }`;
    statusMutation.mutate({
      itemId: item.id,
      status: "acknowledged",
      acknowledgmentSignature: certText,
    });
  };

  const confirmReopen = () => {
    if (!reopenReason.trim()) return;
    reopenMutation.mutate({ itemId: item.id, reason: reopenReason.trim() });
  };

  const confirmCancel = () => {
    if (!cancelReason.trim()) return;
    statusMutation.mutate({
      itemId: item.id,
      status: "cancelled",
      statusReason: cancelReason.trim(),
    });
  };

  const changeAssignee = (value: string) => {
    setError(null);
    assignMutation.mutate({ itemId: item.id, assignedTo: value ? Number(value) : null });
  };

  // Attachments parsing
  let attachmentsList: Array<{ name: string; url: string }> = [];
  try {
    if (item.attachments) {
      attachmentsList = JSON.parse(item.attachments);
    }
  } catch {}

  // Deadline calculation
  const isOverdue =
    item.dueDate &&
    new Date(item.dueDate) < new Date() &&
    item.status !== "completed" &&
    item.status !== "cancelled";

  return (
    <>
      <article
        className={`task-card relative ${
          item.status === "completed"
            ? "task-card-complete"
            : item.status === "cancelled"
            ? "opacity-60 bg-stone-50"
            : ""
        } ${item.priority === "urgent" && item.status !== "completed" ? "border-red-300 ring-1 ring-red-200" : ""}`}
      >
        <div className={`task-status-mark status-${item.status}`}>
          <StatusIcon size={17} strokeWidth={2.1} />
        </div>

        <div className="task-main">
          <div className="task-card-top flex flex-wrap items-center gap-2">
            <span className={`status-badge status-badge-${item.status}`}>
              {statusLabels[item.status as keyof typeof statusLabels] || item.status}
            </span>

            {/* Priority Tag */}
            {item.priority && (
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full border ${
                  priorityConfig[item.priority as keyof typeof priorityConfig]?.color || ""
                }`}
              >
                {priorityConfig[item.priority as keyof typeof priorityConfig]?.label || item.priority}
              </span>
            )}

            {/* Category */}
            {item.category && item.category !== "Général" && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">
                {item.category}
              </span>
            )}

            {/* Due date */}
            {item.dueDate && (
              <span
                className={`text-[11px] flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
                  isOverdue ? "bg-red-100 text-red-800 border border-red-200" : "bg-stone-100 text-stone-700"
                }`}
              >
                <Calendar size={11} />
                {isOverdue ? "En retard : " : "Échéance : "}
                {dateTime.format(new Date(item.dueDate))}
              </span>
            )}

            <time className="ml-auto text-xs text-stone-400" dateTime={item.createdAt.toISOString()}>
              {dateTime.format(item.createdAt)}
            </time>
          </div>

          <h3 className="text-base font-semibold text-stone-900 mt-1">{item.title}</h3>
          {item.details && <p className="task-details text-xs text-stone-600 mt-1 leading-relaxed">{item.details}</p>}

          {/* Certified Read Receipt Stamp */}
          {item.acknowledgedAt && (
            <div className="mt-2.5 flex items-center gap-1.5 text-xs text-emerald-800 bg-emerald-50/80 border border-emerald-200/70 px-2.5 py-1.5 rounded-lg">
              <ShieldCheck size={14} className="text-emerald-700 shrink-0" />
              <span>
                <strong>Émargement certifié :</strong> Lu et pris en charge par{" "}
                <strong>{item.acknowledgedByName || "Équipier"}</strong> le{" "}
                {dateTime.format(new Date(item.acknowledgedAt))}
              </span>
            </div>
          )}

          {/* Attachments */}
          {attachmentsList.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {attachmentsList.map((att, i) => (
                <a
                  key={i}
                  href={att.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium transition-colors"
                >
                  <Paperclip size={11} /> {att.name}
                </a>
              ))}
            </div>
          )}

          <div className="task-meta mt-2 flex flex-wrap items-center gap-3 text-xs text-stone-500">
            <span className="task-author">Transmis par {item.createdByName}</span>
            {item.completedAt && (
              <span className="task-completed flex items-center gap-1 text-emerald-700 font-medium">
                <Check size={13} /> Clôturée le {dateTime.format(item.completedAt)}
              </span>
            )}
            {item.status === "cancelled" && item.statusReason && (
              <span className="text-red-700 font-medium">Motif d'annulation : {item.statusReason}</span>
            )}
          </div>

          {error && (
            <p className="task-error text-xs text-red-600 mt-2 bg-red-50 p-2 rounded" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="task-actions flex flex-wrap items-center gap-2 mt-3 pt-2 border-t border-stone-100">
          {/* Assignee selector */}
          {!readOnly && item.status !== "completed" && item.status !== "cancelled" ? (
            <label className="assignee-control">
              <UserRound size={15} />
              <span className="sr-only">Assigner à un membre</span>
              <select
                value={item.assignedTo ? String(item.assignedTo) : ""}
                onChange={event => changeAssignee(event.target.value)}
                disabled={isPending}
                aria-label={`Responsable de : ${item.title}`}
              >
                <option value="">Sans responsable</option>
                {members.map(member => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span className="assignee-readonly text-xs flex items-center gap-1.5 text-stone-600">
              <UserRound size={14} />
              {item.assignedToName || "Sans responsable"}
            </span>
          )}

          {/* Audit History Timeline button */}
          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="button button-quiet text-xs flex items-center gap-1 px-2.5 py-1 text-stone-600 hover:text-stone-900"
            title="Historique des modifications et audit"
          >
            <HistoryIcon size={14} />
            <span className="hidden sm:inline">Journal d'audit</span>
          </button>

          {/* Reopen Action for completed or cancelled tasks */}
          {(item.status === "completed" || item.status === "cancelled") && !readOnly && (
            <button
              type="button"
              onClick={() => setShowReopenModal(true)}
              className="button button-secondary text-xs flex items-center gap-1 px-3 py-1"
            >
              <RotateCcw size={13} />
              <span>Réouvrir</span>
            </button>
          )}

          {/* Cancel Action for active tasks */}
          {item.status !== "completed" && item.status !== "cancelled" && !readOnly && (
            <button
              type="button"
              onClick={() => setShowCancelModal(true)}
              className="button button-quiet text-xs text-stone-400 hover:text-red-700 px-2 py-1"
              title="Annuler cette consigne"
            >
              <XCircle size={14} />
            </button>
          )}

          {/* Primary Next Action */}
          {!readOnly && next && (
            <button
              className={`button task-next ${
                next === "completed" ? "button-complete" : "button-secondary"
              }`}
              onClick={handleNextClick}
              disabled={isPending}
            >
              {isPending ? (
                <LoaderCircle size={15} className="spin" />
              ) : next === "completed" ? (
                <Check size={15} />
              ) : (
                <ChevronRight size={16} />
              )}
              {next === "completed" ? "Terminer" : "Prendre en charge"}
            </button>
          )}

          {readOnly && (
            <span className="archive-mark text-xs flex items-center gap-1 text-stone-400">
              <Clock3 size={15} />
              Archive
            </span>
          )}
        </div>
      </article>

      {/* Certified Acknowledgment Modal ("Accusé de lecture certifié / Émargement numérique") */}
      {showAcknowledgeModal && (
        <div className="modal-backdrop" role="presentation">
          <div className="task-modal max-w-md w-full p-6 bg-white rounded-2xl shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200">
              <div className="flex items-center gap-2 text-emerald-800">
                <ShieldCheck size={20} />
                <h3 className="font-bold text-base">Émargement numérique & Prise en charge</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAcknowledgeModal(false)}
                className="text-stone-400 hover:text-stone-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="text-xs text-stone-600 space-y-2 bg-stone-50 p-3.5 rounded-xl border border-stone-200">
              <p>
                <strong>Consigne :</strong> {item.title}
              </p>
              {item.details && <p className="italic">"{item.details}"</p>}
              <p className="text-stone-500">
                Identité de l'opérateur connecté : <strong>{user?.name || user?.email}</strong>
              </p>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-stone-800 cursor-pointer pt-2">
              <input
                type="checkbox"
                checked={certifiedCheckbox}
                onChange={e => setCertifiedCheckbox(e.target.checked)}
                className="mt-0.5 rounded border-stone-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>
                <strong>Je certifie sur l'honneur</strong> avoir lu, compris et pris en compte
                l'ensemble des instructions opérationnelles et consignes de sécurité associées à ce point
                de relève.
              </span>
            </label>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Note de prise en charge (facultative)
              </label>
              <input
                type="text"
                placeholder="Ex. Pris en compte avec l'équipe de nuit, intervention prévue à 15h"
                value={signatureNote}
                onChange={e => setSignatureNote(e.target.value)}
                className="text-input w-full text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
              <button
                type="button"
                onClick={() => setShowAcknowledgeModal(false)}
                className="button button-quiet text-xs"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmCertifiedAcknowledge}
                disabled={!certifiedCheckbox || isPending}
                className="button button-primary text-xs flex items-center gap-1.5"
              >
                {isPending ? <LoaderCircle size={14} className="spin" /> : <ShieldCheck size={14} />}
                Signer l'accusé de lecture
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit History Timeline Modal */}
      {showHistoryModal && (
        <div className="modal-backdrop" role="presentation">
          <div className="task-modal max-w-lg w-full p-6 bg-white rounded-2xl shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200">
              <div className="flex items-center gap-2 text-stone-800">
                <HistoryIcon size={18} />
                <h3 className="font-bold text-base">Journal d'audit & Traçabilité</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="text-stone-400 hover:text-stone-600"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-stone-500 py-2 border-b border-stone-100">
              Historique complet et immuable des modifications pour : <strong>{item.title}</strong>
            </p>

            <div className="flex-1 overflow-y-auto py-3 space-y-3">
              {eventsLoading ? (
                <div className="flex justify-center p-6 text-stone-400">
                  <LoaderCircle size={20} className="spin" />
                </div>
              ) : !events || events.length === 0 ? (
                <p className="text-xs text-stone-500 text-center py-6">
                  Aucun événement enregistré pour cette consigne.
                </p>
              ) : (
                <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-stone-200">
                  {events.map(ev => (
                    <div key={ev.id} className="relative text-xs">
                      <div className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-emerald-700 ring-4 ring-white" />
                      <div className="flex items-center justify-between">
                        <strong className="text-stone-800">{ev.summary}</strong>
                        <time className="text-[10px] text-stone-400">
                          {dateTime.format(new Date(ev.createdAt))}
                        </time>
                      </div>
                      <p className="text-stone-500 text-[11px] mt-0.5">Par : {ev.userName || "Membre"}</p>
                      {ev.details && (
                        <p className="text-stone-700 mt-1 bg-stone-50 p-2 rounded border border-stone-200/80 text-[11px]">
                          {ev.details}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-stone-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="button button-secondary text-xs"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reopen Modal */}
      {showReopenModal && (
        <div className="modal-backdrop" role="presentation">
          <div className="task-modal max-w-md w-full p-6 bg-white rounded-2xl shadow-xl space-y-4">
            <h3 className="font-bold text-base text-stone-900">Réouverture de consigne</h3>
            <p className="text-xs text-stone-600">
              Veuillez expliquer la raison pour laquelle cette consigne clôturée doit être réouverte.
            </p>
            <textarea
              className="text-input text-area w-full text-xs"
              placeholder="Ex. L'anomalie est réapparue lors de la mise en service du second réacteur..."
              value={reopenReason}
              onChange={e => setReopenReason(e.target.value)}
              rows={3}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowReopenModal(false)}
                className="button button-quiet text-xs"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmReopen}
                disabled={!reopenReason.trim() || isPending}
                className="button button-primary text-xs"
              >
                Confirmer la réouverture
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Modal */}
      {showCancelModal && (
        <div className="modal-backdrop" role="presentation">
          <div className="task-modal max-w-md w-full p-6 bg-white rounded-2xl shadow-xl space-y-4">
            <h3 className="font-bold text-base text-stone-900">Annulation de consigne</h3>
            <p className="text-xs text-stone-600">
              Indiquez le motif d'annulation de ce point de relève. Cette action sera enregistrée dans
              le journal d'audit.
            </p>
            <textarea
              className="text-input text-area w-full text-xs"
              placeholder="Ex. Opération reportée par la direction de site..."
              value={cancelReason}
              onChange={e => setCancelReason(e.target.value)}
              rows={3}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="button button-quiet text-xs"
              >
                Retour
              </button>
              <button
                type="button"
                onClick={confirmCancel}
                disabled={!cancelReason.trim() || isPending}
                className="button bg-red-700 hover:bg-red-800 text-white text-xs px-4 py-2 rounded-lg"
              >
                Confirmer l'annulation
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
