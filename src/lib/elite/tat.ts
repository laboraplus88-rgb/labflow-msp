import type { Priority } from './types';

/**
 * Objetivos de TAT por prioridad (minutos desde que se creó el examen hasta validarlo).
 * VALORES POR DEFECTO: ajústalos a la política de cada laboratorio.
 */
export const TAT_TARGET_MIN: Record<Priority, number> = {
  STAT: 60,
  Urgente: 120,
  Rutina: 240,
};

/** Meta interna de cumplimiento mostrada en la tarjeta (%). */
export const TAT_GOAL_PCT = 92;

export function normalizePriority(p?: string | null): Priority {
  const v = (p ?? '').trim().toLowerCase();
  if (v === 'stat') return 'STAT';
  if (v === 'urgente' || v === 'urgent') return 'Urgente';
  return 'Rutina';
}

export function minutesBetween(from: string | Date, to: string | Date = new Date()): number {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000);
}

/** Minutos restantes del TAT (negativo = vencido). */
export function tatRemaining(createdAt: string, priority: Priority): number {
  return TAT_TARGET_MIN[priority] - minutesBetween(createdAt);
}

export function timeAgo(iso: string | null): string {
  if (!iso) return 'Sin comunicación';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `Hace ${s} seg`;
  const m = Math.round(s / 60);
  if (m < 60) return `Hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `Hace ${h} h`;
  return `Hace ${Math.round(h / 24)} d`;
}

export const STAGE_LABEL: Record<string, string> = {
  Solicitado: 'Por recolectar',
  'Muestra recolectada': 'Muestra recolectada',
  'Recibida en laboratorio': 'En laboratorio',
  'Resultado ingresado': 'Pendiente de validación',
};
