'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type Exam = {
  id: string;
  code: string;
  name: string;
  category: string | null;
  price: number | null;
  active: boolean;
  tube?: string | null;
  tat_minutes?: number | null;
};

const CATEGORIES = ['Todas', 'Hematología', 'Bioquímica', 'Hormonas', 'Inmunología', 'Microbiología', 'Uroanálisis', 'Serología'];

export function AgendaCatalogModal({
  laboratoryId,
  onClose,
}: {
  laboratoryId: string | null;
  onClose: () => void;
}) {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('Todas');
  const [showCreate, setShowCreate] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // create form
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState('Bioquímica');
  const [tube, setTube] = useState('Tapa Amarilla (Gel SST)');
  const [prep, setPrep] = useState('Ayuno de 8 horas');
  const [tat, setTat] = useState('45');
  const [price, setPrice] = useState('20');
  const [enabled, setEnabled] = useState(true);

  const load = async () => {
    if (!laboratoryId) return;
    setLoading(true);
    const supabase = createClient();
    const { data } = await supabase
      .from('lab_exams')
      .select('id, code, name, category, price, active')
      .eq('laboratory_id', laboratoryId)
      .order('name');
    setExams(((data as Exam[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [laboratoryId]);

  const filtered = useMemo(() => {
    let list = exams;
    if (cat !== 'Todas') list = list.filter((e) => (e.category ?? '').toLowerCase().includes(cat.toLowerCase().slice(0, 4)));
    const term = q.trim().toLowerCase();
    if (term) list = list.filter((e) => e.name.toLowerCase().includes(term) || e.code.toLowerCase().includes(term));
    return list;
  }, [exams, cat, q]);

  const activeCount = exams.filter((e) => e.active).length;
  const inactiveCount = exams.length - activeCount;

  const toggleActive = async (ex: Exam) => {
    const supabase = createClient();
    await supabase.from('lab_exams').update({ active: !ex.active }).eq('id', ex.id);
    setExams((prev) => prev.map((x) => (x.id === ex.id ? { ...x, active: !x.active } : x)));
  };

  const onCreate = async () => {
    setMsg('');
    if (!laboratoryId) return;
    if (!name.trim() || !code.trim()) {
      setMsg('Nombre y código son obligatorios');
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const row: Record<string, unknown> = {
        laboratory_id: laboratoryId,
        name: name.trim(),
        code: code.trim().toUpperCase(),
        category,
        price: Number(price) || 0,
        active: enabled,
      };
      const { error } = await supabase.from('lab_exams').insert(row);
      if (error) throw error;
      setShowCreate(false);
      setName('');
      setCode('');
      await load();
      setMsg('Prueba agregada al catálogo');
    } catch (e) {
      setMsg((e as Error).message || 'No se pudo guardar');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              Catálogo General de Exámenes y Disponibilidad del Laboratorio
            </h2>
            <p className="text-xs text-slate-500">
              Implementa nuevas pruebas, configura disponibilidad en tiempo real
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              {showCreate ? 'Ver Lista de Pruebas' : 'Implementar Nueva Prueba'}
            </button>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Cerrar">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5">
          {showCreate ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-slate-900">+ Implementar Nuevo Examen en el Catálogo del Laboratorio</p>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                  <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
                  Habilitada de inmediato
                </label>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <input className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-1" placeholder="Nombre del Examen *" value={name} onChange={(e) => setName(e.target.value)} />
                <input className="rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="Código Interno *" value={code} onChange={(e) => setCode(e.target.value)} />
                <select className="rounded-lg border border-slate-200 px-3 py-2 text-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.filter((c) => c !== 'Todas').map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                <input className="rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="Tubo / Recipiente" value={tube} onChange={(e) => setTube(e.target.value)} />
                <input className="rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="Preparación / Ayuno" value={prep} onChange={(e) => setPrep(e.target.value)} />
                <input className="rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="TAT (min)" value={tat} onChange={(e) => setTat(e.target.value)} />
                <input className="rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="Tarifa ($)" value={price} onChange={(e) => setPrice(e.target.value)} />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold">Cancelar</button>
                <button type="button" disabled={busy} onClick={onCreate} className="rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
                  {busy ? 'Guardando…' : 'Guardar Prueba en Catálogo'}
                </button>
              </div>
              {msg && <p className="text-sm text-rose-600">{msg}</p>}
            </div>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">Total en Catálogo: {exams.length} pruebas</span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">Activos ({activeCount})</span>
                <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">No Disponibles ({inactiveCount})</span>
              </div>

              <div className="mb-3 flex flex-wrap items-center gap-2">
                <label className="flex min-w-[160px] flex-1 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2">
                  <Search className="h-4 w-4 text-slate-400" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar examen…" className="w-full text-sm outline-none" />
                </label>
                <div className="flex flex-wrap gap-1">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCat(c)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        cat === c ? 'bg-slate-900 text-white' : 'border border-slate-200 text-slate-600'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <p className="py-8 text-center text-sm text-slate-500">Cargando catálogo…</p>
              ) : (
                <ul className="space-y-2">
                  {filtered.map((ex) => (
                    <li key={ex.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-slate-500">
                          {ex.code} · {ex.category ?? 'General'}
                          {ex.price != null ? ` · $${Number(ex.price).toFixed(2)}` : ''}
                        </p>
                        <p className="font-semibold text-slate-900">{ex.name}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleActive(ex)}
                        className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                          ex.active
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border border-slate-200 bg-slate-50 text-slate-500'
                        }`}
                      >
                        {ex.active ? 'Se está haciendo' : 'No disponible'}
                      </button>
                    </li>
                  ))}
                  {filtered.length === 0 && (
                    <li className="py-8 text-center text-sm text-slate-400">Sin exámenes en este filtro.</li>
                  )}
                </ul>
              )}
              {msg && !showCreate && <p className="mt-2 text-sm text-emerald-600">{msg}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
