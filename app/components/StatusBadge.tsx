import React from "react";

type BadgeVariant =
  | "FINALIZED"
  | "DRAFT"
  | "REVOKED"
  | "SUPERSEDED"
  | "ACCEPTED"
  | "PROPOSED"
  | "DECLINED"
  | "REMOVED"
  | "PAID"
  | "APPROVED"
  | "UNDER_REVIEW"
  | "SUBMITTED"
  | "REJECTED"
  | "ACTIVE"
  | "DISABLED"
  | "ADMIN"
  | "USER"
  | string;

const VARIANT_STYLES: Record<string, string> = {
  FINALIZED: "bg-teal-50 text-teal-800 border-teal-200/80",
  ACCEPTED: "bg-teal-50 text-teal-800 border-teal-200/80",
  PAID: "bg-teal-50 text-teal-800 border-teal-200/80",
  ACTIVE: "bg-teal-50 text-teal-800 border-teal-200/80",

  APPROVED: "bg-sky-50 text-sky-800 border-sky-200/80",
  SUBMITTED: "bg-slate-100 text-slate-700 border-slate-200",

  DRAFT: "bg-amber-50 text-amber-800 border-amber-200/80",
  PROPOSED: "bg-amber-50 text-amber-800 border-amber-200/80",
  UNDER_REVIEW: "bg-amber-50 text-amber-800 border-amber-200/80",

  REVOKED: "bg-red-50 text-red-800 border-red-200/80",
  DECLINED: "bg-red-50 text-red-800 border-red-200/80",
  REJECTED: "bg-red-50 text-red-800 border-red-200/80",
  DISABLED: "bg-red-50 text-red-800 border-red-200/80",
  REMOVED: "bg-slate-100 text-slate-500 border-slate-200",
  SUPERSEDED: "bg-slate-100 text-slate-600 border-slate-200",

  ADMIN: "bg-navy-900 text-amber-300 border-navy-700",
  USER: "bg-slate-100 text-slate-700 border-slate-200",
};

const DOT_STYLES: Record<string, string> = {
  FINALIZED: "bg-teal-600",
  ACCEPTED: "bg-teal-600",
  PAID: "bg-teal-600",
  ACTIVE: "bg-teal-600",
  APPROVED: "bg-sky-600",
  DRAFT: "bg-amber-500",
  PROPOSED: "bg-amber-500",
  UNDER_REVIEW: "bg-amber-500",
  REVOKED: "bg-red-600",
  DECLINED: "bg-red-600",
  REJECTED: "bg-red-600",
  DISABLED: "bg-red-600",
  ADMIN: "bg-amber-400",
};

export function StatusBadge({
  status,
  label,
}: {
  status: BadgeVariant;
  label?: string;
}) {
  const key = String(status || "").toUpperCase();
  const style =
    VARIANT_STYLES[key] || "bg-slate-100 text-slate-700 border-slate-200";
  const dot = DOT_STYLES[key] || "bg-slate-400";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide ${style}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label ?? key.replaceAll("_", " ")}
    </span>
  );
}
