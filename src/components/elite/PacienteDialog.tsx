'use client';

import React, { useState } from 'react';
import { useGuardarPaciente, type Paciente, type PacienteInput } from '@/lib/elite/pacientes';
import { Modal } from './AgendaDialogs';

const inp =
  'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500';
const F = ({ label, children, span }: { label: string; children: React.ReactNode; span?: boolean }) => (
  <label className={`block text-sm ${span ? 'sm:col-span-2' : ''}`}>
    <span className="text-slate-600">{label}</span>
    {children}
  </label>
);

export function PacienteDialog({
  paciente,
  laboratoryId,
  onClose,
  onSaved,
}: {
  paciente?: Paciente;
  laboratoryId?: string | null;
  onClose: () => void;
  onSaved?: (p: Paciente) => void;
}) {
  const save = useGuardarPaciente();
  const [f, setF] = useState<PacienteInput>({
    cedula: paciente?.cedula ?? '',
    apellido_paterno: paciente?.apellido_paterno ?? '',
    apellido_materno: paciente?.apellido_materno ?? '',
    primer_nombre: paciente?.primer_nombre ?? '',
    segundo_nombre: paciente?.segundo_nombre ?? '',
    fecha_nacimiento: paciente?.fecha_nacimiento ?? '',
    sexo: paciente?.sexo ?? '',
    telefono: paciente?.telefono ?? '',
    email: paciente?.email ?? '',
    direccion: paciente?.direccion ?? '',
    laboratory_id: paciente?.laboratory_id ?? laboratoryId ?? null,
  });
  const set = (k: keyof PacienteInput, v: string) => setF((s) => ({ ...s, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const p = await save.mutateAsync({ ...f, id: paciente?.id });
      onSaved?.(p);
      onClose();
    } catch {
      /* error shown below */
    }
  };

  return (
    <Modal title={paciente ? 'Editar paciente' : 'Nuevo paciente'} onClose={onClose}>
      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <F label="Cédula">
          <input className={inp} value={f.cedula ?? ''} onChange={(e) => set('cedula', e.target.value)} required />
        </F>
        <F label="Sexo">
          <select className={inp} value={f.sexo ?? ''} onChange={(e) => set('sexo', e.target.value)}>
            <option value="">—</option>
            <option value="F">Femenino</option>
            <option value="M">Masculino</option>
            <option value="O">Otro</option>
          </select>
        </F>
        <F label="Apellido paterno">
          <input className={inp} value={f.apellido_paterno} onChange={(e) => set('apellido_paterno', e.target.value)} required />
        </F>
        <F label="Apellido materno">
          <input className={inp} value={f.apellido_materno ?? ''} onChange={(e) => set('apellido_materno', e.target.value)} />
        </F>
        <F label="Primer nombre">
          <input className={inp} value={f.primer_nombre} onChange={(e) => set('primer_nombre', e.target.value)} required />
        </F>
        <F label="Segundo nombre">
          <input className={inp} value={f.segundo_nombre ?? ''} onChange={(e) => set('segundo_nombre', e.target.value)} />
        </F>
        <F label="Fecha de nacimiento">
          <input
            type="date"
            className={inp}
            value={f.fecha_nacimiento ?? ''}
            onChange={(e) => set('fecha_nacimiento', e.target.value)}
          />
        </F>
        <F label="Teléfono">
          <input className={inp} value={f.telefono ?? ''} onChange={(e) => set('telefono', e.target.value)} />
        </F>
        <F label="Email" span>
          <input type="email" className={inp} value={f.email ?? ''} onChange={(e) => set('email', e.target.value)} />
        </F>
        <F label="Dirección" span>
          <input className={inp} value={f.direccion ?? ''} onChange={(e) => set('direccion', e.target.value)} />
        </F>
        {save.isError && (
          <p className="sm:col-span-2 text-sm text-rose-600">{(save.error as Error).message}</p>
        )}
        <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={save.isPending}
            className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {save.isPending ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
