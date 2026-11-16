import { z } from 'zod';

const email = z.string().trim().toLowerCase().min(1, 'required').email('email').max(254, 'tooLong');
const name = z.string().trim().min(1, 'required').max(100, 'tooLong');
export const loginSchema = z
  .object({
    email,
    password: z.string().min(1, 'required').max(128, 'tooLong'),
  })
  .strict();
export const signupSchema = z
  .object({
    organizationName: z.string().trim().min(1, 'required').max(255, 'tooLong'),
    firstName: name,
    lastName: name,
    email,
    password: z
      .string()
      .min(8, 'passwordShort')
      .max(128, 'tooLong')
      .refine((value) => /\S/u.test(value), 'passwordWhitespace'),
  })
  .strict();

export function validationTranslationKey(issue: z.core.$ZodIssue): string {
  const known = ['required', 'email', 'tooLong', 'passwordShort', 'passwordWhitespace'];
  return known.includes(issue.message) ? issue.message : 'invalid';
}
