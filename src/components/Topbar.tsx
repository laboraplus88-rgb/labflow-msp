'use client';
import React, { useEffect, useState } from 'react';
import { Menu, Search, Bell, Clock3, LogOut, User, KeyRound } from 'lucide-react';
import { getProfile, getMyRole, signOut } from '@/lib/supabase/api';
import { CambiarMiClaveDialog } from '@/components/PasswordDialogs';

interface TopbarProps {
  title: string;
  subtitle: string;
  onMenu: () => void;
}

const ROLE_LABEL: Record<string, string> = {
  jefa: 'Jefa de laboratorio',
  tecnologo: 'Bioquimico / Tecnologo',
  toma: 'Toma de muestras',
  medico: 'Medico solicitante',
  superadmin: 'Admin global',
};

export default function Topbar({ title, subtitle, onMenu }: TopbarProps) {
  const [now, setNow] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [changePassOpen, setChangePassOpen] = useState(false);

  useEffect(() => {
    const fmt = () => {
      const d = new Date();
      setNow(
        `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
      );
    };
    fmt();
    const t = setInterval(fmt, 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    (async () => {
      const [profile, r] = await Promise.all([getProfile(), getMyRole()]);
      if (profile?.full_name) setFullName(profile.full_name);
      setRole(r ?? profile?.role ?? null);
    })();
  }, []);

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await signOut();
    } finally {
      window.location.assign('/sign-up-login-screen');
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="flex h-14 items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-4 md:px-6">
        <button
          type="button"
          onClick={onMenu}
          aria-label="Abrir menu"
          className="shrink-0 rounded-md p-2 text-slate-500 transition-colors hover:bg-slate-100 md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg md:text-xl">{title}</h1>
          <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 md:gap-3">
          <button
            type="button"
            onClick={() => setSearchOpen((o) => !o)}
            aria-label="Buscar"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 lg:hidden"
          >
            <Search className="h-5 w-5" />
          </button>

          <label className="relative hidden lg:block">
            <span className="sr-only">Buscar paciente, cedula o muestra</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Buscar paciente, cédula u orden…"
              className="w-56 rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 outline-none transition-shadow placeholder:text-slate-400 focus:ring-2 focus:ring-teal-500/30 xl:w-72"
            />
          </label>

          <div className="hidden items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-600 sm:flex">
            <Clock3 className="h-3.5 w-3.5" />
            <span className="tabular">{now}</span>
          </div>

          {(fullName || role) && (
            <div className="hidden max-w-[180px] items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 md:flex">
              <User className="h-3.5 w-3.5 shrink-0 text-teal-600" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-800">{fullName || 'Usuario'}</p>
                <p className="truncate text-[10px] text-slate-500">
                  {role ? ROLE_LABEL[role] ?? role : '—'}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            aria-label="Alertas"
            className="relative rounded-lg p-2 text-slate-500 transition-all hover:bg-slate-100 hover:text-slate-800"
          >
            <Bell className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setChangePassOpen(true)}
            aria-label="Cambiar mi contraseña"
            title="Cambiar mi contraseña"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
          >
            <KeyRound className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={busy}
            aria-label="Cerrar sesion"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-rose-600 disabled:opacity-50"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="border-t border-slate-200 px-3 py-2 lg:hidden">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              autoFocus
              placeholder="Paciente, cédula u orden…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-teal-500/30"
            />
          </label>
        </div>
      )}

      {changePassOpen && <CambiarMiClaveDialog onClose={() => setChangePassOpen(false)} />}
    </header>
  );
}
