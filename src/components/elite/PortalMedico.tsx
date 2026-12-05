'use client';

import React, { useState } from 'react';
import { Stethoscope } from 'lucide-react';
import { useEliteProfile } from '@/lib/elite/queries';
import { useDoctorPanel } from '@/lib/elite/pacientes';

export function PortalMedico() {
  const { data: profile } = useEliteProfile();
  const [range, setRange] = useState<'today' | '7d'>('today');
  const { data, isLoading } = useDoctorPanel(range);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Portal Médico Solicitante</h1>
          <p className="text-sm text-slate-500">{profile?.full_name} · {profile?.laboratory_name}</p>
        </div>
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
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs text-slate-500">Órdenes</p>
              <p className="text-2xl font-bold text-slate-900">{data.ordersCount ?? 0}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs text-slate-500">Validados</p>
              <p className="text-2xl font-bold text-emerald-700">{data.validatedCount ?? 0}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs text-slate-500">Críticos</p>
              <p className="text-2xl font-bold text-rose-700">{data.criticalCount ?? 0}</p>
            </div>
          </div>
          <ul className="space-y-2">
            {(data.orders ?? []).slice(0, 20).map((o: any) => (
              <li key={o.id} className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <p className="font-semibold text-slate-900">{o.patient_name ?? o.code}</p>
                <p className="text-xs text-slate-500">
                  {o.status ?? o.stage ?? '—'} · {o.created_at ? new Date(o.created_at).toLocaleString('es-EC') : ''}
                </p>
              </li>
            ))}
            {(data.orders ?? []).length === 0 && (
              <li className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                No hay órdenes en el rango seleccionado.
              </li>
            )}
          </ul>
        </>
      )}
    </div>
  );
}
