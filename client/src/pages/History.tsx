import { useMemo, useState } from "react";
import { Archive, Check, History as HistoryIcon, RotateCcw, Search, XCircle } from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import TaskCard from "@/components/TaskCard";

export default function History() {
  const { data } = useWorkspace();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState<"all" | "completed" | "cancelled">("all");

  const members = data?.members ?? [];
  const closedItems = useMemo(
    () =>
      (data?.items ?? [])
        .filter(item => item.status === "completed" || item.status === "cancelled")
        .sort((a, b) => {
          const timeA = new Date(a.completedAt || a.updatedAt).getTime();
          const timeB = new Date(b.completedAt || b.updatedAt).getTime();
          return timeB - timeA;
        }),
    [data?.items]
  );

  const filteredItems = useMemo(() => {
    return closedItems.filter(item => {
      const matchesSearch =
        item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.details && item.details.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesType = filterType === "all" ? true : item.status === filterType;
      return matchesSearch && matchesType;
    });
  }, [closedItems, searchTerm, filterType]);

  const completedCount = closedItems.filter(i => i.status === "completed").length;
  const cancelledCount = closedItems.filter(i => i.status === "cancelled").length;

  return (
    <main className="page-content space-y-6">
      <div className="page-heading history-heading flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow">LA MÉMOIRE DE L’ÉQUIPE</span>
          <h1 className="text-2xl md:text-3xl font-bold text-[#14382c] tracking-tight">
            Historique & Audit
          </h1>
          <p className="text-sm text-stone-600">
            Toutes les consignes clôturées ou annulées avec leur journal d'émargement et possibilité de
            réouverture.
          </p>
        </div>
        <div className="history-count flex items-center gap-3 p-2.5 rounded-xl bg-stone-100 border border-stone-200">
          <div className="flex items-center gap-1.5 text-xs text-stone-800">
            <Check size={15} className="text-emerald-700" />
            <strong>{completedCount}</strong> terminées
          </div>
          {cancelledCount > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-stone-600 pl-2 border-l border-stone-300">
              <XCircle size={15} className="text-stone-400" />
              <strong>{cancelledCount}</strong> annulées
            </div>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white border border-[#e8e2d5]">
        <div className="flex items-center gap-2 flex-1 min-w-[220px]">
          <Search size={16} className="text-stone-400 shrink-0" />
          <input
            type="search"
            placeholder="Rechercher une consigne, un mot-clé..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full text-xs bg-transparent focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setFilterType("all")}
            className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors ${
              filterType === "all" ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            Toutes ({closedItems.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType("completed")}
            className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors ${
              filterType === "completed"
                ? "bg-stone-900 text-white"
                : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            Terminées ({completedCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterType("cancelled")}
            className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors ${
              filterType === "cancelled"
                ? "bg-stone-900 text-white"
                : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            Annulées ({cancelledCount})
          </button>
        </div>
      </div>

      <section className="task-section history-section">
        <div className="section-heading mb-4">
          <div>
            <span className="eyebrow">ARCHIVES OPÉRATIONNELLES</span>
            <h2 className="text-lg font-bold text-stone-900">
              Points archivés ({filteredItems.length})
            </h2>
          </div>
        </div>

        {filteredItems.length ? (
          <div className="task-list space-y-3">
            {filteredItems.map(item => (
              <TaskCard key={item.id} item={item} members={members} readOnly={false} />
            ))}
          </div>
        ) : (
          <div className="empty-state text-center py-12 px-4 rounded-2xl border border-dashed border-stone-300 bg-stone-50/50">
            <div className="empty-illustration inline-flex p-3 rounded-2xl bg-stone-100 text-stone-600 mb-3">
              <Archive size={26} />
            </div>
            <h3 className="text-base font-bold text-stone-800">
              {closedItems.length === 0
                ? "Votre historique est prêt."
                : "Aucune consigne ne correspond à la recherche."}
            </h3>
            <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1">
              Les consignes terminées et annulées conservent l'intégralité de leur journal d'audit et
              peuvent être réouvertes à tout moment en cas de besoin.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
