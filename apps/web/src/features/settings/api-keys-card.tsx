import type { ApiKeyStatus, Provider } from "@caa/shared";
import { apiKeyInputSchema, providerLabels } from "@caa/shared";
import { ExternalLink, KeyRound, Trash2 } from "lucide-react";
import type { SubmitEvent } from "react";
import { useState } from "react";
import { useApiKeys, useDeleteApiKey, useSaveApiKey } from "../../api/hooks/use-api-keys.ts";
import { Badge } from "../../components/badge.tsx";
import { Button } from "../../components/button.tsx";
import { Card } from "../../components/card.tsx";
import { errorIdFor, inputClasses } from "../../components/form-styles.ts";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";
import { formatDateTime } from "../../lib/format.ts";

const keyPageUrls: Record<Provider, string> = {
  gemini: "https://aistudio.google.com/apikey",
  "google-places": "https://console.cloud.google.com/google/maps-apis/credentials",
  tavily: "https://app.tavily.com",
  hunter: "https://hunter.io/api-keys",
};

function statusText(status: ApiKeyStatus): string {
  if (!status.connected || status.updatedAt === null) return "Not saved yet.";
  return `Saved ${formatDateTime(status.updatedAt)}. Paste a new key to replace it.`;
}

interface ApiKeyRowProps {
  status: ApiKeyStatus;
}

function ApiKeyRow({ status }: ApiKeyRowProps) {
  const [key, setKey] = useState("");
  const [validationError, setValidationError] = useState<string>();
  const saveApiKey = useSaveApiKey();
  const deleteApiKey = useDeleteApiKey();
  const label = providerLabels[status.provider];
  const inputId = `api-key-${status.provider}`;
  const isBusy = saveApiKey.isPending || deleteApiKey.isPending;
  const failure = saveApiKey.error ?? deleteApiKey.error;
  const shownError = validationError ?? (failure ? errorMessage(failure) : undefined);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = apiKeyInputSchema.safeParse({ key });
    if (!result.success) {
      setValidationError(result.error.issues[0]?.message);
      return;
    }
    setValidationError(undefined);
    deleteApiKey.reset();
    saveApiKey.mutate(
      { provider: status.provider, key: result.data.key },
      {
        onSuccess: () => {
          setKey("");
        },
      },
    );
  };

  const handleRemove = () => {
    saveApiKey.reset();
    deleteApiKey.mutate(status.provider);
  };

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-medium">
          {label}
        </label>
        {status.connected ? <Badge tone="green">Connected</Badge> : <Badge>Not connected</Badge>}
      </div>
      <form
        noValidate
        onSubmit={handleSubmit}
        aria-label={`${label} API key`}
        className="flex gap-2"
      >
        <input
          id={inputId}
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="Paste the key"
          value={key}
          onChange={(event) => {
            setKey(event.target.value);
          }}
          aria-invalid={shownError !== undefined}
          aria-describedby={shownError === undefined ? undefined : errorIdFor(inputId)}
          className={inputClasses}
        />
        <Button type="submit" disabled={isBusy}>
          <KeyRound aria-hidden="true" className="size-4" />
          Save
        </Button>
      </form>
      {shownError !== undefined && (
        <p id={errorIdFor(inputId)} className="mt-1 text-xs text-rose-600">
          {shownError}
        </p>
      )}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>{saveApiKey.isSuccess ? "Key saved." : statusText(status)}</span>
        <span className="flex items-center gap-3">
          <a
            href={keyPageUrls[status.provider]}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
          >
            Get a key
            <ExternalLink aria-hidden="true" className="size-3" />
          </a>
          {status.connected && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={isBusy}
              aria-label={`Remove ${label} key`}
              className="inline-flex items-center gap-1 text-rose-600 hover:underline disabled:opacity-50"
            >
              <Trash2 aria-hidden="true" className="size-3" />
              Remove
            </button>
          )}
        </span>
      </div>
    </li>
  );
}

function ApiKeyList() {
  const apiKeys = useApiKeys();

  if (apiKeys.isPending) return <LoadingState label="Loading API keys…" />;
  if (apiKeys.isError) return <ErrorState message={errorMessage(apiKeys.error)} />;

  return (
    <ul className="divide-y divide-slate-100">
      {apiKeys.data.map((status) => (
        <ApiKeyRow key={status.provider} status={status} />
      ))}
    </ul>
  );
}

export function ApiKeysCard() {
  return (
    <Card title="Provider API keys">
      <p className="mb-4 text-sm text-slate-500">
        Keys are encrypted before they are saved and are never shown again. Only the research worker
        reads them.
      </p>
      <ApiKeyList />
    </Card>
  );
}
