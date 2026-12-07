'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
  FlaskConical,
  Search,
  UserPlus,
  RotateCcw,
  Trash2,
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
  toISO,
  useBuscarPacientes,
  useCambiarEstado,
  useCitasMes,
  useCrearCita,
  useCupos,
  useRecursos,
  type ApptPriority,
  type ApptStatus,
  type Cita,
} from '@/lib/elite/agenda';
import { AgendaStats } from './AgendaStats';
import {
  CancelarDialog,
  CupoDialog,
  ReprogramarDialog,
} from './AgendaDialogs';
import { createClient } from '@/lib/supabase/client';
import { AgendaPatientPanel } from './AgendaPatientPanel';

type ViewMode = 'day' | 'week' | 'month';
type ListFilter = 'all' | 'scheduled' | 'completed' | 'no_show';
type ExamRow = { id: string; code: string; name: string; active: boolean };

function monthLabel(y: number, m: number) {
  return new Date(y, m - 1, 1).toLocaleDateString('es-EC', { month: 'long', year: 'numeric' });
}

function addDays(isoDay: string, delta: number) {
  const d = new Date(`${isoDay}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return dayKey(d);
}

function startOfWeekMonday(isoDay: string) {
  const d = new Date(`${isoDay}T12:00:00`);
  const dow = (d.getDay() + 6) % 7; // Mon=0
  d.setDate(d.getDate() - dow);
  return dayKey(d);
}

function examCodesFromNotes(notes: string | null | undefined): string[] {
  if (!notes) return [];
  const m = notes.match(/Ex[aá]menes?:\s*([A-Za-z0-9_,\-\s]+)/i);
  if (!m) return [];
  return m[1]
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
}

function priorityBadge(p: ApptPriority | string) {
  if (p === 'urgente') return { label: 'URGENTE', cls: 'bg-amber-100 text-amber-800' };
  if (p === 'prioritario') return { label: 'PRIORITARIO', cls: 'bg-orange-100 text-orange-800' };
  if (p === 'programa_publico') return { label: 'STAT', cls: 'bg-rose-100 text-rose-800' };
  return { label: 'RUTINA', cls: 'bg-slate-100 text-slate-700' };
}

function statusUi(s: ApptStatus) {
  if (s === 'completed') return { label: 'Atendido', cls: 'bg-emerald-50 text-emerald-700' };
  if (s === 'no_show') return { label: 'No Asistió', cls: 'bg-rose-50 text-rose-700' };
  if (s === 'cancelled') return { label: 'Cancelada', cls: 'bg-slate-50 text-slate-400' };
  return { label: 'Programada', cls: 'bg-sky-50 text-sky-700' };
}

const WEEKDAYS = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'] as const;
const MONTH_HEADERS = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'] as const;

export function Agenda() {
  const { data: profile } = useEliteProfile();
  const labId = profile?.laboratory_id ?? null;
  const today = dayKey(new Date());

  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() + 1 };
  });
  const [day, setDay] = useState(today);
  const [view, setView] = useState<ViewMode>('day');
  const [listFilter, setListFilter] = useState<ListFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<'lista' | 'stats'>('lista');
  const [showCupo, setShowCupo] = useState(false);
  const [reprog, setReprog] = useState<Cita | null>(null);
  const [cancel, setCancel] = useState<Cita | null>(null);

  const [search, setSearch] = useState('');
  const [patientId, setPatientId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [doc, setDoc] = useState('');
  const [phone, setPhone] = useState('');
  const [time, setTime] = useState('08:00');
  const [priority, setPriority] = useState<ApptPriority>('normal');
  const [notes, setNotes] = useState('');
  const [selectedExams, setSelectedExams] = useState<string[]>([]);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [formMsg, setFormMsg] = useState('');

  const { data: citas = [], isLoading } = useCitasMes(labId, cursor.y, cursor.m);
  const { data: recursos = [] } = useRecursos(labId);
  const { data: cupos = [] } = useCupos(labId);
  const { data: found = [] } = useBuscarPacientes(search, labId);
  const cambiar = useCambiarEstado();
  const crear = useCrearCita();

  useEffect(() => {
    if (!labId) return;
    let alive = true;
    (async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from('lab_exams')
        .select('id, code, name, active')
        .eq('laboratory_id', labId)
        .eq('active', true)
        .order('name')
        .limit(80);
      if (alive && data) setExams(data as ExamRow[]);
    })();
    return () => {
      alive = false;
    };
  }, [labId]);

  // Sync month cursor when day changes across months
  useEffect(() => {
    const [y, m] = day.split('-').map(Number);
    setCursor((c) => (c.y === y && c.m === m ? c : { y, m }));
  }, [day]);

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
  const full = cupo != null && occupying >= cupo;

  const weekStart = startOfWeekMonday(day);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );

  const listSource = useMemo(() => {
    if (view === 'day') return dayList.filter((c) => c.status !== 'cancelled');
    if (view === 'week') {
      return citas
        .filter((c) => c.status !== 'cancelled' && weekDays.includes(c.day))
        .sort((a, b) => (a.scheduled_at < b.scheduled_at ? -1 : 1));
    }
    // month
    return citas
      .filter((c) => c.status !== 'cancelled')
      .sort((a, b) => (a.scheduled_at < b.scheduled_at ? -1 : 1));
  }, [view, dayList, citas, weekDays]);

  const visibleList = useMemo(() => {
    if (listFilter === 'all') return listSource;
    if (listFilter === 'scheduled')
      return listSource.filter((c) =>
        ['scheduled', 'confirmed', 'checked_in', 'in_progress'].includes(c.status),
      );
    if (listFilter === 'completed') return listSource.filter((c) => c.status === 'completed');
    return listSource.filter((c) => c.status === 'no_show');
  }, [listSource, listFilter]);

  const selectedCita = selectedId ? citas.find((c) => c.id === selectedId) ?? null : null;

  useEffect(() => {
    if (selectedId && !citas.some((c) => c.id === selectedId)) setSelectedId(null);
  }, [citas, selectedId]);

  const attended = dayList.filter((c) => c.status === 'completed');
  const noShow = dayList.filter((c) => c.status === 'no_show');
  const denom = attended.length + noShow.length;
  const attendancePct = denom > 0 ? Math.round((attended.length / denom) * 100) : null;

  const ageCounts = useMemo(() => {
    const map: Record<string, number> = { '0-17': 0, '18-35': 0, '36-59': 0, '60+': 0, unknown: 0 };
    for (const c of dayList.filter((x) => x.status !== 'cancelled')) {
      map[ageGroup(c.patient_age)] += 1;
    }
    return map;
  }, [dayList]);

  const first = new Date(cursor.y, cursor.m - 1, 1);
  const startPad = first.getDay(); // Sunday=0 for month grid like image
  const daysInMonth = new Date(cursor.y, cursor.m, 0).getDate();
  const monthCells: (number | null)[] = [
    ...Array(startPad).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const shiftDay = (delta: number) => setDay((d) => addDays(d, delta));
  const shiftWeek = (delta: number) => setDay((d) => addDays(d, delta * 7));
  const shiftMonth = (delta: number) => {
    setCursor((c) => {
      let y = c.y;
      let m = c.m + delta;
      if (m < 1) {
        m = 12;
        y -= 1;
      }
      if (m > 12) {
        m = 1;
        y += 1;
      }
      const maxD = new Date(y, m, 0).getDate();
      const dom = Math.min(Number(day.slice(8)), maxD);
      setDay(`${y}-${String(m).padStart(2, '0')}-${String(dom).padStart(2, '0')}`);
      return { y, m };
    });
  };

  const onNavPrev = () => {
    if (view === 'day') shiftDay(-1);
    else if (view === 'week') shiftWeek(-1);
    else shiftMonth(-1);
  };
  const onNavNext = () => {
    if (view === 'day') shiftDay(1);
    else if (view === 'week') shiftWeek(1);
    else shiftMonth(1);
  };

  const toggleExam = (id: string) =>
    setSelectedExams((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const resetForm = () => {
    setSearch('');
    setPatientId(null);
    setName('');
    setDoc('');
    setPhone('');
    setTime('08:00');
    setPriority('normal');
    setNotes('');
    setSelectedExams([]);
    setShowNewPatient(false);
  };

  const onConfirmCita = async () => {
    setFormMsg('');
    if (!name.trim()) {
      setFormMsg('Indique el nombre del paciente');
      return;
    }
    try {
      const examLabels = exams
        .filter((e) => selectedExams.includes(e.id))
        .map((e) => e.code)
        .join(', ');
      const notesFinal = [notes.trim(), examLabels ? `Examenes: ${examLabels}` : '']
        .filter(Boolean)
        .join(' · ');
      await crear.mutateAsync({
        patientId,
        patientName: name.trim(),
        patientDocument: doc.trim() || null,
        patientPhone: phone.trim() || null,
        scheduledAt: toISO(day, time),
        priority,
        notes: notesFinal || null,
        resourceId: recursos[0]?.id ?? null,
      });
      setFormMsg('Cita agendada');
      resetForm();
    } catch (e) {
      setFormMsg((e as Error).message || 'No se pudo agendar');
    }
  };

  const listTitle =
    view === 'day'
      ? `Citas Programadas (${day})`
      : view === 'week'
        ? 'Todas las Citas Registradas'
        : 'Todas las Citas Registradas';

  return (
    <div className="space-y-4">
      {/* KPIs compactos */}
      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 p-4 text-slate-100 shadow-lg sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300/90">
              Agenda · Toma de muestra
            </p>
            <h2 className="text-lg font-bold">Agenda de Citas</h2>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setShowCupo(true)} className="rounded-lg bg-teal-500 px-3 py-1 text-sm font-bold text-white">
              Cupo {cupo ?? '—'}
            </button>
            <button type="button" onClick={() => setShowCupo(true)} className="rounded-lg border border-white/15 p-1.5 text-slate-300" aria-label="Configurar cupo">
              <Settings2 className="h-3.5 w-3.5" />
            </button>
            <div className="ml-1 flex rounded-lg border border-white/10 bg-white/5 p-0.5 text-[11px] font-semibold">
              <button type="button" onClick={() => setTab('lista')} className={`rounded-md px-2 py-1 ${tab === 'lista' ? 'bg-white text-slate-900' : 'text-slate-300'}`}>Operación</button>
              <button type="button" onClick={() => setTab('stats')} className={`rounded-md px-2 py-1 ${tab === 'stats' ? 'bg-white text-slate-900' : 'text-slate-300'}`}>Stats</button>
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-300">
          <span>Asistencia día: {attendancePct != null ? `${attendancePct}%` : '—'}</span>
          <span>Atendidos: {attended.length}</span>
          <span>No asistió: {noShow.length}</span>
          <span>
            Edades:{' '}
            {AGE_GROUPS.filter((g) => g.id !== 'unknown')
              .map((g) => `${g.label}:${ageCounts[g.id]}`)
              .join(' ')}
          </span>
        </div>
      </section>

      {tab === 'stats' ? (
        <AgendaStats citas={citas} day={day} />
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1.2fr_0.9fr]">
          {/* ========== COLUMNA IZQUIERDA: FECHA + VISTAS + LISTA ========== */}
          <div className="space-y-3">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              {/* Header fecha + Día/Semana/Mes */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={onNavPrev} className="rounded-full border border-slate-200 p-1.5 hover:bg-slate-50" aria-label="Anterior">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div className="text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {view === 'month' ? 'Calendario mensual' : 'Fecha seleccionada'}
                    </p>
                    <p className="text-base font-bold text-slate-900">
                      {view === 'month' ? monthLabel(cursor.y, cursor.m) : day}
                    </p>
                  </div>
                  <button type="button" onClick={onNavNext} className="rounded-full border border-slate-200 p-1.5 hover:bg-slate-50" aria-label="Siguiente">
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex rounded-full border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
                  {(['day', 'week', 'month'] as ViewMode[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setView(v)}
                      className={`rounded-full px-3 py-1.5 ${
                        view === v ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      {v === 'day' ? 'Día' : v === 'week' ? 'Semana' : 'Mes'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Leyenda cupo */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Cupo disponible
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-rose-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> Calendario lleno (límite alcanzado)
                  </span>
                </div>
                <span className="font-semibold text-slate-600">
                  Cupo {day}: {occupying}/{cupo ?? '—'}
                </span>
              </div>

              {/* SEMANA: tira de días */}
              {view === 'week' && (
                <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
                  {weekDays.map((d, i) => {
                    const list = byDay.get(d) ?? [];
                    const occ = list.filter((c) => OCCUPYING.includes(c.status)).length;
                    const cap = capacityFor(cupos, d);
                    const active = d === day;
                    const isFull = cap != null && occ >= cap;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDay(d)}
                        className={`rounded-xl border px-1 py-2 text-center transition ${
                          active
                            ? 'border-teal-500 bg-teal-50 ring-2 ring-teal-200'
                            : 'border-slate-100 bg-slate-50/80 hover:border-slate-200'
                        }`}
                      >
                        <p className="text-[10px] font-bold text-slate-500">{WEEKDAYS[i]}</p>
                        <p className="text-sm font-bold text-slate-900">{Number(d.slice(8))}</p>
                        <p className={`mt-1 text-[10px] font-semibold ${isFull ? 'text-rose-600' : 'text-slate-500'}`}>
                          {cap != null ? `${occ}/${cap} cupos` : `${occ} citas`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* MES: grilla */}
              {view === 'month' && (
                <div className="mt-4">
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
                    {MONTH_HEADERS.map((h) => (
                      <div key={h} className="py-1">
                        {h}
                      </div>
                    ))}
                  </div>
                  <div className="mt-1 grid grid-cols-7 gap-1.5">
                    {monthCells.map((n, i) => {
                      if (n == null) return <div key={`e${i}`} className="min-h-[64px]" />;
                      const key = `${cursor.y}-${String(cursor.m).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
                      const list = byDay.get(key) ?? [];
                      const occ = list.filter((c) => OCCUPYING.includes(c.status)).length;
                      const cap = capacityFor(cupos, key);
                      const active = key === day;
                      const has = occ > 0;
                      const isFull = cap != null && occ >= cap;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setDay(key);
                            setView('day');
                          }}
                          className={`min-h-[64px] rounded-xl border p-1.5 text-left transition ${
                            active
                              ? 'border-teal-500 bg-teal-50 ring-2 ring-teal-200'
                              : has
                                ? 'border-slate-200 bg-white hover:border-teal-200'
                                : 'border-slate-100 bg-slate-50/50 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <span className="text-xs font-bold text-slate-800">{n}</span>
                            {cap != null && has && (
                              <span className={`text-[10px] font-bold ${isFull ? 'text-rose-600' : 'text-teal-700'}`}>
                                {occ}/{cap}
                              </span>
                            )}
                          </div>
                          <p className={`mt-1 text-[10px] font-medium ${has ? 'text-slate-600' : 'text-slate-400'}`}>
                            {has ? (isFull ? 'Lleno' : 'Con citas') : 'Disponible'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Lista de citas */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <h3 className="text-sm font-bold text-slate-900">{listTitle}</h3>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ['all', 'Todas'],
                      ['scheduled', 'Programadas'],
                      ['completed', 'Atendidos'],
                      ['no_show', 'No Asistió'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setListFilter(k)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        listFilter === k
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {isLoading ? (
                <p className="py-10 text-center text-sm text-slate-500">Cargando citas…</p>
              ) : visibleList.length === 0 ? (
                <div className="py-10 text-center">
                  <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-2 text-sm text-slate-500">No hay citas en este filtro.</p>
                </div>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {visibleList.map((c) => {
                    const pb = priorityBadge(c.priority);
                    const st = statusUi(c.status);
                    const codes = examCodesFromNotes(c.notes);
                    const noteRest = (c.notes ?? '')
                      .replace(/Ex[aá]menes?:\s*[A-Za-z0-9_,\-\s]+/i, '')
                      .replace(/^[·\s]+|[·\s]+$/g, '')
                      .trim();
                    return (
                      <li
                        key={c.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedId(c.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedId(c.id);
                          }
                        }}
                        className={`cursor-pointer rounded-xl border px-3 py-3 transition sm:px-4 ${
                          selectedId === c.id
                            ? 'border-teal-400 bg-teal-50/60 ring-2 ring-teal-200'
                            : 'border-slate-100 bg-white hover:border-slate-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span className="font-semibold text-slate-700">
                            {c.day} ·{' '}
                            {new Date(c.scheduled_at).toLocaleTimeString('es-EC', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${pb.cls}`}>{pb.label}</span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${st.cls}`}>{st.label}</span>
                        </div>
                        <p className="mt-1 font-semibold text-slate-900">{c.patient_name}</p>
                        <p className="text-xs text-slate-500">
                          {c.patient_document ? `CI: ${c.patient_document}` : 's/cédula'}
                          {codes.length > 0 ? ` · Exámenes: ${codes.join(', ')}` : ''}
                        </p>
                        {noteRest && <p className="mt-0.5 text-[11px] text-slate-400">{noteRest}</p>}

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {(c.status === 'scheduled' ||
                            c.status === 'confirmed' ||
                            c.status === 'checked_in' ||
                            c.status === 'completed') && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                cambiar.mutate({ id: c.id, status: 'completed' });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-500"
                            >
                              <UserCheck className="h-3 w-3" /> Atendido
                            </button>
                          )}
                          {(c.status === 'scheduled' || c.status === 'confirmed' || c.status === 'no_show') && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                cambiar.mutate({ id: c.id, status: 'no_show' });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600"
                            >
                              <UserX className="h-3 w-3" /> No Asistió
                            </button>
                          )}
                          {c.status !== 'cancelled' && c.status !== 'completed' && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReprog(c);
                                }}
                                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800"
                              >
                                <RotateCcw className="h-3 w-3" /> Reprogramar
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCancel(c);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600"
                              >
                                <Trash2 className="h-3 w-3" /> Eliminar
                              </button>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* ========== COLUMNA DERECHA: AGENDAR + FICHA ========== */}
          <div className="space-y-3 xl:sticky xl:top-20 xl:self-start">
            <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <CalendarDays className="h-4 w-4 text-teal-600" />
                    Agendar Cita de Toma de Muestra
                  </h3>
                  <p className="text-xs text-slate-500">Paciente del laboratorio · fecha {day}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewPatient((v) => !v)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {showNewPatient ? 'Cerrar' : '+ Nuevo'}
                </button>
              </div>

              <div className="mt-3 space-y-3">
                <label className="block text-sm">
                  <span className="text-xs font-medium text-slate-600">Buscar paciente</span>
                  <div className="relative mt-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-500"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cédula o nombre…"
                    />
                  </div>
                </label>

                {found.length > 0 && (
                  <ul className="max-h-28 overflow-y-auto rounded-xl border border-slate-100 text-sm">
                    {found.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-slate-50"
                          onClick={() => {
                            setPatientId(p.id);
                            setName(p.nombre);
                            setDoc(p.cedula);
                            setSearch('');
                          }}
                        >
                          <span className="font-medium">{p.nombre}</span>
                          <span className="text-xs text-slate-500">{p.cedula}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {patientId && (
                  <p className="rounded-lg border border-teal-100 bg-teal-50 px-3 py-2 text-xs text-teal-800">
                    <strong>{name}</strong>
                    {doc ? ` — CI: ${doc}` : ''}
                  </p>
                )}

                {(showNewPatient || !patientId) && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm sm:col-span-2"
                      placeholder="Nombre del paciente *"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        setPatientId(null);
                      }}
                    />
                    <input
                      className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                      placeholder="Cédula"
                      value={doc}
                      onChange={(e) => setDoc(e.target.value)}
                    />
                    <input
                      className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                      placeholder="Teléfono"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <label className="block text-xs">
                    <span className="text-slate-600">Fecha</span>
                    <input
                      type="date"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-sm"
                      value={day}
                      onChange={(e) => setDay(e.target.value)}
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-600">Hora</span>
                    <input
                      type="time"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-sm"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-600">Prioridad</span>
                    <select
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-sm"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as ApptPriority)}
                    >
                      <option value="normal">Rutina</option>
                      <option value="prioritario">Prioritario</option>
                      <option value="urgente">Urgente</option>
                      <option value="programa_publico">STAT</option>
                    </select>
                  </label>
                </div>

                <p
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                    full
                      ? 'border border-rose-200 bg-rose-50 text-rose-700'
                      : 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                  }`}
                >
                  {full
                    ? `Cupo lleno el ${day}${cupo != null ? ` (${occupying}/${cupo})` : ''}`
                    : `Cupos disponibles el ${day}${cupo != null ? `: ${Math.max(0, cupo - occupying)} de ${cupo}` : ''}`}
                </p>

                {exams.length > 0 && (
                  <div>
                    <p className="mb-1 text-xs font-semibold text-slate-700">
                      Exámenes ({selectedExams.length})
                    </p>
                    <ul className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-slate-100 p-2">
                      {exams.map((ex) => (
                        <li key={ex.id}>
                          <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-slate-50">
                            <input
                              type="checkbox"
                              checked={selectedExams.includes(ex.id)}
                              onChange={() => toggleExam(ex.id)}
                              className="rounded border-slate-300 text-teal-600"
                            />
                            <span className="min-w-0 flex-1 truncate">{ex.name}</span>
                            <span className="text-[10px] font-bold text-slate-400">{ex.code}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <textarea
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                  rows={2}
                  placeholder="Ej. Ayuno 10h, tubo lila y amarillo…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />

                {formMsg && (
                  <p className={`text-sm ${formMsg.includes('agendada') ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {formMsg}
                  </p>
                )}

                <button
                  type="button"
                  disabled={crear.isPending || !name.trim() || full}
                  onClick={onConfirmCita}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-500 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {crear.isPending ? 'Guardando…' : 'Confirmar Cita en Agenda'}
                </button>
              </div>
            </aside>

            <AgendaPatientPanel selected={selectedCita} allCitas={citas} />
          </div>
        </div>
      )}

      {showCupo && (
        <CupoDialog
          day={day}
          current={cupo}
          hasDayValue={cupos.some((c) => c.fecha === day)}
          onClose={() => setShowCupo(false)}
        />
      )}
      {reprog && <ReprogramarDialog cita={reprog} recursos={recursos} onClose={() => setReprog(null)} />}
      {cancel && <CancelarDialog cita={cancel} onClose={() => setCancel(null)} />}
    </div>
  );
}
