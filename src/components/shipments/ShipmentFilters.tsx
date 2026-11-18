import { useEffect } from 'react';
import { Button, Form, Input, Select } from 'antd';
import type { Rule } from 'antd/es/form';
import { useTranslation } from 'react-i18next';
import type { ShipmentFilters as Values } from '../../interfaces/api';
import { shipmentLimits, shipmentStatuses } from '../../constants/shipments';
import { useTranslatedValidation } from '../../hooks/useTranslatedValidation';

interface Props {
  values: Values;
  global: boolean;
  rules: Record<string, Rule>;
  onApply: (values: Values) => void;
  onReset: () => void;
}
export function ShipmentFilters({ values, global, rules, onApply, onReset }: Props) {
  const { t } = useTranslation('shipments');
  const [form] = Form.useForm<Values>();
  useTranslatedValidation(form);
  useEffect(() => {
    form.setFieldsValue({
      status: undefined,
      referenceNumber: undefined,
      organizationId: undefined,
      ...values,
    });
  }, [form, values]);
  return (
    <Form<Values>
      form={form}
      name="shipment-filters"
      layout="vertical"
      requiredMark={false}
      className="catalog-filters"
      onFinish={onApply}
    >
      <Form.Item name="status" label={t('status')}>
        <Select
          allowClear
          options={shipmentStatuses.map((value) => ({ value, label: t(`statuses.${value}`) }))}
        />
      </Form.Item>
      <Form.Item
        name="referenceNumber"
        label={t('referenceExact')}
        rules={[rules.referenceNumber!]}
      >
        <Input maxLength={shipmentLimits.referenceNumber} />
      </Form.Item>
      {global && (
        <Form.Item
          name="organizationId"
          label={t('catalog:organizationFilter')}
          rules={[rules.organizationId!]}
        >
          <Input placeholder={t('catalog:allOrganizations')} />
        </Form.Item>
      )}
      <div className="catalog-filter-actions">
        <Button type="primary" htmlType="submit">
          {t('catalog:apply')}
        </Button>
        <Button onClick={onReset}>{t('catalog:reset')}</Button>
      </div>
    </Form>
  );
}
