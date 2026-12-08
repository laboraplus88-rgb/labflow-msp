'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CalendarDays,
  FlaskConical,
  GitBranch,
  UserSearch,
  Stethoscope,
  Package,
  Receipt,
  Cpu,
  Users,
  Building2,
  ChevronLeft,
  ChevronRight,
  X,
  Activity,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type SidebarProps = {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
};

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; roles?: string[] };
type NavGroup = { group: string; items: NavItem[] };

const MAIN_NAV: NavGroup[] = [
  {
    group: 'Clínica y operación',
    items: [
      { href: '/dashboard', label: 'Dashboard Operativo', icon: LayoutDashboard, roles: ['jefa', 'tecnologo', 'toma', 'medico'] },
      { href: '/agenda', label: 'Agenda de Citas', icon: CalendarDays, roles: ['jefa', 'tecnologo', 'toma', 'medico'] },
      { href: '/appointments', label: 'Agenda de Citas', icon: CalendarDays, roles: ['jefa', 'tecnologo', 'toma', 'medico'] },
      { href: '/exam-request-sample-collection', label: 'Toma de Muestras', icon: FlaskConical, roles: ['jefa', 'tecnologo', 'toma', 'medico'] },
      { href: '/test-processing-workflow', label: 'Flujo Analítico', icon: GitBranch, roles: ['jefa', 'tecnologo', 'toma'] },
    ],
  },
  {
    group: 'Pacientes y médicos',
    items: [
      { href: '/pacientes', label: 'Historial de Pacientes', icon: UserSearch, roles: ['jefa', 'tecnologo', 'toma', 'medico'] },
      { href: '/doctor', label: 'Portal Médico Solicitante', icon: Stethoscope, roles: ['medico', 'jefa'] },
    ],
  },
  {
    group: 'Administración e ingeniería',
    items: [
      { href: '/inventory', label: 'Inventario Reactivos', icon: Package, roles: ['jefa', 'tecnologo', 'toma'] },
      { href: '/billing', label: 'Facturación y Caja', icon: Receipt, roles: ['jefa', 'tecnologo', 'toma'] },
      { href: '/equipos', label: 'Equipos e Interfaces LIS', icon: Cpu, roles: ['jefa', 'tecnologo'] },
      { href: '/admin-lab', label: 'Acceso / Personal', icon: Users, roles: ['jefa'] },
      { href: '/admin-global', label: 'Admin Global', icon: Building2, roles: ['superadmin'] },
    ],
  },
];

const DOCTOR_NAV: NavGroup[] = [
  {
    group: 'Médico solicitante',
    items: [
      { href: '/doctor', label: 'Mi panel', icon: LayoutDashboard },
      { href: '/exam-request-sample-collection', label: 'Nueva solicitud', icon: FlaskConical },
      { href: '/pacientes', label: 'Mis pacientes', icon: UserSearch },
      { href: '/appointments', label: 'Agenda', icon: CalendarDays },
    ],
  },
];

type EquipoMini = { id: string; nombre: string; estado_actual: string };

export default function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const isCollapsed = collapsed && !mobileOpen;
  const [role, setRole] = useState<string | null>(null);
  const [equipos, setEquipos] = useState<EquipoMini[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || !alive) return;
        const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
        if (alive) setRole((profile as { role?: string } | null)?.role ?? null);

        const { data: eqs } = await supabase
          .from('equipos_lis')
          .select('id, nombre, estado_actual')
          .limit(8);
        if (alive && eqs) setEquipos(eqs as EquipoMini[]);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const nav = useMemo(() => {
    const groups = role === 'medico' ? DOCTOR_NAV : MAIN_NAV;
    if (!role || role === 'superadmin') return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter((it) => !it.roles || it.roles.includes(role)),
      }))
      .filter((g) => g.items.length > 0);
  }, [role]);

  const linkCls = (href: string) => {
    const active = pathname === href || pathname.startsWith(href + '/');
    return `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition ${
      active
        ? 'bg-teal-600/20 text-teal-200 font-semibold'
        : 'text-slate-300 hover:bg-white/5 hover:text-white'
    }`;
  };

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          aria-label="Cerrar menú"
          onClick={onMobileClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-800 bg-slate-950 text-slate-100 transition-all duration-200
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0
          ${isCollapsed ? 'lg:w-[72px]' : 'lg:w-64'} w-64`}
      >
        <div className="flex h-14 items-center justify-between gap-2 border-b border-slate-800 px-3">
          <div className={`flex items-center gap-2 overflow-hidden ${isCollapsed ? 'lg:justify-center lg:w-full' : ''}`}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-xs font-bold text-white">
              LF
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">LabFlow</p>
                <p className="truncate text-[10px] text-slate-400">Enterprise LIMS</p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onMobileClose}
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 lg:hidden"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggle}
            className="hidden rounded-md p-1 text-slate-400 hover:bg-white/10 lg:inline-flex"
            aria-label={isCollapsed ? 'Expandir' : 'Colapsar'}
          >
            {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-3">
          {nav.map((g) => (
            <div key={g.group}>
              {!isCollapsed && (
                <p className="mb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">{g.group}</p>
              )}
              <ul className="space-y-0.5">
                {g.items.map((it) => {
                  const Icon = it.icon;
                  return (
                    <li key={it.href + it.label}>
                      <Link href={it.href} className={linkCls(it.href)} onClick={onMobileClose} title={it.label}>
                        <Icon className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span className="truncate">{it.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {equipos.length > 0 && !isCollapsed && (
          <div className="border-t border-slate-800 px-3 py-3">
            <p className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <Activity className="h-3 w-3" /> Middleware LIS
            </p>
            <ul className="space-y-1">
              {equipos.slice(0, 5).map((eq) => (
                <li key={eq.id} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate text-slate-300">{eq.nombre}</span>
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${
                      /online|activo|ok/i.test(eq.estado_actual)
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-700 text-slate-400'
                    }`}
                  >
                    {eq.estado_actual || '—'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </>
  );
}
