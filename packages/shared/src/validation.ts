import type { ZodError } from "zod";

export type FieldErrors = Partial<Record<string, string>>;

export function firstFieldErrors(error: ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== "string" || field in errors) continue;
    errors[field] = issue.message;
  }
  return errors;
}
