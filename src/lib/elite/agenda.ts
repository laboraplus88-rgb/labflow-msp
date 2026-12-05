'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';

export type ApptStatus = 'scheduled' | 'confirmed' | 'checked_in' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
export type ApptPriority = 'routine' | 'urgent' | 'stat';

export interface AppointmentRow {
  id: string;
  laboratory_id: string;
  patient_id: string | null;
  patient_name: string;
  patient_document: string | null;
  patient_phone: string | null;
  scheduled_at: string;
  status: ApptStatus;
  priority: ApptPriority;
  notes: string | null;
  slot_label: string | null;
  created_at: string;
}

export interface CapacityRow {
  id: string;
  laboratory_id: string;
  fecha: string | null;
  max_citas: number;
}

export interface WaitlistRow {
  id: string;
  laboratory_id: string;
  patient_name: string;
  patient_document: string | null;
  patient_phone: string | null;
  preferred_date: string | null;
  notes: string | null;
  created_at: string;
}

const APPT_COLS =
  'id, laboratory_id, patient_id, patient_name, patient_document, patient_phone, scheduled_at, status, priority, notes, slot_label, created_at';

export function useAppointments(laboratoryId: string | null, fromIso: string, toIso: string) {
  return useQuery({
    queryKey: ['elite', 'appointments', laboratoryId, fromIso, toIso],
    enabled: !!laboratoryId,
    queryFn: async (): Promise<AppointmentRow[]> => {
      const supabase = createClient();
      let q = supabase
        .from('appointments')
        .select(APPT_COLS)
        .gte('scheduled_at', fromIso)
        .lte('scheduled_at', toIso)
        .order('scheduled_at');
      if (laboratoryId) q = q.eq('laboratory_id', laboratoryId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as AppointmentRow[];
    },
  });
}

export function useCapacity(laboratoryId: string | null) {
  return useQuery({
    queryKey: ['elite', 'capacity', laboratoryId],
    enabled: !!laboratoryId,
    queryFn: async (): Promise<CapacityRow[]> => {
      const supabase = createClient();
      let q = supabase.from('agenda_capacidad').select('id, laboratory_id, fecha, max_citas');
      if (laboratoryId) q = q.eq('laboratory_id', laboratoryId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as CapacityRow[];
    },
  });
}

export function useWaitlist(laboratoryId: string | null) {
  return useQuery({
    queryKey: ['elite', 'waitlist', laboratoryId],
    enabled: !!laboratoryId,
    queryFn: async (): Promise<WaitlistRow[]> => {
      const supabase = createClient();
      let q = supabase
        .from('appointment_waitlist')
        .select('id, laboratory_id, patient_name, patient_document, patient_phone, preferred_date, notes, created_at')
        .order('created_at', { ascending: false });
      if (laboratoryId) q = q.eq('laboratory_id', laboratoryId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as WaitlistRow[];
    },
  });
}

export function useAgendaMutations(laboratoryId: string | null) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['elite', 'appointments'] });
    qc.invalidateQueries({ queryKey: ['elite', 'capacity'] });
    qc.invalidateQueries({ queryKey: ['elite', 'waitlist'] });
    qc.invalidateQueries({ queryKey: ['elite', 'agenda-stats'] });
  };

  const create = useMutation({
    mutationFn: async (v: {
      patientId?: string | null;
      patientName: string;
      patientDocument?: string | null;
      patientPhone?: string | null;
      scheduledAt: string;
      priority?: ApptPriority;
      notes?: string | null;
      slotLabel?: string | null;
    }) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('appointment_create', {
        p_laboratory_id: laboratoryId,
        p_patient_id: v.patientId ?? null,
        p_patient_name: v.patientName,
        p_patient_document: v.patientDocument ?? null,
        p_patient_phone: v.patientPhone ?? null,
        p_scheduled_at: v.scheduledAt,
        p_priority: v.priority ?? 'routine',
        p_notes: v.notes ?? null,
        p_slot_label: v.slotLabel ?? null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });

  const reschedule = useMutation({
    mutationFn: async (v: { id: string; scheduledAt: string; slotLabel?: string | null }) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('appointment_reschedule', {
        p_id: v.id,
        p_scheduled_at: v.scheduledAt,
        p_slot_label: v.slotLabel ?? null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('appointment_cancel', { p_id: id });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });

  const setStatus = useMutation({
    mutationFn: async (v: { id: string; status: ApptStatus }) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('appointments')
        .update({ status: v.status })
        .eq('id', v.id)
        .select(APPT_COLS)
        .single();
      if (error) throw error;
      return data as AppointmentRow;
    },
    onSuccess: invalidate,
  });

  const setCapacity = useMutation({
    mutationFn: async (v: { fecha: string | null; maxCitas: number }) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('agenda_set_capacity', {
        p_fecha: v.fecha,
        p_max: v.maxCitas,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });

  return { create, reschedule, cancel, setStatus, setCapacity };
}

export function useAgendaStats(laboratoryId: string | null, dayIso: string, monthStartIso: string, monthEndIso: string) {
  return useQuery({
    queryKey: ['elite', 'agenda-stats', laboratoryId, dayIso, monthStartIso],
    enabled: !!laboratoryId,
    queryFn: async () => {
      const supabase = createClient();
      let dayQ = supabase
        .from('appointments')
        .select('status, scheduled_at, patient_id')
        .gte('scheduled_at', dayIso + 'T00:00:00')
        .lt('scheduled_at', dayIso + 'T23:59:59');
      if (laboratoryId) dayQ = dayQ.eq('laboratory_id', laboratoryId);

      let monthQ = supabase
        .from('appointments')
        .select('status, scheduled_at, patient_id')
        .gte('scheduled_at', monthStartIso)
        .lte('scheduled_at', monthEndIso);
      if (laboratoryId) monthQ = monthQ.eq('laboratory_id', laboratoryId);

      const [day, month] = await Promise.all([dayQ, monthQ]);
      if (day.error) throw day.error;
      if (month.error) throw month.error;

      const dayRows = day.data ?? [];
      const monthRows = month.data ?? [];

      const attended = (rows: typeof dayRows) => rows.filter((r) => r.status === 'completed').length;
      const noShow = (rows: typeof dayRows) => rows.filter((r) => r.status === 'no_show').length;
      const total = (rows: typeof dayRows) => rows.filter((r) => r.status !== 'cancelled').length;

      return {
        dayTotal: total(dayRows),
        dayAttended: attended(dayRows),
        dayNoShow: noShow(dayRows),
        monthTotal: total(monthRows),
        monthAttended: attended(monthRows),
        monthNoShow: noShow(monthRows),
        attendancePctDay:
          attended(dayRows) + noShow(dayRows) > 0
            ? Math.round((attended(dayRows) / (attended(dayRows) + noShow(dayRows))) * 1000) / 10
            : null,
        attendancePctMonth:
          attended(monthRows) + noShow(monthRows) > 0
            ? Math.round((attended(monthRows) / (attended(monthRows) + noShow(monthRows))) * 1000) / 10
            : null,
      };
    },
  });
}
