'use client';

import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Settings2 } from 'lucide-react';
import { useEliteProfile } from '@/lib/elite/queries';
import {
  OCCUPYING,
  STATUS_LABEL,
  STATUS_STYLE,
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

  const prevMonth = () =>
    setCursor((c) => (c.m === 1 ? { y: c.y - 1, m: 12 } : { y: c.y, m: c.m - 1 }));
  const nextMonth = () =>
    setCursor((c) => (c.m === 12 ? { y: c.y + 1, m: 1 } : { y: c.y, m: c.m + 1 }));

  // Calendar grid
  const first = new Date(cursor.y, cursor.m - 1, 1);
  const startPad = (first.getDay() + 6) % 7; // Mon=0
  const daysInMonth = new Date(cursor.y, cursor.m, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(startPad).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Agenda de Citas</h1>
          <p className="text-sm text-slate-500">
            {profile?.laboratory_name ?? 'Laboratorio'}
            {cupo != null ? ` · Cupo ${day}: ${occupying}/${cupo}` : ` · ${occupying} citas el ${day}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowCupo(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <Settings2 className="h-3.5 w-3.5" /> Cupo
          </button>
          <button
            type="button"
            onClick={() => {
              setPrefill({ date: day });
              setShowNew(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Nueva cita
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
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
        </section>

        {/* Day list / stats */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setTab('lista')}
                className={`rounded-lg px-3 py-1.5 ${tab === 'lista' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
              >
                Lista del día
              </button>
              <button
                type="button"
                onClick={() => setTab('stats')}
                className={`rounded-lg px-3 py-1.5 ${tab === 'stats' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
              >
                Estadísticas / edades
              </button>
            </div>
            <span className="text-xs text-slate-500">{day}</span>
          </div>

          {tab === 'stats' ? (
            <AgendaStats citas={citas} day={day} />
          ) : isLoading ? (
            <p className="text-sm text-slate-500">Cargando citas…</p>
          ) : dayList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
              <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">No hay citas este día.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {dayList.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">{c.patient_name}</p>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[c.status]}`}>
                        {STATUS_LABEL[c.status]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {new Date(c.scheduled_at).toLocaleTimeString('es-EC', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {c.patient_document ? ` · ${c.patient_document}` : ''}
                      {c.resource_name ? ` · ${c.resource_name}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(c.status === 'scheduled' || c.status === 'confirmed') && (
                      <button
                        type="button"
                        onClick={() => cambiar.mutate({ id: c.id, status: 'checked_in' })}
                        className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Check-in
                      </button>
                    )}
                    {c.status === 'checked_in' && (
                      <button
                        type="button"
                        onClick={() => cambiar.mutate({ id: c.id, status: 'completed' })}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Atendida
                      </button>
                    )}
                    {c.status !== 'cancelled' && c.status !== 'completed' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setReprog(c)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Reprogramar
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancel(c)}
                          className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600"
                        >
                          Cancelar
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
