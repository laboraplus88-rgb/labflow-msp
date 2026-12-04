import React from 'react';
import { redirect } from 'next/navigation';
import AppLayout from '@/components/AppLayout';
import DashboardOperativo from './components/DashboardOperativo';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function DashboardOperativoPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    const { data: me } = await supabase.from('profiles').select('role').eq('id', user.id).single();
    if (me?.role === 'superadmin') redirect('/admin-global');
    if (me?.role === 'medico') redirect('/doctor');
  }

  return (
    <AppLayout
      title="Dashboard Operativo"
      subtitle="Indicadores TAT, cumplimiento SLA, carga y estado de analizadores"
    >
      <DashboardOperativo />
    </AppLayout>
  );
}
