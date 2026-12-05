'use client';

import React, { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { FileText, Plus, Search, Users } from 'lucide-react';
import { useEliteProfile } from '@/lib/elite/queries';
import {
  isReady,
  nombreCompleto,
  useHistorialPaciente,
  usePacientes,
  type Paciente,
} from '@/lib/elite/pacientes';
import { NuevaOrdenDialog } from './NuevaOrdenDialog';
import { PacienteDialog } from './PacienteDialog';
import { ReporteResultados } from './ReporteResultados';

export function HistorialPacientes() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  const [q, setQ] = useState(initialQ);
  const [selected, setSelected] = useState<Paciente | null>(null);
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [showOrden, setShowOrden] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);

  const { data: profile } = useEliteProfile();
  const labId = profile?.laboratory_id ?? null;
  const { data: patients = [], isLoading, isFetching } = usePacientes(labId, q);
  const { data: historial = [], isLoading: loadingHist } = useHistorialPaciente(selected?.id ?? null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Historial de Pacientes</h1>
          <p className="text-sm text-slate-500">{profile?.laboratory_name}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewPatient(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Nuevo paciente
        </button>
      </div>

      <div className={`grid gap-4 ${selected ? 'lg:grid-cols-[1fr_1.2fr]' : ''}`}>
        <div className="space-y-3">
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por cédula, nombres o apellidos…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </label>

          {isLoading || isFetching ? (
            <p className="text-sm text-slate-500">Buscando…</p>
          ) : patients.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">
                {q.trim().length >= 2 ? 'Sin resultados.' : 'Escribe al menos 2 caracteres.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {patients.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(p)}
                    className={`w-full rounded-2xl border px-4 py-3 text-left shadow-sm transition ${
                      selected?.id === p.id
                        ? 'border-teal-300 bg-teal-50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <p className="font-semibold text-slate-900">{nombreCompleto(p)}</p>
                    <p className="text-xs text-slate-500">
                      {p.cedula ?? 'Sin cédula'}
                      {p.fecha_nacimiento ? ` · Nac. ${p.fecha_nacimiento}` : ''}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {selected && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">{nombreCompleto(selected)}</h2>
                <p className="text-xs text-slate-500">{selected.cedula ?? 'Sin cédula'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowOrden(true)}
                  className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Nueva orden
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold lg:hidden"
                >
                  Volver
                </button>
              </div>
            </div>

            {loadingHist ? (
              <p className="text-sm text-slate-500">Cargando historial…</p>
            ) : historial.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">Sin órdenes registradas.</p>
            ) : (
              <ul className="space-y-2">
                {historial.map((o) => (
                  <li key={o.id} className="rounded-xl border border-slate-100 px-3 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{o.code}</p>
                        <p className="text-[11px] text-slate-500">
                          {new Date(o.created_at).toLocaleString('es-EC')} · {o.status ?? '—'}
                        </p>
                      </div>
                      {isReady(String(o.status ?? '')) || (o.tests ?? []).some((t) => isReady(t.stage)) ? (
                        <button
                          type="button"
                          onClick={() => setReportId(o.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold"
                        >
                          <FileText className="h-3 w-3" /> Ver informe
                        </button>
                      ) : null}
                    </div>
                    {(o.tests ?? []).length > 0 && (
                      <ul className="mt-2 space-y-0.5 text-xs text-slate-600">
                        {(o.tests ?? []).slice(0, 6).map((t) => (
                          <li key={t.id}>
                            {t.exam_name}{' '}
                            <span className="text-slate-400">· {t.stage}</span>
                            {t.result_value && isReady(t.stage) ? (
                              <span className="font-medium text-slate-800"> · {t.result_value}</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {showNewPatient && (
        <PacienteDialog
          laboratoryId={labId}
          onClose={() => setShowNewPatient(false)}
          onSaved={(p) => {
            setSelected(p);
            setShowNewPatient(false);
          }}
        />
      )}
      {showOrden && selected && (
        <NuevaOrdenDialog
          laboratoryId={labId}
          role={profile?.role}
          patient={selected}
          onClose={() => setShowOrden(false)}
        />
      )}
      {reportId && <ReporteResultados requestId={reportId} onClose={() => setReportId(null)} />}
    </div>
  );
}
