# LabFlow Élite Dashboard integrado

## Qué se integró
- Shell multi-tenant con menú filtrado por rol (`EliteShell`)
- Dashboard Operativo conectado a Supabase (`DashboardElite` + queries)
- Rutas alineadas a labflow-msp existentes
- Login: `/sign-up-login-screen`
- Dependencia: `@tanstack/react-query`

## Rutas del menú
| Menú | Ruta real |
|------|-----------|
| Dashboard Operativo | `/dashboard` |
| Historial | `/patient-history` |
| Portal Médico | `/doctor` |
| Agenda | `/appointments` |
| Toma de Muestras | `/exam-request-sample-collection` |
| Flujo Analítico | `/test-processing-workflow` |
| Equipos LIS | `/equipos` |
| Admin Lab | `/admin-lab` |
| Admin Global | `/admin-global` |

## Pendiente
- Conectar el resto de pantallas al shell Élite
- Dashboard propio más rico para Admin Global
- Quitar mocks residuales en EquiposLisView
