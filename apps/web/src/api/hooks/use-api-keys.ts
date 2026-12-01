import type { Provider } from "@caa/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../query-keys.ts";
import { useApiClient } from "../use-api-client.ts";

export function useApiKeys() {
  const client = useApiClient();
  return useQuery({
    queryKey: queryKeys.apiKeys,
    queryFn: () => client.listApiKeys(),
  });
}

interface SaveApiKeyInput {
  provider: Provider;
  key: string;
}

export function useSaveApiKey() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ provider, key }: SaveApiKeyInput) => client.saveApiKey(provider, key),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.apiKeys }),
  });
}

export function useDeleteApiKey() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (provider: Provider) => client.deleteApiKey(provider),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.apiKeys }),
  });
}
