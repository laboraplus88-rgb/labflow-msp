'use client';

import React, { useEffect, useState } from 'react';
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
  LogOut,
  ChevronsLeft,
  ChevronsRight,
  X,
  Building2,
  type LucideIcon,
} from 'lucide-react';
import { getMyRole, signOut } from '@/lib/supabase/api';
import { useMyLaboratory } from '@/lib/useMyLaboratory';
import { createClient } from '@/lib/supabase/client';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  roles?: string[];
  badge?: number | string;
};

type NavGroup = { group: string; items: NavItem[] };

const NAV: NavGroup[] = [
  {
    group: 'Clínica y operación',
    items: [
      { href: '/dashboard', label: 'Dashboard Operativo', icon: LayoutDashboard, roles: ['jefa', 'tecnologo', 'toma'] },
      { href: '/appointments', label: 'Agenda de Citas', icon: CalendarDays, roles: ['jefa', 'tecnologo', 'toma', 'medico'] },
      { href: '/exam-request-sample-collection', label: 'Toma de Muestras', icon: FlaskConical, roles: ['jefa', 'tecnologo', 'toma', 'medico'] },
      { href: '/test-processing-workflow', label: 'Flujo Analítico', icon: GitBranch, roles: ['jefa', 'tecnologo', 'toma'] },
    ],
  },
  {
    group: 'Pacientes y médicos',
    items: [
      { href: '/patient-history', label: 'Historial de Pacientes', icon: UserSearch, roles: ['jefa', 'tecnologo', 'toma', 'medico'] },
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
      { href: '/patient-history', label: 'Mis pacientes', icon: UserSearch },
      { href: '/appointments', label: 'Agenda', icon: CalendarDays },
    ],
  },
];

type EquipoMini = { id: string; nombre: string; estado_actual: string };

export default function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const isCollapsed = collapsed && !mobileOpen;
  const [role, setRole] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [equipos, setEquipos] = useState<EquipoMini[]>([]);
  const lab = useMyLaboratory();
  const isLabUser = role !== 'superadmin' && !!lab;
  const brandName = isLabUser ? lab!.name : 'LabFlow';
  const brandSub = isLabUser
    ? [lab!.code, lab!.city].filter(Boolean).join(' · ')
    : role === 'superadmin'
      ? 'Administración global'
      : 'Enterprise LIMS';

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await getMyRole();
        if (alive) setRole(r);
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (user && alive) {
          const { data: p } = await supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle();
          if (p?.full_name) setFullName(p.full_name);
        }
        if (alive) {
          const { data: eq } = await supabase
            .from('equipos')
            .select('id, nombre, estado_actual')
            .limit(4);
          if (eq) setEquipos(eq as EquipoMini[]);
        }
      } catch {
        if (alive) setRole(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      window.location.assign('/sign-up-login-screen');
    }
  };

  const source = role === 'medico' ? DOCTOR_NAV : NAV;
  const visibleNav = source
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => {
        if (role === 'superadmin') return item.href === '/admin-global' || item.roles?.includes('superadmin');
        if (!item.roles) return true;
        return role !== null && item.roles.includes(role);
      }),
    }))
    .filter((g) => g.items.length > 0);

  const initials = (fullName || brandName)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

  const statusColor = (s: string) => {
    const u = (s || '').toUpperCase();
    if (u === 'ONLINE' || u === 'TRANSMITIENDO') return 'text-emerald-400';
    if (u === 'INACTIVO' || u === 'CALIBRACIÓN' || u === 'CALIBRACION') return 'text-amber-400';
    return 'text-rose-400';
  };

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={onMobileClose}
          aria-label="Cerrar menu"
        />
      )}
      <aside
        className={`z-50 flex h-screen shrink-0 flex-col border-r border-slate-800 bg-slate-950 text-slate-100 transition-all duration-200
          fixed inset-y-0 left-0 md:sticky md:top-0 md:self-start
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
          ${isCollapsed ? 'w-[72px]' : 'w-64'}`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-800 px-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal-500 text-white shadow-lg shadow-teal-900/40">
            <FlaskConical className="h-4.5 w-4.5" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold tracking-tight">
                Lab<span className="text-teal-400">Flow</span>{' '}
                <span className="rounded bg-teal-500/15 px-1 py-0.5 text-[9px] font-bold uppercase text-teal-300">
                  Élite
                </span>
              </p>
              <p className="truncate text-[10px] text-slate-500">{brandSub || 'Enterprise LIMS'}</p>
            </div>
          )}
          <button
            type="button"
            onClick={onMobileClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 md:hidden"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          {visibleNav.map((g) => (
            <div key={g.group}>
              {!isCollapsed && (
                <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {g.group}
                </p>
              )}
              <ul className="space-y-0.5">
                {g.items.map((item) => {
                  const active =
                    pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onMobileClose}
                        title={isCollapsed ? item.label : undefined}
                        className={`flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-sm font-medium transition-colors ${
                          active
                            ? 'bg-teal-500 text-white shadow-md shadow-teal-900/30'
                            : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                        } ${isCollapsed ? 'justify-center' : ''}`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Middleware LIS mini */}
        {!isCollapsed && equipos.length > 0 && (
          <div className="border-t border-slate-800 px-3 py-3">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Middleware LIS
            </p>
            <ul className="space-y-1.5">
              {equipos.slice(0, 3).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate text-slate-400">{e.nombre}</span>
                  <span className={`shrink-0 font-semibold ${statusColor(e.estado_actual)}`}>
                    {e.estado_actual === 'TRANSMITIENDO' ? 'Sync' : e.estado_actual}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* User + collapse + logout */}
        <div className="border-t border-slate-800 p-3 space-y-2">
          {!isCollapsed && (fullName || brandName) && (
            <div className="flex items-center gap-2.5 rounded-xl bg-slate-900/80 px-2.5 py-2">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                {initials || 'LF'}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-100">{fullName || brandName}</p>
                <p className="truncate text-[10px] text-slate-500">
                  {role === 'jefa'
                    ? 'Jefa de laboratorio'
                    : role === 'tecnologo'
                      ? 'Bioanalista'
                      : role === 'toma'
                        ? 'Toma de muestras'
                        : role === 'medico'
                          ? 'Médico solicitante'
                          : role === 'superadmin'
                            ? 'Admin global'
                            : 'Usuario'}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onToggle}
            className="hidden w-full items-center justify-center gap-2 rounded-xl px-2 py-2 text-slate-500 hover:bg-slate-900 hover:text-slate-200 md:flex"
          >
            {isCollapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            {!isCollapsed && <span className="text-xs font-medium">Colapsar</span>}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-sm text-slate-400 hover:bg-slate-900 hover:text-rose-400 disabled:opacity-60 ${
              isCollapsed ? 'justify-center' : ''
            }`}
          >
            <LogOut className="h-4 w-4" />
            {!isCollapsed && <span>{signingOut ? 'Saliendo…' : 'Salir'}</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
