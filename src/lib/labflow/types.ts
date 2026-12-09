export type WorkflowStage = "recepcion" | "analizador" | "validacion" | "reportado";

/** Etapas reales de public.tests.stage */
export type TestStage =
  | "Solicitado"
  | "Muestra recolectada"
  | "Recibida en laboratorio"
  | "En proceso"
  | "Resultado ingresado"
  | "Validado"
  | "Entregado";

export type ResultFlag =
  | "normal"
  | "alto"
  | "bajo"
  | "critico_alto"
  | "critico_bajo"
  | "pendiente"
  | "sin_referencia";

/** Fila de public.vw_tests_workflow */
export interface WorkflowTest {
  test_id: string;
  test_code: string;
  request_id: string;
  request_code: string;
  source: "portal_medico" | "ventanilla" | "agenda";
  cie10_code: string | null;
  physical_order_num: string | null;
  patient_id: string;
  patient_name: string;
  patient_cedula: string | null;
  barcode: string | null;
  collection_status: string | null;
  exam_code: string;
  exam_name: string;
  category: string | null;
  priority: string | null;
  stage: TestStage;
  workflow_stage: WorkflowStage;
  result: string | null;
  result_unit: string | null;
  result_flag: string | null;
  flag_calc: ResultFlag;
  tat_total_min: number;
  tat_remaining_min: number;
  tat_breached: boolean;
  created_at: string;
}

/** Fila de public.vw_agenda_cola */
export interface AgendaItem {
  appointment_id: string;
  scheduled_at: string;
  status: "scheduled" | "confirmed" | "checked_in" | "in_progress";
  priority: string;
  patient_id: string | null;
  patient_name: string | null;
  patient_cedula: string | null;
  exam_codes: string[];
}

/** Resultado de public.appointment_age_stats() */
export interface AgeStatsRow {
  age_group: string;
  total: number;
  attended: number;
  no_show: number;
  attendance_rate: number | null;
}

/** Subconjunto de public.lab_exams */
export interface ExamAvailability {
  id: string;
  code: string;
  name: string;
  category: string;
  available: boolean;
  unavailable_reason: string | null;
}
