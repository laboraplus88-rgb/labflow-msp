'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';

export type SampleStage = string;

export interface SampleRow {
  id: string;
  code: string;
  exam_name: string;
  stage: string;
  priority: string | null;
  created_at: string;
  stage_started_at: string;
  order_code: string | null;
  patient_name: string;
  doctor: string | null;
}

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);

export function useSamplesQueue(laboratoryId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['elite', 'samples', laboratoryId],
    enabled: enabled && !!laboratoryId,
    refetchInterval: 20_000,
    queryFn: async (): Promise<SampleRow[]> => {
      const supabase = createClient();
      let q = supabase
        .from('tests')
        .select(
          'id, code, exam_name, stage, priority, created_at, stage_started_at, request:exam_requests(code, requesting_doctor), patient:patients(primer_nombre, segundo_nombre, apellido_paterno)',
        )
        .in('stage', ['Solicitado', 'Muestra recolectada'])
        .order('created_at', { ascending: true })
        .limit(150);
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
          stage: t.stage,
          priority: t.priority,
          created_at: t.created_at,
          stage_started_at: t.stage_started_at,
          order_code: req?.code ?? null,
          doctor: req?.requesting_doctor ?? null,
          patient_name: pat
            ? [pat.primer_nombre, pat.segundo_nombre, pat.apellido_paterno].filter(Boolean).join(' ')
            : 'Paciente',
        };
      });
    },
  });
}

export function useAdvanceSample() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { id: string; to: 'Muestra recolectada' | 'Recibida en laboratorio' }) => {
      const supabase = createClient();
      const { error } = await supabase
        .from('tests')
        .update({ stage: args.to, stage_started_at: new Date().toISOString() })
        .eq('id', args.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['elite', 'samples'] });
      qc.invalidateQueries({ queryKey: ['elite', 'dashboard'] });
    },
  });
}
