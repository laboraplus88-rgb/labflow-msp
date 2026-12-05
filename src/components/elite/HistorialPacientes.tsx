'use client';

import React, { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, Users } from 'lucide-react';
import { useEliteProfile } from '@/lib/elite/queries';
import { usePatientsSearch } from '@/lib/elite/pacientes';

export function HistorialPacientes() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  const [q, setQ] = useState(initialQ);
  const { data: profile } = useEliteProfile();
  const labId = profile?.laboratory_id ?? null;
  const { data: patients = [], isLoading, isFetching } = usePatientsSearch(labId, q);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Historial de Pacientes</h1>
        <p className="text-sm text-slate-500">{profile?.laboratory_name}</p>
      </div>

      <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por cédula, nombres o apellidos…"
          className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
        />
      </label>

      {isLoading || isFetching ? (
        <p className="text-sm text-slate-500">Buscando…</p>
      ) : patients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm text-slate-500">
            {q.trim() ? 'Sin resultados para esa búsqueda.' : 'Escribe para buscar pacientes.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {patients.map((p) => (
            <li key={p.id} className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <p className="font-semibold text-slate-900">
                {[p.primer_nombre, p.segundo_nombre, p.apellido_paterno, p.apellido_materno].filter(Boolean).join(' ')}
              </p>
              <p className="text-xs text-slate-500">
                {p.cedula ?? 'Sin cédula'}
                {p.fecha_nacimiento ? ` · Nac. ${p.fecha_nacimiento}` : ''}
                {p.telefono ? ` · ${p.telefono}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
