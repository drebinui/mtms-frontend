import { useNavigate } from 'react-router';
import { useSession } from '../../hooks/useSession';
import { useListFilters } from '../../hooks/useListFilters';
import { useShipmentFormRules } from '../../hooks/useShipmentFormRules';
import { useShipmentListVisibilityRefresh } from '../../queries/shipmentRealtimeQueries';
import { useShipments } from '../../queries/shipmentQueries';
import { useLocationLabels } from '../../queries/useLocationLabels';
import { shipmentFiltersSchema } from '../../services/shipmentSchemas';
import { normalizeApiError } from '../../services/apiErrors';
import { capabilitiesFor } from '../../shared/permissions';
import { useTimeZone } from '../../shared/dates/time-zone';
import { paginationDefaults } from '../../constants/pagination';
import { routes } from '../../constants/routes';
import type { ShipmentFilters as Filters } from '../../interfaces/api';
import { ShipmentListView } from '../../components/shipments/ShipmentListView';
import { ShipmentFilters } from '../../components/shipments/ShipmentFilters';

const defaults = { page: paginationDefaults.page, pageSize: paginationDefaults.pageSize };
export default function ShipmentListContainer() {
  const { user } = useSession();
  useShipmentListVisibilityRefresh();
  const navigate = useNavigate();
  const capabilities = capabilitiesFor(user);
  const { timeZone } = useTimeZone();
  const { params, setFilters } = useListFilters(shipmentFiltersSchema, capabilities.isGlobalAdmin);
  const query = useShipments(params);
  const locations = useLocationLabels(params ? params.organizationId : null);
  const rules = useShipmentFormRules();
  const reset = () => setFilters(defaults);
  const apply = (values: Filters) => {
    const parsed = shipmentFiltersSchema.safeParse({
      ...values,
      page: 1,
      pageSize: params?.pageSize ?? paginationDefaults.pageSize,
    });
    if (parsed.success) setFilters(parsed.data);
  };
  const createPath =
    capabilities.isGlobalAdmin && params?.organizationId
      ? `${routes.newShipment}?organizationId=${encodeURIComponent(params.organizationId)}`
      : routes.newShipment;
  return (
    <ShipmentListView
      shipments={query.data?.shipments ?? []}
      pagination={query.data?.pagination}
      loading={query.isFetching}
      error={query.error ? normalizeApiError(query.error) : null}
      invalidFilters={!params}
      global={capabilities.isGlobalAdmin}
      canCreate={capabilities.canManageShipments}
      timeZone={timeZone}
      locations={locations}
      onCreate={() => {
        void navigate(createPath);
      }}
      onRefresh={() => {
        void query.refetch();
      }}
      onReset={reset}
      onPage={(page, pageSize) =>
        setFilters({ ...params, page: pageSize === params?.pageSize ? page : 1, pageSize })
      }
      filters={
        <ShipmentFilters
          values={params ?? defaults}
          global={capabilities.isGlobalAdmin}
          rules={rules.filters}
          onApply={apply}
          onReset={reset}
        />
      }
    />
  );
}
