'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EliteShell } from '@/components/elite/EliteShell';
import { DashboardElite } from '@/components/elite/DashboardElite';

export default function DashboardPage() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      <EliteShell>
        <DashboardElite />
      </EliteShell>
    </QueryClientProvider>
  );
}
