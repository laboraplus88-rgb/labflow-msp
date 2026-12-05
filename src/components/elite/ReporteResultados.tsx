'use client';

import React from 'react';
import { Printer, X } from 'lucide-react';
import { flagMeta, fmtFecha, useReporte } from '@/lib/elite/pacientes';

const PRINT_CSS = `@media print {
  body * { visibility: hidden !important; }
  #print-area, #print-area * { visibility: visible !important; }
  #print-area { position: absolute; left: 0; top: 0; width: 100%; box-shadow: none !important; }
  .no-print { display: none !important; }
}`;

export function ReporteResultados({ requestId, onClose }: { requestId: string; onClose: () => void }) {
  const { data: r, isLoading, error } = useReporte(requestId);

  const print = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4">
      <style>{PRINT_CSS}</style>
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-base font-bold">Informe de resultados</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={print}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Printer className="h-3.5 w-3.5" /> Imprimir / PDF
            </button>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Cerrar">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div id="print-area" className="flex-1 overflow-y-auto p-6 text-sm text-slate-800">
          {isLoading && <p className="text-slate-500">Cargando informe…</p>}
          {error && <p className="text-rose-600">{(error as Error).message}</p>}
          {r && (
            <>
              <header className="mb-6 border-b border-slate-200 pb-4">
                <p className="text-lg font-bold">{String((r.laboratory as any)?.name ?? 'Laboratorio')}</p>
                <p className="text-xs text-slate-500">Informe de resultados de laboratorio clínico</p>
              </header>

              <section className="mb-4 grid gap-1 sm:grid-cols-2">
                <p>
                  <span className="text-slate-500">Paciente:</span>{' '}
                  <strong>{String((r.patient as any)?.nombre ?? (r.patient as any)?.name ?? '—')}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Orden:</span>{' '}
                  <strong>{String((r.request as any)?.code ?? requestId)}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Fecha:</span>{' '}
                  {fmtFecha(String((r.request as any)?.created_at ?? new Date().toISOString()))}
                </p>
                {(r.validator as any)?.full_name && (
                  <p>
                    <span className="text-slate-500">Validador:</span> {String((r.validator as any).full_name)}
                  </p>
                )}
              </section>

              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-300 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-2">Examen</th>
                    <th className="py-2 pr-2">Resultado</th>
                    <th className="py-2 pr-2">Unidad</th>
                    <th className="py-2 pr-2">Ref.</th>
                    <th className="py-2">Flag</th>
                  </tr>
                </thead>
                <tbody>
                  {((r.results as any[]) ?? []).map((row: any, i: number) => {
                    const fm = flagMeta(row.flag);
                    return (
                      <tr key={i} className="border-b border-slate-100">
                        <td className="py-2 pr-2 font-medium">{row.exam_name ?? row.name ?? row.code}</td>
                        <td className="py-2 pr-2">{row.value ?? row.result_value ?? '—'}</td>
                        <td className="py-2 pr-2 text-slate-500">{row.unit ?? ''}</td>
                        <td className="py-2 pr-2 text-slate-500">{row.reference ?? row.ref_range ?? ''}</td>
                        <td className="py-2">
                          {fm && (
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${fm.cls}`}>
                              {fm.label}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {((r.results as any[]) ?? []).length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        Sin resultados validados para esta orden.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <p className="mt-8 text-[11px] text-slate-400">
                Documento generado por LabFlow · No válido sin firma del profesional responsable.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
