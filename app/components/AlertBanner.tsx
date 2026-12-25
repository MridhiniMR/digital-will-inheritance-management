import React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export function AlertBanner({
  type,
  message,
  onDismiss,
}: {
  type: "success" | "error" | "info";
  message: string;
  onDismiss?: () => void;
}) {
  if (!message) return null;

  const styles = {
    success: "border-teal-200 bg-teal-50/90 text-teal-900",
    error: "border-red-200 bg-red-50/90 text-red-900",
    info: "border-slate-200 bg-slate-100 text-slate-800",
  }[type];

  const Icon =
    type === "success"
      ? CheckCircle2
      : type === "error"
        ? AlertCircle
        : Info;

  const iconColor =
    type === "success"
      ? "text-teal-600"
      : type === "error"
        ? "text-red-600"
        : "text-slate-600";

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-sm ${styles}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
        <span className="leading-relaxed">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="rounded p-0.5 text-current opacity-60 hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
