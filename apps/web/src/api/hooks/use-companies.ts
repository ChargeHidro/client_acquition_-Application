import type { ReviewStatus } from "@caa/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../query-keys.ts";
import { useApiClient } from "../use-api-client.ts";

interface ReviewDecision {
  companyId: string;
  status: ReviewStatus;
}

export function useCompanies(reviewStatus: ReviewStatus) {
  const client = useApiClient();
  return useQuery({
    queryKey: queryKeys.companies(reviewStatus),
    queryFn: () => client.listCompanies({ reviewStatus }),
  });
}

export function useCompany(companyId: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: queryKeys.company(companyId),
    queryFn: () => client.getCompany(companyId),
  });
}

export function useSetReviewStatus() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ companyId, status }: ReviewDecision) =>
      client.setReviewStatus(companyId, status),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allCompanies, refetchType: "all" }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
      ]),
  });
}
