'use client';

import React, { useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AppLayout from '@/components/AppLayout';

/** Títulos del shell principal (un solo sistema, sin LabFlow Élite paralelo). */
const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': {
    title: 'Dashboard Operativo y Analítica',
    subtitle: 'Indicadores TAT, cumplimiento SLA, carga y alertas críticas',
  },
  '/agenda': {
    title: 'Agenda de citas',
    subtitle: 'Cupo diario, citas y reprogramación',
  },
  '/toma-muestras': {
    title: 'Toma de muestras',
    subtitle: 'Órdenes pendientes de recolección',
  },
  '/flujo': {
    title: 'Flujo analítico',
    subtitle: 'Cola por etapa y validación',
  },
  '/pacientes': {
    title: 'Historial Clínico y Consulta de Pacientes',
    subtitle: 'Trazabilidad longitudinal · Directorio clínico · Órdenes y resultados',
  },
  '/portal-medico': {
    title: 'Portal médico',
    subtitle: 'Solicitudes e informes del médico solicitante',
  },
};

function metaFor(pathname: string) {
  if (PAGE_META[pathname]) return PAGE_META[pathname];
  const key = Object.keys(PAGE_META).find((p) => pathname.startsWith(`${p}/`));
  return key ? PAGE_META[key] : { title: 'LabFlow', subtitle: 'Laboratorio clínico' };
}

export default function AppGroupLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const meta = useMemo(() => metaFor(pathname), [pathname]);
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      <AppLayout title={meta.title} subtitle={meta.subtitle}>
        {children}
      </AppLayout>
    </QueryClientProvider>
  );
}
