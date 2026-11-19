import { useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { useShipmentRealtime } from '../../hooks/useShipmentRealtime';
import { useRefreshShipment } from '../../queries/shipmentRealtimeQueries';
import { ShipmentConnection } from '../../components/shipments/ShipmentConnection';
import { useSession } from '../../hooks/useSession';
import { useShipment } from '../../queries/shipmentQueries';
import { useLocationLabels } from '../../queries/useLocationLabels';
import { shipmentIdSchema } from '../../services/shipmentSchemas';
import { normalizeApiError } from '../../services/apiErrors';
import { capabilitiesFor } from '../../shared/permissions';
import { useTimeZone } from '../../shared/dates/time-zone';
import type { Shipment } from '../../interfaces/api';
import { ShipmentDetailView } from '../../components/shipments/ShipmentDetailView';
import { ShipmentOperationsContainer } from '../operations/ShipmentOperationsContainer';
import { ShipmentEditContainer } from './ShipmentEditContainer';

export default function ShipmentDetailContainer() {
  const { id } = useParams();
  return <ShipmentDetail key={id} id={id} />;
}
function ShipmentDetail({ id }: { id?: string }) {
  const { user } = useSession();
  const { timeZone } = useTimeZone();
  const location = useLocation();
  const parsed = shipmentIdSchema.safeParse(id);
  const shipmentId = parsed.success ? parsed.data : null;
  const realtime = useShipmentRealtime(shipmentId);
  const refresh = useRefreshShipment(shipmentId);
  const query = useShipment(shipmentId, realtime.canRead);
  const error = query.error ? normalizeApiError(query.error) : null;
  const notFound = !parsed.success || error?.status === 404;
  const shipment = notFound || !realtime.canRead ? undefined : query.data;
  const locations = useLocationLabels(shipment?.organizationId ?? null);
  const [editing, setEditing] = useState<Shipment | null>(null);
  const [saved, setSaved] = useState(false);
  const capabilities = capabilitiesFor(user);
  const canEdit =
    capabilities.canManageShipments &&
    !!shipment &&
    (capabilities.isGlobalAdmin || shipment.organizationId === user?.organizationId);
  const state: unknown = location.state;
  const created =
    !!state && typeof state === 'object' && 'created' in state && state.created === true;
  const remoteChanged =
    !!editing &&
    !!shipment &&
    (editing.updatedAt !== shipment.updatedAt ||
      editing.referenceNumber !== shipment.referenceNumber ||
      editing.originLocationId !== shipment.originLocationId ||
      editing.destinationLocationId !== shipment.destinationLocationId ||
      editing.description !== shipment.description ||
      editing.status !== shipment.status);
  return (
    <ShipmentDetailView
      shipment={shipment}
      locations={locations}
      timeZone={timeZone}
      loading={query.isFetching || (!!shipmentId && !realtime.canRead)}
      notFound={notFound}
      error={error}
      canEdit={canEdit}
      created={created}
      saved={saved}
      onRefresh={() => {
        void refresh();
      }}
      connection={
        <ShipmentConnection
          status={
            realtime.status === 'live'
              ? query.isError
                ? 'offline'
                : query.isFetching
                  ? 'syncing'
                  : 'live'
              : realtime.status
          }
          onReconnect={realtime.retry}
        />
      }
      onEdit={() => {
        if (shipment && canEdit) {
          setSaved(false);
          setEditing(shipment);
        }
      }}
      operations={
        shipment && <ShipmentOperationsContainer shipment={shipment} timeZone={timeZone} />
      }
      editor={
        editing &&
        canEdit && (
          <ShipmentEditContainer
            shipment={editing}
            remoteChanged={remoteChanged}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              setSaved(true);
            }}
          />
        )
      }
    />
  );
}
