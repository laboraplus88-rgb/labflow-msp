import type { ResultFlag } from "./types";

export const FLAG_UI: Record<ResultFlag, { label: string; className: string }> = {
  normal: { label: "Normal", className: "bg-emerald-50 text-emerald-800 ring-emerald-600/20" },
  alto: { label: "Alto ↑", className: "bg-amber-50 text-amber-800 ring-amber-600/25" },
  bajo: { label: "Bajo ↓", className: "bg-sky-50 text-sky-800 ring-sky-600/20" },
  critico_alto: { label: "CRÍTICO ↑", className: "bg-rose-600 text-white ring-rose-700" },
  critico_bajo: { label: "CRÍTICO ↓", className: "bg-rose-600 text-white ring-rose-700" },
  pendiente: { label: "Pendiente", className: "bg-slate-100 text-slate-600 ring-slate-500/20" },
  sin_referencia: { label: "Sin rango", className: "bg-slate-100 text-slate-600 ring-slate-500/20" },
};

export const isCritical = (f: ResultFlag) => f === "critico_alto" || f === "critico_bajo";

export const SOURCE_LABEL = {
  portal_medico: "Portal médico",
  ventanilla: "Ventanilla",
  agenda: "Agenda",
} as const;
