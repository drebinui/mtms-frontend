import { useEffect } from 'react';
import { Button, Form, Input, Select } from 'antd';
import { useTranslation } from 'react-i18next';
import { userRoles } from '../../constants/users';
import { authLimits } from '../../constants/validation';
import type { UserFilters as Filters } from '../../interfaces/api';
import type { Rule } from 'antd/es/form';
import { useTranslatedValidation } from '../../hooks/useTranslatedValidation';
interface Props {
  values: Filters;
  global: boolean;
  rules: Record<string, Rule>;
  onApply: (values: Filters) => void;
  onReset: () => void;
}
export function UserFilters({ values, global, rules, onApply, onReset }: Props) {
  const { t } = useTranslation('users');
  const [form] = Form.useForm<Filters>();
  useTranslatedValidation(form);
  useEffect(() => {
    form.setFieldsValue({
      email: undefined,
      role: undefined,
      organizationId: undefined,
      ...values,
    });
  }, [form, values]);
  return (
    <Form
      form={form}
      name="user-filters"
      className="catalog-filters"
      layout="vertical"
      noValidate
      onFinish={onApply}
    >
      {global && (
        <Form.Item
          name="organizationId"
          label={t('catalog:organizationFilter')}
          rules={[rules.organizationId!]}
        >
          <Input allowClear placeholder={t('organizationPlaceholder')} />
        </Form.Item>
      )}
      <Form.Item name="role" label={t('common:role')}>
        <Select
          allowClear
          options={userRoles.map((value) => ({ value, label: t(`common:roles.${value}`) }))}
        />
      </Form.Item>
      <Form.Item name="email" label={t('emailExact')} rules={[rules.email!]}>
        <Input type="email" allowClear maxLength={authLimits.email} />
      </Form.Item>
      <div className="catalog-filter-actions">
        <Button type="primary" htmlType="submit">
          {t('catalog:apply')}
        </Button>
        <Button onClick={onReset}>{t('catalog:reset')}</Button>
      </div>
    </Form>
  );
}
