"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type {
  AgendaItem,
  AgeStatsRow,
  ExamAvailability,
  TestStage,
  WorkflowTest,
} from "./types";

function sb() {
  return createClient();
}

export const lfKeys = {
  agenda: ["labflow", "agenda"] as const,
  workflow: ["labflow", "workflow"] as const,
  exams: ["labflow", "exams"] as const,
  stats: (from?: string, to?: string) =>
    ["labflow", "age-stats", from ?? null, to ?? null] as const,
};

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/* ---------- Toma de muestras: cola de pacientes agendados ---------- */

export function useAgendaCola() {
  return useQuery({
    queryKey: lfKeys.agenda,
    refetchInterval: 30_000,
    queryFn: async () =>
      unwrap(
        await sb()
          .from("vw_agenda_cola")
          .select("*")
          .order("scheduled_at", { ascending: true }),
      ) as AgendaItem[],
  });
}

export function useCollectAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (appointmentId: string) =>
      unwrap(
        await sb().rpc("collect_scheduled_appointment", {
          p_appointment_id: appointmentId,
        }),
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: lfKeys.agenda });
      qc.invalidateQueries({ queryKey: lfKeys.workflow });
      qc.invalidateQueries({ queryKey: ["labflow", "age-stats"] });
    },
  });
}

/* ---------- Agenda: estadística por edades ---------- */

export function useAgeStats(from?: string, to?: string) {
  return useQuery({
    queryKey: lfKeys.stats(from, to),
    queryFn: async () =>
      unwrap(
        await sb().rpc("appointment_age_stats", {
          p_from: from ?? null,
          p_to: to ?? null,
        }),
      ) as AgeStatsRow[],
  });
}

/* ---------- Flujo de trabajo ---------- */

/** Pruebas de los últimos `days` días (por defecto 3). */
export function useWorkflowTests(days = 3) {
  return useQuery({
    queryKey: [...lfKeys.workflow, days],
    refetchInterval: 20_000,
    queryFn: async () => {
      const since = new Date(Date.now() - days * 86_400_000).toISOString();
      return unwrap(
        await sb()
          .from("vw_tests_workflow")
          .select("*")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(500),
      ) as WorkflowTest[];
    },
  });
}

export function useAdvanceStage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      testId: string;
      stage: TestStage;
      result?: string | null;
      resultFlag?: string | null;
      note?: string | null;
    }) =>
      unwrap(
        await sb().rpc("advance_test_stage", {
          p_test_id: v.testId,
          p_stage: v.stage,
          p_result: v.result ?? null,
          p_result_flag: v.resultFlag ?? null,
          p_note: v.note ?? null,
        }),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: lfKeys.workflow }),
  });
}

/* ---------- Catálogo: disponibilidad de exámenes ---------- */

export function useExamAvailability() {
  return useQuery({
    queryKey: lfKeys.exams,
    queryFn: async () =>
      unwrap(
        await sb()
          .from("lab_exams")
          .select("id, code, name, category, available, unavailable_reason")
          .eq("active", true)
          .order("category")
          .order("name"),
      ) as ExamAvailability[],
  });
}

export function useSetExamAvailability() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { examId: string; available: boolean; reason?: string | null }) =>
      unwrap(
        await sb().rpc("set_exam_availability", {
          p_exam_id: v.examId,
          p_available: v.available,
          p_reason: v.reason ?? null,
        }),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: lfKeys.exams }),
  });
}

export function useSetCategoryAvailability() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { category: string; available: boolean; reason?: string | null }) =>
      unwrap(
        await sb().rpc("set_category_availability", {
          p_category: v.category,
          p_available: v.available,
          p_reason: v.reason ?? null,
        }),
      ) as number,
    onSuccess: () => qc.invalidateQueries({ queryKey: lfKeys.exams }),
  });
}
