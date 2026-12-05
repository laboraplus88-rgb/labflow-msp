import { Suspense } from 'react';
import { FlujoAnalitico } from '@/components/elite/FlujoAnalitico';

export default function FlujoPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Cargando…</p>}>
      <FlujoAnalitico />
    </Suspense>
  );
}
