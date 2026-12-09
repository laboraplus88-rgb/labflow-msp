import { Suspense } from 'react';
import { ExamAvailabilityPanel } from '@/components/labflow/ExamAvailabilityPanel';

export default function CatalogoPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Cargando catálogo…</p>}>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Catálogo de exámenes</h1>
          <p className="text-sm text-slate-500">Disponibilidad por categoría · pausar o reactivar pruebas</p>
        </div>
        <ExamAvailabilityPanel />
      </div>
    </Suspense>
  );
}
