-- ============================================================================
-- Econcierge Desk — 0003_rpc.sql
-- Transiciones de estado como RPC transaccionales (security definer), el job de
-- escalado T+N y la vista de KPIs. Las apps NO hacen UPDATE directo a orders.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- place_order: crea pedido + líneas de forma atómica (lo llama el HUÉSPED).
-- created_by = auth.uid() garantiza la atribución; los triggers validan
-- consistencia hotel/room/departamento y stock de cada ítem.
-- ----------------------------------------------------------------------------
create or replace function place_order(
  p_hotel_id      uuid,
  p_room_id       uuid,
  p_department_id uuid,
  p_kind          order_kind default 'service',
  p_note          text default null,
  p_items         jsonb default '[]'::jsonb
)
returns orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order orders;
  v_item  jsonb;
begin
  if auth.uid() is null then
    raise exception 'se requiere una sesión (anónima o de staff) para crear pedidos';
  end if;

  insert into orders (hotel_id, room_id, department_id, kind, note, created_by)
  values (p_hotel_id, p_room_id, p_department_id, p_kind, p_note, auth.uid())
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    insert into order_items (order_id, catalog_item_id, qty)
    values (
      v_order.id,
      (v_item->>'catalog_item_id')::uuid,
      coalesce((v_item->>'qty')::int, 1)
    );
  end loop;

  return v_order;
end;
$$;

-- ----------------------------------------------------------------------------
-- accept_order: el staff acepta una tarea pendiente o escalada.
-- ----------------------------------------------------------------------------
create or replace function accept_order(p_order_id uuid)
returns orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_order orders;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'pedido % no existe', p_order_id; end if;
  if not is_staff_of_hotel(v_order.hotel_id) then
    raise exception 'no autorizado: no perteneces a este hotel';
  end if;
  if not has_department_access(v_order.department_id) then
    raise exception 'no autorizado: sin acceso a este departamento';
  end if;
  if v_order.status not in ('pendiente','escalado') then
    raise exception 'el pedido no se puede aceptar en estado %', v_order.status;
  end if;

  update orders
     set status = 'aceptado', assigned_to = auth.uid(), accepted_at = now()
   where id = p_order_id
   returning * into v_order;
  return v_order;
end;
$$;

-- ----------------------------------------------------------------------------
-- complete_order: marca completado y descuenta stock de forma atómica.
-- ----------------------------------------------------------------------------
create or replace function complete_order(p_order_id uuid)
returns orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_order orders;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'pedido % no existe', p_order_id; end if;
  if not is_staff_of_hotel(v_order.hotel_id) then
    raise exception 'no autorizado: no perteneces a este hotel';
  end if;
  if v_order.assigned_to is distinct from auth.uid()
     and not exists (select 1 from staff_roles sr
                     where sr.profile_id = auth.uid() and sr.role in ('admin','supervisor')) then
    raise exception 'sólo quien aceptó la tarea (o un supervisor) puede completarla';
  end if;
  if v_order.status not in ('aceptado','escalado') then
    raise exception 'el pedido no se puede completar en estado %', v_order.status;
  end if;

  -- validar stock antes de descontar
  if exists (
    select 1 from order_items oi
    join catalog_items ci on ci.id = oi.catalog_item_id
    where oi.order_id = p_order_id and ci.tracks_stock and ci.stock < oi.qty
  ) then
    raise exception 'stock insuficiente para completar el pedido';
  end if;

  update catalog_items ci
     set stock = ci.stock - oi.qty
    from order_items oi
   where oi.order_id = p_order_id
     and oi.catalog_item_id = ci.id
     and ci.tracks_stock;

  update orders
     set status = 'completado', completed_at = now()
   where id = p_order_id
   returning * into v_order;
  return v_order;
end;
$$;

-- ----------------------------------------------------------------------------
-- cancel_order: supervisor/admin del hotel, o el huésped dueño si sigue pendiente.
-- ----------------------------------------------------------------------------
create or replace function cancel_order(p_order_id uuid)
returns orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_order orders;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'pedido % no existe', p_order_id; end if;

  if v_order.created_by = auth.uid() and v_order.status = 'pendiente' then
    null; -- el huésped puede cancelar su propio pedido aún pendiente
  elsif is_staff_of_hotel(v_order.hotel_id)
        and exists (select 1 from staff_roles sr
                    where sr.profile_id = auth.uid() and sr.role in ('admin','supervisor')) then
    null; -- supervisor/admin del hotel
  else
    raise exception 'no autorizado para cancelar este pedido';
  end if;

  if v_order.status in ('completado','cancelado') then
    raise exception 'el pedido ya está en estado final %', v_order.status;
  end if;

  update orders
     set status = 'cancelado', cancelled_at = now()
   where id = p_order_id
   returning * into v_order;
  return v_order;
end;
$$;

-- ----------------------------------------------------------------------------
-- escalate_pending_orders: lo ejecuta el JOB (service_role). Marca como
-- 'escalado' los pedidos pendientes vencidos. El cambio se propaga por Realtime
-- (orders está en la publicación) -> la vista de Supervisión dispara la alarma.
-- ----------------------------------------------------------------------------
create or replace function escalate_pending_orders()
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_count int;
begin
  with upd as (
    update orders
       set status = 'escalado', escalated_at = now()
     where status = 'pendiente' and accept_deadline < now()
    returning 1
  )
  select count(*) into v_count from upd;
  return v_count;
end;
$$;

-- ----------------------------------------------------------------------------
-- PERMISOS DE EJECUCIÓN
-- ----------------------------------------------------------------------------
grant execute on function place_order(uuid,uuid,uuid,order_kind,text,jsonb) to authenticated;
grant execute on function accept_order(uuid)   to authenticated;
grant execute on function complete_order(uuid) to authenticated;
grant execute on function cancel_order(uuid)   to authenticated;

-- El escalado sólo puede dispararlo el backend (service_role / cron).
revoke execute on function escalate_pending_orders() from public, anon, authenticated;
grant  execute on function escalate_pending_orders() to service_role;

-- ----------------------------------------------------------------------------
-- KPIs: vista por pedido con duraciones; respeta RLS (security_invoker).
-- ----------------------------------------------------------------------------
create or replace view v_order_metrics with (security_invoker = true) as
select
  o.id,
  o.hotel_id,
  o.department_id,
  o.status,
  o.created_at,
  o.was_escalated,
  o.seconds_to_accept,
  o.seconds_to_complete
from (
  select
    o.*,
    (o.escalated_at is not null) as was_escalated,
    extract(epoch from (o.accepted_at  - o.created_at))                     as seconds_to_accept,
    extract(epoch from (o.completed_at - coalesce(o.accepted_at, o.created_at))) as seconds_to_complete
  from orders o
) o;

grant select on v_order_metrics to authenticated;

-- ----------------------------------------------------------------------------
-- CRON (Supabase hosted): habilitar pg_cron y programar cada minuto.
-- Alternativa: Edge Function 'escalate-orders' o cron de Vercel llamando al RPC.
-- ----------------------------------------------------------------------------
-- create extension if not exists pg_cron;
-- select cron.schedule('escalate-orders', '* * * * *', $$ select escalate_pending_orders(); $$);
