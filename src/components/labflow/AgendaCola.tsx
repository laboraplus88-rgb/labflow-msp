'use client';

import { useAgendaCola, useCollectAppointment } from '@/lib/labflow/queries';

/** Toma de muestras: cola de pacientes agendados (vw_agenda_cola + collect_scheduled_appointment). */
export function AgendaCola() {
  const { data, isLoading, error, refetch, isFetching } = useAgendaCola();
  const collect = useCollectAppointment();

  return (
    <section aria-label="Cola de toma de muestras" className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Cola de pacientes agendados</h2>
          <p className="text-xs text-slate-500">Citas confirmadas o en espera de toma · actualización automática</p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          {isFetching ? 'Actualizando…' : 'Actualizar'}
        </button>
      </header>

      {isLoading && <p className="p-5 text-sm text-slate-500">Cargando cola…</p>}
      {error && (
        <p role="alert" className="p-5 text-sm text-rose-700">
          No se pudo cargar la cola: {error.message}
        </p>
      )}

      {data && data.length === 0 && (
        <p className="p-8 text-center text-sm text-slate-500">No hay pacientes en cola de toma ahora.</p>
      )}

      {data && data.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {data.map((item) => {
            const busy = collect.isPending && collect.variables === item.appointment_id;
            return (
              <li key={item.appointment_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{item.patient_name ?? 'Paciente sin nombre'}</p>
                  <p className="text-xs text-slate-500">
                    {item.patient_cedula ? `CI: ${item.patient_cedula} · ` : ''}
                    {new Date(item.scheduled_at).toLocaleString('es-EC', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                    {' · '}
                    <span className="font-medium text-slate-600">{item.status}</span>
                    {item.priority ? ` · ${item.priority}` : ''}
                  </p>
                  {item.exam_codes?.length > 0 && (
                    <p className="mt-0.5 text-[11px] text-slate-400">Exámenes: {item.exam_codes.join(', ')}</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy || collect.isPending}
                  onClick={() => collect.mutate(item.appointment_id)}
                  className="shrink-0 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-60"
                >
                  {busy ? 'Registrando…' : 'Registrar toma'}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {collect.error && (
        <p role="alert" className="border-t border-rose-100 bg-rose-50 px-5 py-2 text-sm text-rose-700">
          {collect.error.message}
        </p>
      )}
    </section>
  );
}
