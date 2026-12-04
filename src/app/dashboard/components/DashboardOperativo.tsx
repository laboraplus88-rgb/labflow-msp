'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  FlaskConical,
  Loader2,
  ShieldCheck,
  Siren,
  ArrowRight,
  Wifi,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';

// ============================================================
// Types
// ============================================================

type Priority = 'STAT' | 'URGENTE' | 'RUTINA';

interface OrderAlert {
  id: string;
  patientName: string;
  doctorName?: string;
  priority: Priority;
  stage: string;
  tatRemainingMin: number;
}

interface AnalyzerStatus {
  id: string;
  name: string;
  protocol: string;
  ip: string;
  port: number;
  status: 'Online' | 'Offline' | 'Sincronizando' | 'Calibración';
}

interface DashboardStats {
  ordersInProcess: number;
  validatedReports: number;
  tatCompliance: number;
  analyzersOnline: number;
  analyzersTotal: number;
}

// ============================================================
// Mock data (reemplazar por llamadas reales a Supabase)
// ============================================================

const MOCK_STATS: DashboardStats = {
  ordersInProcess: 3,
  validatedReports: 2,
  tatCompliance: 94.8,
  analyzersOnline: 3,
  analyzersTotal: 4,
};

const MOCK_ALERTS: OrderAlert[] = [
  {
    id: 'ORD-2026-901',
    patientName: 'María Fernanda Paredes',
    doctorName: 'Dra. Elena Mendoza',
    priority: 'STAT',
    stage: 'En Proceso (Validación)',
    tatRemainingMin: 9,
  },
  {
    id: 'ORD-2026-902',
    patientName: 'Jorge Luis Intriago',
    doctorName: 'Dra. Elena Mendoza',
    priority: 'URGENTE',
    stage: 'En Proceso (Analizador)',
    tatRemainingMin: 14,
  },
];

const MOCK_ANALYZERS: AnalyzerStatus[] = [
  {
    id: 'eq-1',
    name: 'Sysmex XN-1000',
    protocol: 'HL7 v2.5 (TCP/IP)',
    ip: '192.168.10.41',
    port: 5100,
    status: 'Online',
  },
  {
    id: 'eq-2',
    name: 'Roche Cobas c311',
    protocol: 'ASTM E1381 / E1394',
    ip: '192.168.10.42',
    port: 5102,
    status: 'Sincronizando',
  },
  {
    id: 'eq-3',
    name: 'Abbott Architect i1000SR',
    protocol: 'HL7 v2.4 (MLLP)',
    ip: '192.168.10.43',
    port: 5105,
    status: 'Online',
  },
];

// ============================================================
// Helpers
// ============================================================

function PriorityBadge({ priority }: { priority: Priority }) {
  const styles = {
    STAT: 'bg-red-100 text-red-700 border-red-200',
    URGENTE: 'bg-amber-100 text-amber-700 border-amber-200',
    RUTINA: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${styles[priority]}`}>
      {priority}
    </span>
  );
}

function AnalyzerStatusBadge({ status }: { status: AnalyzerStatus['status'] }) {
  const map = {
    Online: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: Wifi },
    Offline: { bg: 'bg-red-50 text-red-700 border-red-200', icon: WifiOff },
    Sincronizando: { bg: 'bg-blue-50 text-blue-700 border-blue-200', icon: RefreshCw },
    Calibración: { bg: 'bg-amber-50 text-amber-700 border-amber-200', icon: Activity },
  };
  const cfg = map[status];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.bg}`}>
      <Icon className="w-3 h-3" />
      {status}
    </span>
  );
}

// ============================================================
// Main Component
// ============================================================

export default function DashboardOperativo() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [alerts, setAlerts] = useState<OrderAlert[]>([]);
  const [analyzers, setAnalyzers] = useState<AnalyzerStatus[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // TODO: Reemplazar por llamadas reales a Supabase filtrando por laboratory_id
    const t = setTimeout(() => {
      setStats(MOCK_STATS);
      setAlerts(MOCK_ALERTS);
      setAnalyzers(MOCK_ANALYZERS);
      setLoading(false);
    }, 400);
    return () => clearTimeout(t);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        Cargando dashboard operativo...
      </div>
    );
  }

  const s = stats!;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Órdenes en Proceso */}
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Órdenes en Proceso
              </p>
              <p className="mt-1 text-3xl font-extrabold tabular tracking-tight">{s.ordersInProcess}</p>
              <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Incluye órdenes STAT activas
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50">
              <FlaskConical className="h-5 w-5 text-amber-600" />
            </div>
          </div>
        </article>

        {/* Informes Validados */}
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Informes Validados
              </p>
              <p className="mt-1 text-3xl font-extrabold tabular tracking-tight">{s.validatedReports}</p>
              <p className="mt-1 text-xs text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Sincronizados con Portal Médico
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
            </div>
          </div>
        </article>

        {/* Cumplimiento TAT */}
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Cumplimiento TAT
              </p>
              <p className="mt-1 text-3xl font-extrabold tabular tracking-tight">{s.tatCompliance}%</p>
              <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Objetivo ISO 15189: ≥ 92.0%
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50">
              <Activity className="h-5 w-5 text-teal-600" />
            </div>
          </div>
        </article>

        {/* Analizadores LIS Activos */}
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Analizadores LIS Activos
              </p>
              <p className="mt-1 text-3xl font-extrabold tabular tracking-tight">
                {s.analyzersOnline}/{s.analyzersTotal}
              </p>
              <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5" />
                Middleware HL7 / ASTM en línea
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100">
              <Cpu className="h-5 w-5 text-slate-700" />
            </div>
          </div>
        </article>
      </div>

      {/* Dos columnas: Alertas TAT + Estado Analizadores */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-4 sm:gap-6">
        {/* Alertas de Tiempo (TAT) y Prioridades */}
        <section className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div>
              <h2 className="text-sm font-bold text-foreground">Alertas de Tiempo (TAT) y Prioridades</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Órdenes activas con prioridad clínica o validación pendiente
              </p>
            </div>
            <Link
              href="/test-processing-workflow"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 flex items-center gap-1"
            >
              Ver Flujo <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-border">
            {alerts.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-muted-foreground">
                No hay órdenes prioritarias en este momento.
              </div>
            ) : (
              alerts.map((ord) => (
                <div key={ord.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-foreground">{ord.id}</span>
                      <PriorityBadge priority={ord.priority} />
                      <span className="text-[11px] text-muted-foreground">{ord.stage}</span>
                    </div>
                    <p className="text-sm font-semibold text-foreground mt-1">{ord.patientName}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {ord.doctorName} · TAT restante: {ord.tatRemainingMin} min
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {ord.priority !== 'STAT' && (
                      <button className="px-3 py-1.5 rounded-lg text-[11px] font-bold border border-red-200 text-red-700 hover:bg-red-50">
                        Escalar STAT
                      </button>
                    )}
                    <Link
                      href="/test-processing-workflow"
                      className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-slate-900 text-white hover:bg-slate-800"
                    >
                      Procesar
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Estado de Analizadores */}
        <section className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div>
              <h2 className="text-sm font-bold text-foreground">Estado de Analizadores</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Conexión automática y control de calidad
              </p>
            </div>
            <Link
              href="/equipos"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 flex items-center gap-1"
            >
              Consola LIS <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-border">
            {analyzers.map((eq) => (
              <div key={eq.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{eq.name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {eq.protocol} · {eq.ip}:{eq.port}
                  </p>
                </div>
                <AnalyzerStatusBadge status={eq.status} />
              </div>
            ))}
          </div>

          <div className="px-5 py-3 border-t border-border bg-slate-50/50">
            <Link
              href="/equipos"
              className="text-xs font-semibold text-slate-700 hover:text-slate-900 flex items-center gap-1"
            >
              <Cpu className="w-3.5 h-3.5" />
              Ir a Equipos e Interfaces LIS
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
