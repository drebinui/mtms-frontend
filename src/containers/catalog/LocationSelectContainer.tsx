import { useState } from 'react';
import { useSession } from '../../hooks/useSession';
import { useLocations } from '../../queries/catalogQueries';
import { paginationDefaults } from '../../constants/pagination';
import type { Location, LocationType } from '../../interfaces/api';
import {
  ReferenceSelect,
  type ReferenceSelectProps,
} from '../../components/catalog/ReferenceSelect';
import { normalizeApiError } from '../../services/apiErrors';

interface Props extends ReferenceSelectProps {
  type?: LocationType;
  selected?: Location;
}
export function LocationSelectContainer({
  type,
  selected,
  organizationId,
  onChange,
  ...props
}: Props) {
  const { user } = useSession();
  const global = user?.role === 'super_admin';
  const needsOrganization = global && !organizationId;
  const scope = global ? organizationId : user?.organizationId;
  const signature = `${scope}:${type ?? ''}`;
  const [paging, setPaging] = useState({ signature, page: 1 });
  const [chosen, setChosen] = useState<{ signature: string; record?: Location }>({ signature });
  const page = paging.signature === signature ? paging.page : 1;
  const query = useLocations(
    !scope || needsOrganization
      ? null
      : {
          page,
          pageSize: paginationDefaults.pageSize,
          type,
          ...(global ? { organizationId: scope } : {}),
        },
  );
  const records = query.data?.locations ?? [];
  const candidate =
    selected?.id === props.value
      ? selected
      : chosen.signature === signature
        ? chosen.record
        : undefined;
  const validSelected =
    candidate &&
    (candidate.organizationId === null || candidate.organizationId === scope) &&
    (!type || candidate.type === type)
      ? candidate
      : undefined;
  return (
    <ReferenceSelect
      {...props}
      resource="locations"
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
