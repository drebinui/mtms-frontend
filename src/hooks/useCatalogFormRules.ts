import { useTranslation } from 'react-i18next';
import type { Rule } from 'antd/es/form';
import type { CatalogResource } from '../interfaces/catalog';
import {
  carrierFiltersSchema,
  createCarrierSchema,
  createLocationSchema,
  locationFiltersSchema,
  organizationIdSchema,
} from '../services/catalogSchemas';
import { fieldRule } from '../utils/formValidation';

export function useCatalogFormRules(resource: CatalogResource, global: boolean) {
  const { t } = useTranslation();
  const shape = resource === 'locations' ? createLocationSchema.shape : createCarrierSchema.shape;
  const filterShape =
    resource === 'locations' ? locationFiltersSchema.shape : carrierFiltersSchema.shape;
  const create: Record<string, Rule> = Object.fromEntries(
    Object.entries(shape).map(([field, schema]) => [field, fieldRule(schema, t)]),
  );
  const filters: Record<string, Rule> = Object.fromEntries(
    Object.entries(filterShape).map(([field, schema]) => [field, fieldRule(schema, t)]),
  );
  if (global) create.organizationId = fieldRule(organizationIdSchema, t);
  if (resource === 'locations')
    create.iataCode = ({ getFieldValue }) =>
      fieldRule(
        createLocationSchema.shape.iataCode.refine(
          (value) => !value || getFieldValue('type') === 'AIRPORT',
          'iataAirport',
        ),
        t,
      );
  return { create, filters };
}
