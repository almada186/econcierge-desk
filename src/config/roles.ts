// Constantes compartidas entre superficies. Espejan los enums de Postgres.

export const DEPARTMENTS = [
  "Housekeeping",
  "Service",
  "Restaurant",
  "Actividades",
] as const;
export type DepartmentName = (typeof DEPARTMENTS)[number];

export const APP_ROLES = ["admin", "supervisor", "staff"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const ORDER_STATUS = [
  "pendiente",
  "aceptado",
  "completado",
  "escalado",
  "cancelado",
] as const;
export type OrderStatus = (typeof ORDER_STATUS)[number];

export const ORDER_KIND = ["service", "damage_report"] as const;
export type OrderKind = (typeof ORDER_KIND)[number];

// Etiquetas y colores para la UI (alineados con tailwind.config status.*).
export const STATUS_LABEL: Record<OrderStatus, string> = {
  pendiente: "Pendiente",
  aceptado: "Aceptado",
  completado: "Completado",
  escalado: "Escalado",
  cancelado: "Cancelado",
};
