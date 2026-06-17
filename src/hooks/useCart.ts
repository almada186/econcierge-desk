"use client";

import { useCallback, useMemo, useReducer } from "react";
import type { CartLine, CatalogItem, PlaceOrderItem } from "@/types/models";

// El carrito es de UN SOLO departamento (el esquema exige que todos los ítems
// de una orden compartan department_id). Al añadir un ítem de otro departamento,
// la UI debe confirmar y usar `replace`.

interface CartState {
  departmentId: string | null;
  lines: Record<string, CartLine>; // keyed by item.id
}

type Action =
  | { type: "add"; item: CatalogItem }
  | { type: "dec"; itemId: string }
  | { type: "remove"; itemId: string }
  | { type: "replace"; item: CatalogItem }
  | { type: "clear" };

function maxFor(item: CatalogItem): number {
  return item.tracks_stock && item.stock != null ? item.stock : Infinity;
}

function addOne(state: CartState, item: CatalogItem): CartState {
  const existing = state.lines[item.id];
  const nextQty = Math.min((existing?.qty ?? 0) + 1, maxFor(item));
  return {
    departmentId: item.department_id,
    lines: { ...state.lines, [item.id]: { item, qty: nextQty } },
  };
}

function reducer(state: CartState, action: Action): CartState {
  switch (action.type) {
    case "add":
      return addOne(state, action.item);
    case "replace":
      return addOne({ departmentId: null, lines: {} }, action.item);
    case "dec": {
      const line = state.lines[action.itemId];
      if (!line) return state;
      const qty = line.qty - 1;
      const lines = { ...state.lines };
      if (qty <= 0) delete lines[action.itemId];
      else lines[action.itemId] = { ...line, qty };
      const departmentId =
        Object.keys(lines).length === 0 ? null : state.departmentId;
      return { departmentId, lines };
    }
    case "remove": {
      const lines = { ...state.lines };
      delete lines[action.itemId];
      const departmentId =
        Object.keys(lines).length === 0 ? null : state.departmentId;
      return { departmentId, lines };
    }
    case "clear":
      return { departmentId: null, lines: {} };
    default:
      return state;
  }
}

export function useCart() {
  const [state, dispatch] = useReducer(reducer, {
    departmentId: null,
    lines: {},
  });

  const lines = useMemo(() => Object.values(state.lines), [state.lines]);
  const totalQty = useMemo(
    () => lines.reduce((sum, l) => sum + l.qty, 0),
    [lines],
  );

  const qtyOf = useCallback(
    (itemId: string) => state.lines[itemId]?.qty ?? 0,
    [state.lines],
  );

  // Devuelve true si añadir el ítem cambiaría de departamento (requiere confirmar).
  const wouldConflict = useCallback(
    (item: CatalogItem) =>
      state.departmentId !== null &&
      item.department_id !== state.departmentId,
    [state.departmentId],
  );

  const toPlaceOrderItems = useCallback(
    (): PlaceOrderItem[] =>
      lines.map((l) => ({ catalog_item_id: l.item.id, qty: l.qty })),
    [lines],
  );

  return {
    departmentId: state.departmentId,
    lines,
    totalQty,
    qtyOf,
    wouldConflict,
    add: (item: CatalogItem) => dispatch({ type: "add", item }),
    replace: (item: CatalogItem) => dispatch({ type: "replace", item }),
    dec: (itemId: string) => dispatch({ type: "dec", itemId }),
    remove: (itemId: string) => dispatch({ type: "remove", itemId }),
    clear: () => dispatch({ type: "clear" }),
    toPlaceOrderItems,
  };
}

export type UseCart = ReturnType<typeof useCart>;
