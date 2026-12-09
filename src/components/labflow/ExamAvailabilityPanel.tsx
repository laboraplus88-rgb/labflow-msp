"use client";

import { useMemo } from "react";
import {
  useExamAvailability, useSetCategoryAvailability, useSetExamAvailability,
} from "@/lib/labflow/queries";

/** Catálogo: pausar o reactivar exámenes. Un examen pausado se bloquea en órdenes y citas. */
export function ExamAvailabilityPanel() {
  const { data, isLoading, error } = useExamAvailability();
  const setExam = useSetExamAvailability();
  const setCategory = useSetCategoryAvailability();

  const porCategoria = useMemo(() => {
    const m = new Map<string, NonNullable<typeof data>>();
    (data ?? []).forEach((e) => m.set(e.category, [...(m.get(e.category) ?? []), e]));
    return [...m.entries()];
  }, [data]);

  if (isLoading) return <p className="p-6 text-sm text-slate-500">Cargando catálogo…</p>;
  if (error) return <p role="alert" className="p-6 text-sm text-rose-700">No se pudo cargar: {error.message}</p>;

  const pedirMotivo = () => window.prompt("Motivo de la pausa (opcional, p. ej. falta de reactivo):") ?? null;
  const fallo = setExam.error ?? setCategory.error;

  return (
    <section aria-label="Disponibilidad de exámenes" className="grid gap-5">
      {fallo && <p role="alert" className="rounded-md bg-rose-50 px-4 py-3 text-sm text-rose-800">{fallo.message}</p>}

      {porCategoria.map(([categoria, examenes]) => {
        const pausados = examenes.filter((e) => !e.available).length;
        return (
          <div key={categoria} className="rounded-xl border border-slate-200 bg-white">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
              <h3 className="font-semibold text-slate-900">
                {categoria}
                <span className="ml-2 text-sm font-normal text-slate-500">
                  {pausados === 0 ? "Todos disponibles" : `${pausados} de ${examenes.length} pausados`}
                </span>
              </h3>
              <div className="flex gap-2 text-sm">
                <button type="button" disabled={pausados === 0 || setCategory.isPending}
                  onClick={() => setCategory.mutate({ category: categoria, available: true })}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-40">
                  Reactivar área
                </button>
                <button type="button" disabled={pausados === examenes.length || setCategory.isPending}
                  onClick={() => {
                    const reason = pedirMotivo();
                    if (window.confirm(`¿Pausar toda el área de ${categoria}?`))
                      setCategory.mutate({ category: categoria, available: false, reason });
                  }}
                  className="rounded-md border border-rose-300 px-3 py-1.5 text-rose-800 hover:bg-rose-50 disabled:opacity-40">
                  Pausar área
                </button>
              </div>
            </header>
            <ul className="divide-y divide-slate-100">
              {examenes.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-4 px-5 py-2.5">
                  <div>
                    <p className={`text-sm ${e.available ? "text-slate-900" : "text-slate-500 line-through"}`}>{e.name}</p>
                    {!e.available && e.unavailable_reason && (
                      <p className="text-xs text-amber-700">{e.unavailable_reason}</p>
                    )}
                  </div>
                  <button
                    type="button" role="switch" aria-checked={e.available}
                    aria-label={`${e.name}: ${e.available ? "disponible" : "no disponible"}`}
                    disabled={setExam.isPending}
                    onClick={() =>
                      setExam.mutate({ examId: e.id, available: !e.available, reason: e.available ? pedirMotivo() : null })}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${e.available ? "bg-teal-600" : "bg-slate-300"}`}
                  >
                    <span className={`absolute top-0.5 size-5 rounded-full bg-white transition-all ${e.available ? "left-[22px]" : "left-0.5"}`} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
