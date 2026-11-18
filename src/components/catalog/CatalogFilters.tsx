import { useEffect } from 'react';
import { Button, Form, Input, Select } from 'antd';
import type { Rule } from 'antd/es/form';
import { useTranslation } from 'react-i18next';
import type { CarrierFilters, LocationFilters } from '../../interfaces/api';
import type { CatalogResource } from '../../interfaces/catalog';
import { catalogLimits, locationTypes, transportModes } from '../../constants/catalog';
import { useTranslatedValidation } from '../../hooks/useTranslatedValidation';

type Values = LocationFilters & CarrierFilters;
interface Props {
  resource: CatalogResource;
  values: Values;
  global: boolean;
  rules: Record<string, Rule>;
  onApply: (values: Values) => void;
  onReset: () => void;
}
export function CatalogFilters({ resource, values, global, rules, onApply, onReset }: Props) {
  const { t } = useTranslation('catalog');
  const [form] = Form.useForm<Values>();
  useTranslatedValidation(form);
  useEffect(() => {
    form.setFieldsValue({
      type: undefined,
      countryCode: undefined,
      city: undefined,
      iataCode: undefined,
      transportMode: undefined,
      organizationId: undefined,
      ...values,
    });
  }, [form, values]);
  return (
    <Form<Values>
      form={form}
      name={`${resource}-filters`}
      layout="vertical"
      className="catalog-filters"
      requiredMark={false}
      onFinish={onApply}
    >
      {resource === 'locations' ? (
        <>
          <Form.Item name="type" label={t('type')}>
            <Select
              allowClear
              options={locationTypes.map((value) => ({
                value,
                label: t(`locationTypes.${value}`),
              }))}
            />
          </Form.Item>
          <Form.Item name="countryCode" label={t('countryCode')} rules={[rules.countryCode!]}>
            <Input maxLength={catalogLimits.countryCode} placeholder={t('countryPlaceholder')} />
          </Form.Item>
          <Form.Item name="city" label={t('cityExact')} rules={[rules.city!]}>
            <Input maxLength={catalogLimits.city} />
          </Form.Item>
          <Form.Item name="iataCode" label={t('iataCode')} rules={[rules.iataCode!]}>
            <Input maxLength={catalogLimits.iataCode} />
          </Form.Item>
        </>
      ) : (
        <Form.Item name="transportMode" label={t('transportMode')}>
          <Select
            allowClear
            options={transportModes.map((value) => ({ value, label: t(`modes.${value}`) }))}
          />
        </Form.Item>
      )}
      {global && (
        <Form.Item
          name="organizationId"
          label={t('organizationFilter')}
          rules={[rules.organizationId!]}
        >
          <Input placeholder={t('allOrganizations')} />
        </Form.Item>
      )}
      <div className="catalog-filter-actions">
        <Button type="primary" htmlType="submit">
          {t('apply')}
        </Button>
        <Button onClick={onReset}>{t('reset')}</Button>
      </div>
    </Form>
  );
}
