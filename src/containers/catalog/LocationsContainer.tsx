import { useRef, useState } from 'react';
import { useSession } from '../../hooks/useSession';
import { useCatalogFilters } from '../../hooks/useCatalogFilters';
import { useCatalogFormRules } from '../../hooks/useCatalogFormRules';
import { useCreateLocation, useLocations } from '../../queries/catalogQueries';
import { createLocationSchema, locationFiltersSchema } from '../../services/catalogSchemas';
import { normalizeApiError } from '../../services/apiErrors';
import { capabilitiesFor } from '../../shared/permissions';
import { catalogPagination } from '../../constants/catalog';
import { CatalogFilters } from '../../components/catalog/CatalogFilters';
import { LocationForm } from '../../components/catalog/LocationForm';
import { LocationsView } from '../../components/catalog/LocationsView';
import type { CreateLocation, LocationFilters } from '../../interfaces/api';

const defaults = { page: catalogPagination.page, pageSize: catalogPagination.pageSize };
export default function LocationsContainer() {
  const { user, manager } = useSession();
  const capabilities = capabilitiesFor(user);
  const { params, setFilters } = useCatalogFilters(
    locationFiltersSchema,
    capabilities.isGlobalAdmin,
  );
  const query = useLocations(params);
  const mutation = useCreateLocation();
  const rules = useCatalogFormRules('locations', capabilities.isGlobalAdmin);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(false);
  const pending = useRef(false);
  const apply = (values: LocationFilters) => {
    const parsed = locationFiltersSchema.safeParse({
      ...values,
      page: 1,
      pageSize: params?.pageSize ?? catalogPagination.pageSize,
    });
    if (parsed.success) setFilters(parsed.data);
  };
  const submit = async (values: CreateLocation) => {
    if (pending.current || !capabilities.canManageReferences) return;
    const parsed = createLocationSchema.safeParse({
      ...values,
      organizationId: capabilities.isGlobalAdmin ? values.organizationId : undefined,
    });
    if (!parsed.success) return;
    pending.current = true;
    const generation = manager.getGeneration();
    try {
      await mutation.mutateAsync(parsed.data);
      if (generation === manager.getGeneration()) {
        setCreating(false);
        setCreated(true);
      }
    } catch {
      // Mutation errors remain visible in the open form; ambiguous writes are never retried automatically.
    } finally {
      pending.current = false;
    }
  };
  const reset = () => setFilters(defaults);
  return (
    <LocationsView
      global={capabilities.isGlobalAdmin}
      canCreate={capabilities.canManageReferences}
      records={query.data?.locations ?? []}
      pagination={query.data?.pagination}
      loading={query.isFetching}
      error={query.error ? normalizeApiError(query.error) : null}
      invalidFilters={!params}
      created={created}
      onCreate={() => {
        mutation.reset();
        setCreated(false);
        setCreating(true);
      }}
      onRefresh={() => {
        void query.refetch();
      }}
      onReset={reset}
      onPage={(page, pageSize) =>
        setFilters({ ...params, page: pageSize === params?.pageSize ? page : 1, pageSize })
      }
      filters={
        <CatalogFilters
          resource="locations"
          global={capabilities.isGlobalAdmin}
          values={params ?? defaults}
          rules={rules.filters}
          onApply={apply}
          onReset={reset}
        />
      }
      form={
        creating &&
        capabilities.canManageReferences &&
        user && (
          <LocationForm
            global={capabilities.isGlobalAdmin}
            organizationId={params?.organizationId ?? user.organizationId}
            busy={mutation.isPending}
            error={mutation.error ? normalizeApiError(mutation.error) : null}
            rules={rules.create}
            onSubmit={submit}
            onCancel={() => {
              if (!pending.current) setCreating(false);
            }}
          />
        )
      }
    />
  );
}
