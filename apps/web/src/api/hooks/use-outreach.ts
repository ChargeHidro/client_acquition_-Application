import type { DraftUpdate, OutreachState, PipelineStage } from "@caa/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../query-keys.ts";
import { useApiClient } from "../use-api-client.ts";

const DRAFTING_POLL_MS = 2_000;

function isDrafting(state: OutreachState | undefined): boolean {
  return state?.draftStatus === "drafting";
}

export function useOutreach(companyId: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: queryKeys.outreach(companyId),
    queryFn: () => client.getOutreach(companyId),
    refetchInterval: (query) => (isDrafting(query.state.data) ? DRAFTING_POLL_MS : false),
  });
}

function useOutreachMutation<Variables>(
  companyId: string,
  mutate: (variables: Variables) => Promise<OutreachState>,
  refreshCompany = false,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: mutate,
    onSuccess: async (state) => {
      queryClient.setQueryData(queryKeys.outreach(companyId), state);
      if (!refreshCompany) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allCompanies, refetchType: "all" }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
      ]);
    },
  });
}

export function useRequestDrafts(companyId: string) {
  const client = useApiClient();
  return useOutreachMutation(companyId, (step: number) => client.requestDrafts(companyId, step));
}

export function useUpdateDraft(companyId: string) {
  const client = useApiClient();
  return useOutreachMutation(
    companyId,
    ({ draftId, update }: { draftId: string; update: DraftUpdate }) =>
      client.updateDraft(companyId, draftId, update),
  );
}

export function useMarkDraftSent(companyId: string) {
  const client = useApiClient();
  return useOutreachMutation(
    companyId,
    (draftId: string) => client.markDraftSent(companyId, draftId),
    true,
  );
}

export function useAddNote(companyId: string) {
  const client = useApiClient();
  return useOutreachMutation(companyId, (body: string) => client.addNote(companyId, body));
}

export function useSetPipelineStage(companyId: string) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (stage: PipelineStage) => client.setPipelineStage(companyId, stage),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allCompanies, refetchType: "all" }),
        queryClient.invalidateQueries({ queryKey: queryKeys.outreach(companyId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
      ]),
  });
}

export function useFollowUpsDue() {
  const client = useApiClient();
  return useQuery({
    queryKey: queryKeys.followUpsDue,
    queryFn: () => client.listFollowUpsDue(),
  });
}
