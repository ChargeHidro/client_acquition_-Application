import type { ResearchRun, ResearchTarget } from "@caa/shared";
import { isRunActive } from "@caa/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../query-keys.ts";
import { useApiClient } from "../use-api-client.ts";

const ACTIVE_RUN_REFRESH_MS = 3000;

function refreshWhileActive(runs: ResearchRun[] | undefined): number | false {
  return runs?.some((run) => isRunActive(run.status)) ? ACTIVE_RUN_REFRESH_MS : false;
}

export function useResearchRuns() {
  const client = useApiClient();
  return useQuery({
    queryKey: queryKeys.researchRuns,
    queryFn: () => client.listResearchRuns(),
    refetchInterval: (query) => refreshWhileActive(query.state.data),
  });
}

export function useStartResearchRun() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (target: ResearchTarget) => client.startResearchRun(target),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.researchRuns }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
      ]),
  });
}
