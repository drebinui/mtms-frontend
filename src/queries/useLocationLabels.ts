import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '../hooks/useSession';
import type { Location, LocationList } from '../interfaces/api';
import { paginationDefaults } from '../constants/pagination';
import { privateResourceKey } from './queryKeys';
import { useLocations } from './catalogQueries';

/** Resolve available labels from a bounded page and authorized cached pages, never assume completeness. */
export function useLocationLabels(organizationId?: string | null) {
  const { user, manager } = useSession();
  const client = useQueryClient();
  const query = useLocations(
    organizationId === null
      ? null
      : {
          page: 1,
          pageSize: paginationDefaults.maxPageSize,
          ...(user?.role === 'super_admin' && organizationId ? { organizationId } : {}),
        },
  );
  const labels = new Map<string, Location>();
  if (user) {
    const cached = client.getQueriesData<LocationList>({
      queryKey: privateResourceKey(manager.getGeneration(), user, 'locations'),
    });
    for (const [, data] of cached)
      for (const record of data?.locations ?? []) {
        if (
          (user.role === 'super_admin' ||
            record.organizationId === null ||
            record.organizationId === user.organizationId) &&
          (!organizationId ||
            record.organizationId === null ||
            record.organizationId === organizationId)
        )
          labels.set(record.id, record);
      }
  }
  for (const record of query.data?.locations ?? []) labels.set(record.id, record);
  return labels;
}
