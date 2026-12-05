'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  PRIORITY_LABEL,
  toISO,
  useBuscarPacientes,
  useCancelarCita,
  useCrearCita,
  useReprogramar,
  useSetCupo,
  type ApptPriority,
  type Cita,
  type Recurso,
} from '@/lib/elite/agenda';

export function Modal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Cerrar">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export type Prefill = {
  patientName?: string;
  patientDocument?: string;
  patientPhone?: string;
  patientId?: string;
  date?: string;
  time?: string;
};

const inp = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500';

export function NuevaCitaDialog({
  laboratoryId,
  defaultDate,
  recursos,
  prefill,
  onClose,
  onCreated,
}: {
  laboratoryId: string | null;
  defaultDate: string;
  recursos: Recurso[];
  usage?: number;
  prefill?: Prefill;
  onClose: () => void;
  onCreated?: () => void;
}) {
  const crear = useCrearCita();
  const [date, setDate] = useState(prefill?.date ?? defaultDate);
  const [time, setTime] = useState(prefill?.time ?? '08:00');
  const [name, setName] = useState(prefill?.patientName ?? '');
  const [doc, setDoc] = useState(prefill?.patientDocument ?? '');
  const [phone, setPhone] = useState(prefill?.patientPhone ?? '');
  const [patientId, setPatientId] = useState<string | null>(prefill?.patientId ?? null);
  const [priority, setPriority] = useState<ApptPriority>('normal');
  const [resourceId, setResourceId] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const { data: found = [] } = useBuscarPacientes(search, laboratoryId);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await crear.mutateAsync({
        patientId,
        patientName: name.trim(),
        patientDocument: doc.trim() || null,
        patientPhone: phone.trim() || null,
        scheduledAt: toISO(date, time),
        priority,
        notes: notes.trim() || null,
        resourceId: resourceId || null,
      });
      onCreated?.();
      onClose();
    } catch {
      /* shown below */
    }
  };

  return (
    <Modal title="Nueva cita" subtitle="Agenda del laboratorio" onClose={onClose}>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <label className="block text-sm">
          <span className="text-slate-600">Buscar paciente registrado</span>
          <input
            className={inp}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cédula o nombre…"
          />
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
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm sm:col-span-2">
            <span className="text-slate-600">Nombre del paciente</span>
            <input className={inp} value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label className="block text-sm">
            <span className="text-slate-600">Cédula</span>
            <input className={inp} value={doc} onChange={(e) => setDoc(e.target.value)} />
          </label>
          <label className="block text-sm">
            <span className="text-slate-600">Teléfono</span>
            <input className={inp} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <label className="block text-sm">
            <span className="text-slate-600">Fecha</span>
            <input type="date" className={inp} value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className="block text-sm">
            <span className="text-slate-600">Hora</span>
            <input type="time" className={inp} value={time} onChange={(e) => setTime(e.target.value)} required />
          </label>
          <label className="block text-sm">
            <span className="text-slate-600">Prioridad</span>
            <select className={inp} value={priority} onChange={(e) => setPriority(e.target.value as ApptPriority)}>
              {(Object.keys(PRIORITY_LABEL) as ApptPriority[]).map((k) => (
                <option key={k} value={k}>
                  {PRIORITY_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-slate-600">Recurso / puesto</span>
            <select className={inp} value={resourceId} onChange={(e) => setResourceId(e.target.value)}>
              <option value="">— Opcional —</option>
              {recursos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="text-slate-600">Notas</span>
            <textarea className={inp} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
        </div>
        {crear.isError && <p className="text-sm text-rose-600">{(crear.error as Error).message}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={crear.isPending || !name.trim()}
            className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {crear.isPending ? 'Guardando…' : 'Agendar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function ReprogramarDialog({
  cita,
  recursos,
  onClose,
}: {
  cita: Cita;
  recursos: Recurso[];
  usage?: number;
  onClose: () => void;
}) {
  const mut = useReprogramar();
  const d = new Date(cita.scheduled_at);
  const [date, setDate] = useState(cita.day);
  const [time, setTime] = useState(
    `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
  );
  const [resourceId, setResourceId] = useState(cita.resource_id ?? '');

  return (
    <Modal title="Reprogramar cita" subtitle={cita.patient_name} onClose={onClose}>
      <form
        className="mt-4 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await mut.mutateAsync({
              id: cita.id,
              scheduledAt: toISO(date, time),
              resourceId: resourceId || null,
            });
            onClose();
          } catch {
            /* */
          }
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="text-slate-600">Nueva fecha</span>
            <input type="date" className={inp} value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className="block text-sm">
            <span className="text-slate-600">Nueva hora</span>
            <input type="time" className={inp} value={time} onChange={(e) => setTime(e.target.value)} required />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="text-slate-600">Recurso</span>
            <select className={inp} value={resourceId} onChange={(e) => setResourceId(e.target.value)}>
              <option value="">—</option>
              {recursos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {mut.isError && <p className="text-sm text-rose-600">{(mut.error as Error).message}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">
            Cancelar
          </button>
          <button type="submit" disabled={mut.isPending} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function CancelarDialog({ cita, onClose }: { cita: Cita; onClose: () => void }) {
  const mut = useCancelarCita();
  return (
    <Modal title="Cancelar cita" subtitle={cita.patient_name} onClose={onClose}>
      <p className="mt-3 text-sm text-slate-600">¿Confirma cancelar la cita del {cita.day}?</p>
      {mut.isError && <p className="mt-2 text-sm text-rose-600">{(mut.error as Error).message}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">
          No
        </button>
        <button
          type="button"
          disabled={mut.isPending}
          onClick={async () => {
            try {
              await mut.mutateAsync(cita.id);
              onClose();
            } catch {
              /* */
            }
          }}
          className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Sí, cancelar
        </button>
      </div>
    </Modal>
  );
}

export function CupoDialog({
  day,
  current,
  hasDayValue,
  onClose,
}: {
  day: string;
  current: number | null;
  hasDayValue: boolean;
  onClose: () => void;
}) {
  const mut = useSetCupo();
  const [max, setMax] = useState(String(current ?? 20));
  const [applyDay, setApplyDay] = useState(hasDayValue);

  return (
    <Modal title="Cupo diario" subtitle={applyDay ? `Fecha ${day}` : 'Cupo general del laboratorio'} onClose={onClose}>
      <form
        className="mt-4 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await mut.mutateAsync({ fecha: applyDay ? day : null, max: Number(max) });
            onClose();
          } catch {
            /* */
          }
        }}
      >
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={applyDay} onChange={(e) => setApplyDay(e.target.checked)} />
          Aplicar solo a este día (si no, cupo general)
        </label>
        <label className="block text-sm">
          <span className="text-slate-600">Máximo de citas</span>
          <input type="number" min={1} className={inp} value={max} onChange={(e) => setMax(e.target.value)} required />
        </label>
        {mut.isError && <p className="text-sm text-rose-600">{(mut.error as Error).message}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">
            Cerrar
          </button>
          <button type="submit" disabled={mut.isPending} className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white">
            Guardar cupo
          </button>
        </div>
      </form>
    </Modal>
  );
}
