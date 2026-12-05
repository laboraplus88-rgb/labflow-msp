'use client';

import React, { useMemo, useState } from 'react';
import { AGE_GROUPS, ageGroup, type AgeGroupId, type Cita } from '@/lib/elite/agenda';

const SCHEDULED = ['scheduled', 'confirmed', 'checked_in', 'in_progress'];

export function AgendaStats({ citas, day }: { citas: Cita[]; day: string }) {
  const [scope, setScope] = useState<'day' | 'month'>('month');
  const [group, setGroup] = useState<'all' | AgeGroupId>('all');
  const [q, setQ] = useState('');

  const scoped = useMemo(
    () => citas.filter((c) => c.status !== 'cancelled' && (scope === 'month' || c.day === day)),
    [citas, scope, day],
  );
  const cancelled = useMemo(
    () => citas.filter((c) => c.status === 'cancelled' && (scope === 'month' || c.day === day)).length,
    [citas, scope, day],
  );

  const byAge = useMemo(() => {
    const map: Record<AgeGroupId, number> = {
      '0-17': 0,
      '18-35': 0,
      '36-59': 0,
      '60+': 0,
      unknown: 0,
    };
    for (const c of scoped) {
      map[ageGroup(c.patient_age)] += 1;
    }
    return map;
  }, [scoped]);

  const attended = scoped.filter((c) => c.status === 'completed').length;
  const noShow = scoped.filter((c) => c.status === 'no_show').length;
  const active = scoped.filter((c) => SCHEDULED.includes(c.status)).length;
  const denom = attended + noShow;
  const attendancePct = denom > 0 ? Math.round((attended / denom) * 1000) / 10 : null;

  const filtered = useMemo(() => {
    let list = scoped;
    if (group !== 'all') list = list.filter((c) => ageGroup(c.patient_age) === group);
    const term = q.trim().toLowerCase();
    if (term) {
      list = list.filter(
        (c) =>
          c.patient_name.toLowerCase().includes(term) ||
          (c.patient_document ?? '').toLowerCase().includes(term),
      );
    }
    return list;
  }, [scoped, group, q]);

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">Estadísticas de agenda</h2>
          <p className="text-xs text-slate-500">Capacidad, asistencia y reporte por edades</p>
        </div>
        <div className="flex rounded-xl border border-slate-200 p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setScope('day')}
            className={`rounded-lg px-3 py-1.5 ${scope === 'day' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
          >
            Día
          </button>
          <button
            type="button"
            onClick={() => setScope('month')}
            className={`rounded-lg px-3 py-1.5 ${scope === 'month' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
          >
            Mes
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Citas" value={String(scoped.length)} hint={cancelled ? `${cancelled} canceladas` : 'Sin canceladas'} />
        <Stat label="Activas" value={String(active)} hint="Agendada / en proceso" />
        <Stat label="Atendidas" value={String(attended)} hint="Completadas" />
        <Stat
          label="Asistencia"
          value={attendancePct != null ? `${attendancePct}%` : '—'}
          hint={denom ? `${attended} de ${denom} (excl. canceladas)` : 'Sin datos'}
        />
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Por edades</p>
        <div className="flex flex-wrap gap-2">
          <AgeChip active={group === 'all'} onClick={() => setGroup('all')} label="Todas" count={scoped.length} />
          {AGE_GROUPS.map((g) => (
            <AgeChip
              key={g.id}
              active={group === g.id}
              onClick={() => setGroup(g.id)}
              label={g.label}
              count={byAge[g.id]}
            />
          ))}
        </div>
      </div>

      <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filtrar lista por nombre o cédula…"
          className="w-full bg-transparent text-sm outline-none"
        />
      </label>

      <ul className="max-h-64 space-y-1 overflow-y-auto text-sm">
        {filtered.slice(0, 40).map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-900">{c.patient_name}</p>
              <p className="truncate text-xs text-slate-500">
                {c.day} · {c.patient_document ?? 's/cédula'} · {ageGroup(c.patient_age)}
              </p>
            </div>
            <span className="shrink-0 text-[11px] font-semibold text-slate-500">{c.status}</span>
          </li>
        ))}
        {filtered.length === 0 && (
          <li className="py-6 text-center text-xs text-slate-400">Sin citas en este filtro.</li>
        )}
      </ul>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p className="text-xl font-bold text-slate-900">{value}</p>
      <p className="text-[11px] text-slate-400">{hint}</p>
    </div>
  );
}

function AgeChip({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
        active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600'
      }`}
    >
      {label} <span className="opacity-70">({count})</span>
    </button>
  );
}
