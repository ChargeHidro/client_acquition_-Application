import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../query-keys.ts";
import { useApiClient } from "../use-api-client.ts";

export function useProviderUsage() {
  const client = useApiClient();
  return useQuery({
    queryKey: queryKeys.providerUsage,
    queryFn: () => client.listProviderUsage(),
  });
}
