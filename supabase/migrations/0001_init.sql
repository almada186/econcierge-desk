-- ============================================================================
-- Econcierge Desk — 0001_init.sql
-- Esquema base: extensiones, enums, tablas, índices y triggers de integridad.
-- Multi-tenant: todo cuelga de hotels(id) vía hotel_id.
-- ============================================================================

create extension if not exists "pgcrypto";   -- gen_random_uuid()

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------
create type order_status as enum ('pendiente', 'aceptado', 'completado', 'escalado', 'cancelado');
create type order_kind   as enum ('service', 'damage_report');
create type app_role     as enum ('admin', 'supervisor', 'staff');

-- ----------------------------------------------------------------------------
-- TENANT ROOT
-- ----------------------------------------------------------------------------
create table hotels (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  slug       text unique not null,
  timezone   text not null default 'UTC',
  -- minutos hasta escalar un pedido pendiente sin aceptar (T+3 por defecto)
  escalation_minutes int not null default 3 check (escalation_minutes > 0),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table rooms (
  id         uuid primary key default gen_random_uuid(),
  hotel_id   uuid not null references hotels(id) on delete cascade,
  label      text not null,                       -- "Hab. 214"
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  unique (hotel_id, label)
);

create table departments (
  id         uuid primary key default gen_random_uuid(),
  hotel_id   uuid not null references hotels(id) on delete cascade,
  name       text not null,                       -- Housekeeping | Service | Restaurant | Actividades
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  unique (hotel_id, name)
);

-- ----------------------------------------------------------------------------
-- STAFF / ADMIN (extiende auth.users)
-- Los huéspedes NO tienen profile: usan sesión anónima (auth.uid()) sin perfil.
-- ----------------------------------------------------------------------------
create table profiles (
  id                    uuid primary key references auth.users(id) on delete cascade,
  hotel_id              uuid not null references hotels(id) on delete cascade,
  full_name             text,
  default_department_id uuid references departments(id) on delete set null,
  active                boolean not null default true,
  created_at            timestamptz not null default now()
);
create index on profiles (hotel_id);

create table staff_roles (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null references profiles(id) on delete cascade,
  department_id uuid references departments(id) on delete cascade,  -- null = todos los deptos (admin)
  role          app_role not null default 'staff',
  created_at    timestamptz not null default now(),
  unique (profile_id, department_id, role)
);
create index on staff_roles (department_id);

-- ----------------------------------------------------------------------------
-- CATÁLOGO (estructurado, sin texto libre)
-- ----------------------------------------------------------------------------
create table catalog_categories (
  id            uuid primary key default gen_random_uuid(),
  hotel_id      uuid not null references hotels(id) on delete cascade,
  department_id uuid not null references departments(id) on delete restrict,
  name          text not null,
  sort_order    int not null default 0,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);
create index on catalog_categories (hotel_id, department_id);

create table catalog_items (
  id            uuid primary key default gen_random_uuid(),
  hotel_id      uuid not null references hotels(id) on delete cascade,
  category_id   uuid not null references catalog_categories(id) on delete cascade,
  department_id uuid not null references departments(id) on delete restrict, -- destino del ruteo
  name          text not null,
  description   text,
  image_url     text,
  tracks_stock  boolean not null default false,
  stock         int check (stock is null or stock >= 0),   -- null si no controla stock
  active        boolean not null default true,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now()
);
create index on catalog_items (hotel_id, category_id) where active;

-- ----------------------------------------------------------------------------
-- PEDIDOS
-- ----------------------------------------------------------------------------
create table orders (
  id              uuid primary key default gen_random_uuid(),
  hotel_id        uuid not null references hotels(id) on delete cascade,
  room_id         uuid not null references rooms(id) on delete restrict,
  department_id   uuid not null references departments(id) on delete restrict, -- destino del ruteo
  kind            order_kind not null default 'service',
  status          order_status not null default 'pendiente',
  created_by      uuid references auth.users(id) on delete set null,  -- huésped anónimo (auth.uid())
  assigned_to     uuid references profiles(id) on delete set null,    -- staff que aceptó
  note            text,                                               -- metadatos, NO texto libre del catálogo
  created_at      timestamptz not null default now(),
  accept_deadline timestamptz not null,    -- = created_at + hotel.escalation_minutes (set por trigger)
  accepted_at     timestamptz,
  completed_at    timestamptz,
  escalated_at    timestamptz,
  cancelled_at    timestamptz
);
create index on orders (hotel_id, department_id, status);
create index on orders (status, accept_deadline);   -- usado por el job de escalado
create index on orders (created_by);

create table order_items (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references orders(id) on delete cascade,
  catalog_item_id uuid not null references catalog_items(id) on delete restrict,
  qty             int not null default 1 check (qty > 0),
  unit_label      text     -- snapshot del nombre del ítem al momento del pedido
);
create index on order_items (order_id);

-- Auditoría de transiciones de estado → base de los KPIs
create table order_events (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references orders(id) on delete cascade,
  from_status order_status,
  to_status   order_status not null,
  actor_id    uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index on order_events (order_id);

create table damage_attachments (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references orders(id) on delete cascade,
  storage_path text not null,                 -- bucket 'damage-reports': hotel_id/order_id/<file>
  created_at   timestamptz not null default now()
);
create index on damage_attachments (order_id);

-- ----------------------------------------------------------------------------
-- TRIGGERS DE INTEGRIDAD Y AUDITORÍA
-- ----------------------------------------------------------------------------

-- 1) Al crear un pedido: fija el accept_deadline según el hotel y valida que
--    room y department pertenezcan al mismo hotel que el pedido.
create or replace function set_order_defaults()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_minutes int;
  v_room_hotel uuid;
  v_dept_hotel uuid;
begin
  select escalation_minutes into v_minutes from hotels where id = new.hotel_id;
  if v_minutes is null then
    raise exception 'hotel % no existe', new.hotel_id;
  end if;

  if new.accept_deadline is null then
    new.accept_deadline := coalesce(new.created_at, now()) + make_interval(mins => v_minutes);
  end if;

  select hotel_id into v_room_hotel from rooms where id = new.room_id;
  select hotel_id into v_dept_hotel from departments where id = new.department_id;
  if v_room_hotel is distinct from new.hotel_id then
    raise exception 'room % no pertenece al hotel %', new.room_id, new.hotel_id;
  end if;
  if v_dept_hotel is distinct from new.hotel_id then
    raise exception 'department % no pertenece al hotel %', new.department_id, new.hotel_id;
  end if;

  return new;
end;
$$;

create trigger trg_set_order_defaults
  before insert on orders
  for each row execute function set_order_defaults();

-- 2) Registrar cada cambio de status en order_events.
create or replace function log_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    insert into order_events (order_id, from_status, to_status, actor_id)
    values (new.id, null, new.status, new.created_by);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into order_events (order_id, from_status, to_status, actor_id)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end;
$$;

create trigger trg_log_order_status_insert
  after insert on orders
  for each row execute function log_order_status_change();

create trigger trg_log_order_status_update
  after update on orders
  for each row execute function log_order_status_change();

-- 3) Valida que un order_item referencie un ítem del mismo hotel y del depto del pedido.
create or replace function validate_order_item()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item_hotel uuid;
  v_item_dept  uuid;
  v_item_name  text;
  v_order_hotel uuid;
  v_order_dept  uuid;
begin
  select hotel_id, department_id, name into v_item_hotel, v_item_dept, v_item_name
    from catalog_items where id = new.catalog_item_id;
  select hotel_id, department_id into v_order_hotel, v_order_dept
    from orders where id = new.order_id;

  if v_item_hotel is distinct from v_order_hotel then
    raise exception 'el ítem % no pertenece al hotel del pedido', new.catalog_item_id;
  end if;
  if v_item_dept is distinct from v_order_dept then
    raise exception 'el ítem % pertenece a otro departamento que el pedido', new.catalog_item_id;
  end if;

  if new.unit_label is null then
    new.unit_label := v_item_name;
  end if;
  return new;
end;
$$;

create trigger trg_validate_order_item
  before insert on order_items
  for each row execute function validate_order_item();

-- ----------------------------------------------------------------------------
-- REALTIME: publicar cambios de orders y order_events.
-- REPLICA IDENTITY FULL es obligatorio: las políticas RLS de estas tablas
-- referencian columnas fuera de la PK (created_by, hotel_id). Sin la fila
-- completa en el WAL, Realtime no puede autorizar la entrega y descarta el evento.
-- ----------------------------------------------------------------------------
alter table orders        replica identity full;
alter table order_events  replica identity full;
alter publication supabase_realtime add table orders;
alter publication supabase_realtime add table order_events;
