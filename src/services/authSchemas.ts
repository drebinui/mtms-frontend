import { authLimits, validationMessages } from '../constants/validation';
import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'required')
  .email('email')
  .max(authLimits.email, 'tooLong');
const name = z.string().trim().min(1, 'required').max(authLimits.name, 'tooLong');
export const loginSchema = z
  .object({
    email,
    password: z.string().min(1, 'required').max(authLimits.password, 'tooLong'),
  })
  .strict();
export const signupSchema = z
  .object({
    organizationName: z
      .string()
      .trim()
      .min(1, 'required')
      .max(authLimits.organizationName, 'tooLong'),
    firstName: name,
    lastName: name,
    email,
    password: z
      .string()
      .min(authLimits.passwordMinimum, 'passwordShort')
      .max(authLimits.password, 'tooLong')
      .refine((value) => /\S/u.test(value), 'passwordWhitespace'),
  })
  .strict();

export function validationTranslationKey(issue: z.core.$ZodIssue): string {
  const known: readonly string[] = validationMessages;
  return known.includes(issue.message) ? issue.message : 'invalid';
}
