import type { FieldErrors, Profile, ServiceType } from "@caa/shared";
import {
  DEFAULT_COMPANY_COUNT,
  DEFAULT_HUNTER_MINIMUM_SCORE,
  firstFieldErrors,
  profileSchema,
  serviceLabels,
  serviceTypes,
} from "@caa/shared";
import { Save } from "lucide-react";
import type { ChangeEvent, SubmitEvent } from "react";
import { useState } from "react";
import { useUpdateProfile } from "../../api/hooks/use-profile.ts";
import { Button } from "../../components/button.tsx";
import { Card } from "../../components/card.tsx";
import { Field } from "../../components/field.tsx";
import { errorIdFor, inputClasses } from "../../components/form-styles.ts";
import { ErrorState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";

interface ProfileFormValues {
  fullName: string;
  businessName: string;
  positioning: string;
  offer: string;
  services: ServiceType[];
  portfolioLinks: string;
  hunterMinimumScore: string;
  defaultCompanyCount: string;
}

type TextField = Exclude<keyof ProfileFormValues, "services">;

const emptyFormValues: ProfileFormValues = {
  fullName: "",
  businessName: "",
  positioning: "",
  offer: "",
  services: [],
  portfolioLinks: "",
  hunterMinimumScore: String(DEFAULT_HUNTER_MINIMUM_SCORE),
  defaultCompanyCount: String(DEFAULT_COMPANY_COUNT),
};

function toFormValues(profile: Profile | null): ProfileFormValues {
  if (!profile) return emptyFormValues;
  return {
    ...profile,
    portfolioLinks: profile.portfolioLinks.join("\n"),
    hunterMinimumScore: String(profile.hunterMinimumScore),
    defaultCompanyCount: String(profile.defaultCompanyCount),
  };
}

function toNumber(text: string): number {
  return text.trim() === "" ? Number.NaN : Number(text);
}

function toProfileInput(values: ProfileFormValues) {
  return {
    ...values,
    portfolioLinks: values.portfolioLinks
      .split("\n")
      .map((link) => link.trim())
      .filter((link) => link !== ""),
    hunterMinimumScore: toNumber(values.hunterMinimumScore),
    defaultCompanyCount: toNumber(values.defaultCompanyCount),
  };
}

interface ProfileFormProps {
  profile: Profile | null;
}

export function ProfileForm({ profile }: ProfileFormProps) {
  const [values, setValues] = useState(() => toFormValues(profile));
  const [errors, setErrors] = useState<FieldErrors>({});
  const updateProfile = useUpdateProfile();

  const fieldProps = (field: TextField) => ({
    id: field,
    name: field,
    value: values[field],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
    },
    "aria-invalid": errors[field] !== undefined,
    "aria-describedby": errors[field] === undefined ? undefined : errorIdFor(field),
    className: inputClasses,
  });

  const toggleService = (service: ServiceType) => {
    setValues((current) => ({
      ...current,
      services: current.services.includes(service)
        ? current.services.filter((selected) => selected !== service)
        : [...current.services, service],
    }));
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = profileSchema.safeParse(toProfileInput(values));
    if (!result.success) {
      setErrors(firstFieldErrors(result.error));
      return;
    }
    setErrors({});
    updateProfile.mutate(result.data);
  };

  return (
    <Card title="Your profile">
      <form noValidate onSubmit={handleSubmit} aria-label="Your profile" className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name" htmlFor="fullName" error={errors.fullName}>
            <input {...fieldProps("fullName")} autoComplete="name" />
          </Field>
          <Field
            label="Business name (optional)"
            htmlFor="businessName"
            error={errors.businessName}
          >
            <input {...fieldProps("businessName")} autoComplete="organization" />
          </Field>
        </div>

        <Field
          label="Positioning"
          htmlFor="positioning"
          error={errors.positioning}
          hint="One or two sentences on what you build. Outreach messages will use it."
        >
          <textarea {...fieldProps("positioning")} rows={3} />
        </Field>

        <Field
          label="Your offer (optional)"
          htmlFor="offer"
          error={errors.offer}
          hint="The first step you offer, such as a free 30-minute call, then a paid pilot from ₹50k. Every message ends with it."
        >
          <textarea {...fieldProps("offer")} rows={2} />
        </Field>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Services you sell</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {serviceTypes.map((service) => (
              <label key={service} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={values.services.includes(service)}
                  onChange={() => {
                    toggleService(service);
                  }}
                  className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                />
                {serviceLabels[service]}
              </label>
            ))}
          </div>
          {errors.services !== undefined && (
            <p className="mt-1 text-xs text-rose-600">{errors.services}</p>
          )}
        </fieldset>

        <Field
          label="Portfolio links"
          htmlFor="portfolioLinks"
          error={errors.portfolioLinks}
          hint="One full URL per line."
        >
          <textarea {...fieldProps("portfolioLinks")} rows={3} placeholder="https://…" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Minimum score for Hunter lookups"
            htmlFor="hunterMinimumScore"
            error={errors.hunterMinimumScore}
            hint="Hunter credits are only spent on leads at or above this score."
          >
            <input {...fieldProps("hunterMinimumScore")} type="number" inputMode="numeric" />
          </Field>
          <Field
            label="Default companies per run"
            htmlFor="defaultCompanyCount"
            error={errors.defaultCompanyCount}
          >
            <input {...fieldProps("defaultCompanyCount")} type="number" inputMode="numeric" />
          </Field>
        </div>

        {updateProfile.isError && <ErrorState message={errorMessage(updateProfile.error)} />}

        <div className="flex items-center gap-4">
          <Button type="submit" disabled={updateProfile.isPending}>
            <Save aria-hidden="true" className="size-4" />
            {updateProfile.isPending ? "Saving…" : "Save profile"}
          </Button>
          {updateProfile.isSuccess && (
            <p role="status" className="text-sm text-emerald-700">
              Profile saved.
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
