'use client';

import React, { useState } from 'react';
import { GitBranch } from 'lucide-react';
import { useEliteProfile } from '@/lib/elite/queries';
import { useFlujoTests, useFlujoMutations } from '@/lib/elite/flujo';
import { STAGE_LABEL } from '@/lib/elite/tat';

const STAGES = [
  'Solicitado',
  'Muestra recolectada',
  'Recibida en laboratorio',
  'Resultado ingresado',
  'Validado',
];

export function FlujoAnalitico() {
  const { data: profile } = useEliteProfile();
  const labId = profile?.laboratory_id ?? null;
  const [stage, setStage] = useState<string | null>(null);
  const { data: tests = [], isLoading } = useFlujoTests(labId, stage);
  const { advanceStage, validate } = useFlujoMutations();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Flujo Analítico</h1>
          <p className="text-sm text-slate-500">Cola por etapa · {profile?.laboratory_name}</p>
        </div>
        <select
          value={stage ?? ''}
          onChange={(e) => setStage(e.target.value || null)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
        >
          <option value="">Todas las etapas abiertas</option>
          {STAGES.filter((s) => s !== 'Validado').map((s) => (
            <option key={s} value={s}>{STAGE_LABEL[s] ?? s}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : tests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
          <GitBranch className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm text-slate-500">Sin exámenes en esta etapa.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {tests.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{t.exam_name}</p>
                <p className="text-xs text-slate-500">
                  {t.patient_name} · {t.order_code ?? t.code} · {STAGE_LABEL[t.stage] ?? t.stage}
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">{t.priority}</span>
              {t.stage === 'Resultado ingresado' ? (
                <button
                  type="button"
                  onClick={() => validate.mutate(t.id)}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Validar
                </button>
              ) : t.stage !== 'Validado' ? (
                <button
                  type="button"
                  onClick={() => {
                    const idx = STAGES.indexOf(t.stage);
                    const next = STAGES[Math.min(idx + 1, STAGES.length - 1)];
                    if (next === 'Validado') validate.mutate(t.id);
                    else advanceStage.mutate({ id: t.id, stage: next });
                  }}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Avanzar etapa
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
