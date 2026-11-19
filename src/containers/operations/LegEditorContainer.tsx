import { useRef, useState } from 'react';
import { Form } from 'antd';
import { useTranslation } from 'react-i18next';
import type { Leg, Shipment } from '../../interfaces/api';
import type { LegFormValues } from '../../interfaces/operations';
import { legDateFields } from '../../constants/operations';
import { useSession } from '../../hooks/useSession';
import { useLegFormRules } from '../../hooks/useLegFormRules';
import { useCreateLeg, useUpdateLeg, useLeg } from '../../queries/operationsQueries';
import { useLocationLabels } from '../../queries/useLocationLabels';
import { useCarrierLabels } from '../../queries/useCarrierLabels';
import { buildLegPatch, createLegSchema, editLegSchema } from '../../services/legSchemas';
import { routeIssue } from '../../services/routeRules';
import { normalizeApiError } from '../../services/apiErrors';
import { LegForm } from '../../components/operations/LegForm';
import { LocationSelectContainer } from '../catalog/LocationSelectContainer';
import { CarrierSelectContainer } from '../catalog/CarrierSelectContainer';
interface Props {
  shipment: Shipment;
  original?: Leg;
  completeRoute?: Leg[];
  nextSequence?: number;
  timeZone: string;
  onClose: () => void;
  onSaved: (leg: Leg) => void;
}
export function LegEditorContainer({
  shipment,
  original,
  completeRoute,
  nextSequence,
  timeZone,
  onClose,
  onSaved,
}: Props) {
  const { manager } = useSession();
  const { t } = useTranslation('shipments');
  const [form] = Form.useForm<LegFormValues>();
  const mode = Form.useWatch('transportMode', form) as Leg['transportMode'] | undefined;
  const locations = useLocationLabels(shipment.organizationId);
  const carriers = useCarrierLabels(shipment.organizationId);
  const rules = useLegFormRules(original?.id, completeRoute, carriers);
  const create = useCreateLeg(shipment.id);
  const update = useUpdateLeg(shipment.id);
  const latest = useLeg(original?.id ?? null);
  const mutation = original ? update : create;
  const closed = shipment.status === 'COMPLETED' || shipment.status === 'CANCELLED';
  const pending = useRef(false);
  const [noChanges, setNoChanges] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const initialValues: Partial<LegFormValues> = original
    ? {
        sequence: original.sequence,
        transportMode: original.transportMode,
        originLocationId: original.originLocationId,
        destinationLocationId: original.destinationLocationId,
        carrierId: original.carrierId,
        ...Object.fromEntries(legDateFields.map((key) => [key, original[key]])),
      }
    : { sequence: nextSequence };
  const remoteChanged = !!original && !!latest.data && latest.data.updatedAt !== original.updatedAt;
  const submit = async (input: LegFormValues) => {
    if (pending.current || closed) return;
    const parsed = (original ? editLegSchema : createLegSchema).safeParse(input);
    if (!parsed.success) return;
    const candidate: Leg = {
      ...(original ?? {
        id: 'new',
        shipmentId: shipment.id,
        status: 'PENDING',
        actualDepartureAt: null,
        actualArrivalAt: null,
        createdAt: '',
        updatedAt: '',
      }),
      ...parsed.data,
      carrierId: parsed.data.carrierId ?? null,
      plannedDepartureAt: parsed.data.plannedDepartureAt ?? null,
      plannedArrivalAt: parsed.data.plannedArrivalAt ?? null,
    };
    if (completeRoute && shipment.status !== 'DRAFT') {
      const issue = routeIssue(shipment, [
        ...completeRoute.filter((leg) => leg.id !== original?.id),
        candidate,
      ]);
      if (issue) {
        setLocalError(`routeIssues.${issue}`);
        return;
      }
    }
    const patch = original ? buildLegPatch(original, parsed.data) : undefined;
    if (patch && !Object.keys(patch).length) {
      setNoChanges(true);
      return;
    }
    const generation = manager.getGeneration();
    pending.current = true;
    try {
      const leg = original
        ? await update.mutateAsync({ id: original.id, input: patch! })
        : await create.mutateAsync(parsed.data);
      if (generation === manager.getGeneration()) onSaved(leg);
    } catch {
      /* Mutation state retains the error and the draft. */
    } finally {
      pending.current = false;
    }
  };
  return (
    <LegForm
      form={form}
      initialValues={initialValues}
      editing={!!original}
      closed={closed}
      draft={shipment.status === 'DRAFT'}
      busy={mutation.isPending}
      remoteChanged={remoteChanged}
      noChanges={noChanges}
      localError={localError}
      error={mutation.error ? normalizeApiError(mutation.error) : null}
      rules={rules}
      timeZone={timeZone}
      onValuesChange={(changed) => {
        setNoChanges(false);
        setLocalError(null);
        if ('transportMode' in changed) form.setFieldsValue({ carrierId: null });
      }}
      origin={
        <LocationSelectContainer
          organizationId={shipment.organizationId}
          selected={locations.get(original?.originLocationId ?? '')}
          ariaLabel={t('origin')}
          disabled={closed || mutation.isPending}
        />
      }
      destination={
        <LocationSelectContainer
          organizationId={shipment.organizationId}
          selected={locations.get(original?.destinationLocationId ?? '')}
          ariaLabel={t('destination')}
          disabled={closed || mutation.isPending}
        />
      }
      carrier={
        <CarrierSelectContainer
          organizationId={shipment.organizationId}
          transportMode={mode ?? original?.transportMode}
          selected={carriers.get(original?.carrierId ?? '')}
          disabled={closed || mutation.isPending || !(mode ?? original?.transportMode)}
        />
      }
      onSubmit={submit}
      onClose={() => {
        if (!pending.current) onClose();
      }}
    />
  );
}
