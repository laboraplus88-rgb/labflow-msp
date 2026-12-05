'use client';

import React from 'react';
import {
  Activity, AlertTriangle, CheckCircle2, Clock, Cpu, FlaskConical, TrendingUp, Users,
} from 'lucide-react';
import { useEliteDashboard, useEliteProfile } from '@/lib/elite/queries';
import { TAT_GOAL_PCT, STAGE_LABEL, normalizePriority, tatRemaining, timeAgo } from '@/lib/elite/tat';
import type { OpenTest, Priority } from '@/lib/elite/types';

function KpiCard({
  title, value, sub, icon: Icon, tone = 'default',
}: {
  title: string;
  value: React.ReactNode;
  sub?: string;
  icon: React.ElementType;
  tone?: 'default' | 'ok' | 'warn' | 'danger';
}) {
  const tones = {
    default: 'bg-white border-slate-200',
    ok: 'bg-emerald-50 border-emerald-200',
    warn: 'bg-amber-50 border-amber-200',
    danger: 'bg-rose-50 border-rose-200',
  };
  const iconT = {
    default: 'bg-slate-100 text-slate-600',
    ok: 'bg-emerald-100 text-emerald-700',
    warn: 'bg-amber-100 text-amber-700',
    danger: 'bg-rose-100 text-rose-700',
  };
  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${tones[tone]}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">{title}</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
          {sub && <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p>}
        </div>
        <div className={`grid h-10 w-10 place-items-center rounded-xl ${iconT[tone]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function priorityBadge(p: Priority) {
  const cls =
    p === 'STAT'
      ? 'bg-rose-100 text-rose-700'
      : p === 'Urgente'
        ? 'bg-amber-100 text-amber-800'
        : 'bg-slate-100 text-slate-600';
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${cls}`}>{p}</span>;
}

function AlertRow({ t }: { t: OpenTest }) {
  const rem = tatRemaining(t.created_at, t.priority);
  const late = rem < 0;
  return (
    <li className="flex flex-wrap items-center gap-2 border-b border-slate-100 py-2.5 last:border-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">
          {t.patient_name}{' '}
          <span className="font-normal text-slate-400">· {t.exam_name}</span>
        </p>
        <p className="text-[11px] text-slate-500">
          {t.order_code ?? t.code} · {STAGE_LABEL[t.stage] ?? t.stage}
          {t.doctor ? ` · Dr. ${t.doctor}` : ''}
        </p>
      </div>
      {priorityBadge(t.priority)}
      <span className={`text-xs font-semibold tabular-nums ${late ? 'text-rose-600' : 'text-slate-600'}`}>
        {late ? `${Math.abs(rem)} min vencido` : `${rem} min`}
      </span>
    </li>
  );
}

export function DashboardElite() {
  const { data: profile } = useEliteProfile();
  const { data, isLoading, isError, error } = useEliteDashboard(profile?.laboratory_id ?? null, !!profile);

  if (isLoading) {
    return <p className="text-sm text-slate-500">Cargando panel operativo…</p>;
  }
  if (isError) {
    return <p className="text-sm text-rose-600">Error: {(error as Error)?.message ?? 'no se pudo cargar'}</p>;
  }
  if (!data) return null;

  const tatTone =
    data.tatCompliancePct == null
      ? 'default'
      : data.tatCompliancePct >= TAT_GOAL_PCT
        ? 'ok'
        : data.tatCompliancePct >= TAT_GOAL_PCT - 10
          ? 'warn'
          : 'danger';

  const priorityAlerts = data.openTests
    .filter((t) => t.priority !== 'Rutina' || tatRemaining(t.created_at, t.priority) < 30)
    .slice(0, 12);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Dashboard Operativo</h1>
        <p className="text-sm text-slate-500">
          {profile?.laboratory_name ?? 'Laboratorio'} · actualización cada 30 s
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard title="Pendientes" value={data.pending} sub="en flujo abierto" icon={FlaskConical} />
        <KpiCard
          title="Validados hoy"
          value={data.validatedToday}
          sub="desde 00:00"
          icon={CheckCircle2}
          tone="ok"
        />
        <KpiCard
          title="STAT / Urgentes"
          value={data.statOrUrgentOpen}
          sub="abiertos ahora"
          icon={AlertTriangle}
          tone={data.statOrUrgentOpen > 0 ? 'warn' : 'default'}
        />
        <KpiCard
          title="Cumplimiento TAT"
          value={data.tatCompliancePct != null ? `${data.tatCompliancePct}%` : '—'}
          sub={data.tatSampleSize ? `meta ${TAT_GOAL_PCT}% · n=${data.tatSampleSize}` : 'sin muestra hoy'}
          icon={TrendingUp}
          tone={tatTone}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-800">Alertas de prioridad / TAT</h2>
          </div>
          {priorityAlerts.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">Sin alertas prioritarias</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">{priorityAlerts.map((t) => <AlertRow key={t.id} t={t} />)}</ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-800">Analizadores</h2>
            </div>
            <span className="text-xs text-slate-500">
              {data.equiposOnline}/{data.equipos.length} online
            </span>
          </div>
          {data.equipos.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">Sin equipos configurados</p>
          ) : (
            <ul className="space-y-2">
              {data.equipos.slice(0, 8).map((e) => {
                const online = e.estado_actual === 'ONLINE' || e.estado_actual === 'TRANSMITIENDO';
                return (
                  <li key={e.id} className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${online ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{e.nombre}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {e.modelo ?? e.protocolo} · {timeAgo(e.ultima_comunicacion)}
                      </p>
                    </div>
                    <span className="text-[10px] font-semibold uppercase text-slate-500">{e.estado_actual}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-[11px] text-slate-400">
            Catálogo: {data.catalogActive}/{data.catalogTotal} exámenes activos
          </p>
        </section>
      </div>
    </div>
  );
}
