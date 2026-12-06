'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2, Calendar, ChevronLeft, ChevronRight, Cpu, FlaskConical, GitBranch, KeyRound,
  LayoutDashboard, LogOut, Menu, Search, Stethoscope, Users, X, type LucideIcon,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useEliteProfile } from '@/lib/elite/queries';
import type { AppRole } from '@/lib/elite/types';
import { CambiarMiClaveDialog } from '@/components/PasswordDialogs';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: AppRole[];
}

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard Operativo', icon: LayoutDashboard, roles: ['jefa', 'tecnologo', 'toma', 'medico'] },
  { href: '/pacientes', label: 'Historial de Pacientes', icon: Users, roles: ['jefa', 'tecnologo', 'toma', 'medico'] },
  { href: '/portal-medico', label: 'Portal Médico Solicitante', icon: Stethoscope, roles: ['medico'] },
  { href: '/agenda', label: 'Agenda de Citas', icon: Calendar, roles: ['jefa', 'toma'] },
  { href: '/toma-muestras', label: 'Toma de Muestras', icon: FlaskConical, roles: ['jefa', 'toma', 'tecnologo'] },
  { href: '/flujo', label: 'Flujo Analítico', icon: GitBranch, roles: ['jefa', 'tecnologo'] },
  { href: '/equipos', label: 'Equipos e Interfaces LIS', icon: Cpu, roles: ['jefa', 'tecnologo'] },
  { href: '/admin-lab', label: 'Admin Laboratorio', icon: KeyRound, roles: ['jefa'] },
  { href: '/admin-global', label: 'Laboratorios', icon: Building2, roles: ['superadmin'] },
];

const ROLE_LABEL: Record<AppRole, string> = {
  superadmin: 'Admin Global',
  jefa: 'Jefa de Laboratorio',
  tecnologo: 'Tecnólogo / Laboratorista',
  toma: 'Toma de Muestras',
  medico: 'Médico Solicitante',
};

export function EliteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: profile, isLoading } = useEliteProfile();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [q, setQ] = useState('');
  const [changePassOpen, setChangePassOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!isLoading && !profile) router.replace('/sign-up-login-screen');
  }, [isLoading, profile, router]);

  if (isLoading || !profile) {
    return <div className="min-h-screen grid place-items-center bg-slate-50 text-sm text-slate-500">Cargando…</div>;
  }

  const items = NAV.filter((n) => n.roles.includes(profile.role));

  const signOut = async () => {
    await createClient().auth.signOut();
    router.replace('/sign-up-login-screen');
  };

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim()) router.push(`/pacientes?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      {open && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden print:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={`print:hidden fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-teal-600 text-white">
              <FlaskConical className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-base font-bold leading-tight">
                  Lab<span className="text-teal-600">Flow</span>{' '}
                  <span className="rounded bg-teal-50 px-1 text-[10px] font-semibold text-teal-700">ÉLITE</span>
                </p>
                <p className="truncate text-[11px] text-slate-500">{profile.laboratory_name ?? 'Administración global'}</p>
              </div>
            )}
          </div>
          <button className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(false)} aria-label="Cerrar menú">
            <X className="h-5 w-5" />
          </button>
          <button
            className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:block"
            onClick={() => setCollapsed((c) => !c)}
            aria-label="Colapsar menú"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {items.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                title={label}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                } ${collapsed ? 'lg:justify-center' : ''}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className={collapsed ? 'lg:hidden' : ''}>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 space-y-1">
          <button
            onClick={() => setChangePassOpen(true)}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 ${collapsed ? 'lg:justify-center' : ''}`}
          >
            <KeyRound className="h-4 w-4 shrink-0" />
            <span className={collapsed ? 'lg:hidden' : ''}>Cambiar mi contraseña</span>
          </button>
          <button
            onClick={signOut}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 ${collapsed ? 'lg:justify-center' : ''}`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className={collapsed ? 'lg:hidden' : ''}>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="print:hidden sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
          <button className="rounded-xl border border-slate-200 p-2 text-slate-600 lg:hidden" onClick={() => setOpen(true)} aria-label="Abrir menú">
            <Menu className="h-5 w-5" />
          </button>

          <form onSubmit={submitSearch} className="order-3 w-full sm:order-none sm:max-w-sm sm:flex-1">
            <label className="flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar paciente, cédula u orden…"
                className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
              />
            </label>
          </form>

          <div className="ml-auto flex min-w-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
            <span className="truncate font-medium">{profile.full_name}</span>
            <span className="hidden text-slate-400 sm:inline">· {ROLE_LABEL[profile.role]}</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>

      {changePassOpen && <CambiarMiClaveDialog onClose={() => setChangePassOpen(false)} />}
    </div>
  );
}
