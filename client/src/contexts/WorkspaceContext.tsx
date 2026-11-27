import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";
import { trpc } from "@/lib/trpc";

type RouterOutputs = inferRouterOutputs<AppRouter>;
export type WorkspaceData = NonNullable<RouterOutputs["releve"]["workspace"]>;
export type HandoffItem = WorkspaceData["items"][number];
export type TeamMember = WorkspaceData["members"][number];
export type NotificationItem = WorkspaceData["notifications"][number];
export type UserTeam = WorkspaceData["userTeams"][number];

type WorkspaceContextValue = {
  data: WorkspaceData | undefined;
  isLoading: boolean;
  errorMessage: string | null;
  refresh: () => Promise<void>;
  switchTeam: (teamId: number) => Promise<void>;
  selectedTeamId: number | null;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const query = trpc.releve.workspace.useQuery(
    selectedTeamId ? { teamId: selectedTeamId } : undefined,
    { retry: false }
  );
  const switchMutation = trpc.releve.switchTeam.useMutation();
  const utils = trpc.useUtils();

  const refresh = useCallback(async () => {
    await utils.releve.workspace.invalidate();
    await utils.releve.myTeams.invalidate();
  }, [utils]);

  const switchTeam = useCallback(
    async (teamId: number) => {
      setSelectedTeamId(teamId);
      await switchMutation.mutateAsync({ teamId });
      await refresh();
    },
    [switchMutation, refresh]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        data: query.data,
        isLoading: query.isLoading,
        errorMessage: query.error?.message ?? null,
        refresh,
        switchTeam,
        selectedTeamId,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace doit être utilisé dans WorkspaceProvider.");
  return value;
}
