import { QueryClient } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createBrowserRouter } from "react-router";
import type { ApiClient } from "./api/api-client.ts";
import { createHttpApiClient } from "./api/http/create-http-api-client.ts";
import { createMockApiClient } from "./api/mock/create-mock-api-client.ts";
import { AppProviders } from "./app/app-providers.tsx";
import { appRoutes } from "./app/app-routes.tsx";
import "./index.css";
import { isNotFound } from "./lib/errors.ts";

const QUERY_STALE_TIME_MS = 30_000;
const MAX_QUERY_RETRIES = 3;
const DEMO_MODE = "demo";

function shouldRetry(failureCount: number, error: unknown): boolean {
  return !isNotFound(error) && failureCount < MAX_QUERY_RETRIES;
}

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element #root not found");
}

const router = createBrowserRouter(appRoutes);
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: QUERY_STALE_TIME_MS, retry: shouldRetry } },
});
const apiClient: ApiClient =
  import.meta.env.MODE === DEMO_MODE ? createMockApiClient() : createHttpApiClient();

createRoot(rootElement).render(
  <StrictMode>
    <AppProviders apiClient={apiClient} queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
