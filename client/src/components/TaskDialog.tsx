import { useState, type FormEvent } from "react";
import { AlertTriangle, Calendar, FileText, LoaderCircle, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useWorkspace } from "@/contexts/WorkspaceContext";

export default function TaskDialog({
  members,
  onClose,
}: {
  members: Array<{ id: number; name: string }>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [priority, setPriority] = useState<"low" | "normal" | "high" | "urgent">("normal");
  const [category, setCategory] = useState("Général");
  const [dueDate, setDueDate] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachments, setAttachments] = useState<Array<{ name: string; url: string }>>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const { refresh } = useWorkspace();
  const createItem = trpc.releve.createItem.useMutation({
    onSuccess: async () => {
      await refresh();
      toast.success("Consigne ajoutée à la relève.");
      onClose();
    },
    onError: error => setFormError(error.message),
  });

  const addAttachment = () => {
    if (attachmentName.trim() && attachmentUrl.trim()) {
      setAttachments(prev => [...prev, { name: attachmentName.trim(), url: attachmentUrl.trim() }]);
      setAttachmentName("");
      setAttachmentUrl("");
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const setQuickDeadline = (hours: number) => {
    const d = new Date(Date.now() + hours * 3600 * 1000);
    // Format to YYYY-MM-DDTHH:mm
    const pad = (n: number) => n.toString().padStart(2, "0");
    const formatted = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    setDueDate(formatted);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const isoDueDate = dueDate ? new Date(dueDate).toISOString() : undefined;

    createItem.mutate({
      title,
      details,
      priority,
      category,
      dueDate: isoDueDate,
      assignedTo: assignedTo ? Number(assignedTo) : null,
      attachments: attachments.length > 0 ? JSON.stringify(attachments) : undefined,
    });
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="task-modal max-w-lg w-full max-h-[90vh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
      >
        <div className="modal-header">
          <div>
            <span className="eyebrow">TRANSMISSION DE CONSIGNE</span>
            <h2 id="task-modal-title">Nouvelle consigne opérationnelle</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Fermer">
            <X size={19} />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="task-title" className="block text-xs font-semibold text-stone-700 mb-1">
              Titre de la consigne <span className="required-mark">*</span>
            </label>
            <input
              id="task-title"
              className="text-input w-full"
              autoFocus
              value={title}
              onChange={event => setTitle(event.target.value)}
              placeholder="Ex. Relever les compteurs de pression à 14h"
              maxLength={160}
              minLength={2}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="task-priority" className="block text-xs font-semibold text-stone-700 mb-1">
                Priorité
              </label>
              <select
                id="task-priority"
                className="text-input select-input w-full"
                value={priority}
                onChange={e => setPriority(e.target.value as any)}
              >
                <option value="low">Basse (Information)</option>
                <option value="normal">Normale (Standard)</option>
                <option value="high">Haute (Importante)</option>
                <option value="urgent">🚨 Urgente (Prioritaire)</option>
              </select>
            </div>
            <div>
              <label htmlFor="task-category" className="block text-xs font-semibold text-stone-700 mb-1">
                Catégorie
              </label>
              <select
                id="task-category"
                className="text-input select-input w-full"
                value={category}
                onChange={e => setCategory(e.target.value)}
              >
                <option value="Général">Général</option>
                <option value="Sécurité">Sécurité & Vigilance</option>
                <option value="Maintenance">Maintenance & Travaux</option>
                <option value="Exploitation">Exploitation / Production</option>
                <option value="Livraison">Livraison & Fournisseurs</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="task-duedate" className="block text-xs font-semibold text-stone-700">
                Échéance / Heure limite
              </label>
              <div className="flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setQuickDeadline(2)}
                  className="px-2 py-0.5 rounded bg-stone-100 hover:bg-stone-200 text-stone-700"
                >
                  +2h
                </button>
                <button
                  type="button"
                  onClick={() => setQuickDeadline(8)}
                  className="px-2 py-0.5 rounded bg-stone-100 hover:bg-stone-200 text-stone-700"
                >
                  +8h (Fin de poste)
                </button>
                <button
                  type="button"
                  onClick={() => setQuickDeadline(24)}
                  className="px-2 py-0.5 rounded bg-stone-100 hover:bg-stone-200 text-stone-700"
                >
                  Demain
                </button>
              </div>
            </div>
            <input
              id="task-duedate"
              type="datetime-local"
              className="text-input w-full text-xs"
              value={dueDate}
              onChange={e => setDueDate(e.target.value)}
            />
          </div>

          <div>
            <div className="label-row flex justify-between text-xs text-stone-500 mb-1">
              <label htmlFor="task-details" className="font-semibold text-stone-700">
                Instructions & Contexte détaillé
              </label>
              <span>{details.length}/2000</span>
            </div>
            <textarea
              id="task-details"
              className="text-input text-area w-full"
              value={details}
              onChange={event => setDetails(event.target.value)}
              placeholder="Indiquez les procédures, précautions de sécurité, personnes à contacter..."
              maxLength={2000}
              rows={3}
            />
          </div>

          <div>
            <label htmlFor="task-assignee" className="block text-xs font-semibold text-stone-700 mb-1">
              Assigner à un membre de l'équipe
            </label>
            <select
              id="task-assignee"
              className="text-input select-input w-full"
              value={assignedTo}
              onChange={event => setAssignedTo(event.target.value)}
            >
              <option value="">À assigner plus tard / Prise en charge libre</option>
              {members.map(member => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </div>

          {/* Attachments Section */}
          <div className="pt-2 border-t border-stone-200/60">
            <span className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1.5">
              <Paperclip size={13} /> Pièces jointes & Documents liés
            </span>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                placeholder="Nom du document"
                value={attachmentName}
                onChange={e => setAttachmentName(e.target.value)}
                className="text-input text-xs flex-1"
              />
              <input
                type="url"
                placeholder="Lien URL (ex: https://...)"
                value={attachmentUrl}
                onChange={e => setAttachmentUrl(e.target.value)}
                className="text-input text-xs flex-1"
              />
              <button
                type="button"
                onClick={addAttachment}
                className="button button-secondary text-xs px-3"
              >
                Ajouter
              </button>
            </div>
            {attachments.length > 0 && (
              <div className="space-y-1">
                {attachments.map((att, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-xs p-1.5 rounded bg-stone-100 border border-stone-200"
                  >
                    <span className="truncate text-stone-700 font-medium">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => removeAttachment(i)}
                      className="text-stone-400 hover:text-red-600 ml-2"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {formError && (
            <p className="form-error text-xs text-red-600 bg-red-50 p-2 rounded" role="alert">
              {formError}
            </p>
          )}

          <div className="modal-actions pt-2 flex justify-end gap-2">
            <button type="button" className="button button-quiet" onClick={onClose}>
              Annuler
            </button>
            <button
              type="submit"
              className="button button-primary"
              disabled={createItem.isPending || title.trim().length < 2}
            >
              {createItem.isPending ? <LoaderCircle size={16} className="spin" /> : null}
              Transmettre la consigne
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
