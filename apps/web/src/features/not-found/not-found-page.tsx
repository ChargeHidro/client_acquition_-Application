import { Compass } from "lucide-react";
import { routePaths } from "../../app/route-paths.ts";
import { EmptyState } from "../../components/empty-state.tsx";
import { LinkButton } from "../../components/link-button.tsx";

export function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="The page you are looking for does not exist."
      action={<LinkButton to={routePaths.dashboard}>Back to dashboard</LinkButton>}
    />
  );
}
