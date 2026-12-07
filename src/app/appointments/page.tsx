'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AppLayout from '@/components/AppLayout';
import { Agenda } from '@/components/elite/Agenda';

export default function AppointmentsPage() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      <AppLayout
        title="Agenda de Citas de Toma de Muestras"
        subtitle="Programación diaria, cupos, asistencia, reprogramación y estadísticas por edad"
      >
        <Agenda />
      </AppLayout>
    </QueryClientProvider>
  );
}
