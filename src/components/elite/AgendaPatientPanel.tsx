'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { STATUS_LABEL, STATUS_STYLE, type Cita } from '@/lib/elite/agenda';
import { createClient } from '@/lib/supabase/client';

type PatientExtra = {
  telefono: string | null;
  sexo: string | null;
  edad: number | null;
  alergias: string | null;
  seguro: string | null;
  historia: string | null;
};

function calcAge(birth: string | null): number | null {
  if (!birth) return null;
  const b = new Date(birth);
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age -= 1;
  return age < 0 ? null : age;
}

/**
 * Panel derecho: datos del paciente + historial de asistencia.
 * Se alimenta de la cita seleccionada en la lista del día y del resto de citas del mes.
 */
export function AgendaPatientPanel({
  selected,
  allCitas,
}: {
  selected: Cita | null;
  allCitas: Cita[];
}) {
  const [extra, setExtra] = useState<PatientExtra | null>(null);

  useEffect(() => {
    setExtra(null);
    if (!selected?.patient_id) return;
    let alive = true;
    (async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from('patients')
        .select('telefono, sexo, fecha_nacimiento, alergias, seguro, historia_clinica, cedula')
        .eq('id', selected.patient_id)
        .maybeSingle();
      if (!alive || !data) return;
      const row = data as any;
      setExtra({
        telefono: row.telefono ?? selected.patient_phone,
        sexo: row.sexo ?? null,
        edad: calcAge(row.fecha_nacimiento ?? null) ?? selected.patient_age,
        alergias: row.alergias ?? null,
        seguro: row.seguro ?? null,
        historia: row.historia_clinica ?? null,
      });
    })();
    return () => {
      alive = false;
    };
  }, [selected?.patient_id, selected?.patient_phone, selected?.patient_age]);

  const history = useMemo(() => {
    if (!selected) return [] as Cita[];
    return allCitas
      .filter((c) => {
        if (selected.patient_id && c.patient_id === selected.patient_id) return true;
        if (
          selected.patient_document &&
          c.patient_document &&
          c.patient_document === selected.patient_document
        )
          return true;
        return c.patient_name === selected.patient_name;
      })
      .filter((c) => c.status !== 'cancelled')
      .slice()
      .sort((a, b) => (a.scheduled_at < b.scheduled_at ? 1 : -1));
  }, [allCitas, selected]);

  const total = history.length;
  const atendidos = history.filter((c) => c.status === 'completed').length;
  const noShow = history.filter((c) => c.status === 'no_show').length;
  const denom = atendidos + noShow;
  const pct = denom > 0 ? Math.round((atendidos / denom) * 100) : null;

  if (!selected) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 p-6 text-center">
        <p className="text-sm font-semibold text-slate-700">Datos informativos y registro de asistencia</p>
        <p className="mt-1 text-xs text-slate-500">
          Selecciona una cita en la lista del día para ver la ficha del paciente, cobertura, alergias e
          historial de asistencia.
        </p>
      </section>
    );
  }

  const phone = extra?.telefono ?? selected.patient_phone;
  const age = extra?.edad ?? selected.patient_age;
  const sex = extra?.sexo;
  const group =
    age == null
      ? '—'
      : age <= 17
        ? 'Pediatría'
        : age <= 35
          ? 'Adulto joven'
          : age <= 59
            ? 'Adulto'
            : 'Adulto mayor';

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Datos informativos y registro de asistencia
          </p>
          <h3 className="mt-0.5 text-lg font-bold text-slate-900">{selected.patient_name}</h3>
          <p className="text-xs text-slate-500">
            {selected.patient_document ? `CI: ${selected.patient_document}` : 's/cédula'}
            {extra?.historia ? ` · HCE: ${extra.historia}` : ''}
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
            pct == null
              ? 'bg-slate-100 text-slate-600'
              : pct >= 80
                ? 'bg-emerald-50 text-emerald-700'
                : pct >= 50
                  ? 'bg-amber-50 text-amber-800'
                  : 'bg-rose-50 text-rose-700'
          }`}
        >
          {pct != null ? `${pct}% asistencia` : 'Sin datos'}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <InfoCell
          label="Edad / sexo / grupo"
          value={[age != null ? `${age} años` : null, sex, group].filter(Boolean).join(' · ') || '—'}
        />
        <InfoCell label="Teléfono contacto" value={phone || '—'} />
        <InfoCell label="Cobertura / seguro" value={extra?.seguro || '—'} />
        <InfoCell
          label="Alergias"
          value={extra?.alergias || 'Sin registro'}
          danger={!!extra?.alergias}
        />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <StatBox label="Total citas" value={String(total)} tone="slate" />
        <StatBox label="Atendido" value={String(atendidos)} tone="emerald" />
        <StatBox label="No asistió" value={String(noShow)} tone="rose" />
      </div>

      <div className="mt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Historial de asistencia del paciente
        </p>
        {history.length === 0 ? (
          <p className="text-xs text-slate-400">Sin otras citas registradas.</p>
        ) : (
          <ul className="max-h-48 space-y-1.5 overflow-y-auto">
            {history.slice(0, 12).map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-2.5 py-2 text-xs"
              >
                <span className="font-medium text-slate-700">
                  {c.day}{' '}
                  {new Date(c.scheduled_at).toLocaleTimeString('es-EC', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <span className={`rounded-full px-2 py-0.5 font-semibold ${STATUS_STYLE[c.status]}`}>
                  {STATUS_LABEL[c.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected.notes && (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <span className="font-semibold">Notas de la cita: </span>
          {selected.notes}
        </p>
      )}
    </section>
  );
}

function InfoCell({
  label,
  value,
  danger,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-0.5 text-sm font-semibold ${danger ? 'text-rose-600' : 'text-slate-800'}`}>
        {value}
      </p>
    </div>
  );
}

function StatBox({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'slate' | 'emerald' | 'rose';
}) {
  const cls =
    tone === 'emerald'
      ? 'border-emerald-100 bg-emerald-50 text-emerald-800'
      : tone === 'rose'
        ? 'border-rose-100 bg-rose-50 text-rose-800'
        : 'border-slate-100 bg-slate-50 text-slate-800';
  return (
    <div className={`rounded-xl border px-2 py-2.5 text-center ${cls}`}>
      <p className="text-lg font-bold">{value}</p>
      <p className="text-[10px] font-semibold opacity-80">{label}</p>
    </div>
  );
}
