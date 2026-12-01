import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../query-keys.ts";
import { useApiClient } from "../use-api-client.ts";

export function useDashboardSummary() {
  const client = useApiClient();
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => client.getDashboardSummary(),
  });
}
