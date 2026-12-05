'use client';

import React from 'react';
import { FlaskConical } from 'lucide-react';
import { useEliteProfile } from '@/lib/elite/queries';
import { usePendingSamples, useSampleMutations } from '@/lib/elite/muestras';

export function TomaMuestras() {
  const { data: profile } = useEliteProfile();
  const labId = profile?.laboratory_id ?? null;
  const { data: samples = [], isLoading } = usePendingSamples(labId);
  const { markCollected } = useSampleMutations();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Toma de Muestras</h1>
        <p className="text-sm text-slate-500">Órdenes pendientes de recolección · {profile?.laboratory_name}</p>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : samples.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
          <FlaskConical className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm text-slate-500">No hay muestras pendientes de toma.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {samples.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{s.exam_name}</p>
                <p className="text-xs text-slate-500">
                  {s.patient_name} · {s.order_code ?? s.code} · {s.priority}
                </p>
              </div>
              <button
                type="button"
                disabled={markCollected.isPending}
                onClick={() => markCollected.mutate(s.id)}
                className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                Marcar recolectada
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
