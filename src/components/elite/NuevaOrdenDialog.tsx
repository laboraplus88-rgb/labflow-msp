'use client';

import React, { useMemo, useState } from 'react';
import {
  ORDER_PRIORITIES,
  ORDER_TYPES,
  nombreCompleto,
  useCatalogo,
  useCrearOrden,
  useFacilities,
  usePacientes,
  type Paciente,
} from '@/lib/elite/pacientes';
import type { AppRole } from '@/lib/elite/types';
import { Modal } from './AgendaDialogs';
import { PacienteDialog } from './PacienteDialog';

const inp = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500';

export function NuevaOrdenDialog({
  laboratoryId,
  role,
  patient,
  onClose,
  onCreated,
}: {
  laboratoryId: string | null;
  role: AppRole | undefined;
  patient?: Paciente;
  onClose: () => void;
  onCreated?: (code: string) => void;
}) {
  const [selected, setSelected] = useState<Paciente | undefined>(patient);
  const [term, setTerm] = useState('');
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [orderType, setOrderType] = useState<(typeof ORDER_TYPES)[number]>('Consulta Externa');
  const [priority, setPriority] = useState<(typeof ORDER_PRIORITIES)[number]>('Rutina');
  const [diagnosis, setDiagnosis] = useState('');
  const [doctor, setDoctor] = useState('');
  const [codes, setCodes] = useState<string[]>([]);
  const [facilityId, setFacilityId] = useState('');

  const { data: found = [] } = usePacientes(laboratoryId, term, !patient);
  const { data: catalog = [] } = useCatalogo(laboratoryId);
  const { data: facilities = [] } = useFacilities(laboratoryId);
  const crear = useCrearOrden();

  const byCat = useMemo(() => {
    const m = new Map<string, typeof catalog>();
    for (const e of catalog) {
      const k = e.category || 'General';
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(e);
    }
    return m;
  }, [catalog]);

  const toggle = (code: string) =>
    setCodes((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || codes.length === 0) return;
    try {
      const res: any = await crear.mutateAsync({
        patientId: selected.id,
        examCodes: codes,
        orderType,
        priority,
        facilityId: facilityId || null,
        diagnosis: diagnosis || null,
        requestingDoctor: role === 'medico' ? null : doctor || null,
      });
      onCreated?.(res?.request?.code ?? res?.code ?? 'OK');
      onClose();
    } catch {
      /* */
    }
  };

  return (
    <>
      <Modal title="Nueva orden de exámenes" subtitle="Catálogo del laboratorio" onClose={onClose}>
        <form onSubmit={submit} className="mt-4 space-y-4">
          {!patient && (
            <div className="space-y-2">
              <label className="block text-sm">
                <span className="text-slate-600">Paciente</span>
                <input
                  className={inp}
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="Buscar por cédula o nombre…"
                />
              </label>
              {found.length > 0 && (
                <ul className="max-h-28 overflow-y-auto rounded-xl border border-slate-100 text-sm">
                  {found.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        className="flex w-full justify-between px-3 py-2 text-left hover:bg-slate-50"
                        onClick={() => {
                          setSelected(p);
                          setTerm('');
                        }}
                      >
                        <span className="font-medium">{nombreCompleto(p)}</span>
                        <span className="text-xs text-slate-500">{p.cedula}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" className="text-xs font-semibold text-teal-700" onClick={() => setShowNewPatient(true)}>
                + Registrar paciente nuevo
              </button>
              {selected && (
                <p className="rounded-xl bg-teal-50 px-3 py-2 text-sm text-teal-900">
                  Seleccionado: <strong>{nombreCompleto(selected)}</strong>
                </p>
              )}
            </div>
          )}

          {patient && (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm">
              Paciente: <strong>{nombreCompleto(patient)}</strong>
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-slate-600">Tipo de atención</span>
              <select className={inp} value={orderType} onChange={(e) => setOrderType(e.target.value as any)}>
                {ORDER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-slate-600">Prioridad</span>
              <select className={inp} value={priority} onChange={(e) => setPriority(e.target.value as any)}>
                {ORDER_PRIORITIES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            {facilities.length > 0 && (
              <label className="block text-sm sm:col-span-2">
                <span className="text-slate-600">Centro / facility</span>
                <select className={inp} value={facilityId} onChange={(e) => setFacilityId(e.target.value)}>
                  <option value="">—</option>
                  {facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="block text-sm sm:col-span-2">
              <span className="text-slate-600">Diagnóstico / CIE-10 (opcional)</span>
              <input className={inp} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
            </label>
            {role !== 'medico' && (
              <label className="block text-sm sm:col-span-2">
                <span className="text-slate-600">Médico solicitante</span>
                <input className={inp} value={doctor} onChange={(e) => setDoctor(e.target.value)} />
              </label>
            )}
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-slate-700">Exámenes del catálogo ({codes.length})</p>
            <div className="max-h-48 space-y-3 overflow-y-auto rounded-xl border border-slate-100 p-2">
              {[...byCat.entries()].map(([cat, list]) => (
                <div key={cat}>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{cat}</p>
                  <ul className="mt-1 space-y-1">
                    {list.map((e) => (
                      <li key={e.code}>
                        <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                          <input
                            type="checkbox"
                            checked={codes.includes(e.code)}
                            onChange={() => toggle(e.code)}
                          />
                          <span className="flex-1">{e.name}</span>
                          {role !== 'medico' && (
                            <span className="text-xs text-slate-400">{e.price ? `$${e.price}` : ''}</span>
                          )}
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {catalog.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-400">Catálogo vacío para este laboratorio.</p>
              )}
            </div>
          </div>

          {crear.isError && <p className="text-sm text-rose-600">{(crear.error as Error).message}</p>}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={crear.isPending || !selected || codes.length === 0}
              className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {crear.isPending ? 'Creando…' : 'Crear orden'}
            </button>
          </div>
        </form>
      </Modal>

      {showNewPatient && (
        <PacienteDialog
          laboratoryId={laboratoryId}
          onClose={() => setShowNewPatient(false)}
          onSaved={(p) => {
            setSelected(p);
            setShowNewPatient(false);
          }}
        />
      )}
    </>
  );
}
