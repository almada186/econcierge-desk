// Interfaces TypeScript manuales basadas en el esquema de Postgres.
// Se usan mientras `database.types.ts` sea un placeholder (regresión del CLI).
// Mantener sincronizadas con supabase/migrations/0001_init.sql.

export type AppRole = "admin" | "supervisor" | "staff";

export type OrderStatus =
  | "pendiente"
  | "aceptado"
  | "completado"
  | "escalado"
  | "cancelado";

export type OrderKind = "service" | "damage_report";

export interface Hotel {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  escalation_minutes: number;
  active: boolean;
  created_at: string;
}

export interface Room {
  id: string;
  hotel_id: string;
  label: string;
  active: boolean;
}

export interface Department {
  id: string;
  hotel_id: string;
  name: string;
  active: boolean;
}

export interface CatalogCategory {
  id: string;
  hotel_id: string;
  department_id: string;
  name: string;
  sort_order: number;
  active: boolean;
}

export interface CatalogItem {
  id: string;
  hotel_id: string;
  category_id: string;
  department_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  tracks_stock: boolean;
  stock: number | null;
  active: boolean;
  sort_order: number;
}

export interface Order {
  id: string;
  hotel_id: string;
  room_id: string;
  department_id: string;
  kind: OrderKind;
  status: OrderStatus;
  created_by: string | null;
  assigned_to: string | null;
  note: string | null;
  created_at: string;
  accept_deadline: string;
  accepted_at: string | null;
  completed_at: string | null;
  escalated_at: string | null;
  cancelled_at: string | null;
}

// Argumentos del RPC place_order(...).
export interface PlaceOrderItem {
  catalog_item_id: string;
  qty: number;
}

// Estructura derivada para la UI del catálogo: categoría con sus ítems.
export interface CategoryWithItems extends CatalogCategory {
  items: CatalogItem[];
}

// Línea del carrito (estado local del huésped).
export interface CartLine {
  item: CatalogItem;
  qty: number;
}

// ---- STAFF ----------------------------------------------------------------

export interface StaffProfile {
  id: string;
  hotel_id: string;
  full_name: string | null;
  default_department_id: string | null;
  active: boolean;
}

export interface StaffRole {
  id: string;
  profile_id: string;
  department_id: string | null; // null = todos los departamentos (admin)
  role: AppRole;
}

// Ítem de un pedido tal y como lo ve el staff (con el nombre del ítem embebido).
export interface StaffOrderItemView {
  qty: number;
  unit_label: string | null;
  catalog_item: { name: string } | null;
}

// Pedido enriquecido para el inbox del staff (habitación + líneas embebidas
// + recuento de evidencias de daño).
export interface StaffOrder extends Order {
  room: { label: string } | null;
  items: StaffOrderItemView[];
  evidence: { count: number }[]; // PostgREST: damage_reports(count)
}

// ---- REPORTE DE DAÑOS -----------------------------------------------------

export interface DamageReport {
  id: string;
  hotel_id: string;
  order_id: string;
  storage_path: string;
  created_by: string | null;
  created_at: string;
}

// Respuesta mínima de la API de Storage al subir.
export interface StorageUploadResult {
  path: string;
}

// ---- ADMIN / KPIs ---------------------------------------------------------

// Fila de la vista v_order_metrics (definida en 0003_rpc.sql).
export interface OrderMetricRow {
  id: string;
  hotel_id: string;
  department_id: string;
  status: OrderStatus;
  created_at: string;
  was_escalated: boolean;
  seconds_to_accept: number | null;
  seconds_to_complete: number | null;
}

