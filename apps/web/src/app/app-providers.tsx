import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { ApiClient } from "../api/api-client.ts";
import { ApiClientContext } from "../api/api-client-context.ts";

interface AppProvidersProps {
  apiClient: ApiClient;
  queryClient: QueryClient;
  children: ReactNode;
}

export function AppProviders({ apiClient, queryClient, children }: AppProvidersProps) {
  return (
    <ApiClientContext value={apiClient}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ApiClientContext>
  );
}
