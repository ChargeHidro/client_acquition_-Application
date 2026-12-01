import type { FieldErrors } from "@caa/shared";
import { firstFieldErrors, researchTargetSchema, serviceLabels, serviceTypes } from "@caa/shared";
import { Play } from "lucide-react";
import type { ChangeEvent, SubmitEvent } from "react";
import { useState } from "react";
import { useStartResearchRun } from "../../api/hooks/use-research-runs.ts";
import { Button } from "../../components/button.tsx";
import { Card } from "../../components/card.tsx";
import { Field } from "../../components/field.tsx";
import { errorIdFor, inputClasses } from "../../components/form-styles.ts";
import { ErrorState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";

const areaSuggestions = [
  "All India",
  "Delhi NCR",
  "Pune",
  "Chennai",
  "Ahmedabad",
  "Rajkot",
  "Ludhiana",
  "Coimbatore",
  "Tiruppur",
  "Surat",
  "Indore",
  "Hyderabad",
];

interface ResearchFormValues {
  industry: string;
  area: string;
  service: string;
  minimumProjectValueLakh: string;
  companyCount: string;
}

type ResearchFormField = keyof ResearchFormValues;

const initialValues: ResearchFormValues = {
  industry: "",
  area: "",
  service: "erp-crm",
  minimumProjectValueLakh: "5",
  companyCount: "20",
};

const industrySuggestions = [
  "Manufacturing",
  "Logistics",
  "Healthcare",
  "Education",
  "Retail & distribution",
  "Real estate",
];

function toNumber(text: string): number {
  return text.trim() === "" ? Number.NaN : Number(text);
}

function toTarget(values: ResearchFormValues) {
  return {
    ...values,
    minimumProjectValueLakh: toNumber(values.minimumProjectValueLakh),
    companyCount: toNumber(values.companyCount),
  };
}

export function ResearchForm() {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const startRun = useStartResearchRun();

  const updateField =
    (field: ResearchFormField) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
    };

  const fieldProps = (field: ResearchFormField) => ({
    id: field,
    name: field,
    value: values[field],
    onChange: updateField(field),
    "aria-invalid": errors[field] !== undefined,
    "aria-describedby": errors[field] === undefined ? undefined : errorIdFor(field),
    className: inputClasses,
  });

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = researchTargetSchema.safeParse(toTarget(values));
    if (!result.success) {
      setErrors(firstFieldErrors(result.error));
      return;
    }
    setErrors({});
    startRun.mutate(result.data);
  };

  return (
    <Card title="New research">
      <form noValidate onSubmit={handleSubmit} aria-label="New research" className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Industry" htmlFor="industry" error={errors.industry}>
            <input
              {...fieldProps("industry")}
              list="industry-suggestions"
              placeholder="e.g. Manufacturing"
            />
            <datalist id="industry-suggestions">
              {industrySuggestions.map((industry) => (
                <option key={industry} value={industry} />
              ))}
            </datalist>
          </Field>
          <Field
            label="Area"
            htmlFor="area"
            error={errors.area}
            hint="Choose All India to search the industry's main hubs across the country."
          >
            <input {...fieldProps("area")} placeholder="e.g. Delhi NCR" list="area-suggestions" />
            <datalist id="area-suggestions">
              {areaSuggestions.map((area) => (
                <option key={area} value={area} />
              ))}
            </datalist>
          </Field>
          <Field label="Service to sell" htmlFor="service" error={errors.service}>
            <select {...fieldProps("service")}>
              {serviceTypes.map((service) => (
                <option key={service} value={service}>
                  {serviceLabels[service]}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Minimum value (₹ lakh)"
              htmlFor="minimumProjectValueLakh"
              error={errors.minimumProjectValueLakh}
            >
              <input {...fieldProps("minimumProjectValueLakh")} type="number" inputMode="numeric" />
            </Field>
            <Field label="Companies to find" htmlFor="companyCount" error={errors.companyCount}>
              <input {...fieldProps("companyCount")} type="number" inputMode="numeric" />
            </Field>
          </div>
        </div>

        {startRun.isError && <ErrorState message={errorMessage(startRun.error)} />}

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={startRun.isPending}>
            <Play aria-hidden="true" className="size-4" />
            {startRun.isPending ? "Starting…" : "Start research"}
          </Button>
          {startRun.isSuccess && (
            <p role="status" className="text-sm text-emerald-700">
              Research queued. It now appears in the list below.
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
