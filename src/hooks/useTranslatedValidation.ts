import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { FormInstance } from 'antd';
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
