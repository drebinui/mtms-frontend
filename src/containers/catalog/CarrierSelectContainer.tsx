import { useState } from 'react';
import { useSession } from '../../hooks/useSession';
import { useCarriers } from '../../queries/catalogQueries';
import { paginationDefaults } from '../../constants/pagination';
import type { Carrier, TransportMode } from '../../interfaces/api';
import {
  ReferenceSelect,
  type ReferenceSelectProps,
} from '../../components/catalog/ReferenceSelect';
import { normalizeApiError } from '../../services/apiErrors';

interface Props extends ReferenceSelectProps {
  transportMode?: TransportMode;
  selected?: Carrier;
}
export function CarrierSelectContainer({
  transportMode,
  selected,
  organizationId,
  onChange,
  ...props
}: Props) {
  const { user } = useSession();
  const global = user?.role === 'super_admin';
  const needsOrganization = global && !organizationId;
  const scope = global ? organizationId : user?.organizationId;
  const signature = `${scope}:${transportMode ?? ''}`;
  const [paging, setPaging] = useState({ signature, page: 1 });
  const [chosen, setChosen] = useState<{ signature: string; record?: Carrier }>({ signature });
  const page = paging.signature === signature ? paging.page : 1;
  const query = useCarriers(
    !scope || needsOrganization
      ? null
      : {
          page,
          pageSize: paginationDefaults.pageSize,
          transportMode,
          ...(global ? { organizationId: scope } : {}),
        },
  );
  const records = query.data?.carriers ?? [];
  const candidate =
    selected?.id === props.value
      ? selected
      : chosen.signature === signature
        ? chosen.record
        : undefined;
  const validSelected =
    candidate &&
    (candidate.organizationId === null || candidate.organizationId === scope) &&
    (!transportMode || candidate.transportMode === transportMode)
      ? candidate
      : undefined;
  return (
    <ReferenceSelect
      {...props}
      resource="carriers"
      records={records}
      selected={validSelected}
      pagination={query.data?.pagination}
      loading={query.isFetching}
      needsOrganization={needsOrganization}
      error={query.error ? normalizeApiError(query.error) : null}
      onPage={(next) => setPaging({ signature, page: next })}
      onRetry={() => {
        void query.refetch();
      }}
      onChange={(value) => {
        setChosen({ signature, record: records.find((record) => record.id === value) });
        onChange?.(value);
      }}
    />
  );
}
