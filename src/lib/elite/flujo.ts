'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { normalizePriority } from './tat';

export interface FlujoTest {
  id: string;
  code: string;
  exam_name: string;
  stage: string;
  priority: string;
  created_at: string;
  stage_started_at: string;
  validated_at: string | null;
  order_code: string | null;
  doctor: string | null;
  patient_name: string;
  patient_document: string | null;
}

const COLS =
  'id, code, exam_name, stage, priority, created_at, stage_started_at, validated_at, request:exam_requests(code, requesting_doctor), patient:patients(primer_nombre, segundo_nombre, apellido_paterno, cedula)';

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);

export function useFlujoTests(laboratoryId: string | null, stageFilter?: string | null) {
  return useQuery({
    queryKey: ['elite', 'flujo', laboratoryId, stageFilter],
    enabled: !!laboratoryId,
    refetchInterval: 20_000,
    queryFn: async (): Promise<FlujoTest[]> => {
      const supabase = createClient();
      let q = supabase
        .from('tests')
        .select(COLS)
        .not('stage', 'in', '(Entregado)')
        .order('created_at', { ascending: false })
        .limit(200);
      if (laboratoryId) q = q.eq('laboratory_id', laboratoryId);
      if (stageFilter) q = q.eq('stage', stageFilter);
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
          priority: normalizePriority(t.priority),
          created_at: t.created_at,
          stage_started_at: t.stage_started_at,
          validated_at: t.validated_at,
          order_code: req?.code ?? null,
          doctor: req?.requesting_doctor ?? null,
          patient_name: pat
            ? [pat.primer_nombre, pat.segundo_nombre, pat.apellido_paterno].filter(Boolean).join(' ')
            : 'Paciente',
          patient_document: pat?.cedula ?? null,
        };
      });
    },
  });
}

export function useFlujoMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['elite', 'flujo'] });
    qc.invalidateQueries({ queryKey: ['elite', 'dashboard'] });
  };

  const advanceStage = useMutation({
    mutationFn: async (v: { id: string; stage: string }) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('tests')
        .update({ stage: v.stage, stage_started_at: new Date().toISOString() })
        .eq('id', v.id)
        .select('id, stage')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });

  const validate = useMutation({
    mutationFn: async (id: string) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('tests')
        .update({
          stage: 'Validado',
          validated_at: new Date().toISOString(),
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

  return { advanceStage, validate };
}
