"use client";

import { useAgendaCola, useCollectAppointment } from "@/lib/labflow/queries";

const hora = new Intl.DateTimeFormat("es-EC", {
  hour: "2-digit", minute: "2-digit", timeZone: "America/Guayaquil",
});

const PRIORIDAD: Record<string, string> = {
  urgente: "bg-rose-50 text-rose-800 ring-rose-600/20",
  prioritario: "bg-amber-50 text-amber-800 ring-amber-600/25",
  programa_publico: "bg-sky-50 text-sky-800 ring-sky-600/20",
  normal: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

/** Toma de muestras: pacientes agendados por recoger. */
export function AgendaCola() {
  const { data, isLoading, error } = useAgendaCola();
  const collect = useCollectAppointment();

  if (isLoading) return <p className="p-6 text-sm text-slate-500">Cargando pacientes agendados…</p>;
  if (error) return <p role="alert" className="p-6 text-sm text-rose-700">No se pudo cargar la agenda: {error.message}</p>;
  if (!data?.length)
    return <p className="p-6 text-sm text-slate-500">No hay pacientes agendados pendientes de toma de muestra.</p>;

  return (
    <section aria-labelledby="cola-titulo" className="rounded-xl border border-slate-200 bg-white">
      <header className="flex items-baseline justify-between border-b border-slate-200 px-5 py-4">
        <h2 id="cola-titulo" className="text-base font-semibold text-slate-900">Pacientes agendados por recoger</h2>
        <span className="text-sm text-slate-500">{data.length} en cola</span>
      </header>

      {collect.error && (
        <p role="alert" className="border-b border-rose-200 bg-rose-50 px-5 py-3 text-sm text-rose-800">
          {collect.error.message}
        </p>
      )}

      <ul className="divide-y divide-slate-100">
        {data.map((a) => {
          const sinPaciente = !a.patient_id;
          const sinExamenes = a.exam_codes.length === 0;
          const bloqueado = sinPaciente || sinExamenes;
          const enCurso = collect.isPending && collect.variables === a.appointment_id;
          return (
            <li key={a.appointment_id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3.5">
              <time className="w-14 text-sm tabular-nums text-slate-500" dateTime={a.scheduled_at}>
                {hora.format(new Date(a.scheduled_at))}
              </time>
              <div className="min-w-48 flex-1">
                <p className="font-medium text-slate-900">{a.patient_name ?? "Sin nombre"}</p>
                <p className="text-sm text-slate-500">
                  {a.patient_cedula ?? "Sin cédula"} · {a.exam_codes.length} examen{a.exam_codes.length === 1 ? "" : "es"}
                </p>
              </div>
              <span className={`rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${PRIORIDAD[a.priority] ?? PRIORIDAD.normal}`}>
                {a.priority.replace("_", " ")}
              </span>
              <div className="flex flex-col items-end gap-1">
                <button
                  type="button"
                  disabled={bloqueado || enCurso}
                  onClick={() => collect.mutate(a.appointment_id)}
                  className="rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                >
                  {enCurso ? "Registrando…" : "Recoger muestra"}
                </button>
                {sinPaciente && <span className="text-xs text-amber-700">Registre al paciente primero</span>}
                {!sinPaciente && sinExamenes && <span className="text-xs text-amber-700">La cita no tiene exámenes</span>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
