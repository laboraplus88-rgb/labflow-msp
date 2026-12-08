'use client';

import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  FileText,
  HeartPulse,
  Pill,
  Plus,
  Search,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useEliteProfile } from '@/lib/elite/queries';
import {
  calcAge,
  flagMeta,
  fmtFecha,
  hceCode,
  isReady,
  nombreCompleto,
  useHistorialPaciente,
  usePacientes,
  type OrdenHist,
  type Paciente,
  type PruebaHist,
} from '@/lib/elite/pacientes';
import { NuevaOrdenDialog } from './NuevaOrdenDialog';
import { PacienteDialog } from './PacienteDialog';
import { ReporteResultados } from './ReporteResultados';

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function splitTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;|]+/)\n    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
}

function statusBadge(status: string | null) {
  const s = (status ?? '').toLowerCase();
  if (/valid|entreg|listo|complet/.test(s)) return { label: status || 'Validado', cls: 'bg-emerald-50 text-emerald-700' };
  if (/proceso|validaci|proceso/.test(s) || s.includes('process'))
    return { label: status || 'En Proceso', cls: 'bg-amber-50 text-amber-800' };
  if (/cancel|anula/.test(s)) return { label: status || 'Cancelado', cls: 'bg-slate-100 text-slate-500' };
  if (/stat|urgent/.test(s)) return { label: status || 'STAT', cls: 'bg-rose-50 text-rose-700' };
  return { label: status || 'Registrado', cls: 'bg-sky-50 text-sky-700' };
}

/** Serie evolutiva por nombre de analito (resultados numéricos) */
function evolutiveSeries(historial: OrdenHist[], analyteHint: string) {
  const points: { date: string; value: number; label: string }[] = [];
  const re = new RegExp(analyteHint, 'i');
  for (const ord of [...historial].reverse()) {
    for (const t of ord.tests ?? []) {
      if (!re.test(t.exam_name) && !re.test(t.code)) continue;
      const n = parseFloat(String(t.result_value ?? '').replace(',', '.'));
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
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  const [q, setQ] = useState(initialQ);
  const [selected, setSelected] = useState<Paciente | null>(null);
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [showOrden, setShowOrden] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);
  const [analyte, setAnalyte] = useState<'HB' | 'TSH'>('HB');

  const { data: profile } = useEliteProfile();
  const labId = profile?.laboratory_id ?? null;
  const { data: patients = [], isLoading, isFetching } = usePacientes(labId, q);
  const { data: historial = [], isLoading: loadingHist } = useHistorialPaciente(selected?.id ?? null);

  const series = useMemo(
    () => evolutiveSeries(historial, analyte === 'HB' ? 'hemoglobina|hb|hematocrito' : 'tsh|tiroides'),
    [historial, analyte],
  );
  const seriesMax = Math.max(...series.map((p) => p.value), 1);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Historial Clínico y Consulta de Pacientes</h1>
          <p className="text-sm text-slate-500">
            Trazabilidad longitudinal compartida entre Laboratorio Clínico y Médicos Solicitantes
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {profile?.full_name && (
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600">
              Sesión: {profile.full_name}
              {profile.laboratory_name ? ` (${profile.laboratory_name})` : ''}
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowNewPatient(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Nuevo paciente
          </button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[340px_1fr]">
        {/* ===== Directorio Clínico ===== */}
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

          {isLoading || isFetching ? (
            <p className="py-10 text-center text-sm text-slate-500">Cargando directorio…</p>
          ) : patients.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">
                {q.trim() ? 'Sin resultados para la búsqueda.' : 'No hay pacientes en este laboratorio.'}
              </p>
            </div>
          ) : (
            <ul className="max-h-[calc(100vh-280px)] space-y-1.5 overflow-y-auto pr-1">
              {patients.map((p) => {
                const name = nombreCompleto(p);
                const age = calcAge(p.fecha_nacimiento);
                const sex = p.sexo ? String(p.sexo).charAt(0).toUpperCase() : null;
                const active = selected?.id === p.id;
                const orders = p.ordenes_count ?? 0;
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
                          <p className="text-[10px] font-bold tracking-wide text-teal-700">{hceCode(p)}</p>
                          <p className="truncate font-semibold text-slate-900">{name}</p>
                          <p className="text-[11px] text-slate-500">
                            CI: {p.cedula ?? '—'}
                            {age != null ? ` · ${age}a` : ''}
                            {sex ? ` (${sex})` : ''}
                            {p.grupo_sanguineo ? ` · ${p.grupo_sanguineo}` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {orders} orden{orders === 1 ? '' : 'es'}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ===== Panel derecho ===== */}
        <div className="space-y-4">
          {!selected ? (
            <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center shadow-sm">
              <Stethoscope className="h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-600">Seleccione un paciente del directorio</p>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                Verá alergias, patologías, medicación, comparativa de analitos e historial de órdenes compartido con el
                médico solicitante.
              </p>
            </div>
          ) : (
            <>
              {/* Ficha paciente */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-sm font-bold text-white">
                      {initials(nombreCompleto(selected))}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">{nombreCompleto(selected)}</h2>
                        <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                          {hceCode(selected)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Cédula: {selected.cedula ?? '—'}
                        {calcAge(selected.fecha_nacimiento) != null
                          ? ` · ${calcAge(selected.fecha_nacimiento)} años`
                          : ''}
                        {selected.sexo ? ` · ${selected.sexo}` : ''}
                        {selected.grupo_sanguineo ? ` · Grupo ${selected.grupo_sanguineo}` : ''}
                        {selected.seguro ? ` · Seguro: ${selected.seguro}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowOrden(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-500"
                  >
                    <Plus className="h-3.5 w-3.5" /> Nueva Orden
                  </button>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <InfoCard
                    icon={<AlertTriangle className="h-3.5 w-3.5 text-rose-500" />}
                    title="Alergias Registradas"
                    danger
                  >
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
                    {splitTags(selected.patologias).length === 0 && !selected.seguro ? (
                      <span className="text-slate-400">Sin registro</span>
                    ) : (
                      <ul className="list-inside list-disc text-[11px] text-slate-600">
                        {splitTags(selected.patologias).map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                        {splitTags(selected.patologias).length === 0 && selected.seguro && (
                          <li className="list-none text-slate-400">Sin patologías cargadas</li>
                        )}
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

              {/* Comparativa evolutiva */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Comparativa Evolutiva de Analitos</h3>
                    <p className="text-[11px] text-slate-500">
                      {analyte === 'HB' ? 'Hemoglobina (g/dL) · valores reportados en órdenes' : 'TSH · valores reportados'}
                    </p>
                  </div>
                  <div className="flex rounded-full border border-slate-200 p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setAnalyte('HB')}
                      className={`rounded-full px-2.5 py-1 ${analyte === 'HB' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
                    >
                      HB
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnalyte('TSH')}
                      className={`rounded-full px-2.5 py-1 ${analyte === 'TSH' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
                    >
                      TSH
                    </button>
                  </div>
                </div>

                {series.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">
                    Aún no hay resultados numéricos de {analyte} en el historial de este paciente.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {series.map((pt) => (
                      <div key={pt.date + pt.value} className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-3">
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

              {/* Historial de órdenes */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Historial de Órdenes y Resultados Compartidos</h3>
                    <p className="text-[11px] text-slate-500">
                      Sincronización en tiempo real entre Laboratorio Clínico y Médico Solicitante
                    </p>
                  </div>
                  <span className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    Vista: Laboratorio Clínico
                  </span>
                </div>

                {loadingHist ? (
                  <p className="py-8 text-center text-sm text-slate-500">Cargando historial…</p>
                ) : historial.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center">
                    <FileText className="mx-auto h-7 w-7 text-slate-300" />
                    <p className="mt-2 text-sm text-slate-500">Este paciente aún no tiene órdenes registradas.</p>
                    <button
                      type="button"
                      onClick={() => setShowOrden(true)}
                      className="mt-3 text-xs font-semibold text-teal-700 hover:underline"
                    >
                      Crear primera orden
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {historial.map((ord) => {
                      const st = statusBadge(ord.status);
                      const tests = (ord.tests ?? []) as PruebaHist[];
                      const isStat = /stat|urgent/i.test(ord.priority ?? '') || /stat/i.test(ord.code ?? '');
                      return (
                        <li key={ord.id} className="rounded-xl border border-slate-100 px-3 py-3 sm:px-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-800">{ord.code || ord.id.slice(0, 8)}</span>
                            {isStat && (
                              <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                STAT
                              </span>
                            )}
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${st.cls}`}>{st.label}</span>
                            <span className="ml-auto text-[11px] text-slate-400">{fmtFecha(ord.created_at)}</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            Pruebas:{' '}
                            {tests.length
                              ? tests.map((t) => t.exam_name || t.code).join(' · ')
                              : 'Sin detalle de pruebas'}
                          </p>
                          {tests.some((t) => t.result_value) && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {tests
                                .filter((t) => t.result_value)
                                .slice(0, 6)
                                .map((t) => {
                                  const fm = flagMeta(t.flag);
                                  return (
                                    <span
                                      key={t.id}
                                      className={`rounded-lg border px-2 py-1 text-[11px] ${
                                        fm?.cls ?? 'border-slate-100 bg-slate-50 text-slate-700'
                                      }`}
                                    >
                                      <strong>{t.code || t.exam_name}</strong>: {t.result_value}
                                      {fm ? ` · ${fm.label}` : ''}
                                    </span>
                                  );
                                })}
                            </div>
                          )}
                          <div className="mt-2 flex flex-wrap gap-2">
                            {tests.some((t) => isReady(t.stage) || t.result_value) && (
                              <button
                                type="button"
                                onClick={() => setReportId(ord.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800"
                              >
                                <FileText className="h-3 w-3" /> Ver informe
                              </button>
                            )}
                          </div>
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

      {showNewPatient && (
        <PacienteDialog
          laboratoryId={labId}
          onClose={() => setShowNewPatient(false)}
          onSaved={(p) => {
            setSelected(p);
            setShowNewPatient(false);
          }}
        />
      )}
      {showOrden && selected && (
        <NuevaOrdenDialog
          laboratoryId={labId}
          role={profile?.role}
          patient={selected}
          onClose={() => setShowOrden(false)}
        />
      )}
      {reportId && <ReporteResultados requestId={reportId} onClose={() => setReportId(null)} />}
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
