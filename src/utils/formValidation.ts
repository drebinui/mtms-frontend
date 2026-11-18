import type { RuleObject } from 'antd/es/form';
import type { TFunction } from 'i18next';
import type { z } from 'zod';
import { validationMessages } from '../constants/validation';
export function validationTranslationKey(issue: z.core.$ZodIssue): string {
  const known: readonly string[] = validationMessages;
  return known.includes(issue.message) ? issue.message : 'invalid';
}
export function fieldRule(schema: z.ZodType, t: TFunction): RuleObject {
  return {
    validator: (_rule, value: unknown) => {
      const result = schema.safeParse(value ?? '');
      return result.success
        ? Promise.resolve()
        : Promise.reject(
            new Error(t(`validation:${validationTranslationKey(result.error.issues[0]!)}`)),
          );
    },
  };
}
