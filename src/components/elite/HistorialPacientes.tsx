'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  FileText,
  HeartPulse,
  Loader2,
  Pill,
  Plus,
  Search,
  Stethoscope,
  Users,
} from 'lucide-react';
import { searchPatients, getPatientOrders, createPatient } from '@/lib/supabase/api';
import { createClient } from '@/lib/supabase/client';

/* ── Tipos alineados al esquema real (supabase/schema.sql + api.ts) ── */

type PatientRow = {
  id: string;
  historia: string | null;
  cedula: string;
  apellido_paterno: string;
  apellido_materno: string | null;
  primer_nombre: string;
  segundo_nombre: string | null;
  edad: number | null;
  sexo: string | null;
  provincia?: string | null;
  canton?: string | null;
  parroquia?: string | null;
  laboratory_id?: string | null;
  alergias?: string | null;
  seguro?: string | null;
  grupo_sanguineo?: string | null;
  patologias?: string | null;
  medicacion?: string | null;
  created_at?: string;
};

type TestRow = {
  id: string;
  exam_code?: string;
  exam_name: string;
  category?: string;
  stage: string;
  result: string | null;
  result_unit?: string | null;
  result_range?: string | null;
  result_flag?: string | null;
  validated_at?: string | null;
};

type OrderRow = {
  id: string;
  code: string;
  order_type?: string;
  priority?: string;
  status?: string | null;
  diagnosis?: string | null;
  notes?: string | null;
  requesting_doctor?: string | null;
  created_at: string;
  tests: TestRow[] | null;
  facilities?: { name: string } | null;
};

function fullName(p: PatientRow) {
  return [p.apellido_paterno, p.apellido_materno, p.primer_nombre, p.segundo_nombre]
    .filter(Boolean)
    .join(' ');
}

function hceOf(p: PatientRow) {
  if (p.historia && String(p.historia).trim()) return String(p.historia).trim();
  const y = p.created_at ? new Date(p.created_at).getFullYear() : new Date().getFullYear();
  const tail = (p.id || '').replace(/-/g, '').slice(-4).toUpperCase() || '0000';
  return `HCE-${y}-${tail}`;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function splitTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;|]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
}

function fmtFecha(iso: string) {
  try {
    return new Date(iso).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return iso;
  }
}

function statusBadge(status: string | null | undefined, priority?: string | null) {
  const s = (status ?? '').toLowerCase();
  const p = (priority ?? '').toLowerCase();
  if (/stat|urgent/.test(p) || /stat/.test(s))
    return { label: status || priority || 'STAT', cls: 'bg-amber-100 text-amber-800' };
  if (/valid|entreg|listo|complet/.test(s))
    return { label: status || 'Validado', cls: 'bg-emerald-50 text-emerald-700' };
  if (/proceso|validaci|pendiente|process/.test(s))
    return { label: status || 'En Proceso', cls: 'bg-sky-50 text-sky-700' };
  if (/cancel|anula/.test(s)) return { label: status || 'Cancelado', cls: 'bg-slate-100 text-slate-500' };
  return { label: status || 'Registrado', cls: 'bg-slate-100 text-slate-600' };
}

function flagCls(flag: string | null | undefined) {
  const f = (flag ?? '').toLowerCase();
  if (/critico|critical/.test(f)) return 'border-rose-300 bg-rose-100 text-rose-800';
  if (/alto|high/.test(f)) return 'border-amber-200 bg-amber-50 text-amber-800';
  if (/bajo|low/.test(f)) return 'border-sky-200 bg-sky-50 text-sky-800';
  if (/normal/.test(f)) return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  return 'border-slate-100 bg-slate-50 text-slate-700';
}

function isReadyStage(stage: string) {
  return /validado|entregado|valid|entreg/i.test(stage);
}

/** Serie evolutiva por nombre de analito usando tests.result */
function evolutiveSeries(orders: OrderRow[], analyteHint: string) {
  const points: { date: string; value: number; label: string }[] = [];
  const re = new RegExp(analyteHint, 'i');
  for (const ord of [...orders].reverse()) {
    for (const t of ord.tests ?? []) {
      if (!re.test(t.exam_name) && !re.test(t.exam_code ?? '')) continue;
      const n = parseFloat(String(t.result ?? '').replace(',', '.'));
      if (Number.isFinite(n)) {
        points.push({
          date: ord.created_at,
          value: n,
          label: new Date(ord.created_at).toLocaleDateString('es-EC', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
        });
      }
    }
  }
  return points.slice(-6);
}

export function HistorialPacientes() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';

  const [q, setQ] = useState(initialQ);
  const [patients, setPatients] = useState<PatientRow[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selected, setSelected] = useState<PatientRow | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orderCounts, setOrderCounts] = useState<Record<string, number>>({});
  const [analyte, setAnalyte] = useState<'HB' | 'TSH'>('HB');
  const [err, setErr] = useState('');

  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    primer_nombre: '',
    segundo_nombre: '',
    apellido_paterno: '',
    apellido_materno: '',
    cedula: '',
    edad: '',
    sexo: 'F' as 'F' | 'M',
    historia: '',
  });

  const loadPatients = useCallback(async (term: string) => {
    setLoadingList(true);
    setErr('');
    try {
      const { data, error } = await searchPatients(term);
      if (error) throw error;
      const list = (data ?? []) as PatientRow[];
      setPatients(list);

      // conteo de órdenes (best-effort)
      try {
        const ids = list.map((p) => p.id);
        if (ids.length) {
          const supabase = createClient();
          const { data: ors } = await supabase
            .from('exam_requests')
            .select('patient_id')
            .in('patient_id', ids);
          const map: Record<string, number> = {};
          for (const o of ors ?? []) {
            const pid = (o as { patient_id: string }).patient_id;
            map[pid] = (map[pid] ?? 0) + 1;
          }
          setOrderCounts(map);
        }
      } catch {
        /* ignore */
      }
    } catch (e) {
      setErr((e as Error).message || 'No se pudo cargar el directorio');
      setPatients([]);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void loadPatients(q), q.trim() ? 280 : 0);
    return () => clearTimeout(t);
  }, [q, loadPatients]);

  useEffect(() => {
    if (!selected) {
      setOrders([]);
      return;
    }
    let alive = true;
    (async () => {
      setLoadingOrders(true);
      try {
        const { data, error } = await getPatientOrders(selected.id);
        if (error) throw error;
        if (alive) setOrders((data ?? []) as OrderRow[]);
      } catch (e) {
        if (alive) {
          setOrders([]);
          setErr((e as Error).message || 'No se pudo cargar el historial');
        }
      } finally {
        if (alive) setLoadingOrders(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [selected]);

  const series = useMemo(
    () => evolutiveSeries(orders, analyte === 'HB' ? 'hemoglobina|\bhb\b|hematocrito' : 'tsh|tiroides'),
    [orders, analyte],
  );
  const seriesMax = Math.max(...series.map((p) => p.value), 1);

  const onCreatePatient = async () => {
    setErr('');
    if (!form.primer_nombre.trim() || !form.apellido_paterno.trim() || !form.cedula.trim()) {
      setErr('Nombre, apellido paterno y cédula son obligatorios');
      return;
    }
    setSaving(true);
    try {
      const { data, error } = await createPatient({
        primer_nombre: form.primer_nombre.trim(),
        segundo_nombre: form.segundo_nombre.trim() || undefined,
        apellido_paterno: form.apellido_paterno.trim(),
        apellido_materno: form.apellido_materno.trim() || undefined,
        cedula: form.cedula.trim(),
        edad: form.edad ? Number(form.edad) : undefined,
        sexo: form.sexo,
        historia: form.historia.trim() || undefined,
      });
      if (error) throw error;
      const p = data as PatientRow;
      setShowNew(false);
      setForm({
        primer_nombre: '',
        segundo_nombre: '',
        apellido_paterno: '',
        apellido_materno: '',
        cedula: '',
        edad: '',
        sexo: 'F',
        historia: '',
      });
      await loadPatients(q);
      setSelected(p);
    } catch (e) {
      setErr((e as Error).message || 'No se pudo crear el paciente');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Historial Clínico y Consulta de Pacientes</h1>
          <p className="text-sm text-slate-500">
            Trazabilidad longitudinal compartida entre Laboratorio Clínico y Médicos Solicitantes
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-500"
        >
          <Plus className="h-3.5 w-3.5" /> Nuevo paciente
        </button>
      </div>

      {err && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>
      )}

      <div className="grid gap-4 xl:grid-cols-[340px_1fr]">
        {/* Directorio */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">Directorio Clínico</h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              {patients.length} paciente{patients.length === 1 ? '' : 's'}
            </span>
          </div>

          <label className="mb-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cédula, Nombre, HCE o Código Orden…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </label>

          {loadingList ? (
            <p className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando directorio…
            </p>
          ) : patients.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">
                {q.trim() ? 'Sin resultados para la búsqueda.' : 'No hay pacientes registrados.'}
              </p>
            </div>
          ) : (
            <ul className="max-h-[calc(100vh-280px)] space-y-1.5 overflow-y-auto pr-1">
              {patients.map((p) => {
                const name = fullName(p);
                const active = selected?.id === p.id;
                const nOrd = orderCounts[p.id] ?? 0;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(p)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                        active
                          ? 'border-teal-400 bg-teal-50/80 ring-2 ring-teal-200'
                          : 'border-slate-100 bg-white hover:border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold tracking-wide text-teal-700">{hceOf(p)}</p>
                          <p className="truncate font-semibold text-slate-900">{name}</p>
                          <p className="text-[11px] text-slate-500">
                            CI: {p.cedula}
                            {p.edad != null ? ` · ${p.edad}a` : ''}
                            {p.sexo ? ` (${p.sexo})` : ''}
                            {p.grupo_sanguineo ? ` · ${p.grupo_sanguineo}` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {nOrd} orden{nOrd === 1 ? '' : 'es'}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Panel derecho */}
        <div className="space-y-4">
          {!selected ? (
            <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center shadow-sm">
              <Stethoscope className="h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-600">Seleccione un paciente del directorio</p>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                Verá ficha clínica, comparativa de analitos e historial de órdenes y resultados.
              </p>
            </div>
          ) : (
            <>
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-sm font-bold text-white">
                      {initials(fullName(selected))}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">{fullName(selected)}</h2>
                        <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                          {hceOf(selected)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Cédula: {selected.cedula}
                        {selected.edad != null ? ` · ${selected.edad} años` : ''}
                        {selected.sexo ? ` · ${selected.sexo === 'F' ? 'Femenino' : selected.sexo === 'M' ? 'Masculino' : selected.sexo}` : ''}
                        {selected.grupo_sanguineo ? ` · Grupo ${selected.grupo_sanguineo}` : ''}
                        {selected.seguro ? ` · Seguro: ${selected.seguro}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      router.push(
                        `/exam-request-sample-collection?patientId=${selected.id}&cedula=${encodeURIComponent(selected.cedula)}`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-500"
                  >
                    <Plus className="h-3.5 w-3.5" /> Nueva Orden
                  </button>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <InfoCard icon={<AlertTriangle className="h-3.5 w-3.5 text-rose-500" />} title="Alergias Registradas" danger>
                    {splitTags(selected.alergias).length === 0 ? (
                      <span className="text-slate-400">Sin registro</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {splitTags(selected.alergias).map((t) => (
                          <span key={t} className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </InfoCard>
                  <InfoCard icon={<HeartPulse className="h-3.5 w-3.5 text-slate-500" />} title="Patologías Crónicas">
                    {splitTags(selected.patologias).length === 0 ? (
                      <span className="text-slate-400">Sin registro</span>
                    ) : (
                      <ul className="list-inside list-disc text-[11px] text-slate-600">
                        {splitTags(selected.patologias).map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    )}
                  </InfoCard>
                  <InfoCard icon={<Pill className="h-3.5 w-3.5 text-slate-500" />} title="Medicación y Cabecera">
                    {splitTags(selected.medicacion).length === 0 ? (
                      <span className="text-slate-400">Sin registro</span>
                    ) : (
                      <p className="text-[11px] text-slate-600">{splitTags(selected.medicacion).join(' · ')}</p>
                    )}
                  </InfoCard>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Comparativa Evolutiva de Analitos</h3>
                    <p className="text-[11px] text-slate-500">
                      {analyte === 'HB'
                        ? 'Hemoglobina · valores reportados en órdenes'
                        : 'TSH · valores reportados'}
                    </p>
                  </div>
                  <div className="flex rounded-full border border-slate-200 p-0.5 text-[11px] font-semibold">
                    {(['HB', 'TSH'] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setAnalyte(k)}
                        className={`rounded-full px-2.5 py-1 ${analyte === k ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>
                {series.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">
                    Aún no hay resultados numéricos de {analyte} en el historial.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {series.map((pt) => (
                      <div key={pt.date + String(pt.value)} className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-3">
                        <p className="text-[11px] font-medium text-slate-500">{pt.label}</p>
                        <p className="mt-1 text-xl font-bold text-slate-900">{pt.value}</p>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                          <div
                            className="h-full rounded-full bg-teal-500"
                            style={{ width: `${Math.min(100, (pt.value / seriesMax) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Historial de Órdenes y Resultados Compartidos</h3>
                    <p className="text-[11px] text-slate-500">
                      Sincronización entre Laboratorio Clínico y Médico Solicitante
                    </p>
                  </div>
                  <span className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    Vista: Laboratorio Clínico
                  </span>
                </div>

                {loadingOrders ? (
                  <p className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" /> Cargando historial…
                  </p>
                ) : orders.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center">
                    <FileText className="mx-auto h-7 w-7 text-slate-300" />
                    <p className="mt-2 text-sm text-slate-500">Este paciente aún no tiene órdenes registradas.</p>
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {orders.map((ord) => {
                      const st = statusBadge(ord.status, ord.priority);
                      const tests = ord.tests ?? [];
                      const isStat = /stat|urgent/i.test(ord.priority ?? '');
                      return (
                        <li key={ord.id} className="rounded-xl border border-slate-100 px-3 py-3 sm:px-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-800">{ord.code}</span>
                            {isStat && (
                              <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                STAT
                              </span>
                            )}
                            {ord.order_type && (
                              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                {ord.order_type}
                              </span>
                            )}
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${st.cls}`}>{st.label}</span>
                            <span className="ml-auto text-[11px] text-slate-400">{fmtFecha(ord.created_at)}</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            Pruebas:{' '}
                            {tests.length ? tests.map((t) => t.exam_name).join(' · ') : 'Sin detalle'}
                          </p>
                          {ord.diagnosis && (
                            <p className="mt-0.5 text-[11px] text-slate-400">Dx: {ord.diagnosis}</p>
                          )}
                          {tests.some((t) => t.result) && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {tests
                                .filter((t) => t.result)
                                .slice(0, 8)
                                .map((t) => (
                                  <span
                                    key={t.id}
                                    className={`rounded-lg border px-2 py-1 text-[11px] ${flagCls(t.result_flag)}`}
                                  >
                                    <strong>{t.exam_code || t.exam_name}</strong>: {t.result}
                                    {t.result_unit ? ` ${t.result_unit}` : ''}
                                    {t.result_flag ? ` · ${t.result_flag}` : ''}
                                  </span>
                                ))}
                            </div>
                          )}
                          {tests.some((t) => isReadyStage(t.stage) || t.result) && (
                            <div className="mt-2">
                              <button
                                type="button"
                                onClick={() => router.push(`/patient-history?order=${ord.id}`)}
                                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800"
                              >
                                <FileText className="h-3 w-3" /> Ver detalle
                              </button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </div>

      {/* Modal nuevo paciente */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4">
          <div className="w-full max-w-lg rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
            <h3 className="text-base font-bold text-slate-900">Registrar paciente</h3>
            <p className="text-xs text-slate-500">Campos del esquema: cédula, nombres, historia clínica</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <input
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="Apellido paterno *"
                value={form.apellido_paterno}
                onChange={(e) => setForm((f) => ({ ...f, apellido_paterno: e.target.value }))}
              />
              <input
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="Apellido materno"
                value={form.apellido_materno}
                onChange={(e) => setForm((f) => ({ ...f, apellido_materno: e.target.value }))}
              />
              <input
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="Primer nombre *"
                value={form.primer_nombre}
                onChange={(e) => setForm((f) => ({ ...f, primer_nombre: e.target.value }))}
              />
              <input
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="Segundo nombre"
                value={form.segundo_nombre}
                onChange={(e) => setForm((f) => ({ ...f, segundo_nombre: e.target.value }))}
              />
              <input
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="Cédula *"
                value={form.cedula}
                onChange={(e) => setForm((f) => ({ ...f, cedula: e.target.value }))}
              />
              <input
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="N° Historia (HCE)"
                value={form.historia}
                onChange={(e) => setForm((f) => ({ ...f, historia: e.target.value }))}
              />
              <input
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="Edad"
                type="number"
                min={0}
                max={120}
                value={form.edad}
                onChange={(e) => setForm((f) => ({ ...f, edad: e.target.value }))}
              />
              <select
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={form.sexo}
                onChange={(e) => setForm((f) => ({ ...f, sexo: e.target.value as 'F' | 'M' }))}
              >
                <option value="F">Femenino</option>
                <option value="M">Masculino</option>
              </select>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={onCreatePatient}
                className="rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Guardando…' : 'Guardar paciente'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoCard({
  icon,
  title,
  children,
  danger,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border px-3 py-2.5 ${
        danger ? 'border-rose-100 bg-rose-50/40' : 'border-slate-100 bg-slate-50/60'
      }`}
    >
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
        {icon}
        {title}
      </p>
      <div className="text-sm">{children}</div>
    </div>
  );
}
