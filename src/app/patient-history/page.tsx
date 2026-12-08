import { redirect } from 'next/navigation';

/** Ruta legada: el historial clínico unificado vive en /pacientes */
export default function PatientHistoryRedirectPage() {
  redirect('/pacientes');
}
