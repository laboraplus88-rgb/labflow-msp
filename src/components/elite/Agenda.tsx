'use client';

import React, { useMemo, useState } from 'react';
import { Calendar, Plus } from 'lucide-react';
import { useEliteProfile } from '@/lib/elite/queries';
import { useAppointments, useAgendaMutations, useCapacity } from '@/lib/elite/agenda';

function todayIso() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

export function Agenda() {
  const { data: profile } = useEliteProfile();
  const labId = profile?.laboratory_id ?? null;
  const [day, setDay] = useState(todayIso());
  const from = `${day}T00:00:00.000Z`;
  const to = `${day}T23:59:59.999Z`;
  const { data: appts = [], isLoading } = useAppointments(labId, from, to);
  const { data: capacity = [] } = useCapacity(labId);
  const { setStatus } = useAgendaMutations(labId);

  const dayCap = useMemo(() => {
    const specific = capacity.find((c) => c.fecha === day);
    const general = capacity.find((c) => c.fecha == null);
    return specific?.max_citas ?? general?.max_citas ?? null;
  }, [capacity, day]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Agenda de Citas</h1>
          <p className="text-sm text-slate-500">
            {dayCap != null ? `Cupo del día: ${appts.length}/${dayCap}` : `${appts.length} citas`} · {profile?.laboratory_name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          />
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Cargando citas…</p>
      ) : appts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
          <Calendar className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm text-slate-500">No hay citas para este día.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {appts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{a.patient_name}</p>
                <p className="text-xs text-slate-500">
                  {new Date(a.scheduled_at).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })}
                  {a.patient_document ? ` · ${a.patient_document}` : ''}
                  {a.slot_label ? ` · ${a.slot_label}` : ''}
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                {a.status}
              </span>
              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700">
                {a.priority}
              </span>
              {a.status === 'scheduled' || a.status === 'confirmed' ? (
                <button
                  type="button"
                  onClick={() => setStatus.mutate({ id: a.id, status: 'checked_in' })}
                  className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                >
                  Check-in
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
