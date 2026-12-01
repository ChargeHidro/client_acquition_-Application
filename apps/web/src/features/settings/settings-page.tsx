import { useProfile } from "../../api/hooks/use-profile.ts";
import { PageHeader } from "../../components/page-header.tsx";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";
import { ApiKeysCard } from "./api-keys-card.tsx";
import { ProfileForm } from "./profile-form.tsx";

function ProfileSection() {
  const profile = useProfile();

  if (profile.isPending) return <LoadingState label="Loading profile…" />;
  if (profile.isError) return <ErrorState message={errorMessage(profile.error)} />;

  return <ProfileForm profile={profile.data} />;
}

export function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Your profile, services, portfolio and provider API keys."
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <ProfileSection />
        <ApiKeysCard />
      </div>
    </>
  );
}
