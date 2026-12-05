'use client';

import React from 'react';
import Link from 'next/link';
import {
  Activity, AlertTriangle, ArrowRight, CheckCircle2, Clock, Cpu, FlaskConical,
  Gauge, TrendingUp, Zap,
} from 'lucide-react';
import { useEliteDashboard, useEliteProfile } from '@/lib/elite/queries';
import { TAT_GOAL_PCT, STAGE_LABEL, tatRemaining, timeAgo } from '@/lib/elite/tat';
import type { OpenTest, Priority } from '@/lib/elite/types';

function KpiCard({
  title, value, subtitle, icon: Icon, tone = 'slate',
}: {
  title: string; value: React.ReactNode; subtitle?: string;
  icon: React.ElementType; tone?: 'slate' | 'teal' | 'amber' | 'rose' | 'emerald';
}) {
  const tones: Record<string, string> = {
    slate: 'bg-slate-100 text-slate-700',
    teal: 'bg-teal-50 text-teal-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    emerald: 'bg-emerald-50 text-emerald-700',
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">{title}</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className={`grid h-10 w-10 place-items-center rounded-xl ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function priorityBadge(p: Priority) {
  const map: Record<Priority, string> = {
    STAT: 'bg-rose-100 text-rose-800',
    Urgente: 'bg-amber-100 text-amber-800',
    Rutina: 'bg-slate-100 text-slate-700',
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${map[p]}`}>{p}</span>
  );
}

function AlertRow({ t }: { t: OpenTest }) {
  const remaining = tatRemaining(t.created_at, t.priority);
  const overdue = remaining < 0;
  return (
    <li className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5">
      <div className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
        overdue ? 'bg-rose-100 text-rose-700' : t.priority === 'STAT' ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-700'
      }`}>
        {overdue ? <AlertTriangle className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold text-slate-900">{t.exam_name}</p>
          {priorityBadge(t.priority)}
        </div>
        <p className="truncate text-xs text-slate-500">
          {t.patient_name} · {t.order_code ?? t.code} · {STAGE_LABEL[t.stage] ?? t.stage}
        </p>
        <p className={`mt-0.5 text-[11px] font-medium ${
          overdue ? 'text-rose-600' : remaining < 30 ? 'text-amber-600' : 'text-slate-500'
        }`}>
          {overdue ? `TAT vencido hace ${Math.abs(remaining)} min` : `Quedan ${remaining} min de TAT`}
        </p>
      </div>
    </li>
  );
}

export function DashboardElite() {
  const { data: profile } = useEliteProfile();
  const { data, isLoading, isError, error } = useEliteDashboard(profile?.laboratory_id ?? null, !!profile);

  if (isLoading) {
    return <div className="grid place-items-center py-20 text-sm text-slate-500">Cargando dashboard…</div>;
  }
  if (isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        Error al cargar el dashboard: {(error as Error)?.message ?? 'desconocido'}
      </div>
    );
  }
  if (!data) return null;

  const alerts = data.openTests
    .filter((t) => t.priority !== 'Rutina' || tatRemaining(t.created_at, t.priority) < 30)
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Dashboard Operativo</h1>
          <p className="text-sm text-slate-500">
            {profile?.laboratory_name ?? 'Laboratorio'} · actualización cada 30 s
          </p>
        </div>
        <Link
          href="/flujo"
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          Ver flujo analítico <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Pendientes" value={data.pending} subtitle="Exámenes abiertos" icon={FlaskConical} tone="teal" />
        <KpiCard
          title="STAT / Urgentes"
          value={data.statOrUrgentOpen}
          subtitle="Requieren atención prioritaria"
          icon={Zap}
          tone={data.statOrUrgentOpen > 0 ? 'rose' : 'slate'}
        />
        <KpiCard
          title="Cumplimiento TAT"
          value={data.tatCompliancePct != null ? `${data.tatCompliancePct}%` : '—'}
          subtitle={data.tatSampleSize ? `Meta ${TAT_GOAL_PCT}% · n=${data.tatSampleSize}` : 'Sin validaciones hoy'}
          icon={Gauge}
          tone={data.tatCompliancePct != null && data.tatCompliancePct >= TAT_GOAL_PCT ? 'emerald' : 'amber'}
        />
        <KpiCard
          title="Validados hoy"
          value={data.validatedToday}
          subtitle={`Catálogo activo ${data.catalogActive}/${data.catalogTotal}`}
          icon={CheckCircle2}
          tone="emerald"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" /> Alertas de prioridad / TAT
            </h2>
            <span className="text-xs text-slate-400">{alerts.length} visibles</span>
          </div>
          {alerts.length === 0 ? (
            <p className="rounded-xl bg-emerald-50 px-3 py-6 text-center text-sm text-emerald-800">
              Sin alertas prioritarias en este momento.
            </p>
          ) : (
            <ul className="space-y-2">{alerts.map((t) => <AlertRow key={t.id} t={t} />)}</ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Cpu className="h-4 w-4 text-teal-600" /> Analizadores LIS
            </h2>
            <Link href="/equipos" className="text-xs font-medium text-teal-700 hover:underline">
              Gestionar
            </Link>
          </div>
          <p className="mb-3 text-xs text-slate-500">
            {data.equiposOnline} en línea de {data.equipos.length} equipos activos
          </p>
          <ul className="space-y-2">
            {data.equipos.length === 0 && (
              <li className="rounded-xl bg-slate-50 px-3 py-4 text-center text-sm text-slate-500">
                Sin equipos configurados.
              </li>
            )}
            {data.equipos.slice(0, 6).map((e) => {
              const online = e.estado_actual === 'ONLINE' || e.estado_actual === 'TRANSMITIENDO';
              return (
                <li key={e.id} className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-2">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                    online ? 'bg-emerald-500' : e.estado_actual === 'ERROR' ? 'bg-rose-500' : 'bg-slate-300'
                  }`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{e.nombre}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {e.modelo ?? e.protocolo} · {timeAgo(e.ultima_comunicacion)}
                    </p>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    {e.estado_actual}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <Activity className="h-4 w-4 text-slate-600" />
          <h2 className="text-sm font-semibold text-slate-900">Cola reciente</h2>
          <TrendingUp className="ml-auto h-4 w-4 text-slate-400" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs text-slate-500">
                <th className="pb-2 font-medium">Examen</th>
                <th className="pb-2 font-medium">Paciente</th>
                <th className="pb-2 font-medium">Prioridad</th>
                <th className="pb-2 font-medium">Etapa</th>
                <th className="pb-2 font-medium">Orden</th>
              </tr>
            </thead>
            <tbody>
              {data.openTests.slice(0, 12).map((t) => (
                <tr key={t.id} className="border-b border-slate-50 last:border-0">
                  <td className="py-2.5 font-medium text-slate-900">{t.exam_name}</td>
                  <td className="py-2.5 text-slate-600">{t.patient_name}</td>
                  <td className="py-2.5">{priorityBadge(t.priority)}</td>
                  <td className="py-2.5 text-slate-600">{STAGE_LABEL[t.stage] ?? t.stage}</td>
                  <td className="py-2.5 text-slate-500">{t.order_code ?? t.code}</td>
                </tr>
              ))}
              {data.openTests.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No hay exámenes pendientes.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
