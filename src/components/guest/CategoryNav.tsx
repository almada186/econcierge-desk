"use client";

import type { CategoryWithItems } from "@/types/models";

interface CategoryNavProps {
  categories: CategoryWithItems[];
}

// Barra horizontal sticky con anclas a cada categoría (navegación rápida móvil).
export function CategoryNav({ categories }: CategoryNavProps) {
  if (categories.length <= 1) return null;

  return (
    <nav className="sticky top-0 z-30 -mx-4 border-b border-neutral-100 bg-white/95 px-4 py-2 backdrop-blur">
      <ul className="flex gap-2 overflow-x-auto pb-1">
        {categories.map((c) => (
          <li key={c.id} className="shrink-0">
            <a
              href={`#cat-${c.id}`}
              className="inline-flex items-center rounded-full bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-700 active:bg-neutral-200"
            >
              {c.name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
