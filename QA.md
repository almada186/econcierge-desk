# Econcierge Desk — Guía de QA y Estabilización

Plan de control de calidad para el MVP antes del despliegue. No incluye código nuevo.

## 0. Prerrequisitos (entorno local)

```bash
npx supabase start          # Postgres, Auth, Storage, Realtime (Docker)
npx supabase db reset        # migraciones + seed
npm run seed:staff           # usuarios de demo (staff + admin)
npm run dev                  # http://localhost:3000
```

Datos del seed:
- **Hotel ID**: `11111111-1111-1111-1111-111111111111` (slug `demo-hotel`, escalado T+3 min).
- **Habitaciones**: Hab. 101 / 102 / 103 / 201 / 202.

Credenciales de demo (contraseña única **`demo1234`**):

| Email | Rol | Departamento | Para probar |
|-------|-----|--------------|-------------|
| `admin@demo.local` | admin | todos | Portal Admin |
| `supervisor@demo.local` | supervisor | todos | Inbox completo + cancelar |
| `housekeeping@demo.local` | staff | Housekeeping | Inbox de un departamento |
| `restaurant@demo.local` | staff | Restaurant | Aislamiento por departamento |

---

## 1. Walkthrough E2E (3 pestañas en paralelo)

Abre estas URLs en **tres ventanas** (idealmente: móvil/responsive para el huésped, escritorio para staff y admin):

| Rol | URL |
|-----|-----|
| Huésped | `http://localhost:3000/h/11111111-1111-1111-1111-111111111111` |
| Staff | `http://localhost:3000/staff/login` |
| Admin | `http://localhost:3000/admin/login` |

### Flujo 1 — Pedido en vivo (Huésped → Staff)
1. **Staff**: entra con `housekeeping@demo.local`. Pulsa **"🔔 activar alertas de sonido"** (la política de autoplay exige un gesto).
2. **Huésped**: elige **Hab. 101** → categoría **Amenities** → añade **"Almohada extra"** (×2) → **Enviar pedido**.
3. **Staff**: el pedido aparece en **<1 s** en *Pendientes*, suena el **doble-pitido** y parpadea el banner "Nuevo pedido".
4. **Staff**: **Aceptar tarea** → pasa a *En curso*. **Huésped**: su pantalla de seguimiento avanza a *Aceptado* en vivo.
5. **Staff**: **Finalizar tarea**. **Huésped**: ve *Completado*. El stock de "Almohada extra" baja en 2 (verificable en el Admin).

### Flujo 2 — Aislamiento por departamento
6. Cierra sesión del staff y entra con `restaurant@demo.local`. El pedido de Housekeeping **no** debe aparecer (solo ve Restaurant). Repite el pedido del huésped en **Room Service → Agua mineral** para verlo en esta cuenta.

### Flujo 3 — Escalado T+3 (automatizado en local)
7. **Huésped**: crea un pedido y **no** lo aceptes.
8. En local `pg_cron` está **desactivado**, pero el **worker de escalado** lo cubre: arranca con `npm run dev:all` (Next + worker juntos) o `npm run worker:escalate` aparte. Cada 60 s invoca `escalate_pending_orders()` y marca los vencidos.
   *(Para iterar rápido sin esperar 3 min: `ESCALATION_INTERVAL_MS=15000` y `update hotels set escalation_minutes = 1 where slug = 'demo-hotel';`. También vale el disparo manual `select escalate_pending_orders();` o `curl http://localhost:3000/api/cron/escalate`.)*
9. **Staff**: la tarjeta del pedido se resalta en **rojo "escalado"** y la pestaña *Pendientes* muestra el contador en rojo.

### Flujo 4 — Reporte de daños con foto
10. **Huésped**: en el catálogo, pulsa **"🛠️ ¿Algo está roto? Reportar un daño"** → toma/elige una foto → **Enviar reporte**. Observa la barra de progreso de subida.
11. **Staff** (`supervisor@demo.local`, que ve todos los departamentos): el reporte aparece en *Service* con etiqueta **"Reporte de daños 📷 1"**. Pulsa **"📷 Adjuntar evidencia"** para añadir otra foto.

### Flujo 5 — Portal Admin
12. **Admin**: entra con `admin@demo.local`.
    - **KPIs**: revisa Pendientes, Aceptación media (resalta cuello de botella si > 3 min), % escalados y volumen por departamento (se actualiza en vivo).
    - **Catálogo**: edita el **stock** de un ítem y verás el cambio reflejado en la PWA del huésped al recargar el catálogo. Desactiva un ítem → desaparece para el huésped. Cambia el **departamento** de un servicio.
    - **Staff**: da de alta un nuevo operario (email + contraseña ≥ 8 + rol + departamento). Aparece en la lista; podrás iniciar sesión con él en `/staff/login`.

### Flujo 6 — Gate de seguridad (negativo)
13. En una pestaña anónima, intenta abrir `http://localhost:3000/admin/dashboard` **sin** sesión → debe **redirigir a `/admin/login`**.
14. Inicia sesión como `housekeeping@demo.local` (staff, no admin) e intenta `/admin/dashboard` → también redirige (no es admin).

---

## 2. Checklist de auditoría visual y accesibilidad

### Objetivos táctiles (mobile-first)
- [ ] Botones de acción del staff (Aceptar/Finalizar) ≥ **64px** de alto. *(impl.: `min-h-[64px]`)*
- [ ] Botones primarios y selección de habitación ≥ **56px**. *(token `min-h-touch = 3.5rem`)*
- [ ] Steppers de cantidad (catálogo) ≥ **48px** (48×48). *(impl.: `h-12 w-12`)*
- [ ] Inputs de login/formularios admin ≥ **56px**.

### Contraste y legibilidad (entornos ruidosos)
- [ ] Texto principal `neutral-900` sobre blanco (alto contraste).
- [ ] Estados con color **y** texto (no solo color): Pendiente/Aceptado/Completado/Escalado/Cancelado.
- [ ] El estado *escalado* destaca con borde rojo + anillo, no solo por tono.
- [ ] Texto base ampliado (`1.0625rem`) para lectura en movimiento.

### Alertas y feedback
- [ ] La **alerta sonora** (Web Audio) suena al entrar un pedido nuevo, **tras** activarla con el toggle 🔔.
- [ ] Banner visual "Nuevo pedido" parpadea y la vista enfoca *Pendientes*.
- [ ] Indicador "En vivo / Conectando…" en el seguimiento del huésped.
- [ ] Aviso "Sin conexión — reintentando…" al perder red (simúlalo con DevTools → Offline).
- [ ] Skeletons de carga en habitaciones, catálogo, inbox y KPIs.

### Estados de resiliencia (alta latencia)
- [ ] Con DevTools en *Slow 3G*: los skeletons aparecen y los datos cargan con reintentos.
- [ ] Al recuperar la conexión, las vistas se reconcilian (React Query `refetchOnReconnect`).

### Gaps resueltos (antes pendientes)
- [x] **Zoom**: se eliminó `maximum-scale=1`. El zoom manual queda permitido (WCAG 1.4.4); el auto-zoom de iOS se evita con estrategia CSS elástica (`text-size-adjust` + inputs ≥16px) en `globals.css`.
- [x] **Iconos PWA**: generados en `public/icons/` (180/192/512) vía `npm run gen:icons`; el manifest declara `any` + `maskable`.
- [x] **Service Worker**: `public/sw.js` (nativo) registrado por `ServiceWorkerRegister` solo en producción; navegaciones network-first con fallback a `/offline.html`, estáticos stale-while-revalidate, Supabase siempre a red.
- [x] **Escalado autónomo en local**: `npm run worker:escalate` (o `dev:all`) invoca `escalate_pending_orders()` cada 60 s — alternativa a `pg_cron`. Respaldo HTTP: `GET/POST /api/cron/escalate`.
- [x] **Suite E2E**: `npm run test:e2e` simula el flujo completo (huésped→staff→escalado) y emite reporte con un solo comando.

### Gaps abiertos a revisar antes de producción
- [ ] Etiquetas `aria-*` presentes en controles clave; revisar lectores de pantalla en formularios del catálogo/admin.

---

## 3. Roadmap a producción

### A. Base de datos → Supabase Cloud
1. Crear proyecto en Supabase Cloud; `supabase link --project-ref <ref>`.
2. `supabase db push` (aplica `migrations/0001…0004`). Ejecutar el seed de catálogo y `seed:staff` adaptado (¡cambiar contraseñas!).
3. **Auth**: activar *anonymous sign-ins*; fijar `Site URL` y `Redirect URLs` al dominio de producción.
4. **Storage**: verificar el bucket privado `damage-evidences` (mime + límite). Considerar lifecycle para purgar huérfanos.
5. **Escalado**: habilitar `pg_cron` y descomentar el `cron.schedule(...)` de `0003_rpc.sql`, **o** desplegar la Edge Function `escalate-orders` con una *Scheduled Function* / cron de Vercel (cada minuto).

### B. App → Vercel
6. Conectar el repo; **Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (públicas).
   - `SUPABASE_SERVICE_ROLE_KEY` → **solo servidor** (no `NEXT_PUBLIC`). Ya se usa exclusivamente en `lib/supabase/admin.ts` y la API route.
7. Build de producción (`next build`) y verificar que el middleware de `/admin/*` corre en el edge.

### C. HTTPS / PWA en teléfonos reales
8. Vercel sirve **HTTPS** por defecto → habilita en móviles: `capture` de cámara, Web Audio, anonymous auth y (futuro) Service Worker.
9. Añadir iconos PWA y wirear un Service Worker (`next-pwa` o SW propio) para instalación + shell offline.
10. Generar los **QR** de cada habitación/hotel apuntando a `https://<dominio>/h/<hotelId>`.

### D. Endurecimiento previo a producción
11. **Seguridad**: rotar todas las claves; confirmar que `service_role` nunca llega al cliente; revisar políticas RLS con datos de 2 hoteles (test multi-tenant real).
12. **Dependencias**: planificar el salto de **Next 14.2.x → 15/16** (hay advisories de DoS pendientes) y resolver `gen types` para sustituir el placeholder `Database = any` por tipos generados.
13. **Operación**: logging/monitorización (Vercel Analytics, Supabase logs), rate-limiting de `/api/admin/staff`, política de contraseñas y confirmación de email para el staff.
14. **QA de regresión**: ✅ suite e2e automatizada en CI (`.github/workflows/ci.yml`) — corre en cada push/PR a `main`/`master` sobre Docker+Supabase y exige `test:e2e` en exit 0 antes del deploy.
