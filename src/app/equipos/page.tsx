import React from 'react';
import AppLayout from '@/components/AppLayout';
import EquiposLisView from './components/EquiposLisView';

export default function EquiposPage() {
  return (
    <AppLayout
      title="Equipos e Interfaces LIS"
      subtitle="Monitoreo, configuración y comunicación HL7/ASTM"
    >
      <EquiposLisView />
    </AppLayout>
  );
}
