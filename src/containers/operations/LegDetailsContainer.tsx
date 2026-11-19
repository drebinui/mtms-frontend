import type { Leg, LegStatus, Shipment } from '../../interfaces/api';
import { useLeg } from '../../queries/operationsQueries';
import { useLocationLabels } from '../../queries/useLocationLabels';
import { useCarrierLabels } from '../../queries/useCarrierLabels';
import { shipmentIdSchema } from '../../services/shipmentSchemas';
import { normalizeApiError } from '../../services/apiErrors';
import { legTransitions } from '../../constants/operations';
import { LegDetailsView } from '../../components/operations/LegDetailsView';
interface Props {
  id: string;
  shipment: Shipment;
  canManage: boolean;
  timeZone: string;
  onClose: () => void;
  onEdit: (leg: Leg) => void;
  onCommand: (leg: Leg, target: LegStatus | 'carrier') => void;
  onHistory: (id: string) => void;
}
export function LegDetailsContainer({
  id,
  shipment,
  canManage,
  timeZone,
  onClose,
  onEdit,
  onCommand,
  onHistory,
}: Props) {
  const parsed = shipmentIdSchema.safeParse(id);
  const query = useLeg(parsed.success ? parsed.data : null);
  const locations = useLocationLabels(shipment.organizationId);
  const carriers = useCarrierLabels(shipment.organizationId);
  const error = query.error ? normalizeApiError(query.error) : null;
  const leg =
    error?.status !== 404 && query.data?.shipmentId === shipment.id ? query.data : undefined;
  return (
    <LegDetailsView
      leg={leg}
      loading={query.isFetching}
      unavailable={!parsed.success || error?.status === 404 || (!!query.data && !leg)}
      error={error}
      canManage={canManage}
      targets={leg ? legTransitions[leg.status] : []}
      locations={locations}
      carriers={carriers}
      timeZone={timeZone}
      onClose={onClose}
      onEdit={() => {
        if (leg && canManage) onEdit(leg);
      }}
      onCommand={(target) => {
        if (leg && canManage) onCommand(leg, target);
      }}
      onHistory={() => {
        if (leg) onHistory(leg.id);
      }}
      onRetry={() => {
        void query.refetch();
      }}
    />
  );
}
