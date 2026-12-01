import { useContext } from "react";
import type { ApiClient } from "./api-client.ts";
import { ApiClientContext } from "./api-client-context.ts";

export function useApiClient(): ApiClient {
  const client = useContext(ApiClientContext);
  if (!client) throw new Error("useApiClient must be used inside AppProviders");
  return client;
}
