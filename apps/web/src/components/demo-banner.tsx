import { FlaskConical } from "lucide-react";

export function DemoBanner() {
  return (
    <div className="mb-6 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <FlaskConical aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <p>
        <span className="font-semibold">Demo mode.</span> These companies are fictional and your
        changes reset when you reload the page. Run <code>npm run dev</code> to use your real data.
      </p>
    </div>
  );
}
