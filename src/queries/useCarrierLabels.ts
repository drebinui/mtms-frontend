import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '../hooks/useSession';
import type { Carrier, CarrierList } from '../interfaces/api';
import { paginationDefaults } from '../constants/pagination';
import { privateResourceKey } from './queryKeys';
import { useCarriers } from './catalogQueries';
export function useCarrierLabels(organizationId: string) {
  const { user, manager } = useSession();
  const client = useQueryClient();
  const query = useCarriers({
    page: 1,
    pageSize: paginationDefaults.maxPageSize,
    ...(user?.role === 'super_admin' ? { organizationId } : {}),
  });
  const labels = new Map<string, Carrier>();
  if (user)
    for (const [, data] of client.getQueriesData<CarrierList>({
      queryKey: privateResourceKey(manager.getGeneration(), user, 'carriers'),
    }))
      for (const record of data?.carriers ?? []) {
        if (record.organizationId === null || record.organizationId === organizationId)
          labels.set(record.id, record);
      }
  for (const record of query.data?.carriers ?? []) labels.set(record.id, record);
  return labels;
}
