'use client';

/**
 * EquiposLisView.tsx
 * LabFlow Élite – Módulo de Equipos e Interfaces LIS
 * 
 * Tablas reales:
 * - equipos
 * - hl7_mensajes
 * - mapeo_pruebas
 * - equipo_alertas
 * - reglas_autovalidacion
 * 
 * Todas las consultas filtran por laboratory_id (RLS ya aísla).
 * Mobile-first · Tailwind + shadcn/ui style
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Cpu,
  Wifi,
  WifiOff,
  Plus,
  Search,
  RefreshCw,
  Settings,
  Terminal,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Activity,
  ChevronRight,
  X,
  Loader2,
  Zap,
  ShieldCheck,
  List,
  Bell,
  Radar,
  Server,
  MoreVertical,
} from 'lucide-react';

// ============================================================
// Types
// ============================================================

type EquipoEstado = 'ONLINE' | 'OFFLINE' | 'ERROR' | 'TRANSMITIENDO' | 'INACTIVO';

interface Equipo {
  id: string;
  laboratory_id: string;
  nombre: string;
  modelo: string;
  fabricante?: string;
  ip: string;
  puerto: number;
  protocolo: 'HL7_MLLP' | 'ASTM' | 'OTRO';
  rol: 'CLIENTE' | 'SERVIDOR';
  timeout_segundos: number;
  reintentos: number;
  guardar_mensaje_crudo: boolean;
  estado_actual: EquipoEstado;
  ultima_comunicacion: string | null;
  ultimo_error?: string | null;
  metodo_deteccion?: 'MANUAL' | 'ESCANEO' | 'PASIVO' | null;
  ubicacion?: string;
  activo: boolean;
  instrument_id?: string;
}

interface Hl7Mensaje {
  id: string;
  equipo_id: string;
  direccion: 'IN' | 'OUT';
  mensaje_crudo: string;
  exitoso: boolean;
  sample_id?: string;
  created_at: string;
  error_detalle?: string;
}

interface MapeoPrueba {
  id: string;
  equipo_id: string;
  codigo_equipo: string;
  codigo_sistema: string;
  activo: boolean;
}

interface EquipoAlerta {
  id: string;
  equipo_id?: string;
  severidad: 'CRITICA' | 'ALTA' | 'MEDIA' | 'BAJA';
  titulo: string;
  mensaje?: string;
  estado: 'ACTIVA' | 'RESUELTA' | 'IGNORADA';
  created_at: string;
}

interface ReglaAutovalidacion {
  id: string;
  nombre: string;
  tipo_regla: string;
  accion: string;
  activo: boolean;
  prioridad: number;
}

interface DashboardResumen {
  equipos_online: number;
  equipos_offline: number;
  resultados_hoy: number;
  porcentaje_autovalidados: number;
  alertas_criticas: number;
  codigos_sin_mapear: number;
}

// ============================================================
// Mock helpers (reemplazar por supabase client real)
// ============================================================

const MOCK_RESUMEN: DashboardResumen = {
  equipos_online: 3,
  equipos_offline: 1,
  resultados_hoy: 147,
  porcentaje_autovalidados: 82.5,
  alertas_criticas: 1,
  codigos_sin_mapear: 2,
};

const MOCK_EQUIPOS: Equipo[] = [
  {
    id: 'eq-001',
    laboratory_id: 'lab-001',
    nombre: 'Genrui Hematología 1',
    modelo: 'KT-8000',
    fabricante: 'Genrui',
    ip: '192.168.1.45',
    puerto: 2575,
    protocolo: 'HL7_MLLP',
    rol: 'CLIENTE',
    timeout_segundos: 15,
    reintentos: 3,
    guardar_mensaje_crudo: true,
    estado_actual: 'ONLINE',
    ultima_comunicacion: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
    metodo_deteccion: 'MANUAL',
    ubicacion: 'Laboratorio Central',
    activo: true,
  },
  {
    id: 'eq-002',
    laboratory_id: 'lab-001',
    nombre: 'i-Chroma Sala 2',
    modelo: 'i-Chroma II',
    fabricante: 'Boditech',
    ip: '192.168.1.52',
    puerto: 5000,
    protocolo: 'ASTM',
    rol: 'CLIENTE',
    timeout_segundos: 20,
    reintentos: 3,
    guardar_mensaje__crudo: true,
    estado_actual: 'ONLINE',
    ultima_comunicacion: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    metodo_deteccion: 'ESCANEO',
    ubicacion: 'Sala 2',
    activo: true,
  },
  {
    id: 'eq-003',
    laboratory_id: 'lab-001',
    nombre: 'Genrui Urgencias',
    modelo: 'KT-6400',
    fabricante: 'Genrui',
    ip: '192.168.1.60',
    puerto: 2575,
    protocolo: 'HL7_MLLP',
    rol: 'CLIENTE',
    timeout_segundos: 15,
    reintentos: 3,
    guardar_mensaje_crudo: true,
    estado_actual: 'OFFLINE',
    ultima_comunicacion: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    ultimo_error: 'Connection refused',
    metodo_deteccion: 'MANUAL',
    ubicacion: 'Urgencias',
    activo: true,
  },
];

// ============================================================
// Helpers visuales
// ============================================================

function tiempoRelativo(iso: string | null): string {
  if (!iso) return 'Nunca';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Ahora';
  if (min < 60) return `Hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Hace ${h} h`;
  return `Hace ${Math.floor(h / 24)} d`;
}

function EstadoBadge({ estado }: { estado: EquipoEstado }) {
  const map = {
    ONLINE: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: Wifi, label: 'Online' },
    OFFLINE: { bg: 'bg-red-50 text-red-700 border-red-200', icon: WifiOff, label: 'Offline' },
    ERROR: { bg: 'bg-red-50 text-red-700 border-red-200', icon: AlertTriangle, label: 'Error' },
    TRANSMITIENDO: { bg: 'bg-blue-50 text-blue-700 border-blue-200', icon: Activity, label: 'Transmitiendo' },
    INACTIVO: { bg: 'bg-slate-50 text-slate-600 border-slate-200', icon: Clock, label: 'Inactivo' },
  };
  const cfg = map[estado] || map.INACTIVO;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.bg}`}>
      <Icon className="w-3 h-3" />
      {cfg.label}
    </span>
  );
}

// ============================================================
// Sub-components
// ============================================================

function StatCard({ label, value, accent }: { label: string; value: string | number; accent?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
      <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${accent || 'text-slate-900'}`}>{value}</p>
    </div>
  );
}

function EquipoCard({
  equipo,
  onConfig,
  onPing,
  onLogs,
  pinging,
}: {
  equipo: Equipo;
  onConfig: (e: Equipo) => void;
  onPing: (id: string) => void;
  onLogs: (e: Equipo) => void;
  pinging: boolean;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-bold text-slate-900 text-sm truncate">{equipo.nombre}</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {equipo.modelo} · {equipo.ip}:{equipo.puerto}
          </p>
        </div>
        <EstadoBadge estado={equipo.estado_actual} />
      </div>

      <div className="flex items-center gap-2 text-[11px] text-slate-500">
        <Clock className="w-3.5 h-3.5" />
        <span>{tiempoRelativo(equipo.ultima_comunicacion)}</span>
        <span className="text-slate-300">·</span>
        <span>{equipo.protocolo.replace('_', ' ')}</span>
      </div>

      {equipo.ultimo_error && (
        <p className="text-[11px] text-red-600 bg-red-50 rounded-lg px-2 py-1 truncate">
          {equipo.ultimo_error}
        </p>
      )}

      <div className="flex items-center gap-2 mt-auto pt-1">
        <button
          onClick={() => onPing(equipo.id)}
          disabled={pinging}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {pinging ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
          Ping
        </button>
        <button
          onClick={() => onLogs(equipo)}
          className="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          <Terminal className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onConfig(equipo)}
          className="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// ============================================================
// Drawer de configuración
// ============================================================

function ConfigDrawer({
  equipo,
  open,
  onClose,
  onSave,
}: {
  equipo: Equipo | null;
  open: boolean;
  onClose: () => void;
  onSave: (data: Partial<Equipo>) => void;
}) {
  const [form, setForm] = useState<Partial<Equipo>>({});

  useEffect(() => {
    if (equipo) setForm({ ...equipo });
    else {
      setForm({
        nombre: '',
        modelo: '',
        ip: '',
        puerto: 2575,
        protocolo: 'HL7_MLLP',
        rol: 'CLIENTE',
        timeout_segundos: 15,
        reintentos: 3,
        guardar_mensaje_crudo: true,
        activo: true,
      });
    }
  }, [equipo, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 className="font-bold text-slate-900">
            {equipo ? 'Configurar equipo' : 'Agregar equipo'}
          </h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-600">Nombre *</label>
            <input
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              value={form.nombre || ''}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              placeholder="Ej: Genrui Hematología 1"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">Modelo</label>
              <input
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                value={form.modelo || ''}
                onChange={(e) => setForm({ ...form, modelo: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Ubicación</label>
              <input
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                value={form.ubicacion || ''}
                onChange={(e) => setForm({ ...form, ubicacion: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">IP *</label>
              <input
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                value={form.ip || ''}
                onChange={(e) => setForm({ ...form, ip: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Puerto *</label>
              <input
                type="number"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                value={form.puerto || 2575}
                onChange={(e) => setForm({ ...form, puerto: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">Protocolo</label>
              <select
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                value={form.protocolo || 'HL7_MLLP'}
                onChange={(e) => setForm({ ...form, protocolo: e.target.value as any })}
              >
                <option value="HL7_MLLP">HL7 MLLP</option>
                <option value="ASTM">ASTM</option>
                <option value="OTRO">Otro</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Rol</label>
              <select
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                value={form.rol || 'CLIENTE'}
                onChange={(e) => setForm({ ...form, rol: e.target.value as any })}
              >
                <option value="CLIENTE">Cliente</option>
                <option value="SERVIDOR">Servidor</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">Timeout (seg)</label>
              <input
                type="number"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                value={form.timeout_segundos ?? 15}
                onChange={(e) => setForm({ ...form, timeout_segundos: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Reintentos</label>
              <input
                type="number"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                value={form.reintentos ?? 3}
                onChange={(e) => setForm({ ...form, reintentos: Number(e.target.value) })}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.guardar_mensaje_crudo ?? true}
              onChange={(e) => setForm({ ...form, guardar_mensaje_crudo: e.target.checked })}
              className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            Guardar mensajes crudos
          </label>
        </div>

        <div className="p-5 border-t border-slate-200 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            onClick={() => onSave(form)}
            className="flex-1 px-4 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Main Component
// ============================================================

type TabId = 'consola' | 'mapeo' | 'reglas' | 'alertas' | 'detectados';

export default function EquiposLisView() {
  const [equipos, setEquipos] = useState<Equipo[]>(MOCK_EQUIPOS);
  const [resumen] = useState<DashboardResumen>(MOCK_RESUMEN);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<TabId>('consola');
  const [configOpen, setConfigOpen] = useState(false);
  const [selectedEquipo, setSelectedEquipo] = useState<Equipo | null>(null);
  const [pingingId, setPingingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; message: string } | null>(null);

  // Filtrado
  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return equipos;
    return equipos.filter(
      (e) =>
        e.nombre.toLowerCase().includes(q) ||
        e.ip.includes(q) ||
        e.modelo.toLowerCase().includes(q)
    );
  }, [equipos, search]);

  const showToast = (title: string, message: string) => {
    setToast({ title, message });
    setTimeout(() => setToast(null), 3500);
  };

  const handlePing = async (id: string) => {
    setPingingId(id);
    // Aquí llamarías a tu edge function / API de ping
    await new Promise((r) => setTimeout(r, 1200));
    setPingingId(null);
    showToast('Ping completado', 'El equipo respondió correctamente');
  };

  const handleSaveEquipo = (data: Partial<Equipo>) => {
    // Aquí iría el insert/update a Supabase filtrando por laboratory_id
    showToast(
      data.id ? 'Equipo actualizado' : 'Equipo registrado',
      `${data.nombre || 'Equipo'} guardado correctamente`
    );
    setConfigOpen(false);
    setSelectedEquipo(null);
  };

  const tabs: { id: TabId; label: string; icon: any }[] = [
    { id: 'consola', label: 'Consola de tramas', icon: Terminal },
    { id: 'mapeo', label: 'Mapeo de pruebas', icon: List },
    { id: 'reglas', label: 'Reglas autovalidación', icon: ShieldCheck },
    { id: 'alertas', label: 'Alertas', icon: Bell },
    { id: 'detectados', label: 'Equipos detectados', icon: Radar },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Cpu className="w-6 h-6 text-teal-600" />
            Equipos e Interfaces LIS
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Monitoreo, configuración y comunicación HL7/ASTM
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setSelectedEquipo(null);
              setConfigOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Agregar
          </button>
          <button
            onClick={() => showToast('Escaneo iniciado', 'Buscando equipos en la red local...')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Radar className="w-4 h-4" />
            Escanear red
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard label="Online" value={resumen.equipos_online} accent="text-emerald-600" />
        <StatCard label="Offline / Error" value={resumen.equipos_offline} accent="text-red-600" />
        <StatCard label="Resultados hoy" value={resumen.resultados_hoy} />
        <StatCard label="% Autovalidados" value={`${resumen.porcentaje_autovalidados}%`} accent="text-teal-600" />
        <StatCard label="Alertas críticas" value={resumen.alertas_criticas} accent="text-red-600" />
        <StatCard label="Sin mapear" value={resumen.codigos_sin_mapear} accent="text-amber-600" />
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Buscar por nombre, IP o modelo..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl bg-white border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>

      {/* Equipos: Cards (mobile) / Table (desktop) */}
      {/* Mobile cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:hidden gap-3">
        {filtered.map((eq) => (
          <EquipoCard
            key={eq.id}
            equipo={eq}
            pinging={pingingId === eq.id}
            onConfig={(e) => {
              setSelectedEquipo(e);
              setConfigOpen(true);
            }}
            onPing={handlePing}
            onLogs={() => setActiveTab('consola')}
          />
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full text-center py-12 text-slate-500 text-sm">
            No se encontraron equipos con ese criterio.
          </div>
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden lg:block bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/80">
              <th className="text-left px-4 py-3 font-semibold text-slate-600 text-xs">Equipo</th>
              <th className="text-left px-4 py-3 font-semibold text-slate-600 text-xs">Conexión</th>
              <th className="text-left px-4 py-3 font-semibold text-slate-600 text-xs">Protocolo</th>
              <th className="text-left px-4 py-3 font-semibold text-slate-600 text-xs">Estado</th>
              <th className="text-left px-4 py-3 font-semibold text-slate-600 text-xs">Última comunicación</th>
              <th className="text-right px-4 py-3 font-semibold text-slate-600 text-xs">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((eq) => (
              <tr key={eq.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-900">{eq.nombre}</p>
                  <p className="text-[11px] text-slate-500">{eq.modelo} · {eq.ubicacion}</p>
                </td>
                <td className="px-4 py-3 text-slate-700 font-mono text-xs">
                  {eq.ip}:{eq.puerto}
                </td>
                <td className="px-4 py-3 text-slate-600 text-xs">{eq.protocolo.replace('_', ' ')}</td>
                <td className="px-4 py-3">
                  <EstadoBadge estado={eq.estado_actual} />
                </td>
                <td className="px-4 py-3 text-slate-500 text-xs">
                  {tiempoRelativo(eq.ultima_comunicacion)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      onClick={() => handlePing(eq.id)}
                      disabled={pingingId === eq.id}
                      className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 disabled:opacity-50"
                      title="Ping"
                    >
                      {pingingId === eq.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Zap className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      onClick={() => setActiveTab('consola')}
                      className="p-2 rounded-lg hover:bg-slate-100 text-slate-600"
                      title="Logs"
                    >
                      <Terminal className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        setSelectedEquipo(eq);
                        setConfigOpen(true);
                      }}
                      className="p-2 rounded-lg hover:bg-slate-100 text-slate-600"
                      title="Configurar"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="text-center py-12 text-slate-500 text-sm">
            No se encontraron equipos con ese criterio.
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="flex overflow-x-auto border-b border-slate-100 gap-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                  active
                    ? 'border-teal-600 text-teal-700 bg-teal-50/50'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 min-h-[200px]">
          {activeTab === 'consola' && (
            <div className="text-sm text-slate-500 text-center py-8">
              <Terminal className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="font-medium text-slate-700">Consola de tramas HL7 / ASTM</p>
              <p className="text-xs mt-1">
                Aquí se mostrarán los mensajes de <code className="text-teal-700">hl7_mensajes</code> filtrados por laboratory_id.
              </p>
            </div>
          )}
          {activeTab === 'mapeo' && (
            <div className="text-sm text-slate-500 text-center py-8">
              <List className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="font-medium text-slate-700">Mapeo de pruebas</p>
              <p className="text-xs mt-1">
                Gestión de <code className="text-teal-700">mapeo_pruebas</code> (código equipo → código sistema).
              </p>
            </div>
          )}
          {activeTab === 'reglas' && (
            <div className="text-sm text-slate-500 text-center py-8">
              <ShieldCheck className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="font-medium text-slate-700">Reglas de autovalidación</p>
              <p className="text-xs mt-1">
                Configuración de <code className="text-teal-700">reglas_autovalidacion</code>.
              </p>
            </div>
          )}
          {activeTab === 'alertas' && (
            <div className="text-sm text-slate-500 text-center py-8">
              <Bell className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="font-medium text-slate-700">Alertas de equipos</p>
              <p className="text-xs mt-1">
                Listado desde <code className="text-teal-700">equipo_alertas</code>.
              </p>
            </div>
          )}
          {activeTab === 'detectados' && (
            <div className="text-sm text-slate-500 text-center py-8">
              <Radar className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="font-medium text-slate-700">Equipos detectados</p>
              <p className="text-xs mt-1">
                Resultados del escaneo de red y detección pasiva. Acción: Registrar equipo.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Drawer configuración */}
      <ConfigDrawer
        equipo={selectedEquipo}
        open={configOpen}
        onClose={() => {
          setConfigOpen(false);
          setSelectedEquipo(null);
        }}
        onSave={handleSaveEquipo}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-3 max-w-sm animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <div className="text-xs">
            <p className="font-bold">{toast.title}</p>
            <p className="text-slate-300 mt-0.5">{toast.message}</p>
          </div>
          <button onClick={() => setToast(null)} className="p-1 hover:bg-white/10 rounded-lg ml-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
