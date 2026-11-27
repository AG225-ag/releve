import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CircleCheck,
  CircleDashed,
  Download,
  Filter as FilterIcon,
  Plus,
  Shield,
  Sparkles,
} from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import TaskCard from "@/components/TaskCard";
import TaskDialog from "@/components/TaskDialog";
import WorkspaceSetup from "@/components/WorkspaceSetup";
import { useAuth } from "@/_core/hooks/useAuth";
import { todayLabel } from "@/lib/format";

type Filter = "all" | "urgent" | "pending" | "acknowledged";

export default function Home() {
  const { data } = useWorkspace();
  const { user } = useAuth();
  const [filter, setFilter] = useState<Filter>("all");
  const [showDialog, setShowDialog] = useState(false);

  // If user has no team yet, show the setup flow
  if (!data?.team) {
    return <WorkspaceSetup user={user ?? {}} />;
  }

  const items = data?.items ?? [];
  const members = data?.members ?? [];
  const activeItems = useMemo(
    () => items.filter(item => item.status !== "completed" && item.status !== "cancelled"),
    [items]
  );

  const pendingCount = activeItems.filter(item => item.status === "pending").length;
  const acknowledgedCount = activeItems.filter(item => item.status === "acknowledged").length;
  const completedCount = items.filter(item => item.status === "completed").length;
  const urgentCount = activeItems.filter(item => item.priority === "urgent").length;

  const overdueCount = activeItems.filter(
    item => item.dueDate && new Date(item.dueDate) < new Date()
  ).length;

  const filteredItems = useMemo(() => {
    if (filter === "all") return activeItems;
    if (filter === "urgent") return activeItems.filter(item => item.priority === "urgent");
    return activeItems.filter(item => item.status === filter);
  }, [activeItems, filter]);

  const exportReport = () => {
    const reportData = {
      team: data.team?.name,
      exportedAt: new Date().toISOString(),
      activeItemsCount: activeItems.length,
      urgentCount,
      overdueCount,
      items: activeItems.map(i => ({
        id: i.id,
        title: i.title,
        status: i.status,
        priority: i.priority,
        category: i.category,
        dueDate: i.dueDate,
        assignedTo: i.assignedToName,
        certifiedBy: i.acknowledgedByName,
        certifiedAt: i.acknowledgedAt,
      })),
    };
    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `releve-${data.team?.name || "equipe"}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="page-content space-y-6">
      <div className="page-heading flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow flex items-center gap-1.5">
            <Shield size={13} /> {todayLabel} · {data.team.name.toUpperCase()}
          </span>
          <h1 className="text-2xl md:text-3xl font-bold text-[#14382c] tracking-tight">
            La relève, en toute clarté.
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Traçabilité, émargements numériques et passage de relais rigoureux entre équipes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportReport}
            className="button button-secondary text-xs flex items-center gap-1.5 py-2 px-3"
            title="Exporter le rapport d'audit"
          >
            <Download size={14} /> Exporter
          </button>
          <button
            className="button button-primary new-task-button flex items-center gap-1.5 py-2 px-4 font-medium"
            onClick={() => setShowDialog(true)}
          >
            <Plus size={17} />
            <span>Nouvelle consigne</span>
          </button>
        </div>
      </div>

      {/* Urgent Alert Banner */}
      {urgentCount > 0 && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between text-xs text-red-900">
          <div className="flex items-center gap-2.5">
            <AlertTriangle size={18} className="text-red-600 shrink-0" />
            <span>
              <strong>Alerte prioritaire :</strong> {urgentCount} consigne{urgentCount > 1 ? "s" : ""}{" "}
              urgente{urgentCount > 1 ? "s" : ""} requièrent une prise en charge immédiate.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFilter("urgent")}
            className="px-2.5 py-1 rounded bg-red-600 text-white font-medium hover:bg-red-700 transition-colors"
          >
            Voir les urgences
          </button>
        </div>
      )}

      {/* Summary KPI Cards Strip */}
      <section className="summary-strip" aria-label="Résumé de la relève">
        <div className="summary-item summary-item-main">
          <span className="summary-icon">
            <CircleDashed size={19} />
          </span>
          <div>
            <span className="summary-number">{pendingCount}</span>
            <span className="summary-label">À prendre en charge</span>
          </div>
        </div>
        <div className="summary-divider" />
        <div className="summary-item">
          <span className="summary-icon icon-soft">
            <ArrowUpRight size={19} />
          </span>
          <div>
            <span className="summary-number">{acknowledgedCount}</span>
            <span className="summary-label">En cours certifiées</span>
          </div>
        </div>
        <div className="summary-divider" />
        <div className="summary-item">
          <span className="summary-icon icon-success">
            <CircleCheck size={19} />
          </span>
          <div>
            <span className="summary-number">{completedCount}</span>
            <span className="summary-label">Terminées</span>
          </div>
        </div>
        <div className="summary-note">
          <Sparkles size={16} />
          {overdueCount > 0
            ? `⚠️ ${overdueCount} point${overdueCount > 1 ? "s" : ""} en retard sur l'échéance.`
            : pendingCount > 0
            ? `${pendingCount} point${pendingCount > 1 ? "s" : ""} attend${pendingCount > 1 ? "ent" : ""} un relais.`
            : "Tout est à jour."}
        </div>
      </section>

      {/* Task Board Section */}
      <section className="task-section">
        <div className="section-heading flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <span className="eyebrow">TABLEAU DES CONSIGNES</span>
            <h2 className="text-lg font-bold text-stone-900">Points en cours de suivi</h2>
          </div>
          <div className="filter-tabs flex gap-1" role="tablist" aria-label="Filtrer les consignes">
            <button
              role="tab"
              aria-selected={filter === "all"}
              className={filter === "all" ? "filter-tab is-active" : "filter-tab"}
              onClick={() => setFilter("all")}
            >
              Toutes <span>{activeItems.length}</span>
            </button>
            {urgentCount > 0 && (
              <button
                role="tab"
                aria-selected={filter === "urgent"}
                className={`filter-tab ${filter === "urgent" ? "is-active bg-red-100 text-red-900" : "text-red-700"}`}
                onClick={() => setFilter("urgent")}
              >
                🚨 Urgentes <span>{urgentCount}</span>
              </button>
            )}
            <button
              role="tab"
              aria-selected={filter === "pending"}
              className={filter === "pending" ? "filter-tab is-active" : "filter-tab"}
              onClick={() => setFilter("pending")}
            >
              À prendre <span>{pendingCount}</span>
            </button>
            <button
              role="tab"
              aria-selected={filter === "acknowledged"}
              className={filter === "acknowledged" ? "filter-tab is-active" : "filter-tab"}
              onClick={() => setFilter("acknowledged")}
            >
              En cours <span>{acknowledgedCount}</span>
            </button>
          </div>
        </div>

        {filteredItems.length > 0 ? (
          <div className="task-list space-y-3">
            {filteredItems.map(item => (
              <TaskCard key={item.id} item={item} members={members} />
            ))}
          </div>
        ) : (
          <div className="empty-state text-center py-12 px-4 rounded-2xl border border-dashed border-stone-300 bg-stone-50/50">
            <div className="empty-illustration inline-flex p-3 rounded-2xl bg-emerald-100 text-emerald-800 mb-3">
              <CircleCheck size={28} />
            </div>
            <h3 className="text-base font-bold text-stone-800">
              {activeItems.length === 0 ? "La relève est à jour." : "Aucun point dans cette vue."}
            </h3>
            <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1 mb-4">
              {activeItems.length === 0
                ? "Ajoutez une consigne pour que la prochaine équipe sache exactement quoi reprendre."
                : "Changez de filtre pour retrouver les autres consignes actives."}
            </p>
            {activeItems.length === 0 && (
              <button
                className="button button-secondary text-xs inline-flex items-center gap-1.5"
                onClick={() => setShowDialog(true)}
              >
                <Plus size={16} /> Ajouter le premier point
              </button>
            )}
          </div>
        )}
      </section>

      {showDialog && <TaskDialog members={members} onClose={() => setShowDialog(false)} />}
    </main>
  );
}
