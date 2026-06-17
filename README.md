# Econcierge Desk

[![CI](https://github.com/almada186/econcierge-desk/actions/workflows/ci.yml/badge.svg)](https://github.com/almada186/econcierge-desk/actions/workflows/ci.yml)

Middleware de ejecución operativa para hoteles. PWA en tiempo real que conecta al
huésped directamente con el operario, eliminando la intermediación de jefes de equipo.

- **Stack:** Next.js 14 (App Router, TS) · Tailwind · Supabase (Postgres + Realtime + Storage + Auth + RLS).
- **Superficies (una sola app, route groups):** `(guest)`, `(staff)`, `(admin)`.
- **Multi-tenant:** todo cuelga de `hotels(id)` y se aísla con RLS.

> Estado actual: **fundación de datos + esqueleto del proyecto**. Las páginas de cada
> superficie se construyen en las siguientes fases (ver el plan en `.claude/plans/`).

---

## Requisitos

- Node.js 20+ (probado con v24) y npm.
- [Supabase CLI](https://supabase.com/docs/guides/cli) y Docker Desktop (para entorno local).
  - Sin instalación global: usa `npx supabase ...` en cada comando.

## Puesta en marcha (local)

```bash
# 1) Instalar dependencias
npm install

# 2) Arrancar Supabase local (Postgres, Auth, Storage, Studio, Realtime)
npx supabase start

# 3) Aplicar migraciones + datos demo
npx supabase db reset

# 4) Generar los tipos TypeScript del esquema (reemplaza el placeholder)
npx supabase gen types typescript --local > src/types/database.types.ts

# 5) Variables de entorno
cp .env.example .env.local
npx supabase status        # copia API URL, anon key y service_role key a .env.local

# 6) Levantar la app + worker de escalado (un solo comando)
npm run dev:all            # http://localhost:3000  (Next + escalado T+N cada 60s)
```

Scripts en `package.json`: `dev`, `dev:all` (Next + worker de escalado), `build`,
`typecheck`, `gen:icons`, `seed:staff`, `worker:escalate`, `test:e2e`,
`supabase:start`, `db:reset`, `db:types`.

> **Seguridad del entorno:** `NEXT_PUBLIC_*` viajan al navegador (la anon key opera
> siempre bajo RLS). `SUPABASE_SERVICE_ROLE_KEY` es **solo servidor** y bypassa RLS:
> se usa exclusivamente en `lib/supabase/admin.ts` (`import "server-only"`), los Route
> Handlers de `/api/*` y los scripts de Node. Nunca con prefijo `NEXT_PUBLIC_`. Ver
> `.env.example` para el detalle del blindaje.

## Pruebas E2E automatizadas

```bash
npm run test:e2e           # huésped → staff (RLS + aceptar/completar) → escalado T+N
```

Un solo comando: el runner siembra el staff de demo si falta, crea un pedido como
huésped anónimo, valida el aislamiento por departamento, el descuento de stock y el
escalado (`escalate_pending_orders`), y emite un reporte con código de salida.
Requiere `npx supabase start` + `npm run db:reset` previos.

### CI (GitHub Actions)

El workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) corre la suite E2E
en la nube en cada `push`/`pull_request` a `main`/`master`: levanta el stack de
Supabase sobre Docker (Ubuntu), aplica migraciones + seed y ejecuta `npm run test:e2e`
(debe devolver exit 0). Cachea dependencias npm e imágenes Docker para acelerar.
Usa las claves **públicas** del Supabase local (no secretos de producción).

> **Supuesto de ruta:** el workflow asume que **`econcierge-desk/` es la raíz del
> repositorio** (ahí viven `package.json`, `supabase/` y `.github/`). Si versionas la
> carpeta padre como raíz, mueve `.github/` al padre y añade
> `defaults.run.working-directory: econcierge-desk` al job.

## Migraciones

| Archivo | Contenido |
|---------|-----------|
| `supabase/migrations/0001_init.sql` | Enums, tablas, índices y triggers (integridad + auditoría en `order_events`). |
| `supabase/migrations/0002_rls.sql`  | Helpers `security definer`, RLS multi-tenant y políticas de Storage. |
| `supabase/migrations/0003_rpc.sql`  | RPC de estados (`place_order`, `accept_order`, `complete_order`, `cancel_order`), `escalate_pending_orders` y vista `v_order_metrics`. |
| `supabase/seed.sql` | 1 hotel demo, 4 departamentos, 5 habitaciones y catálogo de ejemplo. |

## Modelo de actores y seguridad

- **Huésped**: sesión **anónima** (Auth anonymous) creada al abrir `/h/<hotelId>` por QR.
  Lee el catálogo público del hotel y crea pedidos vía `place_order(...)`.
- **Staff / Supervisor / Admin**: login email+password; tienen `profile` + `staff_roles`.
- Las transiciones de estado se hacen **sólo** por RPC (nunca `UPDATE` directo a `orders`).
- El escalado lo dispara el backend (`service_role`), nunca el cliente.

### Sembrar staff (tras `db reset`)

```bash
npm run seed:staff
```

Crea (vía admin API) 3 usuarios de demo en el hotel demo, contraseña `demo1234`:

| Email | Rol | Departamento |
|-------|-----|--------------|
| `housekeeping@demo.local` | staff | Housekeeping |
| `restaurant@demo.local`   | staff | Restaurant |
| `supervisor@demo.local`   | supervisor | todos |

El script ([scripts/seed-staff.mjs](scripts/seed-staff.mjs)) es idempotente y lee las
claves de `.env.local`. Login del staff en `/staff/login`.

## Escalado T+3 min

`orders.accept_deadline = created_at + hotels.escalation_minutes`. Un job marca como
`escalado` los pedidos pendientes vencidos. El cambio se propaga por **Realtime** (la
tabla `orders` está en la publicación) y la vista de Supervisión dispara la alarma
sonora/visual. Opciones para ejecutar el job cada minuto:

- **pg_cron** (recomendado en Supabase hosted): descomenta el bloque final de `0003_rpc.sql`.
- **Edge Function** `supabase/functions/escalate-orders` + Scheduled Function / cron de Vercel.

```bash
npx supabase functions deploy escalate-orders --no-verify-jwt
```

## Verificación (end-to-end)

1. `npx supabase db reset` aplica migraciones + seed sin errores.
2. **RLS**: con la anon key, un huésped del hotel A no puede leer pedidos del hotel B.
3. **Flujo en vivo**: abre Guest (móvil) y Staff (escritorio); crea un pedido → aparece
   en el inbox del departamento correcto en <1s; "Aceptar" y "Completar" lo reflejan en ambos.
4. **Escalado**: crea un pedido y no lo aceptes; al pasar `accept_deadline`, el job lo
   marca `escalado` y suena la alarma en Supervisión.
5. **Stock**: completar un ítem con `tracks_stock` descuenta `stock` atómicamente (no baja de 0).
6. **KPIs**: `select * from v_order_metrics;` devuelve tiempos de aceptación/resolución y escalados.

## Estado del MVP — core completo ✅

Las 5 fases del core están implementadas y verificadas (e2e + smoke):

| Fase | Módulo | Rutas |
|------|--------|-------|
| 1 | Fundación de datos (esquema, RLS, RPC, KPIs) | — |
| 2 | PWA Huésped | `/h/<hotel>` · `/catalog` · `/order/<id>` |
| 3 | PWA Staff (inbox Realtime + Web Audio) | `/staff/login` · `/staff/dashboard` |
| 4 | Reporte de daños (Storage `damage-evidences`) | `/h/<hotel>/damage-report` |
| 5 | Portal Admin (KPIs, catálogo/stock, staff) | `/admin/login` · `/admin/dashboard` · `/admin/catalog` · `/admin/staff` |

`/admin/*` está protegido por [middleware](src/middleware.ts) (rol `admin`), guard de
cliente y RLS. El alta de staff usa la ruta de servidor
[/api/admin/staff](src/app/api/admin/staff/route.ts) (service_role). Admin de demo
(tras `npm run seed:staff`): `admin@demo.local` / `demo1234`.

## Backlog (fuera del core MVP)

- Vista de Supervisión dedicada (alarma de escalado T+3 a nivel hotel).
- Gestión de categorías del catálogo desde el Admin (hoy solo ítems).
- Notificaciones push (FCM/Web Push) para alertas fuera de la pestaña.
- Tipos fuertes generados (`supabase gen types`) cuando se resuelva la regresión del CLI.
- Audio de alarma en `public/sounds/alarm.mp3` (hoy la alerta se sintetiza con Web Audio).

> **PWA lista:** iconos en `public/icons/` (`gen:icons`), `manifest.webmanifest` con
> `maskable`, Service Worker nativo (`public/sw.js`) con shell offline (`offline.html`).
