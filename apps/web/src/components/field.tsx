import type { ReactNode } from "react";
import { errorIdFor } from "./form-styles.ts";

interface FieldProps {
  label: string;
  htmlFor: string;
  error?: string | undefined;
  hint?: string;
  children: ReactNode;
}

export function Field({ label, htmlFor, error, hint, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {hint !== undefined && error === undefined && (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      )}
      {error !== undefined && (
        <p id={errorIdFor(htmlFor)} className="mt-1 text-xs text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
