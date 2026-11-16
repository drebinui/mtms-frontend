import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { FormInstance } from 'antd';
import type { Rule } from 'antd/es/form';
import type { TFunction } from 'i18next';
import type { z } from 'zod';
import { validationTranslationKey } from '../schemas';
export function fieldRule(schema: z.ZodType, t: TFunction): Rule {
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

/** Revalidate only existing errors when the interface language changes. */
export function useTranslatedValidation<Values extends object>(form: FormInstance<Values>) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage;
  useEffect(() => {
    const invalidNames = form
      .getFieldsError()
      .filter(({ errors }) => errors.length > 0)
      .map(({ name }) => name);
    if (invalidNames.length)
      void form.validateFields(invalidNames).catch(() => {
        /* Validation errors stay in the form. */
      });
  }, [form, language]);
}
