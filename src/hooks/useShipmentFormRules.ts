import type { Rule } from 'antd/es/form';
import { useTranslation } from 'react-i18next';
import { shipmentMetadataSchema, shipmentFiltersSchema } from '../services/shipmentSchemas';
import { organizationIdSchema } from '../services/catalogSchemas';
import { fieldRule } from '../utils/formValidation';

export function useShipmentFormRules() {
  const { t } = useTranslation();
  const metadata: Record<string, Rule> = Object.fromEntries(
    Object.entries(shipmentMetadataSchema.shape).map(([name, schema]) => [
      name,
      fieldRule(schema, t),
    ]),
  );
  const filters: Record<string, Rule> = Object.fromEntries(
    Object.entries(shipmentFiltersSchema.shape).map(([name, schema]) => [
      name,
      fieldRule(schema, t),
    ]),
  );
  return { metadata: { ...metadata, organizationId: fieldRule(organizationIdSchema, t) }, filters };
}
