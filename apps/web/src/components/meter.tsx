type MeterTone = "indigo" | "amber" | "green";

const meterToneClasses: Record<MeterTone, string> = {
  indigo: "bg-indigo-500",
  amber: "bg-amber-500",
  green: "bg-emerald-500",
};

interface MeterProps {
  label: string;
  value: number;
  max: number;
  tone?: MeterTone;
}

export function Meter({ label, value, max, tone = "indigo" }: MeterProps) {
  const percent = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
    >
      <div
        className={`h-full rounded-full ${meterToneClasses[tone]}`}
        style={{ width: `${String(percent)}%` }}
      />
    </div>
  );
}
