'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Settings2,
  Users,
  UserCheck,
  UserX,
  BarChart3,
} from 'lucide-react';
import { useEliteProfile } from '@/lib/elite/queries';
import {
  AGE_GROUPS,
  OCCUPYING,
  STATUS_LABEL,
  STATUS_STYLE,
  ageGroup,
  capacityFor,
  dayKey,
  useCambiarEstado,
  useCitasMes,
  useCupos,
  useRecursos,
  type Cita,
} from '@/lib/elite/agenda';
import { AgendaStats } from './AgendaStats';
import {
  CancelarDialog,
  CupoDialog,
  NuevaCitaDialog,
  ReprogramarDialog,
  type Prefill,
} from './AgendaDialogs';

function monthLabel(y: number, m: number) {
  return new Date(y, m - 1, 1).toLocaleDateString('es-EC', { month: 'long', year: 'numeric' });
}

export function Agenda() {
  const { data: profile } = useEliteProfile();
  const labId = profile?.laboratory_id ?? null;
  const today = dayKey(new Date());
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() + 1 };
  });
  const [day, setDay] = useState(today);
  const [showNew, setShowNew] = useState(false);
  const [showCupo, setShowCupo] = useState(false);
  const [prefill, setPrefill] = useState<Prefill | undefined>();
  const [reprog, setReprog] = useState<Cita | null>(null);
  const [cancel, setCancel] = useState<Cita | null>(null);
  const [tab, setTab] = useState<'lista' | 'stats'>('lista');
  const [filter, setFilter] = useState<'all' | 'scheduled' | 'completed' | 'no_show'>('all');

  const { data: citas = [], isLoading } = useCitasMes(labId, cursor.y, cursor.m);
  const { data: recursos = [] } = useRecursos(labId);
  const { data: cupos = [] } = useCupos(labId);
  const cambiar = useCambiarEstado();

  const byDay = useMemo(() => {
    const m = new Map<string, Cita[]>();
    for (const c of citas) {
      if (!m.has(c.day)) m.set(c.day, []);
      m.get(c.day)!.push(c);
    }
    return m;
  }, [citas]);

  const dayList = byDay.get(day) ?? [];
  const cupo = capacityFor(cupos, day);
  const occupying = dayList.filter((c) => OCCUPYING.includes(c.status)).length;

  const dayActive = dayList.filter((c) =>
    ['scheduled', 'confirmed', 'checked_in', 'in_progress'].includes(c.status),
  );
  const dayAttended = dayList.filter((c) => c.status === 'completed');
  const dayNoShow = dayList.filter((c) => c.status === 'no_show');
  const denom = dayAttended.length + dayNoShow.length;
  const attendancePct = denom > 0 ? Math.round((dayAttended.length / denom) * 100) : null;

  const ageCounts = useMemo(() => {
    const map: Record<string, number> = { '0-17': 0, '18-35': 0, '36-59': 0, '60+': 0, unknown: 0 };
    for (const c of dayList.filter((x) => x.status !== 'cancelled')) {
      map[ageGroup(c.patient_age)] += 1;
    }
    return map;
  }, [dayList]);

  const filteredList = useMemo(() => {
    if (filter === 'all') return dayList.filter((c) => c.status !== 'cancelled');
    if (filter === 'scheduled') return dayActive;
    if (filter === 'completed') return dayAttended;
    return dayNoShow;
  }, [dayList, filter, dayActive, dayAttended, dayNoShow]);

  const prevMonth = () =>
    setCursor((c) => (c.m === 1 ? { y: c.y - 1, m: 12 } : { y: c.y, m: c.m - 1 }));
  const nextMonth = () =>
    setCursor((c) => (c.m === 12 ? { y: c.y + 1, m: 1 } : { y: c.y, m: c.m + 1 }));

  const first = new Date(cursor.y, cursor.m - 1, 1);
  const startPad = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(cursor.y, cursor.m, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(startPad).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const full = cupo != null && occupying >= cupo;

  return (
    <div className="space-y-4">
      {/* Hero estadístico (estilo captura Élite) */}
      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 p-5 text-slate-100 shadow-lg sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300/90">
              Módulo personal de laboratorio · Toma de muestras & centro estadístico
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight sm:text-xl">
              Agenda de Citas, Capacidad Diaria y Estadísticas por Edad
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-slate-400">
              Define cuántos pacientes atender por día, consulta asistencias e inasistencias y reportes por rangos de edad
              (filtrado por laboratorio · RLS).
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <span className="text-[11px] font-semibold text-slate-400">Pacientes máx. / día</span>
            <button
              type="button"
              onClick={() => setShowCupo(true)}
              className="rounded-lg bg-teal-500 px-3 py-1 text-sm font-bold text-white hover:bg-teal-400"
            >
              {cupo ?? '—'}
            </button>
            <button
              type="button"
              onClick={() => setShowCupo(true)}
              className="rounded-lg border border-white/15 p-1.5 text-slate-300 hover:bg-white/10"
              aria-label="Configurar cupo"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <HeroStat
            label="Tasa de asistencia efectiva"
            value={attendancePct != null ? `${attendancePct}%` : '—'}
            hint={`${dayAttended.length} atendidos vs ${dayNoShow.length} inasistencias`}
            accent="text-emerald-400"
          />
          <HeroStat
            label="Pacientes atendidos"
            value={String(dayAttended.length)}
            hint="Clic en lista · filtro Atendidos"
            accent="text-sky-300"
          />
          <HeroStat
            label="No asistió a cita"
            value={String(dayNoShow.length)}
            hint="Registrado en historial del paciente"
            accent="text-rose-300"
          />
          <HeroStat
            label="Reporte por edades"
            value={`${AGE_GROUPS.filter((g) => g.id !== 'unknown').length} grupos`}
            hint={AGE_GROUPS.filter((g) => g.id !== 'unknown')
              .map((g) => `${g.label}:${ageCounts[g.id]}`)
              .join(' · ')}
            accent="text-teal-300"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${
              full ? 'bg-rose-500/20 text-rose-200' : 'bg-emerald-500/15 text-emerald-200'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${full ? 'bg-rose-400' : 'bg-emerald-400'}`} />
            {full ? 'Calendario lleno (límite alcanzado)' : 'Cupo disponible'}
            {cupo != null ? ` · ${occupying}/${cupo}` : ` · ${occupying} citas`}
          </span>
          <span className="text-slate-500">Fecha seleccionada: {day}</span>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        {/* Mini calendar */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <button type="button" onClick={prevMonth} className="rounded-lg p-1.5 hover:bg-slate-100" aria-label="Mes anterior">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <p className="text-sm font-semibold capitalize">{monthLabel(cursor.y, cursor.m)}</p>
            <button type="button" onClick={nextMonth} className="rounded-lg p-1.5 hover:bg-slate-100" aria-label="Mes siguiente">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400">
            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((n, i) => {
              if (n == null) return <div key={`e${i}`} />;
              const key = `${cursor.y}-${String(cursor.m).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
              const count = (byDay.get(key) ?? []).filter((c) => c.status !== 'cancelled').length;
              const active = key === day;
              const isToday = key === today;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDay(key)}
                  className={`relative rounded-lg py-2 text-xs font-semibold ${
                    active
                      ? 'bg-slate-900 text-white'
                      : isToday
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {n}
                  {count > 0 && (
                    <span
                      className={`absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${
                        active ? 'bg-white' : 'bg-teal-500'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setPrefill({ date: day });
              setShowNew(true);
            }}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-teal-500"
          >
            <Plus className="h-3.5 w-3.5" /> Agendar cita
          </button>
        </section>

        {/* Day list / stats */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setTab('lista')}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 ${
                    tab === 'lista' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" /> Lista del día
                </button>
                <button
                  type="button"
                  onClick={() => setTab('stats')}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 ${
                    tab === 'stats' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" /> Estadísticas / edades
                </button>
              </div>
              {tab === 'lista' && (
                <div className="flex flex-wrap gap-1 text-[11px] font-semibold">
                  {(
                    [
                      ['all', 'Todas'],
                      ['scheduled', 'Programadas'],
                      ['completed', 'Atendidos'],
                      ['no_show', 'No asistió'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setFilter(k)}
                      className={`rounded-full border px-2.5 py-1 ${
                        filter === k
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <span className="text-xs text-slate-500">{day}</span>
          </div>

          {tab === 'stats' ? (
            <AgendaStats citas={citas} day={day} />
          ) : isLoading ? (
            <p className="text-sm text-slate-500">Cargando citas…</p>
          ) : filteredList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
              <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">No hay citas en este filtro.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {filteredList.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-medium text-slate-500">
                        {new Date(c.scheduled_at).toLocaleTimeString('es-EC', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[c.status]}`}>
                        {STATUS_LABEL[c.status]}
                      </span>
                      {c.priority === 'urgente' && (
                        <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          URGENTE
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-semibold text-slate-900">{c.patient_name}</p>
                    <p className="text-xs text-slate-500">
                      {c.patient_document ? `CI: ${c.patient_document}` : 's/cédula'}
                      {c.resource_name ? ` · ${c.resource_name}` : ''}
                      {c.notes ? ` · ${c.notes}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(c.status === 'scheduled' || c.status === 'confirmed' || c.status === 'checked_in') && (
                      <>
                        <button
                          type="button"
                          onClick={() => cambiar.mutate({ id: c.id, status: 'completed' })}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500"
                        >
                          <UserCheck className="h-3 w-3" /> Atendido
                        </button>
                        <button
                          type="button"
                          onClick={() => cambiar.mutate({ id: c.id, status: 'no_show' })}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <UserX className="h-3 w-3" /> No asistió
                        </button>
                      </>
                    )}
                    {c.status !== 'cancelled' && c.status !== 'completed' && c.status !== 'no_show' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setReprog(c)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold"
                        >
                          Reprogramar
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancel(c)}
                          className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600"
                        >
                          Eliminar
                        </button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {showNew && (
        <NuevaCitaDialog
          laboratoryId={labId}
          defaultDate={day}
          recursos={recursos}
          prefill={prefill}
          onClose={() => {
            setShowNew(false);
            setPrefill(undefined);
          }}
        />
      )}
      {showCupo && (
        <CupoDialog
          day={day}
          current={cupo}
          hasDayValue={cupos.some((c) => c.fecha === day)}
          onClose={() => setShowCupo(false)}
        />
      )}
      {reprog && (
        <ReprogramarDialog cita={reprog} recursos={recursos} onClose={() => setReprog(null)} />
      )}
      {cancel && <CancelarDialog cita={cancel} onClose={() => setCancel(null)} />}
    </div>
  );
}

function HeroStat({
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
      <p className="text-[11px] font-medium text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-bold tracking-tight ${accent ?? 'text-white'}`}>{value}</p>
      <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>
    </div>
  );
}
