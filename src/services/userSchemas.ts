import { z } from 'zod';
import { companyUserRoles, userRoles } from '../constants/users';
import { signupSchema } from './authSchemas';
import { organizationIdSchema } from './catalogSchemas';
import { paginationFields } from './listSchemas';
const { email, firstName, lastName, password } = signupSchema.shape;
const fields = { email, firstName, lastName, password };
export const companyUserSchema = z
  .object({ ...fields, role: z.enum(companyUserRoles, { error: 'required' }) })
  .strict();
export const globalUserSchema = z
  .object({
    ...fields,
    role: z.enum(userRoles, { error: 'required' }),
    organizationId: organizationIdSchema,
  })
  .strict();
export const userSchemaFor = (global: boolean) => (global ? globalUserSchema : companyUserSchema);
const optionalEmail = z.preprocess(
  (value) => (typeof value === 'string' && !value.trim() ? undefined : value),
  email.optional(),
);
export const userFiltersSchema = z.object({
  ...paginationFields,
  organizationId: z.preprocess(
    (value) => (typeof value === 'string' && !value.trim() ? undefined : value),
    organizationIdSchema.optional(),
  ),
  role: z.enum(userRoles).optional(),
  email: optionalEmail,
});
