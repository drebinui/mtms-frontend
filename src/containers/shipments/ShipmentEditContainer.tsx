import { useRef, useState } from 'react';
import { Form } from 'antd';
import { useTranslation } from 'react-i18next';
import { useSession } from '../../hooks/useSession';
import { useShipmentFormRules } from '../../hooks/useShipmentFormRules';
import { useUpdateShipment } from '../../queries/shipmentQueries';
import { useLocationLabels } from '../../queries/useLocationLabels';
import { buildShipmentPatch, shipmentMetadataSchema } from '../../services/shipmentSchemas';
import { normalizeApiError } from '../../services/apiErrors';
import type { CreateShipment, Shipment } from '../../interfaces/api';
import { ShipmentForm } from '../../components/shipments/ShipmentForm';
import { LocationSelectContainer } from '../catalog/LocationSelectContainer';

interface Props {
  shipment: Shipment;
  remoteChanged: boolean;
  onClose: () => void;
  onSaved: () => void;
}
export function ShipmentEditContainer({ shipment, remoteChanged, onClose, onSaved }: Props) {
  const { manager } = useSession();
  const { t } = useTranslation('shipments');
  const [form] = Form.useForm<CreateShipment>();
  const rules = useShipmentFormRules();
  const mutation = useUpdateShipment();
  const locations = useLocationLabels(shipment.organizationId);
  const pending = useRef(false);
  const [noChanges, setNoChanges] = useState(false);
  const initialValues = {
    referenceNumber: shipment.referenceNumber,
    originLocationId: shipment.originLocationId,
    destinationLocationId: shipment.destinationLocationId,
    description: shipment.description ?? '',
  };
  const submit = async (values: CreateShipment) => {
    if (pending.current) return;
    const parsed = shipmentMetadataSchema.safeParse(values);
    if (!parsed.success) return;
    const input = buildShipmentPatch(shipment, parsed.data);
    if (!Object.keys(input).length) {
      setNoChanges(true);
      return;
    }
    const generation = manager.getGeneration();
    pending.current = true;
    try {
      await mutation.mutateAsync({ id: shipment.id, input });
      if (generation === manager.getGeneration()) onSaved();
    } catch {
      // The baseline and unsaved input stay intact after validation, authorization or network errors.
    } finally {
      pending.current = false;
    }
  };
  return (
    <ShipmentForm
      editing
      global={false}
      owner={shipment.organizationId}
      form={form}
      initialValues={initialValues}
      busy={mutation.isPending}
      error={mutation.error ? normalizeApiError(mutation.error) : null}
      rules={rules.metadata}
      remoteChanged={remoteChanged}
      noChanges={noChanges}
      onValuesChange={() => setNoChanges(false)}
      originControl={
        <LocationSelectContainer
          organizationId={shipment.organizationId}
          selected={locations.get(shipment.originLocationId)}
          ariaLabel={t('origin')}
          disabled={mutation.isPending}
        />
      }
      destinationControl={
        <LocationSelectContainer
          organizationId={shipment.organizationId}
          selected={locations.get(shipment.destinationLocationId)}
          ariaLabel={t('destination')}
          disabled={mutation.isPending}
        />
      }
      onSubmit={submit}
      onCancel={() => {
        if (!pending.current) onClose();
      }}
    />
  );
}
