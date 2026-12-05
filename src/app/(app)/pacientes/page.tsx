import { Suspense } from 'react';
import { HistorialPacientes } from '@/components/elite/HistorialPacientes';

export default function PacientesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Cargando…</p>}>
      <HistorialPacientes />
    </Suspense>
  );
}
