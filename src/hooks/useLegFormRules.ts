import { useTranslation } from 'react-i18next';
import type { Rule } from 'antd/es/form';
import type { Carrier, Leg } from '../interfaces/api';
import { editLegSchema } from '../services/legSchemas';
import { fieldRule } from '../utils/formValidation';
export function useLegFormRules(
  originalId: string | undefined,
  route: readonly Leg[] | undefined,
  carriers: ReadonlyMap<string, Carrier>,
) {
  const { t } = useTranslation();
  const rules: Record<string, Rule> = Object.fromEntries(
    Object.entries(editLegSchema.shape).map(([name, schema]) => [name, fieldRule(schema, t)]),
  );
  rules.sequence = fieldRule(
    editLegSchema.shape.sequence.refine(
      (sequence) => !route?.some((leg) => leg.id !== originalId && leg.sequence === sequence),
      'sequenceTaken',
    ),
    t,
  );
  rules.carrierId = ({ getFieldValue }) =>
    fieldRule(
      editLegSchema.shape.carrierId.refine(
        (value) =>
          !value ||
          !carriers.has(value) ||
          carriers.get(value)?.transportMode === getFieldValue('transportMode'),
        'carrierMode',
      ),
      t,
    );
  for (const [departure, arrival] of [
    ['plannedDepartureAt', 'plannedArrivalAt'],
    ['actualDepartureAt', 'actualArrivalAt'],
  ] as const)
    rules[arrival] = ({ getFieldValue }) =>
      fieldRule(
        editLegSchema.shape[arrival].refine(
          (value) =>
            !value ||
            !getFieldValue(departure) ||
            Date.parse(value) >= Date.parse(getFieldValue(departure) as string),
          'chronology',
        ),
        t,
      );
  return rules;
}
