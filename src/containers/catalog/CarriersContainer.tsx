import { useRef, useState } from 'react';
import { useSession } from '../../hooks/useSession';
import { useCatalogFilters } from '../../hooks/useCatalogFilters';
import { useCatalogFormRules } from '../../hooks/useCatalogFormRules';
import { useCreateCarrier, useCarriers } from '../../queries/catalogQueries';
import { carrierFiltersSchema, createCarrierSchema } from '../../services/catalogSchemas';
import { normalizeApiError } from '../../services/apiErrors';
import { capabilitiesFor } from '../../shared/permissions';
import { catalogPagination } from '../../constants/catalog';
import { CatalogFilters } from '../../components/catalog/CatalogFilters';
import { CarrierForm } from '../../components/catalog/CarrierForm';
import { CarriersView } from '../../components/catalog/CarriersView';
import type { CreateCarrier, CarrierFilters } from '../../interfaces/api';

const defaults = { page: catalogPagination.page, pageSize: catalogPagination.pageSize };
export default function CarriersContainer() {
  const { user, manager } = useSession();
  const capabilities = capabilitiesFor(user);
  const { params, setFilters } = useCatalogFilters(
    carrierFiltersSchema,
    capabilities.isGlobalAdmin,
  );
  const query = useCarriers(params);
  const mutation = useCreateCarrier();
  const rules = useCatalogFormRules('carriers', capabilities.isGlobalAdmin);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(false);
  const pending = useRef(false);
  const apply = (values: CarrierFilters) => {
    const parsed = carrierFiltersSchema.safeParse({
      ...values,
      page: 1,
      pageSize: params?.pageSize ?? catalogPagination.pageSize,
    });
    if (parsed.success) setFilters(parsed.data);
  };
  const submit = async (values: CreateCarrier) => {
    if (pending.current || !capabilities.canManageReferences) return;
    const parsed = createCarrierSchema.safeParse({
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
      // Preserve the draft and expose the mutation error without replaying an uncertain write.
    } finally {
      pending.current = false;
    }
  };
  const reset = () => setFilters(defaults);
  return (
    <CarriersView
      global={capabilities.isGlobalAdmin}
      canCreate={capabilities.canManageReferences}
      records={query.data?.carriers ?? []}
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
          resource="carriers"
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
          <CarrierForm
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
