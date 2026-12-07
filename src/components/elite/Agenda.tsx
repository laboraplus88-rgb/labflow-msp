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

function monthLabel(y: number, m: number) {
  return new Date(y, m - 1, 1).toLocaleDateString('es-EC', { month: 'long', year: 'numeric' });
}

/** Extrae códigos de examen guardados en notes (ej. "Examenes: QUI-01, HEM-02"). */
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
  if (p === 'urgente') return { label: 'URGENTE', cls: 'bg-rose-100 text-rose-800' };
  if (p === 'prioritario') return { label: 'PRIORITARIO', cls: 'bg-amber-100 text-amber-800' };
  if (p === 'programa_publico') return { label: 'PROGRAMA', cls: 'bg-sky-100 text-sky-800' };
  return { label: 'RUTINA', cls: 'bg-slate-100 text-slate-700' };
}

type ExamRow = { id: string; code: string; name: string; active: boolean };

export function Agenda() {
  const { data: profile } = useEliteProfile();
  const labId = profile?.laboratory_id ?? null;
  const today = dayKey(new Date());
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() + 1 };
  });
  const [day, setDay] = useState(today);
  const [showCupo, setShowCupo] = useState(false);
  const [reprog, setReprog] = useState<Cita | null>(null);
  const [cancel, setCancel] = useState<Cita | null>(null);
  const [tab, setTab] = useState<'lista' | 'stats'>('lista');
  const [listFilter, setListFilter] = useState<'pending' | 'all'>('pending');
  const [selectedId, setSelectedId] = useState<string | null>(null);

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
  const [newAge, setNewAge] = useState('');
  const [newSex, setNewSex] = useState('F');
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

  const monthActive = useMemo(
    () => citas.filter((c) => c.status !== 'cancelled'),
    [citas],
  );
  const monthPending = useMemo(
    () =>
      citas.filter((c) =>
        ['scheduled', 'confirmed', 'checked_in', 'in_progress'].includes(c.status),
      ),
    [citas],
  );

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

  // Listado operativo: mes completo (como en la UI de referencia), no solo el día
  const visibleList = useMemo(() => {
    const src = listFilter === 'pending' ? monthPending : monthActive;
    return [...src].sort((a, b) => (a.scheduled_at < b.scheduled_at ? -1 : 1));
  }, [listFilter, monthPending, monthActive]);

  const selectedCita = selectedId ? citas.find((c) => c.id === selectedId) ?? null : null;

  useEffect(() => {
    if (selectedId && !citas.some((c) => c.id === selectedId)) setSelectedId(null);
  }, [citas, selectedId]);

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
    setNewAge('');
    setNewSex('F');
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

  return (
    <div className="space-y-4">
      {/* KPIs */}
      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 p-5 text-slate-100 shadow-lg sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300/90">
              Modulo personal de laboratorio · Toma de muestras
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight sm:text-xl">
              Agenda de Citas y Toma de Muestra
            </h2>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <span className="text-[11px] font-semibold text-slate-400">Cupo / dia</span>
            <button type="button" onClick={() => setShowCupo(true)} className="rounded-lg bg-teal-500 px-3 py-1 text-sm font-bold text-white hover:bg-teal-400">
              {cupo ?? '—'}
            </button>
            <button type="button" onClick={() => setShowCupo(true)} className="rounded-lg border border-white/15 p-1.5 text-slate-300 hover:bg-white/10" aria-label="Configurar cupo">
              <Settings2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <HeroStat label="Tasa de asistencia" value={attendancePct != null ? `${attendancePct}%` : '—'} hint={`${attended.length} atendidos vs ${noShow.length} inasistencias`} accent="text-emerald-400" />
          <HeroStat label="Atendidos (dia)" value={String(attended.length)} hint={day} accent="text-sky-300" />
          <HeroStat label="No asistio (dia)" value={String(noShow.length)} hint={day} accent="text-rose-300" />
          <HeroStat label="Por recoger (mes)" value={String(monthPending.length)} hint={AGE_GROUPS.filter((g) => g.id !== 'unknown').map((g) => `${g.label}:${ageCounts[g.id]}`).join(' · ')} accent="text-teal-300" />
        </div>
      </section>

      <div className="flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs font-semibold w-fit">
        <button type="button" onClick={() => setTab('lista')} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 ${tab === 'lista' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>
          <Users className="h-3.5 w-3.5" /> Operacion del dia
        </button>
        <button type="button" onClick={() => setTab('stats')} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 ${tab === 'stats' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>
          <BarChart3 className="h-3.5 w-3.5" /> Estadisticas
        </button>
      </div>

      {tab === 'stats' ? (
        <AgendaStats citas={citas} day={day} />
      ) : (
        <>
          {/* MISMO NIVEL: Listado | Agendar */}
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[1.15fr_0.85fr]">
            {/* —— IZQUIERDA: Listado —— */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900">
                    Listado de Pacientes Agendados{' '}
                    <span className="font-medium text-slate-500">(Toma de Muestra)</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Al recoger la muestra o marcar Atendido, el paciente sale de la lista pendiente y sube a estadisticas.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800">
                    {monthPending.length} por recoger
                  </span>
                  <button
                    type="button"
                    onClick={() => setListFilter('pending')}
                    className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${listFilter === 'pending' ? 'bg-slate-900 text-white' : 'border border-slate-200 text-slate-600'}`}
                  >
                    Por Recoger ({monthPending.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setListFilter('all')}
                    className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${listFilter === 'all' ? 'bg-slate-900 text-white' : 'border border-slate-200 text-slate-600'}`}
                  >
                    Todos ({monthActive.length})
                  </button>
                </div>
              </div>

              {isLoading ? (
                <p className="py-10 text-center text-sm text-slate-500">Cargando citas…</p>
              ) : visibleList.length === 0 ? (
                <div className="py-12 text-center">
                  <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-2 text-sm text-slate-500">No hay citas en este filtro.</p>
                </div>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {visibleList.map((c) => {
                    const pb = priorityBadge(c.priority);
                    const codes = examCodesFromNotes(c.notes);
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
                        className={`rounded-xl border px-3 py-3 sm:px-4 cursor-pointer transition-colors ${
                          selectedId === c.id
                            ? 'border-teal-400 bg-teal-50/70 ring-2 ring-teal-200'
                            : 'border-slate-100 bg-white hover:border-slate-200 hover:shadow-sm'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-700">
                                {c.day} ·{' '}
                                {new Date(c.scheduled_at).toLocaleTimeString('es-EC', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${pb.cls}`}>{pb.label}</span>
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[c.status]}`}>
                                {STATUS_LABEL[c.status]}
                              </span>
                            </div>
                            <p className="mt-1 font-semibold text-slate-900">{c.patient_name}</p>
                            <p className="text-xs text-slate-500">
                              {c.patient_document ? `CI: ${c.patient_document}` : 's/cedula'}
                            </p>
                            {codes.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {codes.map((code) => (
                                  <span
                                    key={code}
                                    className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-slate-600"
                                  >
                                    {code}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col items-stretch gap-1.5 sm:items-end">
                            {(c.status === 'scheduled' ||
                              c.status === 'confirmed' ||
                              c.status === 'checked_in') && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  cambiar.mutate({ id: c.id, status: 'completed' });
                                }}
                                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-teal-500"
                              >
                                <FlaskConical className="h-3.5 w-3.5" />
                                Recoger Muestra / Atender
                              </button>
                            )}
                            {(c.status === 'scheduled' || c.status === 'confirmed') && (
                              <div className="flex flex-wrap gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    cambiar.mutate({ id: c.id, status: 'no_show' });
                                  }}
                                  className="rounded-lg border border-rose-200 px-2 py-1.5 text-[10px] font-semibold text-rose-600"
                                >
                                  <UserX className="mr-0.5 inline h-3 w-3" /> No asistio
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setReprog(c);
                                  }}
                                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-[10px] font-semibold"
                                >
                                  Reprogramar
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCancel(c);
                                  }}
                                  className="rounded-lg border border-rose-200 px-2 py-1.5 text-[10px] font-semibold text-rose-600"
                                >
                                  Eliminar
                                </button>
                              </div>
                            )}
                            {c.status === 'completed' && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-2 text-[11px] font-semibold text-emerald-700">
                                <UserCheck className="h-3.5 w-3.5" /> Atendido
                              </span>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* —— DERECHA: Agendar (mismo nivel) —— */}
            <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:sticky lg:top-20 lg:self-start">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <CalendarDays className="h-4 w-4 text-teal-600" />
                    Agendar Cita de Toma de Muestra
                  </h3>
                  <p className="text-xs text-slate-500">
                    Selecciona o crea paciente del laboratorio y asigna fecha/hora
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewPatient((v) => !v)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {showNewPatient ? 'Cerrar' : '+ Nuevo Paciente'}
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <label className="block text-sm">
                  <span className="text-xs font-medium text-slate-600">Buscar Paciente (Nombre, Cedula o HCE)</span>
                  <div className="relative mt-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-500"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Ej. 0704589214 o nombre del paciente…"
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
doc ? ` — CI: ${doc}` : ''}
                  </p>
                )}

                {showNewPatient && (
                  <div className="space-y-2 rounded-xl border border-dashed border-teal-200 bg-teal-50/40 p-3">
                    <p className="text-xs font-semibold text-teal-900">Registrar datos para la cita</p>
                    <input className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="Nombre completo *" value={name} onChange={(e) => { setName(e.target.value); setPatientId(null); }} />
                    <div className="grid grid-cols-2 gap-2">
                      <input className="rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="Cedula / ID *" value={doc} onChange={(e) => setDoc(e.target.value)} />
                      <input className="rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="Telefono" value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input className="rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="Edad" value={newAge} onChange={(e) => setNewAge(e.target.value)} />
                      <select className="rounded-lg border border-slate-200 px-2 py-2 text-sm" value={newSex} onChange={(e) => setNewSex(e.target.value)}>
                        <option value="F">F</option>
                        <option value="M">M</option>
                        <option value="O">O</option>
                      </select>
                    </div>
                  </div>
                )}

                {!showNewPatient && !patientId && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm sm:col-span-2" placeholder="Nombre del paciente *" value={name} onChange={(e) => { setName(e.target.value); setPatientId(null); }} />
                    <input className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" placeholder="Cedula" value={doc} onChange={(e) => setDoc(e.target.value)} />
                    <input className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" placeholder="Telefono" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <label className="block text-xs">
                    <span className="text-slate-600">Fecha de Cita</span>
                    <input type="date" className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-sm" value={day} onChange={(e) => setDay(e.target.value)} />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-600">Hora</span>
                    <input type="time" className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-sm" value={time} onChange={(e) => setTime(e.target.value)} />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-600">Prioridad</span>
                    <select className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-sm" value={priority} onChange={(e) => setPriority(e.target.value as ApptPriority)}>
                      <option value="normal">Rutina</option>
                      <option value="prioritario">Prioritario</option>
                      <option value="urgente">Urgente</option>
                      <option value="programa_publico">Programa</option>
                    </select>
                  </label>
                </div>

                <p className={`rounded-xl px-3 py-2 text-xs font-semibold ${full ? 'border border-rose-200 bg-rose-50 text-rose-700' : 'border border-emerald-200 bg-emerald-50 text-emerald-800'}`}>
                  {full
                    ? `Cupo lleno el ${day}${cupo != null ? ` (${occupying}/${cupo})` : ''}`
                    : `Cupos disponibles el ${day}${cupo != null ? `: ${Math.max(0, cupo - occupying)} de ${cupo}` : ''}`}
                </p>

                {exams.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-slate-700">
                      Examenes Programados ({selectedExams.length})
                    </p>
                    <ul className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-100 p-2">
                      {exams.map((ex) => (
                        <li key={ex.id}>
                          <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                            <input
                              type="checkbox"
                              checked={selectedExams.includes(ex.id)}
                              onChange={() => toggleExam(ex.id)}
                              className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                            />
                            <span className="min-w-0 flex-1 truncate">{ex.name}</span>
                            <span className="shrink-0 text-[10px] font-bold text-slate-400">{ex.code}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <label className="block text-xs">
                  <span className="text-slate-600">Observaciones de toma / ayuno</span>
                  <textarea
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                    rows={2}
                    placeholder="Ej. Ayuno 10h, tubo lila y amarillo…"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </label>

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
          </div>

          {/* Debajo: ficha del paciente seleccionado + calendario */}
          <div className="grid gap-4 lg:grid-cols-2">
            <AgendaPatientPanel selected={selectedCita} allCitas={citas} />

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
                        active ? 'bg-slate-900 text-white' : isToday ? 'bg-teal-50 text-teal-800' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {n}
                      {count > 0 && (
                        <span className={`absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${active ? 'bg-white' : 'bg-teal-500'}`} />
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-center text-xs text-slate-500">
                Fecha para nueva cita: <span className="font-semibold text-slate-800">{day}</span>
              </p>
            </section>
          </div>
        </>
      )}

      {showCupo && (
        <CupoDialog day={day} current={cupo} hasDayValue={cupos.some((c) => c.fecha === day)} onClose={() => setShowCupo(false)} />
      )}
      {reprog && <ReprogramarDialog cita={reprog} recursos={recursos} onClose={() => setReprog(null)} />}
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
