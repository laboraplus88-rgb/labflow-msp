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
}

export type PacienteInput = Omit<Paciente, 'id' | 'created_at'>;

export const nombreCompleto = (p: Pick<Paciente, 'apellido_paterno' | 'apellido_materno' | 'primer_nombre' | 'segundo_nombre'>) =>
  [p.apellido_paterno, p.apellido_materno, p.primer_nombre, p.segundo_nombre].filter(Boolean).join(' ');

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

export function usePacientes(laboratoryId: string | null, term: string, enabled = true) {
  const q = term.trim();
  return useQuery({
    queryKey: ['elite', 'pacientes', laboratoryId, q],
    enabled: enabled && !!laboratoryId && q.length >= 2,
    queryFn: async (): Promise<Paciente[]> => {
      const supabase = createClient();
      let query = supabase
        .from('patients')
        .select(
          'id, primer_nombre, segundo_nombre, apellido_paterno, apellido_materno, cedula, fecha_nacimiento, sexo, telefono, email, direccion, laboratory_id, created_at',
        )
        .order('apellido_paterno')
        .limit(40);
      if (laboratoryId) query = query.eq('laboratory_id', laboratoryId);
      if (/^\d+$/.test(q)) {
        query = query.ilike('cedula', `%${q}%`);
      } else {
        const parts = q.split(/\s+/).filter(Boolean).slice(0, 3);
        for (const p of parts) {
          query = query.or(
            `primer_nombre.ilike.%${p}%,segundo_nombre.ilike.%${p}%,apellido_paterno.ilike.%${p}%,apellido_materno.ilike.%${p}%`,
          );
        }
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as Paciente[];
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
          'id, code, created_at, status, tests(id, code, exam_name, stage, result_value, flag)',
        )
        .eq('patient_id', patientId!)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data ?? []) as unknown as OrdenHist[];
    },
  });
}

export function useGuardarPaciente() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: PacienteInput & { id?: string }) => {
      const supabase = createClient();
      const COLS =
        'id, primer_nombre, segundo_nombre, apellido_paterno, apellido_materno, cedula, fecha_nacimiento, sexo, telefono, email, direccion, laboratory_id, created_at';
      const clean = {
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
      if (v.id) {
        const { data, error } = await supabase
          .from('patients')
          .update({ ...clean, updated_at: new Date().toISOString() })
          .eq('id', v.id)
          .select(COLS)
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
        .select(COLS)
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
      // Si existe tabla facilities; si no, lista vacía
      const { data, error } = await supabase.from('facilities').select('id, name').limit(50);
      if (error) return [] as { id: string; name: string }[];
      return (data ?? []) as { id: string; name: string }[];
    },
  });
}

export function useCrearOrden() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      patientId: string;
      examCodes: string[];
      orderType?: string;
      priority?: string;
      facilityId?: string | null;
      diagnosis?: string | null;
      requestingDoctor?: string | null;
    }) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('create_exam_order', {
        p_patient_id: v.patientId,
        p_exam_codes: v.examCodes,
        p_order_type: v.orderType ?? 'Consulta Externa',
        p_priority: v.priority ?? 'Rutina',
        p_facility_id: v.facilityId ?? null,
        p_diagnosis: v.diagnosis ?? null,
      });
      if (error) throw error;
      const res = data as { request?: { id: string } };
      if (v.requestingDoctor?.trim() && res?.request?.id) {
        await supabase
          .from('exam_requests')
          .update({ requesting_doctor: v.requestingDoctor.trim() })
          .eq('id', res.request.id);
      }
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['elite'] });
    },
  });
}

export interface Reporte {
  laboratory?: Record<string, unknown>;
  patient?: Record<string, unknown>;
  request?: Record<string, unknown>;
  results?: Array<Record<string, unknown>>;
  samples?: Array<Record<string, unknown>>;
  validator?: Record<string, unknown> | null;
}

export function useReporte(requestId: string | null) {
  return useQuery({
    queryKey: ['elite', 'reporte', requestId],
    enabled: !!requestId,
    queryFn: async (): Promise<Reporte> => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('report_data', { p_request_id: requestId });
      if (error) throw error;
      return (data ?? {}) as Reporte;
    },
  });
}

export interface PanelMedico {
  ordersCount: number;
  validatedCount: number;
  criticalCount: number;
  orders: Array<Record<string, unknown>>;
}

export function usePanelMedico(from: Date, to: Date, enabled = true) {
  return useQuery({
    queryKey: ['elite', 'panel-medico', from.toISOString(), to.toISOString()],
    enabled,
    queryFn: async (): Promise<PanelMedico> => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('doctor_panel', {
        p_from: from.toISOString(),
        p_to: to.toISOString(),
      });
      if (!error && data) return data as PanelMedico;

      const { data: orders, error: oErr } = await supabase
        .from('exam_requests')
        .select('id, code, created_at, status, patient:patients(primer_nombre, apellido_paterno)')
        .gte('created_at', from.toISOString())
        .lte('created_at', to.toISOString())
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
          patient_name: pat ? [pat.primer_nombre, pat.apellido_paterno].filter(Boolean).join(' ') : o.code,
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
