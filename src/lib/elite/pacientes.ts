'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';

export interface Paciente {
  id: string;
  primer_nombre: string;
  segundo_nombre: string | null;
  apellido_paterno: string;
  apellido_materno: string | null;
  cedula: string | null;
  fecha_nacimiento: string | null;
  sexo: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  laboratory_id?: string | null;
  created_at?: string;
  alergias?: string | null;
  seguro?: string | null;
  historia_clinica?: string | null;
  grupo_sanguineo?: string | null;
  patologias?: string | null;
  medicacion?: string | null;
  ordenes_count?: number;
}

export type PacienteInput = Omit<Paciente, 'id' | 'created_at' | 'ordenes_count'>;

export const nombreCompleto = (
  p: Pick<Paciente, 'apellido_paterno' | 'apellido_materno' | 'primer_nombre' | 'segundo_nombre'>,
) => [p.apellido_paterno, p.apellido_materno, p.primer_nombre, p.segundo_nombre].filter(Boolean).join(' ');

export function calcAge(birth: string | null | undefined): number | null {
  if (!birth) return null;
  const b = new Date(birth);
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age -= 1;
  return age < 0 ? null : age;
}

export function hceCode(p: Pick<Paciente, 'id' | 'historia_clinica' | 'created_at'>): string {
  if (p.historia_clinica && String(p.historia_clinica).trim()) return String(p.historia_clinica).trim();
  const y = p.created_at ? new Date(p.created_at).getFullYear() : new Date().getFullYear();
  const tail = (p.id || '').replace(/-/g, '').slice(-4).toUpperCase() || '0000';
  return `HCE-${y}-${tail}`;
}

export const fmtFecha = (iso: string) => {
  try {
    return new Date(iso).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return iso;
  }
};

export const ORDER_TYPES = ['Consulta Externa', 'Emergencia', 'Ambulatorio'] as const;
export const ORDER_PRIORITIES = ['Rutina', 'Urgente', 'STAT'] as const;

export const FLAG_META: Record<string, { label: string; cls: string }> = {
  critical: { label: 'Crítico', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  high: { label: 'Alto', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  low: { label: 'Bajo', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
  normal: { label: 'Normal', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

export const flagMeta = (f: string | null | undefined) =>
  f ? FLAG_META[f.toLowerCase()] ?? { label: f, cls: 'bg-slate-100 text-slate-600 border-slate-200' } : null;

export const isReady = (stage: string) => stage === 'Validado' || stage === 'Entregado';

const PATIENT_COLS =
  'id, primer_nombre, segundo_nombre, apellido_paterno, apellido_materno, cedula, fecha_nacimiento, sexo, telefono, email, direccion, laboratory_id, created_at, alergias, seguro, historia_clinica';

export function usePacientes(laboratoryId: string | null, term: string, enabled = true) {
  const q = term.trim();
  return useQuery({
    queryKey: ['elite', 'pacientes', laboratoryId, q],
    enabled: enabled && !!laboratoryId,
    queryFn: async (): Promise<Paciente[]> => {
      const supabase = createClient();
      let query = supabase.from('patients').select(PATIENT_COLS).order('apellido_paterno').limit(40);
      if (laboratoryId) query = query.eq('laboratory_id', laboratoryId);

      if (q.length >= 2) {
        if (/^\d+$/.test(q)) {
          query = query.ilike('cedula', `%${q}%`);
        } else if (/^hce/i.test(q) || /orden|ord-/i.test(q)) {
          query = query.or(`historia_clinica.ilike.%${q}%,cedula.ilike.%${q}%`);
        } else {
          const parts = q.split(/\s+/).filter(Boolean).slice(0, 3);
          for (const p of parts) {
            query = query.or(
              `primer_nombre.ilike.%${p}%,segundo_nombre.ilike.%${p}%,apellido_paterno.ilike.%${p}%,apellido_materno.ilike.%${p}%,historia_clinica.ilike.%${p}%`,
            );
          }
        }
      }

      const { data, error } = await query;
      if (error) {
        // fallback sin columnas opcionales
        let q2 = supabase
          .from('patients')
          .select(
            'id, primer_nombre, segundo_nombre, apellido_paterno, apellido_materno, cedula, fecha_nacimiento, sexo, telefono, email, direccion, laboratory_id, created_at',
          )
          .order('apellido_paterno')
          .limit(40);
        if (laboratoryId) q2 = q2.eq('laboratory_id', laboratoryId);
        if (q.length >= 2) {
          if (/^\d+$/.test(q)) q2 = q2.ilike('cedula', `%${q}%`);
          else {
            for (const p of q.split(/\s+/).filter(Boolean).slice(0, 3)) {
              q2 = q2.or(
                `primer_nombre.ilike.%${p}%,apellido_paterno.ilike.%${p}%,apellido_materno.ilike.%${p}%`,
              );
            }
          }
        }
        const r2 = await q2;
        if (r2.error) throw r2.error;
        return (r2.data ?? []) as Paciente[];
      }

      const patients = (data ?? []) as Paciente[];

      // Conteo de órdenes (best-effort, no bloquea lista)
      try {
        const ids = patients.map((p) => p.id);
        if (ids.length) {
          const { data: orders } = await supabase
            .from('exam_requests')
            .select('patient_id')
            .in('patient_id', ids);
          const counts = new Map<string, number>();
          for (const o of orders ?? []) {
            const pid = (o as { patient_id: string }).patient_id;
            counts.set(pid, (counts.get(pid) ?? 0) + 1);
          }
          for (const p of patients) p.ordenes_count = counts.get(p.id) ?? 0;
        }
      } catch {
        /* ignore */
      }

      return patients;
    },
  });
}

export interface PruebaHist {
  id: string;
  code: string;
  exam_name: string;
  stage: string;
  result_value?: string | null;
  flag?: string | null;
}

export interface OrdenHist {
  id: string;
  code: string;
  created_at: string;
  status: string | null;
  priority?: string | null;
  notes?: string | null;
  tests?: PruebaHist[];
}

export function useHistorialPaciente(patientId: string | null) {
  return useQuery({
    queryKey: ['elite', 'historial', patientId],
    enabled: !!patientId,
    queryFn: async (): Promise<OrdenHist[]> => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('exam_requests')
        .select(
          'id, code, created_at, status, priority, notes, tests(id, code, exam_name, stage, result_value, flag)',
        )
        .eq('patient_id', patientId!)
        .order('created_at', { ascending: false })
        .limit(40);
      if (error) {
        const r2 = await supabase
          .from('exam_requests')
          .select('id, code, created_at, status, tests(id, code, exam_name, stage, result_value, flag)')
          .eq('patient_id', patientId!)
          .order('created_at', { ascending: false })
          .limit(40);
        if (r2.error) throw r2.error;
        return (r2.data ?? []) as unknown as OrdenHist[];
      }
      return (data ?? []) as unknown as OrdenHist[];
    },
  });
}

export function useGuardarPaciente() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: PacienteInput & { id?: string }) => {
      const supabase = createClient();
      const clean: Record<string, unknown> = {
        primer_nombre: v.primer_nombre,
        segundo_nombre: v.segundo_nombre,
        apellido_paterno: v.apellido_paterno,
        apellido_materno: v.apellido_materno,
        cedula: v.cedula,
        fecha_nacimiento: v.fecha_nacimiento,
        sexo: v.sexo,
        telefono: v.telefono,
        email: v.email,
        direccion: v.direccion,
        laboratory_id: v.laboratory_id,
      };
      if (v.alergias != null) clean.alergias = v.alergias;
      if (v.seguro != null) clean.seguro = v.seguro;
      if (v.historia_clinica != null) clean.historia_clinica = v.historia_clinica;

      if (v.id) {
        const { data, error } = await supabase
          .from('patients')
          .update({ ...clean, updated_at: new Date().toISOString() })
          .eq('id', v.id)
          .select(PATIENT_COLS)
          .single();
        if (error) throw error;
        return data as Paciente;
      }
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from('patients')
        .insert({ ...clean, created_by: user?.id })
        .select(PATIENT_COLS)
        .single();
      if (error) throw error;
      return data as Paciente;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['elite', 'pacientes'] }),
  });
}

export interface ExamenCatalogo {
  code: string;
  name: string;
  category: string;
  price: number;
}

export function useCatalogo(laboratoryId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['elite', 'catalogo', laboratoryId],
    enabled: enabled && !!laboratoryId,
    queryFn: async (): Promise<ExamenCatalogo[]> => {
      const supabase = createClient();
      let q = supabase
        .from('lab_exams')
        .select('code, name, category, price')
        .eq('active', true)
        .order('name');
      if (laboratoryId) q = q.eq('laboratory_id', laboratoryId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as ExamenCatalogo[];
    },
  });
}

export function useFacilities(laboratoryId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['elite', 'facilities', laboratoryId],
    enabled: enabled && !!laboratoryId,
    queryFn: async () => {
      const supabase = createClient();
      const { data, error } = await supabase.from('facilities').select('id, name').limit(50);
      if (error) return [] as { id: string; name: string }[];
      return (data ?? []) as { id: string; name: string }[];
    },
  });
}
