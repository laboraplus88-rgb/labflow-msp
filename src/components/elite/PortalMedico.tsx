'use client';

import React, { useMemo, useState } from 'react';
import { Plus, Stethoscope } from 'lucide-react';
import { useEliteProfile } from '@/lib/elite/queries';
import { flagMeta, fmtFecha, usePanelMedico } from '@/lib/elite/pacientes';
import { NuevaOrdenDialog } from './NuevaOrdenDialog';
import { ReporteResultados } from './ReporteResultados';

export function PortalMedico() {
  const { data: profile } = useEliteProfile();
  const [range, setRange] = useState<'today' | '7d'>('today');
  const [showOrden, setShowOrden] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);

  const { from, to } = useMemo(() => {
    const to = new Date();
    const from = new Date();
    if (range === 'today') from.setHours(0, 0, 0, 0);
    else from.setDate(from.getDate() - 7);
    return { from, to };
  }, [range]);

  const { data, isLoading } = usePanelMedico(from, to, profile?.role === 'medico');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Portal Médico Solicitante</h1>
          <p className="text-sm text-slate-500">
            {profile?.full_name} · {profile?.laboratory_name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setRange('today')}
              className={`rounded-lg px-3 py-1.5 ${range === 'today' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() => setRange('7d')}
              className={`rounded-lg px-3 py-1.5 ${range === '7d' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
            >
              7 días
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowOrden(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Nueva orden
          </button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Cargando panel…</p>
      ) : !data ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
          <Stethoscope className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm text-slate-500">Sin datos del panel médico.</p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Kpi label="Órdenes" value={data.ordersCount ?? 0} />
            <Kpi label="Validados" value={data.validatedCount ?? 0} tone="emerald" />
            <Kpi label="Críticos" value={data.criticalCount ?? 0} tone="rose" />
          </div>
          <ul className="space-y-2">
            {(data.orders ?? []).slice(0, 30).map((o: any) => {
              const fm = flagMeta(o.critical_flag ?? o.flag);
              return (
                <li
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{o.patient_name ?? o.code}</p>
                    <p className="text-xs text-slate-500">
                      {o.status ?? o.stage ?? '—'} · {o.created_at ? fmtFecha(o.created_at) : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {fm && (
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${fm.cls}`}>
                        {fm.label}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setReportId(o.id)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold"
                    >
                      Informe
                    </button>
                  </div>
                </li>
              );
            })}
            {(data.orders ?? []).length === 0 && (
              <li className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                No hay órdenes en el rango seleccionado.
              </li>
            )}
          </ul>
        </>
      )}

      {showOrden && (
        <NuevaOrdenDialog
          laboratoryId={profile?.laboratory_id ?? null}
          role={profile?.role}
          onClose={() => setShowOrden(false)}
        />
      )}
      {reportId && <ReporteResultados requestId={reportId} onClose={() => setReportId(null)} />}
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: number; tone?: 'emerald' | 'rose' }) {
  const cls =
    tone === 'emerald'
      ? 'text-emerald-700'
      : tone === 'rose'
        ? 'text-rose-700'
        : 'text-slate-900';
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`text-2xl font-bold ${cls}`}>{value}</p>
    </div>
  );
}
