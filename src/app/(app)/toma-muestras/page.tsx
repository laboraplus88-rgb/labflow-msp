import { Suspense } from 'react';
import { TomaMuestras } from '@/components/elite/TomaMuestras';

export default function TomaMuestrasPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Cargando…</p>}>
      <TomaMuestras />
    </Suspense>
  );
}
