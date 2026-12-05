export type AppRole = 'superadmin' | 'jefa' | 'tecnologo' | 'toma' | 'medico';
export type Priority = 'STAT' | 'Urgente' | 'Rutina';

export interface EliteProfile {
  id: string;
  full_name: string;
  role: AppRole;
  laboratory_id: string | null;
  laboratory_name: string | null;
}

export interface OpenTest {
  id: string;
  code: string;
  exam_name: string;
  stage: string;
  priority: Priority;
  created_at: string;
  stage_started_at: string;
  order_code: string | null;
  doctor: string | null;
  patient_name: string;
}

export interface EquipoResumen {
  id: string;
  nombre: string;
  modelo: string | null;
  ip: string | null;
  puerto: number | null;
  protocolo: string;
  estado_actual: 'ONLINE' | 'TRANSMITIENDO' | 'INACTIVO' | 'OFFLINE' | 'ERROR';
  ultima_comunicacion: string | null;
}

export interface DashboardData {
  pending: number;
  validatedToday: number;
  openTests: OpenTest[];
  statOrUrgentOpen: number;
  tatCompliancePct: number | null;
  tatSampleSize: number;
  equipos: EquipoResumen[];
  equiposOnline: number;
  catalogActive: number;
  catalogTotal: number;
}
