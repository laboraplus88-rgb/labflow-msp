'use client';

import React from 'react';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Cpu, Clock, ShieldCheck, CheckCircle2, SlidersHorizontal } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useEliteDashboard, useEliteProfile } from '@/lib/elite/queries';
import { STAGE_LABEL, TAT_GOAL_PCT, tatRemaining, timeAgo } from '@/lib/elite/tat';
import type { EquipoResumen, OpenTest, Priority } from '@/lib/elite/types';

const PRIORITY_STYLE: Record<Priority, string> = {
  STAT: 'bg-rose-600 text-white',
  Urgente: 'bg-amber-100 text-amber-800 border border-amber-200',
  Rutina: 'bg-slate-100 text-slate-600 border border-slate-200',
};

const EQUIPO_STYLE: Record<EquipoResumen['estado_actual'], { label: string; cls: string }> = {
  ONLINE: { label: 'Online', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  TRANSMITIENDO: { label: 'Sincronizando', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  INACTIVO: { label: 'Inactivo', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  OFFLINE: { label: 'Offline', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  ERROR: { label: 'Error', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

function Kpi(props: { label: string; value: string; hint: string; icon: React.ReactNode; hintCls?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <p className="text-sm text-slate-500">{props.label}</p>
        {props.icon}
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight">{props.value}</p>
      <p className={`mt-1 text-xs ${props.hintCls ?? 'text-slate-400'}`}>{props.hint}</p>
    </div>
  );
}

function TestRow({ t, canEscalate, onEscalate, escalating }: { t: OpenTest; canEscalate: boolean; onEscalate: () => void; escalating: boolean }) {
  const rem = tatRemaining(t.created_at, t.priority);
  return (
    <li className="flex flex-col gap-3 border-t border-slate-100 py-4 first:border-t-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-slate-700">{t.order_code ?? t.code}</span>
          <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${PRIORITY_STYLE[t.priority]}`}>{t.priority.toUpperCase()}</span>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800">
            {STAGE_LABEL[t.stage] ?? t.stage}
          </span>
        </div>
        <p className="truncate text-sm font-semibold">{t.patient_name}</p>
        <p className="truncate text-xs text-slate-500">
          {t.exam_name}
          {t.doctor ? ` • ${t.doctor}` : ''} •{' '}
          <span className={rem < 0 ? 'font-semibold text-rose-600' : ''}>
            {rem >= 0 ? `TAT restante: ${rem} min` : `TAT vencido hace ${Math.abs(rem)} min`}
          </span>
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {canEscalate && t.priority !== 'STAT' && (
          <button
            onClick={onEscalate}
            disabled={escalating}
            className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100 disabled:opacity-50"
          >
            Escalar STAT
          </button>
        )}
        <Link
          href={`/test-processing-workflow?test=${t.id}`}
          className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          Procesar
        </Link>
      </div>
    </li>
  );
}

export function DashboardElite() {
  const qc = useQueryClient();
  const { data: profile } = useEliteProfile();
  const { data, isLoading, error } = useEliteDashboard(profile?.laboratory_id ?? null, !!profile);

  const canEscalate = profile?.role === 'jefa' || profile?.role === 'tecnologo';
  const isMedico = profile?.role === 'medico';

  const escalate = useMutation({
    mutationFn: async (testId: string) => {
      const { error: e } = await createClient().from('tests').update({ priority: 'STAT' }).eq('id', testId);
      if (e) throw e;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['elite', 'dashboard'] }),
  });

  if (isLoading || !data) {
    return <p className="text-sm text-slate-500">{error ? `No se pudo cargar el dashboard: ${(error as Error).message}` : 'Cargando indicadores…'}</p>;
  }

  const tatOk = data.tatCompliancePct === null || data.tatCompliancePct >= TAT_GOAL_PCT;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Dashboard Operativo y Analítica</h1>
          <p className="text-sm text-slate-500">Indicadores TAT, cumplimiento y alertas críticas</p>
        </div>
        {!isMedico && (
          <Link
            href="/exam-request-sample-collection"
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 sm:self-auto"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Catálogo ({data.catalogActive}/{data.catalogTotal})
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Exámenes en proceso"
          value={String(data.pending)}
          hint={`Incluye ${data.statOrUrgentOpen} STAT / urgentes activos`}
          icon={<Clock className="h-5 w-5 text-amber-500" />}
        />
        <Kpi
          label="Validados hoy"
          value={String(data.validatedToday)}
          hint="Disponibles para el médico solicitante"
          hintCls="text-teal-700"
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-500" />}
        />
        <Kpi
          label="Cumplimiento TAT (hoy)"
          value={data.tatCompliancePct === null ? '—' : `${data.tatCompliancePct}%`}
          hint={data.tatCompliancePct === null ? 'Sin validaciones hoy' : `Meta ≥ ${TAT_GOAL_PCT}% · ${data.tatSampleSize} validados`}
          hintCls={tatOk ? 'text-slate-400' : 'text-rose-600'}
          icon={<ShieldCheck className={`h-5 w-5 ${tatOk ? 'text-emerald-500' : 'text-rose-500'}`} />}
        />
        <Kpi
          label="Analizadores LIS activos"
          value={`${data.equiposOnline}/${data.equipos.length}`}
          hint="Middleware HL7 / ASTM"
          hintCls="text-teal-700"
          icon={<Cpu className="h-5 w-5 text-sky-500" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Alertas de Tiempo (TAT) y Prioridades</h2>
              <p className="text-xs text-slate-500">Exámenes activos con prioridad clínica o validación pendiente</p>
            </div>
            <Link href="/test-processing-workflow" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-teal-700">
              Ver flujo <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          {data.openTests.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              {isMedico ? 'Tus resultados validados están en el Portal Médico.' : 'No hay exámenes activos.'}
            </p>
          ) : (
            <ul className="mt-3">
              {[...data.openTests]
                .sort((a, b) => tatRemaining(a.created_at, a.priority) - tatRemaining(b.created_at, b.priority))
                .slice(0, 8)
                .map((t) => (
                  <TestRow
                    key={t.id}
                    t={t}
                    canEscalate={canEscalate}
                    escalating={escalate.isPending}
                    onEscalate={() => escalate.mutate(t.id)}
                  />
                ))}
            </ul>
          )}
          {escalate.isError && <p className="mt-2 text-xs text-rose-600">No se pudo escalar: {(escalate.error as Error).message}</p>}
        </section>

        {!isMedico && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Estado de Analizadores</h2>
                <p className="text-xs text-slate-500">Conexión automática y última comunicación</p>
              </div>
              <Link href="/equipos" className="shrink-0 text-sm font-semibold text-teal-700">
                Consola LIS
              </Link>
            </div>
            {data.equipos.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">Aún no hay equipos registrados.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {data.equipos.map((e) => {
                  const st = EQUIPO_STYLE[e.estado_actual];
                  return (
                    <li key={e.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{e.nombre}</p>
                        <p className="truncate text-xs text-slate-500">
                          {e.protocolo.replace('_', ' ')} • {e.ip ?? 's/IP'}
                          {e.puerto ? `:${e.puerto}` : ''} • {timeAgo(e.ultima_comunicacion)}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${st.cls}`}>{st.label}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
