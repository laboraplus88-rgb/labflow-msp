'use client';

import React, { useMemo, useState } from 'react';
import { Minus, Plus, Search } from 'lucide-react';
import { AGE_GROUPS, ageGroup, type AgeGroupId, type Cita } from '@/lib/elite/agenda';

type StatsTab = 'overview' | 'ages' | 'attended';
type Scope = 'all' | 'month' | 'day';

const AGE_META: Record<Exclude<AgeGroupId, 'unknown'>, { title: string; subtitle: string }> = {
  '0-17': { title: '0 – 17 años', subtitle: 'Pediátrico / Juvenil' },
  '18-35': { title: '18 – 35 años', subtitle: 'Adulto Joven' },
  '36-59': { title: '36 – 59 años', subtitle: 'Adulto Intermedio' },
  '60+': { title: '60+ años', subtitle: 'Adulto Mayor / Geriátrico' },
};

export function AgendaEliteHero({
  citas,
  day,
  monthKey,
  cupo,
  onChangeCupo,
  onOpenCatalog,
}: {
  citas: Cita[];
  day: string;
  monthKey: string;
  cupo: number | null;
  onChangeCupo: (next: number) => void | Promise<void>;
  onOpenCatalog: () => void;
}) {
  const [tab, setTab] = useState<StatsTab>('overview');
  const [scope, setScope] = useState<Scope>('day');
  const [ageFilter, setAgeFilter] = useState<'all' | Exclude<AgeGroupId, 'unknown'>>('all');
  const [q, setQ] = useState('');
  const [saving, setSaving] = useState(false);

  const scoped = useMemo(() => {
    return citas.filter((c) => {
      if (c.status === 'cancelled') return false;
      if (scope === 'day') return c.day === day;
      if (scope === 'month') return c.day.startsWith(monthKey);
      return true;
    });
  }, [citas, scope, day, monthKey]);

  const attended = scoped.filter((c) => c.status === 'completed');
  const noShow = scoped.filter((c) => c.status === 'no_show');
  const denom = attended.length + noShow.length;
  const pct = denom > 0 ? Math.round((attended.length / denom) * 100) : null;

  const byAge = useMemo(() => {
    const init = () => ({ total: 0, attended: 0, noShow: 0 });
    const map: Record<Exclude<AgeGroupId, 'unknown'>, ReturnType<typeof init>> = {
      '0-17': init(),
      '18-35': init(),
      '36-59': init(),
      '60+': init(),
    };
    for (const c of scoped) {
      const g = ageGroup(c.patient_age);
      if (g === 'unknown') continue;
      map[g].total += 1;
      if (c.status === 'completed') map[g].attended += 1;
      if (c.status === 'no_show') map[g].noShow += 1;
    }
    return map;
  }, [scoped]);

  const topGroup = useMemo(() => {
    let best: Exclude<AgeGroupId, 'unknown'> = '18-35';
    let max = -1;
    (Object.keys(byAge) as Exclude<AgeGroupId, 'unknown'>[]).forEach((k) => {
      if (byAge[k].attended > max) {
        max = byAge[k].attended;
        best = k;
      }
    });
    return best;
  }, [byAge]);

  const attendedList = useMemo(() => {
    let list = attended;
    if (ageFilter !== 'all') list = list.filter((c) => ageGroup(c.patient_age) === ageFilter);
    const term = q.trim().toLowerCase();
    if (term) {
      list = list.filter(
        (c) =>
          c.patient_name.toLowerCase().includes(term) ||
          (c.patient_document ?? '').toLowerCase().includes(term) ||
          c.day.includes(term),
      );
    }
    return list;
  }, [attended, ageFilter, q]);

  const cupoVal = cupo ?? 6;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 text-slate-100 shadow-xl">
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-300/90">
              Módulo Exclusivo Personal de Laboratorio · Toma de Muestras & Centro Estadístico Élite
            </p>
            <h2 className="mt-2 text-lg font-bold tracking-tight sm:text-xl">
              Agenda de Citas, Capacidad Diaria y Centro de Estadísticas por Edad
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-slate-400">
              Define cuántos pacientes atender por día, consulta atendidos vs inasistencias, genera reportes por
              rangos de edad y audita consultas en tiempo real.
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={onOpenCatalog}
              className="rounded-full border border-teal-400/40 bg-teal-500/15 px-3 py-1.5 text-[11px] font-semibold text-teal-200 hover:bg-teal-500/25"
            >
              Catálogo
            </button>
            <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Pacientes Máx. por Día</p>
              <p className="text-[10px] text-slate-500">Capacidad diaria del {day}</p>
              <div className="mt-1 flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving || cupoVal <= 1}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await Promise.resolve(onChangeCupo(Math.max(1, cupoVal - 1)));
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="rounded-lg border border-white/15 p-1.5 text-slate-200 hover:bg-white/10 disabled:opacity-40"
                  aria-label="Disminuir cupo"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[2rem] text-center text-lg font-bold text-teal-300">{cupoVal}</span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await Promise.resolve(onChangeCupo(cupoVal + 1));
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="rounded-lg bg-teal-500 p-1.5 text-white hover:bg-teal-400 disabled:opacity-40"
                  aria-label="Aumentar cupo"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi
            label="Tasa de asistencia efectiva"
            value={pct != null ? `${pct}%` : '—'}
            hint={`${attended.length} atendidos vs ${noShow.length} inasistencias`}
            accent="text-emerald-400"
          />
          <button type="button" onClick={() => setTab('attended')} className="text-left">
            <Kpi
              label="Pacientes atendidos (consultar)"
              value={String(attended.length)}
              hint="Clic para consultar detalle"
              accent="text-teal-300"
            />
          </button>
          <Kpi
            label="No asistió a cita"
            value={String(noShow.length)}
            hint="Registrado en historial del paciente"
            accent="text-rose-300"
          />
          <button type="button" onClick={() => setTab('ages')} className="text-left">
            <Kpi label="Reporte por edades" value="4 Grupos" hint="0-17 · 18-35 · 36-59 · 60+" accent="text-sky-300" />
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-bold uppercase tracking-wide text-teal-300/90">Centro Estadístico Élite</span>
              {(
                [
                  ['overview', 'Resumen Seleccionable'],
                  ['ages', 'Reporte por Edades'],
                  ['attended', `Consulta Atendidos (${attended.length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    tab === id ? 'bg-teal-500 text-white' : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              <span className="text-slate-500">Ámbito:</span>
              {(
                [
                  ['all', 'Histórico Total'],
                  ['month', `Mes (${monthKey})`],
                  ['day', `Día (${day})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setScope(id)}
                  className={`rounded-full px-2 py-0.5 font-semibold ${
                    scope === id ? 'bg-white text-slate-900' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {tab === 'overview' && (
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <MiniCard
                label="Citas en ámbito seleccionado"
                value={`${scoped.length} registros`}
                hint={`Atendidos: ${attended.length} · No asistió: ${noShow.length}`}
              />
              <MiniCard
                label="Grupo etario con mayor atención"
                value={AGE_META[topGroup].title}
                hint={`${byAge[topGroup].attended} atendidos (${attended.length ? Math.round((byAge[topGroup].attended / attended.length) * 100) : 0}% del total)`}
                accent
              />
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <p className="text-[11px] font-medium text-slate-400">Acciones rápidas Élite</p>
                <p className="mt-1 text-xs text-slate-400">Explora distribución por edad o audita pacientes atendidos.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setTab('ages')} className="rounded-lg bg-teal-600 px-2.5 py-1.5 text-[11px] font-semibold text-white">
                    Ver por Edades
                  </button>
                  <button type="button" onClick={() => setTab('attended')} className="rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200">
                    Consultar Atendidos
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'ages' && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold text-slate-300">
                Reporte Demográfico por Rangos de Edad ({scope === 'day' ? `Día ${day}` : scope === 'month' ? `Mes ${monthKey}` : 'Histórico'})
              </p>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {(Object.keys(AGE_META) as Exclude<AgeGroupId, 'unknown'>[]).map((k) => {
                  const row = byAge[k];
                  const d = row.attended + row.noShow;
                  const aPct = d > 0 ? Math.round((row.attended / d) * 100) : 0;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setAgeFilter(k);
                        setTab('attended');
                      }}
                      className="rounded-xl border border-white/10 bg-white/5 p-3 text-left hover:border-teal-400/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-100">{AGE_META[k].title}</p>
                          <p className="text-[11px] text-slate-400">{AGE_META[k].subtitle}</p>
                        </div>
                        <span className="text-[11px] font-bold text-teal-300">{aPct}% atendidos</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-teal-400" style={{ width: `${aPct}%` }} />
                      </div>
                      <p className="mt-2 text-[11px] text-slate-400">
                        Atendidos: {row.attended} · No asistió: {row.noShow} · Asist: {aPct}%
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'attended' && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
                  <Search className="h-3.5 w-3.5 text-slate-500" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Consultar paciente atendido por nombre, cédula, edad o cita…"
                    className="w-full bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
                  />
                </label>
                <div className="flex flex-wrap gap-1">
                  {(['all', '0-17', '18-35', '36-59', '60+'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setAgeFilter(k)}
                      className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                        ageFilter === k ? 'bg-white text-slate-900' : 'border border-white/10 text-slate-300'
                      }`}
                    >
                      {k === 'all' ? 'Todas Edades' : k === '0-17' ? '0-17a' : k === '18-35' ? '18-35a' : k === '36-59' ? '36-59a' : '60+a'}
                    </button>
                  ))}
                </div>
              </div>
              {attendedList.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No se encontraron pacientes atendidos con los filtros seleccionados.</p>
              ) : (
                <ul className="max-h-56 space-y-2 overflow-y-auto">
                  {attendedList.slice(0, 30).map((c) => {
                    const g = ageGroup(c.patient_age);
                    return (
                      <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-100">
                            {c.patient_name}{' '}
                            {c.patient_age != null && (
                              <span className="text-xs font-normal text-slate-400">
                                {c.patient_age} años ({g})
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            CI: {c.patient_document ?? '—'} · Atendido: {c.day}{' '}
                            {new Date(c.scheduled_at).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <span className="rounded-full bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300">✓ Atendido</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Kpi({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-bold tracking-tight ${accent ?? 'text-white'}`}>{value}</p>
      <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>
    </div>
  );
}

function MiniCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-3">
      <p className="text-[11px] font-medium text-slate-400">{label}</p>
      <p className={`mt-1 text-sm font-bold ${accent ? 'text-emerald-300' : 'text-slate-100'}`}>{value}</p>
      <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>
    </div>
  );
}
