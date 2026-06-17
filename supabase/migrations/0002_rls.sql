-- ============================================================================
-- Econcierge Desk — 0002_rls.sql
-- Row Level Security (aislamiento multi-tenant) + Storage.
--
-- Modelo de actores:
--   * anon / authenticated SIN profile  -> HUÉSPED (sesión anónima vía QR).
--   * authenticated CON profile         -> STAFF / SUPERVISOR / ADMIN.
-- Los huéspedes leen el catálogo público del hotel e insertan sus pedidos;
-- las transiciones de estado se hacen SOLO vía RPC (0003), nunca por UPDATE directo.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- HELPERS (security definer para evitar recursión de RLS al leer profiles)
-- ----------------------------------------------------------------------------
create or replace function auth_hotel_id()
returns uuid language sql stable security definer set search_path = public, pg_temp as $$
  select hotel_id from profiles where id = auth.uid() and active;
$$;

create or replace function is_admin()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from staff_roles sr
    where sr.profile_id = auth.uid() and sr.role = 'admin'
  );
$$;

create or replace function is_staff_of_hotel(h uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from profiles where id = auth.uid() and hotel_id = h and active);
$$;

create or replace function has_department_access(d uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from staff_roles sr
    where sr.profile_id = auth.uid()
      and (sr.department_id = d or sr.department_id is null or sr.role in ('admin','supervisor'))
  );
$$;

-- ----------------------------------------------------------------------------
-- GRANTS (RLS gobierna el acceso real; estos grants habilitan el camino)
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on hotels, rooms, departments, catalog_categories, catalog_items to anon, authenticated;
grant select, insert on orders, order_items, damage_attachments to authenticated;
grant select on order_events to authenticated;
grant select, insert, update, delete
  on profiles, staff_roles, catalog_categories, catalog_items, rooms, departments, hotels
  to authenticated;

-- service_role: backend de confianza usado SOLO en servidor (secret key). Bypassa
-- RLS y, por convención de Supabase, tiene acceso completo. No se expone al cliente.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- ----------------------------------------------------------------------------
-- ENABLE RLS
-- ----------------------------------------------------------------------------
alter table hotels              enable row level security;
alter table rooms               enable row level security;
alter table departments         enable row level security;
alter table profiles            enable row level security;
alter table staff_roles         enable row level security;
alter table catalog_categories  enable row level security;
alter table catalog_items       enable row level security;
alter table orders              enable row level security;
alter table order_items         enable row level security;
alter table order_events        enable row level security;
alter table damage_attachments  enable row level security;

-- ----------------------------------------------------------------------------
-- HOTELS
-- ----------------------------------------------------------------------------
create policy hotels_public_read on hotels
  for select to anon, authenticated
  using (active);

create policy hotels_admin_write on hotels
  for update to authenticated
  using (id = auth_hotel_id() and is_admin())
  with check (id = auth_hotel_id() and is_admin());

-- ----------------------------------------------------------------------------
-- ROOMS / DEPARTMENTS  (lectura pública del menú; escritura sólo admin del hotel)
-- ----------------------------------------------------------------------------
create policy rooms_public_read on rooms
  for select to anon, authenticated
  using (active or hotel_id = auth_hotel_id());

create policy rooms_admin_write on rooms
  for all to authenticated
  using (hotel_id = auth_hotel_id() and is_admin())
  with check (hotel_id = auth_hotel_id() and is_admin());

create policy departments_public_read on departments
  for select to anon, authenticated
  using (active or hotel_id = auth_hotel_id());

create policy departments_admin_write on departments
  for all to authenticated
  using (hotel_id = auth_hotel_id() and is_admin())
  with check (hotel_id = auth_hotel_id() and is_admin());

-- ----------------------------------------------------------------------------
-- PROFILES / STAFF_ROLES
-- ----------------------------------------------------------------------------
create policy profiles_self_or_hotel_read on profiles
  for select to authenticated
  using (id = auth.uid() or hotel_id = auth_hotel_id());

create policy profiles_admin_write on profiles
  for all to authenticated
  using (hotel_id = auth_hotel_id() and is_admin())
  with check (hotel_id = auth_hotel_id() and is_admin());

create policy staff_roles_hotel_read on staff_roles
  for select to authenticated
  using (exists (
    select 1 from profiles p
    where p.id = staff_roles.profile_id and p.hotel_id = auth_hotel_id()
  ));

create policy staff_roles_admin_write on staff_roles
  for all to authenticated
  using (is_admin() and exists (
    select 1 from profiles p
    where p.id = staff_roles.profile_id and p.hotel_id = auth_hotel_id()
  ))
  with check (is_admin() and exists (
    select 1 from profiles p
    where p.id = staff_roles.profile_id and p.hotel_id = auth_hotel_id()
  ));

-- ----------------------------------------------------------------------------
-- CATÁLOGO  (lectura: huésped ve activos; staff ve todo de su hotel)
-- ----------------------------------------------------------------------------
create policy catalog_categories_read on catalog_categories
  for select to anon, authenticated
  using (active or hotel_id = auth_hotel_id());

create policy catalog_categories_admin_write on catalog_categories
  for all to authenticated
  using (hotel_id = auth_hotel_id() and is_admin())
  with check (hotel_id = auth_hotel_id() and is_admin());

create policy catalog_items_read on catalog_items
  for select to anon, authenticated
  using (active or hotel_id = auth_hotel_id());

create policy catalog_items_admin_write on catalog_items
  for all to authenticated
  using (hotel_id = auth_hotel_id() and is_admin())
  with check (hotel_id = auth_hotel_id() and is_admin());

-- ----------------------------------------------------------------------------
-- ORDERS  (insert: huésped dueño o staff del hotel; select: dueño o staff;
--          NO hay UPDATE directo -> se usan los RPC de 0003)
-- ----------------------------------------------------------------------------
create policy orders_insert on orders
  for insert to authenticated
  with check (
    (created_by = auth.uid()) or is_staff_of_hotel(hotel_id)
  );

create policy orders_read on orders
  for select to authenticated
  using (created_by = auth.uid() or hotel_id = auth_hotel_id());

-- ----------------------------------------------------------------------------
-- ORDER_ITEMS  (atadas a la visibilidad del pedido padre)
-- ----------------------------------------------------------------------------
create policy order_items_insert on order_items
  for insert to authenticated
  with check (exists (
    select 1 from orders o
    where o.id = order_items.order_id
      and (o.created_by = auth.uid() or is_staff_of_hotel(o.hotel_id))
  ));

create policy order_items_read on order_items
  for select to authenticated
  using (exists (
    select 1 from orders o
    where o.id = order_items.order_id
      and (o.created_by = auth.uid() or o.hotel_id = auth_hotel_id())
  ));

-- ----------------------------------------------------------------------------
-- ORDER_EVENTS  (sólo lectura; los inserts los hacen los triggers definer)
-- ----------------------------------------------------------------------------
create policy order_events_read on order_events
  for select to authenticated
  using (exists (
    select 1 from orders o
    where o.id = order_events.order_id
      and (o.created_by = auth.uid() or o.hotel_id = auth_hotel_id())
  ));

-- ----------------------------------------------------------------------------
-- DAMAGE_ATTACHMENTS
-- ----------------------------------------------------------------------------
create policy damage_attachments_insert on damage_attachments
  for insert to authenticated
  with check (exists (
    select 1 from orders o
    where o.id = damage_attachments.order_id
      and (o.created_by = auth.uid() or is_staff_of_hotel(o.hotel_id))
  ));

create policy damage_attachments_read on damage_attachments
  for select to authenticated
  using (exists (
    select 1 from orders o
    where o.id = damage_attachments.order_id
      and (o.created_by = auth.uid() or o.hotel_id = auth_hotel_id())
  ));

-- ----------------------------------------------------------------------------
-- STORAGE: bucket privado para fotos de daños (ruta: hotel_id/order_id/<file>)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('damage-reports', 'damage-reports', false)
on conflict (id) do nothing;

create policy damage_upload on storage.objects
  for insert to authenticated
  with check (bucket_id = 'damage-reports');

create policy damage_read_staff on storage.objects
  for select to authenticated
  using (
    bucket_id = 'damage-reports'
    and (storage.foldername(name))[1] = auth_hotel_id()::text
  );
