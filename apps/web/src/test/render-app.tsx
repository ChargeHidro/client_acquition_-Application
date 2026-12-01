import { QueryClient } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router";
import type { ApiClient } from "../api/api-client.ts";
import { createMockApiClient } from "../api/mock/create-mock-api-client.ts";
import { AppProviders } from "../app/app-providers.tsx";
import { appRoutes } from "../app/app-routes.tsx";

interface RenderAppOptions {
  apiClient?: ApiClient;
}

export function testApiClient(overrides: Partial<ApiClient> = {}): ApiClient {
  return { ...createMockApiClient({ delayMs: 0 }), ...overrides };
}

export function renderApp(path: string, { apiClient = testApiClient() }: RenderAppOptions = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  render(
    <AppProviders apiClient={apiClient} queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { user: userEvent.setup(), router };
}
