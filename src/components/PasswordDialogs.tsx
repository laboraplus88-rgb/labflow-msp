'use client';

/**
 * PasswordDialogs.tsx
 * - ResetPasswordDialog: el Admin del laboratorio restablece la contraseña de un miembro de SU equipo
 *   (RPC public.reset_lab_user_password; el servidor valida rol y laboratorio).
 * - CambiarMiClaveDialog: cualquier usuario cambia su propia contraseña (supabase.auth.updateUser).
 * Autocontenido: solo React + Tailwind. Ajusta el import del cliente de Supabase.
 */

import React, { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

const inp = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-cyan-600';
const btnPrimary = 'rounded-xl bg-cyan-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-800 disabled:opacity-50';
const btnGhost = 'rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50';

function Modal({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-lg font-bold">{title}</h3>
            {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100" aria-label="Cerrar">✕</button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

function randomPassword(): string {
  const alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = new Uint32Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alpha[b % alpha.length]).join('');
}

export function ResetPasswordDialog({ user, onClose, onDone }: {
  user: { id: string; full_name: string; email: string };
  onClose: () => void;
  onDone?: () => void;
}) {
  const [mode, setMode] = useState<'auto' | 'manual'>('auto');
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const valid = mode === 'auto' || (pass.length >= 8 && pass.length <= 72);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const { data, error: err } = await createClient().rpc('reset_lab_user_password', {
      p_user_id: user.id,
      p_password: mode === 'manual' ? pass : null,
    });
    setBusy(false);
    if (err) { setError(err.message); return; }
    const r = data as { ok: boolean; generated_password: string | null };
    setResult(r.generated_password ?? pass);
    onDone?.();
  };

  const copy = async () => {
    if (!result) return;
    try { await navigator.clipboard.writeText(result); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* */ }
  };

  if (result) {
    return (
      <Modal title="Contraseña restablecida" subtitle={user.email} onClose={onClose}>
        <p className="text-sm text-slate-600">Entrega esta contraseña temporal a <b>{user.full_name}</b>. Se muestra <b>una sola vez</b>; pídele que la cambie al ingresar.</p>
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-3">
          <code className="flex-1 select-all break-all text-base font-bold tracking-wide">{result}</code>
          <button type="button" onClick={copy} className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold shadow-sm">{copied ? 'Copiada' : 'Copiar'}</button>
        </div>
        <div className="mt-5 flex justify-end"><button onClick={onClose} className={btnPrimary}>Listo</button></div>
      </Modal>
    );
  }

  return (
    <Modal title="Restablecer contraseña" subtitle={`${user.full_name} · ${user.email}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
          <button type="button" onClick={() => setMode('auto')} className={`rounded-lg py-1.5 ${mode === 'auto' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>Generar automática</button>
          <button type="button" onClick={() => { setMode('manual'); if (!pass) setPass(randomPassword()); }} className={`rounded-lg py-1.5 ${mode === 'manual' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>Escribir una</button>
        </div>

        {mode === 'manual' && (
          <label className="block text-sm">
            <span className="text-slate-600">Nueva contraseña (mínimo 8 caracteres)</span>
            <div className="flex gap-2">
              <input type={show ? 'text' : 'password'} value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" className={inp} />
              <button type="button" onClick={() => setShow((s) => !s)} className="mt-1 shrink-0 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600">{show ? 'Ocultar' : 'Ver'}</button>
            </div>
            <button type="button" onClick={() => { setPass(randomPassword()); setShow(true); }} className="mt-1 text-xs font-semibold text-cyan-700">Generar una aleatoria</button>
          </label>
        )}

        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">Las sesiones abiertas de esta persona se cerrarán y deberá ingresar con la nueva contraseña.</p>
        {error && <p className="text-sm font-medium text-rose-600">{error}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={btnGhost}>Cancelar</button>
          <button type="submit" disabled={busy || !valid} className={btnPrimary}>{busy ? 'Guardando…' : 'Restablecer'}</button>
        </div>
      </form>
    </Modal>
  );
}

export function CambiarMiClaveDialog({ onClose }: { onClose: () => void }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const valid = a.length >= 8 && a.length <= 72 && a === b;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const { error: err } = await createClient().auth.updateUser({ password: a });
    setBusy(false);
    if (err) setError(err.message); else setOk(true);
  };

  return (
    <Modal title="Cambiar mi contraseña" onClose={onClose}>
      {ok ? (
        <>
          <p className="text-sm text-emerald-700">Tu contraseña se cambió correctamente.</p>
          <div className="mt-5 flex justify-end"><button onClick={onClose} className={btnPrimary}>Listo</button></div>
        </>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm"><span className="text-slate-600">Nueva contraseña (mínimo 8 caracteres)</span>
            <input type="password" value={a} onChange={(e) => setA(e.target.value)} autoComplete="new-password" className={inp} autoFocus /></label>
          <label className="block text-sm"><span className="text-slate-600">Repite la contraseña</span>
            <input type="password" value={b} onChange={(e) => setB(e.target.value)} autoComplete="new-password" className={inp} /></label>
          {b.length > 0 && a !== b && <p className="text-xs text-rose-600">Las contraseñas no coinciden.</p>}
          {error && <p className="text-sm font-medium text-rose-600">{error}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className={btnGhost}>Cancelar</button>
            <button type="submit" disabled={busy || !valid} className={btnPrimary}>{busy ? 'Guardando…' : 'Cambiar contraseña'}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
