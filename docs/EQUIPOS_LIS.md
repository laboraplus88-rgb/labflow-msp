# Módulo de Equipos e Interfaces LIS

## Archivos agregados

- `supabase/migrations/20261204_equipos_lis_extension.sql` — Migración SQL multi-tenant
- `src/app/equipos/page.tsx` — Página del módulo
- `src/app/equipos/components/EquiposLisView.tsx` — Componente principal

## Tablas

- `equipos`
- `hl7_mensajes`
- `mapeo_pruebas`
- `equipo_alertas`
- `reglas_autovalidacion`

Todas filtran por `laboratory_id`.

## Cómo aplicar la migración

1. Ve a Supabase → SQL Editor
2. Ejecuta el contenido de `supabase/migrations/20261204_equipos_lis_extension.sql`
3. Verifica que no haya errores

## Próximos pasos

- Conectar `EquiposLisView` a Supabase real (quitar mocks)
- Implementar Edge Function de Ping / Escaneo de red
- Completar pestañas (Consola, Mapeo, Reglas, Alertas, Detectados)
