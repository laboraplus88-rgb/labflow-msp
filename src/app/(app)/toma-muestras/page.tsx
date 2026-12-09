import { Suspense } from 'react';
import { AgendaCola } from '@/components/labflow/AgendaCola';
import { TomaMuestras } from '@/components/elite/TomaMuestras';

export default function TomaMuestrasPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Cargando…</p>}>
      <div className="space-y-6">
        <AgendaCola />
        <TomaMuestras />
      </div>
    </Suspense>
  );
}
