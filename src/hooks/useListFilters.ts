import { useSearchParams } from 'react-router';
import { useMemo } from 'react';
import type { z } from 'zod';
export function useListFilters<
  T extends { page?: number; pageSize?: number; organizationId?: string },
>(schema: z.ZodType<T>, global: boolean, prefix = '') {
  const [search, setSearch] = useSearchParams();
  const parsed = useMemo(() => {
    const raw: Record<string, unknown> = {};
    for (const key of search.keys()) {
      if (prefix && !key.startsWith(prefix + '.')) continue;
      const name = prefix ? key.slice(prefix.length + 1) : key;
      if (name === 'organizationId' && !global) continue;
      const values = search.getAll(key);
      raw[name] = values.length === 1 ? values[0] : values;
    }
    return schema.safeParse(raw);
  }, [search, global, schema, prefix]);
  const params = parsed.success ? parsed.data : null;
  const setFilters = (values: T) => {
    const next = new URLSearchParams(prefix ? search : undefined);
    if (prefix)
      for (const key of [...next.keys()]) if (key.startsWith(prefix + '.')) next.delete(key);
    for (const [key, value] of Object.entries(values)) {
      if (key === 'organizationId' && !global) continue;
      if (value !== undefined && value !== null && value !== '')
        next.set(prefix ? `${prefix}.${key}` : key, String(value));
    }
    setSearch(next);
  };
  return { params, setFilters };
}
