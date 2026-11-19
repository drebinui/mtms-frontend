import { useEffect } from 'react';
import { Button, Form, Select } from 'antd';
import { useTranslation } from 'react-i18next';
import type { EventFilters, Leg, LegFilters } from '../../interfaces/api';
import { eventTypes, legStatuses } from '../../constants/operations';
import { transportModes } from '../../constants/catalog';
interface Props {
  history?: boolean;
  values: LegFilters & EventFilters;
  legs: readonly Leg[];
  onApply: (values: LegFilters & EventFilters) => void;
  onReset: () => void;
}
export function OperationsFilters({ history, values, legs, onApply, onReset }: Props) {
  const { t } = useTranslation('operations');
  const [form] = Form.useForm<LegFilters & EventFilters>();
  useEffect(() => {
    form.setFieldsValue({
      status: undefined,
      transportMode: undefined,
      eventType: undefined,
      shipmentLegId: undefined,
      ...values,
    });
  }, [form, values]);
  const options = legs.map((leg) => ({
    value: leg.id,
    label: t('legNumber', { sequence: leg.sequence }),
  }));
  if (values.shipmentLegId && !options.some((option) => option.value === values.shipmentLegId))
    options.unshift({ value: values.shipmentLegId, label: values.shipmentLegId });
  return (
    <Form
      form={form}
      layout="vertical"
      className="catalog-filters"
      name={history ? 'history-filters' : 'legs-filters'}
      onFinish={onApply}
    >
      {history ? (
        <>
          <Form.Item name="eventType" label={t('eventType')}>
            <Select
              allowClear
              options={eventTypes.map((value) => ({ value, label: t(`eventTypes.${value}`) }))}
            />
          </Form.Item>
          <Form.Item name="shipmentLegId" label={t('legFilter')}>
            <Select allowClear options={options} />
          </Form.Item>
        </>
      ) : (
        <>
          <Form.Item name="status" label={t('legStatus')}>
            <Select
              allowClear
              options={legStatuses.map((value) => ({ value, label: t(`legStatuses.${value}`) }))}
            />
          </Form.Item>
          <Form.Item name="transportMode" label={t('catalog:transportMode')}>
            <Select
              allowClear
              options={transportModes.map((value) => ({
                value,
                label: t(`catalog:modes.${value}`),
              }))}
            />
          </Form.Item>
        </>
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
