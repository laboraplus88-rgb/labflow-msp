'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { normalizePriority } from './tat';

export interface PendingSample {
  id: string;
  code: string;
  exam_name: string;
  priority: string;
  created_at: string;
  order_code: string | null;
  patient_name: string;
}

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);

export function usePendingSamples(laboratoryId: string | null) {
  return useQuery({
    queryKey: ['elite', 'muestras', laboratoryId],
    enabled: !!laboratoryId,
    refetchInterval: 20_000,
    queryFn: async (): Promise<PendingSample[]> => {
      const supabase = createClient();
      let q = supabase
        .from('tests')
        .select(
          'id, code, exam_name, priority, created_at, request:exam_requests(code), patient:patients(primer_nombre, segundo_nombre, apellido_paterno)',
        )
        .eq('stage', 'Solicitado')
        .order('created_at', { ascending: true })
        .limit(100);
      if (laboratoryId) q = q.eq('laboratory_id', laboratoryId);
      const { data, error } = await q;
      if (error) throw error;
      return ((data ?? []) as any[]).map((t) => {
        const req = one(t.request);
        const pat = one(t.patient);
        return {
          id: t.id,
          code: t.code,
          exam_name: t.exam_name,
          priority: normalizePriority(t.priority),
          created_at: t.created_at,
          order_code: req?.code ?? null,
          patient_name: pat
            ? [pat.primer_nombre, pat.segundo_nombre, pat.apellido_paterno].filter(Boolean).join(' ')
            : 'Paciente',
        };
      });
    },
  });
}

export function useSampleMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['elite', 'muestras'] });
    qc.invalidateQueries({ queryKey: ['elite', 'dashboard'] });
    qc.invalidateQueries({ queryKey: ['elite', 'flujo'] });
  };

  const markCollected = useMutation({
    mutationFn: async (id: string) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('tests')
        .update({
          stage: 'Muestra recolectada',
          stage_started_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('id, stage')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });

  return { markCollected };
}
