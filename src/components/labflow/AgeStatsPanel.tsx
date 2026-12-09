"use client";

import { useState } from "react";
import { useAgeStats } from "@/lib/labflow/queries";

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Agenda: asistencia por rango de edad (0-17, 18-35, 36-59, 60+). */
export function AgeStatsPanel() {
  const [to, setTo] = useState(() => iso(new Date()));
  const [from, setFrom] = useState(() => iso(new Date(Date.now() - 29 * 86_400_000)));
  const { data, isLoading, error } = useAgeStats(from, to);

  const totals = (data ?? []).reduce(
    (acc, r) => ({ total: acc.total + r.total, attended: acc.attended + r.attended, no_show: acc.no_show + r.no_show }),
    { total: 0, attended: 0, no_show: 0 },
  );

  return (
    <section aria-labelledby="stats-titulo" className="rounded-xl border border-slate-200 bg-white">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <h2 id="stats-titulo" className="text-base font-semibold text-slate-900">Asistencia por edad</h2>
        <div className="flex items-end gap-3 text-sm">
          <label className="grid gap-1 text-slate-600">Desde
            <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)}
              className="rounded-md border border-slate-300 px-2 py-1.5 text-slate-900" />
          </label>
          <label className="grid gap-1 text-slate-600">Hasta
            <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)}
              className="rounded-md border border-slate-300 px-2 py-1.5 text-slate-900" />
          </label>
        </div>
      </header>

      {isLoading && <p className="p-5 text-sm text-slate-500">Calculando…</p>}
      {error && <p role="alert" className="p-5 text-sm text-rose-700">No se pudo calcular: {error.message}</p>}

      {data && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="px-5 py-2.5 font-medium">Edad</th>
                <th className="px-3 py-2.5 text-right font-medium">Citas</th>
                <th className="px-3 py-2.5 text-right font-medium">Atendidas</th>
                <th className="px-3 py-2.5 text-right font-medium">No asistió</th>
                <th className="w-56 px-5 py-2.5 font-medium">Asistencia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.filter((r) => r.age_group !== "Sin dato" || r.total > 0).map((r) => (
                <tr key={r.age_group}>
                  <th scope="row" className="px-5 py-2.5 text-left font-medium text-slate-900">{r.age_group}</th>
                  <td className="px-3 py-2.5 text-right tabular-nums">{r.total}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{r.attended}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{r.no_show}</td>
                  <td className="px-5 py-2.5">
                    {r.attendance_rate === null ? (
                      <span className="text-slate-400">Sin cierres aún</span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 rounded-full bg-slate-100" role="img" aria-label={`${r.attendance_rate}% de asistencia`}>
                          <div className="h-2 rounded-full bg-teal-600" style={{ width: `${r.attendance_rate}%` }} />
                        </div>
                        <span className="w-10 text-right tabular-nums text-slate-700">{r.attendance_rate}%</span>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-slate-200 font-medium text-slate-900">
              <tr>
                <th scope="row" className="px-5 py-2.5 text-left">Total</th>
                <td className="px-3 py-2.5 text-right tabular-nums">{totals.total}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{totals.attended}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{totals.no_show}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
        La edad se calcula a la fecha de la cita. Las citas canceladas no se cuentan.
      </p>
    </section>
  );
}
