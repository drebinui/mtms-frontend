import { useSearchParams } from 'react-router';
import { useMemo } from 'react';
import type { z } from 'zod';
import type { CarrierFilters, LocationFilters } from '../interfaces/api';

export function useCatalogFilters<T extends LocationFilters | CarrierFilters>(
  schema: z.ZodType<T>,
  global: boolean,
) {
  const [search, setSearch] = useSearchParams();
  const parsed = useMemo(() => {
    const raw: Record<string, unknown> = {};
    for (const key of search.keys()) {
      if (key === 'organizationId' && !global) continue;
      const values = search.getAll(key);
      raw[key] = values.length === 1 ? values[0] : values;
    }
    return schema.safeParse(raw);
  }, [search, global, schema]);
  const params = parsed.success ? parsed.data : null;
  const setFilters = (values: T) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
      if (key === 'organizationId' && !global) continue;
      if (value !== undefined && value !== null && value !== '') next.set(key, String(value));
    }
    setSearch(next);
  };
  return { params, setFilters };
}
