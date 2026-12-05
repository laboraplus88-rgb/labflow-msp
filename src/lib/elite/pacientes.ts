'use client';

import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';

export interface PatientRow {
  id: string;
  primer_nombre: string;
  segundo_nombre: string | null;
  apellido_paterno: string;
  apellido_materno: string | null;
  cedula: string | null;
  fecha_nacimiento: string | null;
  telefono: string | null;
}

export function usePatientsSearch(laboratoryId: string | null, q: string) {
  const term = q.trim();
  return useQuery({
    queryKey: ['elite', 'patients', laboratoryId, term],
    enabled: !!laboratoryId && term.length >= 2,
    queryFn: async (): Promise<PatientRow[]> => {
      const supabase = createClient();
      let query = supabase
        .from('patients')
        .select(
          'id, primer_nombre, segundo_nombre, apellido_paterno, apellido_materno, cedula, fecha_nacimiento, telefono',
        )
        .order('apellido_paterno')
        .limit(40);
      if (laboratoryId) query = query.eq('laboratory_id', laboratoryId);

      // Búsqueda simple: cédula o fragmentos de nombre
      if (/^\d+$/.test(term)) {
        query = query.ilike('cedula', `%${term}%`);
      } else {
        const parts = term.split(/\s+/).filter(Boolean);
        for (const p of parts.slice(0, 3)) {
          query = query.or(
            `primer_nombre.ilike.%${p}%,segundo_nombre.ilike.%${p}%,apellido_paterno.ilike.%${p}%,apellido_materno.ilike.%${p}%`,
          );
        }
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as PatientRow[];
    },
  });
}

export function useDoctorPanel(range: 'today' | '7d') {
  return useQuery({
    queryKey: ['elite', 'doctor-panel', range],
    queryFn: async () => {
      const supabase = createClient();
      // RPC doctor_panel si existe; fallback a conteos básicos
      const { data, error } = await supabase.rpc('doctor_panel', {
        p_range: range === 'today' ? 1 : 7,
      });
      if (!error && data) return data as {
        ordersCount: number;
        validatedCount: number;
        criticalCount: number;
        orders: any[];
      };

      // Fallback si la RPC no está desplegada
      const start = new Date();
      if (range === 'today') start.setHours(0, 0, 0, 0);
      else start.setDate(start.getDate() - 7);

      const { data: orders, error: oErr } = await supabase
        .from('exam_requests')
        .select('id, code, created_at, status, patient:patients(primer_nombre, apellido_paterno)')
        .gte('created_at', start.toISOString())
        .order('created_at', { ascending: false })
        .limit(50);
      if (oErr) throw oErr;

      const rows = (orders ?? []).map((o: any) => {
        const pat = Array.isArray(o.patient) ? o.patient[0] : o.patient;
        return {
          id: o.id,
          code: o.code,
          created_at: o.created_at,
          status: o.status,
          patient_name: pat
            ? [pat.primer_nombre, pat.apellido_paterno].filter(Boolean).join(' ')
            : o.code,
        };
      });

      return {
        ordersCount: rows.length,
        validatedCount: rows.filter((r) => String(r.status).toLowerCase().includes('valid')).length,
        criticalCount: 0,
        orders: rows,
      };
    },
  });
}
