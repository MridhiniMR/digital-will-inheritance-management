import React from "react";
import { LucideIcon } from "lucide-react";

export function MetricCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent = "navy",
}: {
  label: string;
  value: string | number;
  subtext?: React.ReactNode;
  icon: LucideIcon;
  accent?: "navy" | "teal" | "gold" | "slate";
}) {
  const accentMap = {
    navy: "bg-navy-900/5 text-navy-900 border-navy-900/10",
    teal: "bg-teal-50 text-teal-700 border-teal-200/70",
    gold: "bg-amber-50 text-amber-700 border-amber-200/70",
    slate: "bg-slate-100 text-slate-700 border-slate-200",
  }[accent];

  return (
    <div className="surface-card p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
        </div>
        <div className={`rounded-lg border p-2.5 ${accentMap}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {subtext && (
        <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
          {subtext}
        </div>
      )}
    </div>
  );
}
