import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Rule } from 'antd/es/form';
import type { Leg, LegStatus, Shipment, ShipmentStatus } from '../../interfaces/api';
import { useSession } from '../../hooks/useSession';
import { useLeg, useLegCommand, useShipmentTransition } from '../../queries/operationsQueries';
import { useCarrierLabels } from '../../queries/useCarrierLabels';
import { canCompleteShipment, routeIssue } from '../../services/routeRules';
import { commandDescriptionSchema, nullableCarrier } from '../../services/legSchemas';
import { normalizeApiError } from '../../services/apiErrors';
import { fieldRule } from '../../utils/formValidation';
import { legTransitions, shipmentTransitions } from '../../constants/operations';
import { ActionDialog, type ActionValues } from '../../components/operations/ActionDialog';
import { CarrierSelectContainer } from '../catalog/CarrierSelectContainer';
export type OperationAction =
  | { kind: 'shipment'; target: ShipmentStatus }
  | { kind: 'leg'; leg: Leg; target: LegStatus | 'carrier' };
interface Props {
  shipment: Shipment;
  action: OperationAction;
  completeRoute?: Leg[];
  allowed: boolean;
  onClose: () => void;
  onSaved: () => void;
}
export function CommandContainer({
  shipment,
  action,
  completeRoute,
  allowed,
  onClose,
  onSaved,
}: Props) {
  const { t } = useTranslation('operations');
  const { manager } = useSession();
  const legQuery = useLeg(action.kind === 'leg' ? action.leg.id : null);
  const carriers = useCarrierLabels(shipment.organizationId);
  const legMutation = useLegCommand(shipment.id);
  const shipmentMutation = useShipmentTransition(shipment.id);
  const mutation = action.kind === 'leg' ? legMutation : shipmentMutation;
  const pending = useRef(false);
  const [noChanges, setNoChanges] = useState(false);
  const latestLeg = action.kind === 'leg' ? legQuery.data : undefined;
  const closed = shipment.status === 'COMPLETED' || shipment.status === 'CANCELLED';
  let blocked = !allowed || closed;
  if (action.kind === 'shipment') {
    blocked ||= !shipmentTransitions[shipment.status].includes(action.target);
    if (action.target === 'PLANNED')
      blocked ||= !completeRoute || routeIssue(shipment, completeRoute) !== null;
    if (action.target === 'COMPLETED')
      blocked ||=
        !completeRoute ||
        routeIssue(shipment, completeRoute) !== null ||
        !canCompleteShipment(completeRoute);
  } else {
    blocked ||= !latestLeg || latestLeg.shipmentId !== shipment.id;
    if (action.target !== 'carrier')
      blocked ||= !legTransitions[latestLeg?.status ?? action.leg.status].includes(action.target);
    if (action.target === 'CANCELLED' && shipment.status !== 'DRAFT')
      blocked ||=
        !completeRoute ||
        routeIssue(
          shipment,
          completeRoute.map((leg) =>
            leg.id === action.leg.id ? { ...leg, status: 'CANCELLED' } : leg,
          ),
        ) !== null;
  }
  const cancelAction = action.target === 'CANCELLED';
  const title =
    action.kind === 'shipment'
      ? t(`shipmentActions.${action.target}`)
      : action.target === 'carrier'
        ? t('assignCarrier')
        : t(`legActions.${action.target}`);
  const description = cancelAction
    ? t(action.kind === 'shipment' ? 'cancelShipmentHelp' : 'cancelLegHelp')
    : t(action.kind === 'shipment' ? 'shipmentTransitionHelp' : 'legCommandHelp');
  const rules: Record<string, Rule> = {
    description: fieldRule(commandDescriptionSchema, t),
    carrierId: fieldRule(
      nullableCarrier.refine(
        (id) =>
          !id ||
          !carriers.has(id) ||
          (action.kind === 'leg' && carriers.get(id)?.transportMode === action.leg.transportMode),
        'carrierMode',
      ),
      t,
    ),
  };
  const submit = async (values: ActionValues) => {
    if (blocked || pending.current) return;
    const parsed = commandDescriptionSchema.safeParse(values.description);
    if (!parsed.success) return;
    const generation = manager.getGeneration();
    pending.current = true;
    try {
      if (action.kind === 'shipment') await shipmentMutation.mutateAsync(action.target);
      else if (action.target === 'carrier') {
        const carrier = nullableCarrier.safeParse(values.carrierId);
        if (!carrier.success) return;
        if ((carrier.data ?? null) === (latestLeg?.carrierId ?? null)) {
          setNoChanges(true);
          return;
        }
        await legMutation.mutateAsync({
          id: action.leg.id,
          input: {
            eventType: 'CARRIER_ASSIGNED',
            metadata: { carrierId: carrier.data ?? null },
            description: parsed.data,
          },
        });
      } else
        await legMutation.mutateAsync({
          id: action.leg.id,
          input: {
            eventType: 'LEG_STATUS_CHANGED',
            metadata: { status: action.target },
            description: parsed.data,
          },
        });
      if (generation === manager.getGeneration()) onSaved();
    } catch {
      /* Preserve the command description and expose its error. */
    } finally {
      pending.current = false;
    }
  };
  return (
    <ActionDialog
      title={title}
      description={description}
      cancelAction={cancelAction}
      withDescription={action.kind === 'leg'}
      initialCarrier={action.kind === 'leg' ? action.leg.carrierId : undefined}
      busy={mutation.isPending}
      blocked={blocked}
      noChanges={noChanges}
      onValuesChange={() => setNoChanges(false)}
      error={mutation.error ? normalizeApiError(mutation.error) : null}
      rules={rules}
      onSubmit={submit}
      onClose={() => {
        if (!pending.current) onClose();
      }}
      carrierControl={
        action.kind === 'leg' && action.target === 'carrier' ? (
          <CarrierSelectContainer
            organizationId={shipment.organizationId}
            transportMode={action.leg.transportMode}
            selected={carriers.get(action.leg.carrierId ?? '')}
            disabled={mutation.isPending || blocked}
          />
        ) : undefined
      }
    />
  );
}
