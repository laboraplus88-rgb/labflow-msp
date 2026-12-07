'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';

export type ApptStatus = 'scheduled' | 'confirmed' | 'checked_in' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
export type ApptPriority = 'normal' | 'prioritario' | 'programa_publico' | 'urgente';

export const OCCUPYING: ApptStatus[] = ['scheduled', 'confirmed', 'checked_in', 'in_progress', 'completed'];

export const STATUS_LABEL: Record<ApptStatus, string> = {
  scheduled: 'Agendada',
  confirmed: 'Confirmada',
  checked_in: 'En espera',
  in_progress: 'En atención',
  completed: 'Atendida',
  cancelled: 'Cancelada',
  no_show: 'No asistió',
};

export const STATUS_STYLE: Record<ApptStatus, string> = {
  scheduled: 'bg-slate-100 text-slate-700',
  confirmed: 'bg-sky-50 text-sky-700',
  checked_in: 'bg-amber-50 text-amber-800',
  in_progress: 'bg-violet-50 text-violet-700',
  completed: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-slate-50 text-slate-400 line-through',
  no_show: 'bg-rose-50 text-rose-700',
};

export const PRIORITY_LABEL: Record<ApptPriority, string> = {
  normal: 'Normal',
  prioritario: 'Prioritario',
  programa_publico: 'Programa público',
  urgente: 'Urgente',
};

export const AGE_GROUPS = [
  { id: '0-17' as const, label: '0-17' },
  { id: '18-35' as const, label: '18-35' },
  { id: '36-59' as const, label: '36-59' },
  { id: '60+' as const, label: '60+' },
  { id: 'unknown' as const, label: 'Sin edad registrada' },
];
export type AgeGroupId = (typeof AGE_GROUPS)[number]['id'];

export function ageGroup(edad: number | null): AgeGroupId {
  if (edad == null || Number.isNaN(edad) || edad < 0) return 'unknown';
  if (edad <= 17) return '0-17';
  if (edad <= 35) return '18-35';
  if (edad <= 59) return '36-59';
  return '60+';
}

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const toISO = (date: string, time: string) => new Date(`${date}T${time}`).toISOString();

export interface Cita {
  id: string;
  laboratory_id: string;
  patient_id: string | null;
  patient_name: string;
  patient_document: string | null;
  patient_phone: string | null;
  patient_age: number | null;
  scheduled_at: string;
  day: string;
  duration_minutes: number | null;
  status: ApptStatus;
  priority: ApptPriority;
  notes: string | null;
  slot_label: string | null;
  resource_id: string | null;
  resource_name: string | null;
  created_at: string;
}

export interface Recurso {
  id: string;
  name: string;
  resource_type: string;
}
export interface Cupo {
  fecha: string | null;
  max: number;
}
export interface Espera {
  id: string;
  laboratory_id: string;
  patient_name: string;
  patient_document: string | null;
  patient_phone: string | null;
  preferred_date: string | null;
  notes: string | null;
  status: string;
  created_at: string;
}
export interface PacienteLite {
  id: string;
  cedula: string;
  nombre: string;
  edad: number | null;
}

function calcAge(birth: string | null): number | null {
  if (!birth) return null;
  const b = new Date(birth);
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age -= 1;
  return age < 0 ? null : age;
}

async function myLaboratoryId(supabase: ReturnType<typeof createClient>): Promise<string | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('profiles').select('laboratory_id').eq('id', user.id).maybeSingle();
  return (data as { laboratory_id?: string | null } | null)?.laboratory_id ?? null;
}

function isMissingRpc(err: { message?: string; code?: string } | null): boolean {
  if (!err?.message) return false;
  return /could not find the function|schema cache|does not exist/i.test(err.message);
}

export function useCitasMes(laboratoryId: string | null, year: number, month: number, enabled = true) {
  return useQuery({
    queryKey: ['elite', 'citas-mes', laboratoryId, year, month],
    enabled: enabled && !!laboratoryId,
    queryFn: async (): Promise<Cita[]> => {
      const supabase = createClient();
      const from = new Date(year, month - 1, 1);
      const to = new Date(year, month, 1);

      let q = supabase
        .from('appointments')
        .select(
          'id, laboratory_id, patient_id, patient_name, patient_cedula, patient_phone, scheduled_at, duration_minutes, status, priority, notes, resource_id, created_at, appointment_resources(name)',
        )
        .gte('scheduled_at', from.toISOString())
        .lt('scheduled_at', to.toISOString())
        .order('scheduled_at');
      if (laboratoryId) q = q.eq('laboratory_id', laboratoryId);
      const { data, error } = await q;

      if (error) {
        let q2 = supabase
          .from('appointments')
          .select(
            'id, laboratory_id, patient_id, patient_name, patient_document, patient_phone, scheduled_at, duration_minutes, status, priority, notes, slot_label, resource_id, created_at',
          )
          .gte('scheduled_at', from.toISOString())
          .lt('scheduled_at', to.toISOString())
          .order('scheduled_at');
        if (laboratoryId) q2 = q2.eq('laboratory_id', laboratoryId);
        const r2 = await q2;
        if (r2.error) throw r2.error;
        return ((r2.data ?? []) as any[]).map((r) => ({
          id: r.id,
          laboratory_id: r.laboratory_id,
          patient_id: r.patient_id,
          patient_name: r.patient_name,
          patient_document: r.patient_document ?? null,
          patient_phone: r.patient_phone,
          patient_age: null,
          scheduled_at: r.scheduled_at,
          day: dayKey(new Date(r.scheduled_at)),
          duration_minutes: r.duration_minutes,
          status: r.status,
          priority: r.priority,
          notes: r.notes,
          slot_label: r.slot_label ?? null,
          resource_id: r.resource_id,
          resource_name: null,
          created_at: r.created_at,
        })) as Cita[];
      }

      return ((data ?? []) as any[]).map((r) => {
        const res = Array.isArray(r.appointment_resources)
          ? r.appointment_resources[0]
          : r.appointment_resources;
        return {
          id: r.id,
          laboratory_id: r.laboratory_id,
          patient_id: r.patient_id,
          patient_name: r.patient_name,
          patient_document: r.patient_cedula ?? null,
          patient_phone: r.patient_phone,
          patient_age: null,
          scheduled_at: r.scheduled_at,
          day: dayKey(new Date(r.scheduled_at)),
          duration_minutes: r.duration_minutes,
          status: r.status,
          priority: r.priority,
          notes: r.notes,
          slot_label: null,
          resource_id: r.resource_id,
          resource_name: res?.name ?? null,
          created_at: r.created_at,
        } as Cita;
      });
    },
  });
}

export function useRecursos(laboratoryId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['elite', 'recursos', laboratoryId],
    enabled: enabled && !!laboratoryId,
    queryFn: async (): Promise<Recurso[]> => {
      const supabase = createClient();
      let q = supabase
        .from('appointment_resources')
        .select('id, name, resource_type')
        .eq('active', true)
        .order('name');
      if (laboratoryId) q = q.eq('laboratory_id', laboratoryId);
      const { data, error } = await q;
      if (error) return [];
      return (data ?? []) as Recurso[];
    },
  });
}

export function useCupos(laboratoryId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['elite', 'cupos', laboratoryId],
    enabled: enabled && !!laboratoryId,
    queryFn: async (): Promise<Cupo[]> => {
      const supabase = createClient();
      let q = supabase.from('agenda_capacidad').select('fecha, max_citas');
      if (laboratoryId) q = q.eq('laboratory_id', laboratoryId);
      const { data, error } = await q;
      if (error) return [];
      return ((data ?? []) as any[]).map((r) => ({ fecha: r.fecha, max: r.max_citas })) as Cupo[];
    },
  });
}

/** Cupo del día: prioridad fecha exacta → global (fecha null) → default 6 */
export const DEFAULT_CUPO = 6;

export function capacityFor(cupos: Cupo[], day: string): number {
  const dayMax = cupos.find((c) => c.fecha === day)?.max;
  if (dayMax != null && Number.isFinite(dayMax)) return dayMax;
  const globalMax = cupos.find((c) => c.fecha === null)?.max;
  if (globalMax != null && Number.isFinite(globalMax)) return globalMax;
  return DEFAULT_CUPO;
}

export function useBuscarPacientes(term: string, laboratoryId: string | null) {
  const q = term.trim();
  return useQuery({
    queryKey: ['elite', 'buscar-pacientes-agenda', laboratoryId, q],
    enabled: !!laboratoryId && q.length >= 2,
    queryFn: async (): Promise<PacienteLite[]> => {
      const supabase = createClient();
      let query = supabase
        .from('patients')
        .select('id, cedula, primer_nombre, segundo_nombre, apellido_paterno, apellido_materno, fecha_nacimiento')
        .limit(20);
      if (laboratoryId) query = query.eq('laboratory_id', laboratoryId);
      if (/^\d+$/.test(q)) query = query.ilike('cedula', `%${q}%`);
      else {
        for (const p of q.split(/\s+/).filter(Boolean).slice(0, 3)) {
          query = query.or(
            `primer_nombre.ilike.%${p}%,apellido_paterno.ilike.%${p}%,apellido_materno.ilike.%${p}%`,
          );
        }
      }
      const { data, error } = await query;
      if (error) throw error;
      return ((data ?? []) as any[]).map((p) => ({
        id: p.id,
        cedula: p.cedula ?? '',
        nombre: [p.apellido_paterno, p.apellido_materno, p.primer_nombre, p.segundo_nombre]
          .filter(Boolean)
          .join(' '),
        edad: calcAge(p.fecha_nacimiento),
      }));
    },
  });
}

export function useEspera(laboratoryId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['elite', 'espera', laboratoryId],
    enabled: enabled && !!laboratoryId,
    queryFn: async (): Promise<Espera[]> => {
      const supabase = createClient();
      let q = supabase
        .from('appointment_waitlist')
        .select(
          'id, laboratory_id, patient_name, patient_document, patient_phone, preferred_date, notes, status, created_at',
        )
        .order('created_at', { ascending: false });
      if (laboratoryId) q = q.eq('laboratory_id', laboratoryId);
      const { data, error } = await q;
      if (error) return [];
      return (data ?? []) as Espera[];
    },
  });
}

export interface NuevaCita {
  patientId?: string | null;
  patientName: string;
  patientDocument?: string | null;
  patientPhone?: string | null;
  scheduledAt: string;
  priority?: ApptPriority;
  notes?: string | null;
  slotLabel?: string | null;
  resourceId?: string | null;
}

/** Crea cita: intenta RPC; si no existe en el schema, insert directo (RLS por laboratory_id). */
export function useCrearCita() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: NuevaCita) => {
      const supabase = createClient();

      const rpc = await supabase.rpc('appointment_create', {
        p_scheduled_at: v.scheduledAt,
        p_duration_minutes: 15,
        p_resource_id: v.resourceId ?? null,
        p_patient_id: v.patientId ?? null,
        p_patient_name: v.patientName,
        p_patient_cedula: v.patientDocument ?? null,
        p_patient_phone: v.patientPhone ?? null,
        p_priority: v.priority ?? 'normal',
        p_program_name: null,
        p_notes: v.notes ?? null,
        p_preparation_notes: null,
        p_exam_request_id: null,
      });

      if (!rpc.error) return rpc.data;

      if (isMissingRpc(rpc.error)) {
        const rpc2 = await supabase.rpc('appointment_create', {
          p_patient_id: v.patientId ?? null,
          p_patient_name: v.patientName,
          p_patient_document: v.patientDocument ?? null,
          p_patient_phone: v.patientPhone ?? null,
          p_scheduled_at: v.scheduledAt,
          p_priority: v.priority ?? 'normal',
          p_notes: v.notes ?? null,
          p_slot_label: v.slotLabel ?? null,
          p_resource_id: v.resourceId ?? null,
        });
        if (!rpc2.error) return rpc2.data;
      } else {
        throw rpc.error;
      }

      const labId = await myLaboratoryId(supabase);
      if (!labId) throw new Error('No se pudo resolver laboratory_id del usuario.');

      const row = {
        laboratory_id: labId,
        patient_id: v.patientId ?? null,
        patient_name: v.patientName,
        patient_cedula: v.patientDocument ?? null,
        patient_phone: v.patientPhone ?? null,
        scheduled_at: v.scheduledAt,
        duration_minutes: 15,
        status: 'scheduled' as const,
        priority: v.priority ?? 'normal',
        notes: v.notes ?? null,
        resource_id: v.resourceId ?? null,
      };

      const ins = await supabase.from('appointments').insert(row).select('id').single();
      if (ins.error) {
        const { patient_cedula, ...rest } = row as any;
        const ins2 = await supabase
          .from('appointments')
          .insert({ ...rest, patient_document: patient_cedula })
          .select('id')
          .single();
        if (ins2.error) throw ins2.error;
        return ins2.data;
      }
      return ins.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['elite'] }),
  });
}

export function useReprogramar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      id: string;
      scheduledAt: string;
      slotLabel?: string | null;
      resourceId?: string | null;
    }) => {
      const supabase = createClient();
      const rpc = await supabase.rpc('appointment_reschedule', {
        p_appointment_id: v.id,
        p_scheduled_at: v.scheduledAt,
        p_resource_id: v.resourceId ?? null,
        p_duration_minutes: null,
      });
      if (!rpc.error) return rpc.data;

      if (isMissingRpc(rpc.error)) {
        const { error } = await supabase
          .from('appointments')
          .update({
            scheduled_at: v.scheduledAt,
            resource_id: v.resourceId ?? null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', v.id);
        if (error) throw error;
        return true;
      }
      throw rpc.error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['elite'] }),
  });
}

export function useCancelarCita() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const supabase = createClient();
      const rpc = await supabase.rpc('appointment_cancel', {
        p_appointment_id: id,
        p_reason: null,
      });
      if (!rpc.error) return rpc.data;

      if (isMissingRpc(rpc.error)) {
        const { error } = await supabase
          .from('appointments')
          .update({ status: 'cancelled', updated_at: new Date().toISOString() })
          .eq('id', id);
        if (error) throw error;
        return true;
      }
      throw rpc.error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['elite'] }),
  });
}

export function useCambiarEstado() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; status: ApptStatus }) => {
      const { error } = await createClient()
        .from('appointments')
        .update({ status: v.status, updated_at: new Date().toISOString() })
        .eq('id', v.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['elite'] }),
  });
}

export function useSetCupo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { fecha: string | null; max: number }) => {
      const supabase = createClient();
      const max = Math.max(1, Math.min(200, Math.floor(Number(v.max) || 1)));
      const fecha = v.fecha;

      // 1) RPC si existe
      const rpc = await supabase.rpc('agenda_set_capacity', {
        p_fecha: fecha,
        p_max: max,
      });
      if (!rpc.error) return rpc.data;

      if (!isMissingRpc(rpc.error)) {
        console.warn('agenda_set_capacity:', rpc.error.message);
      }

      // 2) Upsert / update directo en agenda_capacidad
      const labId = await myLaboratoryId(supabase);
      if (!labId) throw new Error('No se pudo resolver laboratory_id del usuario.');

      const up = await supabase.from('agenda_capacidad').upsert(
        {
          laboratory_id: labId,
          fecha,
          max_citas: max,
        },
        { onConflict: 'laboratory_id,fecha' },
      );
      if (!up.error) return true;

      // 3) Update por lab+fecha; si no hay filas, insert
      let q = supabase
        .from('agenda_capacidad')
        .update({ max_citas: max })
        .eq('laboratory_id', labId);
      q = fecha == null ? q.is('fecha', null) : q.eq('fecha', fecha);
      const upd = await q.select('id');
      if (!upd.error && (upd.data?.length ?? 0) > 0) return true;

      const ins = await supabase.from('agenda_capacidad').insert({
        laboratory_id: labId,
        fecha,
        max_citas: max,
      });
      if (ins.error) throw ins.error;
      return true;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['elite', 'cupos'] });
      void qc.invalidateQueries({ queryKey: ['elite'] });
    },
  });
}

export function useAgregarEspera(laboratoryId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      patientName: string;
      patientDocument?: string | null;
      patientPhone?: string | null;
      preferredDate?: string | null;
      notes?: string | null;
    }) => {
      const supabase = createClient();
      const { error } = await supabase.from('appointment_waitlist').insert({
        laboratory_id: laboratoryId,
        patient_name: v.patientName,
        patient_document: v.patientDocument ?? null,
        patient_phone: v.patientPhone ?? null,
        preferred_date: v.preferredDate ?? null,
        notes: v.notes ?? null,
        status: 'waiting',
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['elite', 'espera'] }),
  });
}

export function useEstadoEspera() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; status: string }) => {
      const { error } = await createClient()
        .from('appointment_waitlist')
        .update({ status: v.status, updated_at: new Date().toISOString() })
        .eq('id', v.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['elite', 'espera'] }),
  });
}
