-- ============================================================================
-- Econcierge Desk — 0004_damage_evidences.sql
-- Módulo de Reporte de Daños con evidencia fotográfica.
--   * Deprecia el diseño inicial (damage_attachments + bucket 'damage-reports'),
--     que no tenía uso aún, y lo sustituye por damage_reports + 'damage-evidences'.
--   * Bucket PRIVADO restringido a imágenes (JPEG/PNG/WEBP).
-- ============================================================================

-- ---- Limpieza del diseño legado (idempotente) ------------------------------
-- Nota: Storage prohíbe el DELETE directo sobre storage.buckets (hay que usar la
-- API). El bucket 'damage-reports' queda inerte: le quitamos sus políticas, así
-- la RLS lo deja inaccesible. La tabla damage_attachments sí se elimina.
drop table if exists damage_attachments cascade;
drop policy if exists damage_upload on storage.objects;
drop policy if exists damage_read_staff on storage.objects;

-- ---- Tabla damage_reports --------------------------------------------------
create table damage_reports (
  id           uuid primary key default gen_random_uuid(),
  hotel_id     uuid not null references hotels(id) on delete cascade,
  order_id     uuid not null references orders(id) on delete cascade,
  storage_path text not null,             -- bucket 'damage-evidences': hotel_id/order_id/<file>
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index on damage_reports (order_id);
create index on damage_reports (hotel_id);

grant select, insert on damage_reports to authenticated;
grant all on damage_reports to service_role;

alter table damage_reports enable row level security;

-- Inserta el dueño de la orden (huésped) o el staff del hotel; created_by debe
-- ser el propio usuario y el hotel debe coincidir con el de la orden.
create policy damage_reports_insert on damage_reports
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and exists (
      select 1 from orders o
      where o.id = damage_reports.order_id
        and o.hotel_id = damage_reports.hotel_id
        and (o.created_by = auth.uid() or is_staff_of_hotel(o.hotel_id))
    )
  );

-- Lee el dueño de la orden o el staff del hotel.
create policy damage_reports_read on damage_reports
  for select to authenticated
  using (
    exists (
      select 1 from orders o
      where o.id = damage_reports.order_id
        and (o.created_by = auth.uid() or o.hotel_id = auth_hotel_id())
    )
  );

-- ---- Storage: bucket privado restringido a imágenes ------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'damage-evidences', 'damage-evidences', false,
  5242880,  -- 5 MiB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- INSERT: staff o huésped con sesión válida, en una carpeta cuyo primer
-- segmento sea un hotel activo (ruta: hotel_id/order_id/<file>).
-- Nota: se usa `in (subquery)` y NO `exists(... where ... name ...)` para evitar
-- que el `name` sin calificar capture la columna hotels.name dentro del subquery.
create policy damage_evidence_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'damage-evidences'
    and (storage.foldername(name))[1] in (
      select h.id::text from public.hotels h where h.active
    )
  );

-- SELECT: el autor de la subida (necesario para que remove() — select-then-delete —
-- pueda limpiar sus propios huérfanos) o el staff del hotel. Un huésped distinto
-- NO puede leer evidencia ajena: se mantiene el aislamiento.
create policy damage_evidence_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'damage-evidences'
    and (
      owner_id = auth.uid()::text
      or (storage.foldername(name))[1] = auth_hotel_id()::text
    )
  );

-- DELETE: el autor de la subida (limpieza de huérfanos si falla el insert) o el
-- staff del hotel. Nota: el uploader se guarda en owner_id (text); owner (uuid)
-- está obsoleto y suele venir null.
create policy damage_evidence_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'damage-evidences'
    and (
      owner_id = auth.uid()::text
      or (storage.foldername(name))[1] = auth_hotel_id()::text
    )
  );
