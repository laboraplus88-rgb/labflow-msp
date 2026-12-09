"use client";

import { useMemo, useState } from "react";
import { FLAG_UI, SOURCE_LABEL, isCritical } from "@/lib/labflow/flags";
import { useAdvanceStage, useWorkflowTests } from "@/lib/labflow/queries";
import type { TestStage, WorkflowStage, WorkflowTest } from "@/lib/labflow/types";

const COLUMNAS: { id: WorkflowStage; titulo: string }[] = [
  { id: "recepcion", titulo: "Recepción / Toma" },
  { id: "analizador", titulo: "En analizador" },
  { id: "validacion", titulo: "Validación técnica" },
  { id: "reportado", titulo: "Reportado" },
];

/** Siguiente paso permitido por etapa real. En proceso lo avanza el analizador. */
const SIGUIENTE: Partial<Record<TestStage, { stage: TestStage; label: string }>> = {
  "Muestra recolectada": { stage: "Recibida en laboratorio", label: "Recibir en laboratorio" },
  "Recibida en laboratorio": { stage: "En proceso", label: "Iniciar análisis" },
  "Resultado ingresado": { stage: "Validado", label: "Validar y publicar" },
};

const esUrgente = (p: string | null) => (p ?? "").toLowerCase() === "urgente";

function TatBar({ t }: { t: WorkflowTest }) {
  if (t.workflow_stage === "reportado") return null;
  const usado = Math.min(100, Math.round(((t.tat_total_min - t.tat_remaining_min) / t.tat_total_min) * 100));
  const color = t.tat_breached ? "bg-rose-600" : usado >= 75 ? "bg-amber-500" : "bg-teal-600";
  return (
    <div className="mt-2">
      <div className="h-1.5 rounded-full bg-slate-100" role="img"
        aria-label={t.tat_breached ? "Tiempo objetivo excedido" : `${t.tat_remaining_min} minutos restantes`}>
        <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${usado}%` }} />
      </div>
      <p className={`mt-1 text-xs tabular-nums ${t.tat_breached ? "font-medium text-rose-700" : "text-slate-500"}`}>
        {t.tat_breached ? "TAT excedido" : `${t.tat_remaining_min} min restantes`}
      </p>
    </div>
  );
}

function Tarjeta({ t }: { t: WorkflowTest }) {
  const advance = useAdvanceStage();
  const next = SIGUIENTE[t.stage];
  const tieneResultado = t.result !== null && t.result !== "";
  const flag = FLAG_UI[t.flag_calc];
  const critico = isCritical(t.flag_calc);

  function avanzar() {
    if (!next) return;
    if (critico && !window.confirm(`Resultado crítico (${t.result} ${t.result_unit ?? ""}). ¿Confirma la validación?`)) return;
    const usable = t.flag_calc !== "pendiente" && t.flag_calc !== "sin_referencia";
    advance.mutate({
      testId: t.test_id,
      stage: next.stage,
      ...(next.stage === "Validado" ? { result: t.result, resultFlag: usable ? t.flag_calc : t.result_flag } : {}),
    });
  }

  return (
    <article className={`rounded-lg border bg-white p-3 ${critico ? "border-rose-400" : "border-slate-200"}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-slate-900">{t.patient_name}</p>
          <p className="text-xs text-slate-500">{t.exam_name}</p>
        </div>
        {esUrgente(t.priority) && (
          <span className="rounded bg-rose-50 px-1.5 py-0.5 text-xs font-medium text-rose-800 ring-1 ring-inset ring-rose-600/20">Urgente</span>
        )}
      </div>

      <p className="mt-1.5 text-xs text-slate-500">
        {t.barcode ?? "Sin código"} · {SOURCE_LABEL[t.source]}
        {t.cie10_code && <> · CIE-10 {t.cie10_code}</>}
      </p>

      {tieneResultado && (
        <p className="mt-2 flex items-center gap-2 text-sm">
          <span className="font-medium tabular-nums text-slate-900">{t.result} {t.result_unit}</span>
          <span className={`rounded px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset ${flag.className}`}>{flag.label}</span>
        </p>
      )}

      <TatBar t={t} />

      {next && (
        <button
          type="button"
          onClick={avanzar}
          disabled={advance.isPending}
          className="mt-3 w-full rounded-md border border-teal-700 px-3 py-1.5 text-sm font-medium text-teal-800 transition hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50"
        >
          {advance.isPending ? "Guardando…" : next.label}
        </button>
      )}
      {advance.error && <p role="alert" className="mt-2 text-xs text-rose-700">{advance.error.message}</p>}
    </article>
  );
}

export function WorkflowBoard() {
  const { data, isLoading, error } = useWorkflowTests(3);
  const [soloUrgentes, setSoloUrgentes] = useState(false);

  const porColumna = useMemo(() => {
    const base = (data ?? []).filter((t) => !soloUrgentes || esUrgente(t.priority));
    const orden = (a: WorkflowTest, b: WorkflowTest) =>
      Number(esUrgente(b.priority)) - Number(esUrgente(a.priority)) || a.tat_remaining_min - b.tat_remaining_min;
    return Object.fromEntries(
      COLUMNAS.map((c) => [c.id, base.filter((t) => t.workflow_stage === c.id).sort(orden)]),
    ) as Record<WorkflowStage, WorkflowTest[]>;
  }, [data, soloUrgentes]);

  if (isLoading) return <p className="p-6 text-sm text-slate-500">Cargando flujo de trabajo…</p>;
  if (error) return <p role="alert" className="p-6 text-sm text-rose-700">No se pudo cargar: {error.message}</p>;

  return (
    <section aria-label="Flujo de trabajo del laboratorio">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-slate-500">Últimos 3 días · se actualiza cada 20 s</p>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={soloUrgentes} onChange={(e) => setSoloUrgentes(e.target.checked)} />
          Solo urgentes
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNAS.map((c) => (
          <div key={c.id} className="rounded-xl bg-slate-50 p-3">
            <h3 className="mb-3 flex items-center justify-between text-sm font-semibold text-slate-800">
              {c.titulo}
              <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600 ring-1 ring-slate-200">
                {porColumna[c.id].length}
              </span>
            </h3>
            <div className="grid gap-2.5">
              {porColumna[c.id].length === 0 && <p className="px-1 py-4 text-center text-sm text-slate-400">Sin pruebas</p>}
              {porColumna[c.id].map((t) => <Tarjeta key={t.test_id} t={t} />)}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
