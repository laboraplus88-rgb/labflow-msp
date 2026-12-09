import { Suspense } from 'react';
import { Agenda } from '@/components/elite/Agenda';
import { AgeStatsPanel } from '@/components/labflow/AgeStatsPanel';

export default function AgendaPage() {
  return (
    <div className="space-y-6">
      <Suspense fallback={<p className="text-sm text-slate-500">Cargando estadísticas…</p>}>
        <AgeStatsPanel />
      </Suspense>
      <Agenda />
    </div>
  );
}
