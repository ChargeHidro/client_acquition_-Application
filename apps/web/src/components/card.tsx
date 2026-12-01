import type { ReactNode } from "react";

interface CardProps {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Card({ title, action, children, className = "" }: CardProps) {
  const hasHeader = title !== undefined || action !== undefined;
  return (
    <section className={`rounded-xl border border-slate-200 bg-white p-5 ${className}`}>
      {hasHeader && (
        <div className="mb-4 flex items-center justify-between gap-4">
          {title !== undefined && <h2 className="text-sm font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
