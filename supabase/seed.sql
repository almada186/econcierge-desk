-- ============================================================================
-- Econcierge Desk — seed.sql  (datos demo para `supabase db reset`)
-- 1 hotel, 4 departamentos, 5 habitaciones y un catálogo de ejemplo.
-- UUIDs fijos para poder referenciarlos en desarrollo.
-- ============================================================================

-- Hotel demo (T+3 min de escalado)
insert into hotels (id, name, slug, timezone, escalation_minutes) values
  ('11111111-1111-1111-1111-111111111111', 'Hotel Demo Econcierge', 'demo-hotel', 'Europe/Madrid', 3)
on conflict (id) do nothing;

-- Departamentos
insert into departments (id, hotel_id, name) values
  ('a1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Housekeeping'),
  ('a2222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Service'),
  ('a3333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'Restaurant'),
  ('a4444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', 'Actividades')
on conflict (id) do nothing;

-- Habitaciones
insert into rooms (hotel_id, label) values
  ('11111111-1111-1111-1111-111111111111', 'Hab. 101'),
  ('11111111-1111-1111-1111-111111111111', 'Hab. 102'),
  ('11111111-1111-1111-1111-111111111111', 'Hab. 103'),
  ('11111111-1111-1111-1111-111111111111', 'Hab. 201'),
  ('11111111-1111-1111-1111-111111111111', 'Hab. 202')
on conflict (hotel_id, label) do nothing;

-- Categorías del catálogo (cada una ligada a un departamento)
insert into catalog_categories (id, hotel_id, department_id, name, sort_order) values
  ('b1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 'Limpieza',     1),
  ('b2222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 'Amenities',    2),
  ('b3333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'a2222222-2222-2222-2222-222222222222', 'Asistencia',   3),
  ('b4444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', 'a3333333-3333-3333-3333-333333333333', 'Room Service', 4),
  ('b5555555-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111', 'a4444444-4444-4444-4444-444444444444', 'Excursiones',  5)
on conflict (id) do nothing;

-- Ítems del catálogo (department_id consistente con su categoría)
insert into catalog_items (hotel_id, category_id, department_id, name, description, tracks_stock, stock, sort_order) values
  -- Housekeeping / Limpieza
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 'Limpieza de habitación',  'Servicio de limpieza completa', false, null, 1),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 'Cambio de toallas',       'Toallas limpias',               false, null, 2),
  -- Housekeeping / Amenities (con stock)
  ('11111111-1111-1111-1111-111111111111', 'b2222222-2222-2222-2222-222222222222', 'a1111111-1111-1111-1111-111111111111', 'Almohada extra',          null, true, 20, 1),
  ('11111111-1111-1111-1111-111111111111', 'b2222222-2222-2222-2222-222222222222', 'a1111111-1111-1111-1111-111111111111', 'Kit de aseo',             null, true, 50, 2),
  -- Service / Asistencia
  ('11111111-1111-1111-1111-111111111111', 'b3333333-3333-3333-3333-333333333333', 'a2222222-2222-2222-2222-222222222222', 'Asistencia técnica',      'TV, A/C, wifi…',                false, null, 1),
  -- Restaurant / Room Service (con stock)
  ('11111111-1111-1111-1111-111111111111', 'b4444444-4444-4444-4444-444444444444', 'a3333333-3333-3333-3333-333333333333', 'Agua mineral',            null, true, 100, 1),
  ('11111111-1111-1111-1111-111111111111', 'b4444444-4444-4444-4444-444444444444', 'a3333333-3333-3333-3333-333333333333', 'Sándwich club',           null, true, 30,  2),
  -- Actividades / Excursiones
  ('11111111-1111-1111-1111-111111111111', 'b5555555-5555-5555-5555-555555555555', 'a4444444-4444-4444-4444-444444444444', 'Reserva de excursión',    'Consultar disponibilidad',      false, null, 1)
on conflict do nothing;

-- NOTA: el staff/admin se crea en Auth (email+password) y luego se inserta su
-- profile + staff_roles apuntando a este hotel. Ver README, sección "Sembrar staff".
