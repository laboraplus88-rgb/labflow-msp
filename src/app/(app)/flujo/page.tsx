import { Suspense } from 'react';
import { WorkflowBoard } from '@/components/labflow/WorkflowBoard';
import { FlujoAnalitico } from '@/components/elite/FlujoAnalitico';

export default function FlujoPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Cargando…</p>}>
      <div className="space-y-6">
        <WorkflowBoard />
        <FlujoAnalitico />
      </div>
    </Suspense>
  );
}
