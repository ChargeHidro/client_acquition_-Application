import { PageHeader } from "../../components/page-header.tsx";
import { ResearchForm } from "./research-form.tsx";
import { ResearchRunList } from "./research-run-list.tsx";

export function ResearchPage() {
  return (
    <>
      <PageHeader
        title="Research"
        description="Choose an industry, area and service, and let the agent find matching companies."
      />
      <div className="space-y-6">
        <ResearchForm />
        <ResearchRunList />
      </div>
    </>
  );
}
