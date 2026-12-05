'use client';

import { useQuery } from '@tanstack/react-query';

import { createClient } from '@/lib/supabase/client';
import type { DashboardData, EliteProfile, EquipoResumen, OpenTest } from './types';
import { TAT_TARGET_MIN, normalizePriority, minutesBetween } from './tat';

export function useEliteProfile() {
  return useQuery({
    queryKey: ['elite', 'profile'],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<EliteProfile | null> => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, role, laboratory_id, laboratories(name)')
        .eq('id', user.id)
        .single();
      if (error) throw error;
      const row = data as unknown as {
        id: string;
        full_name: string;
        role: EliteProfile['role'];
        laboratory_id: string | null;
        laboratories: { name: string } | { name: string }[] | null;
      };
      const lab = Array.isArray(row.laboratories) ? row.laboratories[0] : row.laboratories;
      return {
        id: row.id,
        full_name: row.full_name,
        role: row.role,
        laboratory_id: row.laboratory_id,
        laboratory_name: lab?.name ?? null,
      };
    },
  });
}

interface RawTest {
  id: string;
  code: string;
  exam_name: string;
  stage: string;
  priority: string | null;
  created_at: string;
  stage_started_at: string;
  request: { code: string; requesting_doctor: string | null } | { code: string; requesting_doctor: string | null }[] | null;
  patient:
    | { primer_nombre: string; segundo_nombre: string | null; apellido_paterno: string }
    | { primer_nombre: string; segundo_nombre: string | null; apellido_paterno: string }[]
    | null;
}

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);

export function useEliteDashboard(laboratoryId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['elite', 'dashboard', laboratoryId],
    enabled,
    refetchInterval: 30_000,
    queryFn: async (): Promise<DashboardData> => {
      const supabase = createClient();
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      // Siempre filtramos por laboratory_id además del RLS.
      let openQ = supabase
        .from('tests')
        .select(
          'id, code, exam_name, stage, priority, created_at, stage_started_at, request:exam_requests(code, requesting_doctor), patient:patients(primer_nombre, segundo_nombre, apellido_paterno)',
        )
        .not('stage', 'in', '(Validado,Entregado)');
      if (laboratoryId) openQ = openQ.eq('laboratory_id', laboratoryId);

      let doneQ = supabase
        .from('tests')
        .select('priority, created_at, validated_at')
        .gte('validated_at', startOfDay.toISOString());
      if (laboratoryId) doneQ = doneQ.eq('laboratory_id', laboratoryId);

      let eqQ = supabase
        .from('equipos')
        .select('id, nombre, modelo, ip, puerto, protocolo, estado_actual, ultima_comunicacion')
        .eq('activo', true)
        .order('nombre');
      if (laboratoryId) eqQ = eqQ.eq('laboratory_id', laboratoryId);

      let catQ = supabase.from('lab_exams').select('active');
      if (laboratoryId) catQ = catQ.eq('laboratory_id', laboratoryId);

      const [open, done, stats, eq, cat] = await Promise.all([
        openQ.order('created_at', { ascending: false }).limit(100),
        doneQ,
        supabase.rpc('dashboard_stats'),
        eqQ,
        catQ,
      ]);
      for (const r of [open, done, stats, eq, cat]) if (r.error) throw r.error;

      const openTests: OpenTest[] = ((open.data ?? []) as unknown as RawTest[]).map((t) => {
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
          order_code: req?.code ?? null,
          doctor: req?.requesting_doctor ?? null,
          patient_name: pat
            ? [pat.primer_nombre, pat.segundo_nombre, pat.apellido_paterno].filter(Boolean).join(' ')
            : 'Paciente',
        };
      });

      const doneRows = (done.data ?? []) as { priority: string | null; created_at: string; validated_at: string }[];
      const compliant = doneRows.filter(
        (r) => minutesBetween(r.created_at, r.validated_at) <= TAT_TARGET_MIN[normalizePriority(r.priority)],
      ).length;

      const equipos = (eq.data ?? []) as EquipoResumen[];
      const catRows = (cat.data ?? []) as { active: boolean }[];
      const s = (stats.data ?? {}) as { pending?: number; validatedToday?: number };

      return {
        pending: s.pending ?? openTests.length,
        validatedToday: s.validatedToday ?? doneRows.length,
        openTests,
        statOrUrgentOpen: openTests.filter((t) => t.priority !== 'Rutina').length,
        tatCompliancePct: doneRows.length ? Math.round((compliant / doneRows.length) * 1000) / 10 : null,
        tatSampleSize: doneRows.length,
        equipos,
        equiposOnline: equipos.filter((e) => e.estado_actual === 'ONLINE' || e.estado_actual === 'TRANSMITIENDO').length,
        catalogActive: catRows.filter((c) => c.active).length,
        catalogTotal: catRows.length,
      };
    },
  });
}
