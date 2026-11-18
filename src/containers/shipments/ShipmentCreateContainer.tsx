import { useEffect, useRef } from 'react';
import { Form } from 'antd';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useSession } from '../../hooks/useSession';
import { useShipmentFormRules } from '../../hooks/useShipmentFormRules';
import { useCreateShipment } from '../../queries/shipmentQueries';
import { createShipmentSchema } from '../../services/shipmentSchemas';
import { organizationIdSchema } from '../../services/catalogSchemas';
import { normalizeApiError } from '../../services/apiErrors';
import { capabilitiesFor } from '../../shared/permissions';
import { routes, shipmentPath } from '../../constants/routes';
import type { CreateShipment } from '../../interfaces/api';
import { ShipmentForm } from '../../components/shipments/ShipmentForm';
import { LocationSelectContainer } from '../catalog/LocationSelectContainer';

export default function ShipmentCreateContainer() {
  const { user, manager } = useSession();
  const { t } = useTranslation('shipments');
  const capabilities = capabilitiesFor(user);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [form] = Form.useForm<CreateShipment>();
  const requestedOwner = params.get('organizationId');
  const initialOwner =
    capabilities.isGlobalAdmin && requestedOwner !== null ? requestedOwner : user?.organizationId;
  const watchedOwner = Form.useWatch('organizationId', form) as string | undefined;
  const parsedOwner = organizationIdSchema.safeParse(
    capabilities.isGlobalAdmin ? (watchedOwner ?? initialOwner) : user?.organizationId,
  );
  const owner = parsedOwner.success ? parsedOwner.data : undefined;
  const rules = useShipmentFormRules();
  const mutation = useCreateShipment();
  const pending = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  if (!user || !capabilities.canManageShipments) return <Navigate to={routes.forbidden} replace />;
  const submit = async (values: CreateShipment) => {
    if (pending.current) return;
    const schema = capabilities.isGlobalAdmin
      ? createShipmentSchema.extend({ organizationId: organizationIdSchema })
      : createShipmentSchema;
    const parsed = schema.safeParse({
      ...values,
      ...(capabilities.isGlobalAdmin ? {} : { organizationId: undefined }),
    });
    if (!parsed.success) return;
    const generation = manager.getGeneration();
    pending.current = true;
    try {
      const shipment = await mutation.mutateAsync(parsed.data);
      if (active.current && generation === manager.getGeneration())
        await navigate(shipmentPath(shipment.id), { replace: true, state: { created: true } });
    } catch {
      // Preserve the draft and report the mutation error; an uncertain create is never replayed.
    } finally {
      pending.current = false;
    }
  };
  return (
    <ShipmentForm
      editing={false}
      global={capabilities.isGlobalAdmin}
      owner={owner ?? ''}
      form={form}
      initialValues={capabilities.isGlobalAdmin ? { organizationId: initialOwner } : {}}
      busy={mutation.isPending}
      error={mutation.error ? normalizeApiError(mutation.error) : null}
      rules={rules.metadata}
      onValuesChange={(changed) => {
        if ('organizationId' in changed)
          form.setFieldsValue({ originLocationId: undefined, destinationLocationId: undefined });
      }}
      originControl={
        <LocationSelectContainer
          key={owner ?? 'no-owner'}
          organizationId={owner}
          ariaLabel={t('origin')}
          disabled={mutation.isPending}
        />
      }
      destinationControl={
        <LocationSelectContainer
          key={owner ?? 'no-owner'}
          organizationId={owner}
          ariaLabel={t('destination')}
          disabled={mutation.isPending}
        />
      }
      onSubmit={submit}
      onCancel={() => {
        if (!pending.current) void navigate(routes.shipments);
      }}
    />
  );
}
