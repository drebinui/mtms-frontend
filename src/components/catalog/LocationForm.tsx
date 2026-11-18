import { Button, Form, Input, InputNumber, Modal, Select, Space } from 'antd';
import type { Rule } from 'antd/es/form';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo, CreateLocation } from '../../interfaces/api';
import { catalogLimits, locationTypes } from '../../constants/catalog';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { useTranslatedValidation } from '../../hooks/useTranslatedValidation';

interface Props {
  global: boolean;
  organizationId: string;
  busy: boolean;
  error?: ApiErrorInfo | null;
  rules: Record<string, Rule>;
  onSubmit: (values: CreateLocation) => Promise<void>;
  onCancel: () => void;
}
export function LocationForm({
  global,
  organizationId,
  busy,
  error,
  rules,
  onSubmit,
  onCancel,
}: Props) {
  const { t } = useTranslation('catalog');
  const [form] = Form.useForm<CreateLocation>();
  useTranslatedValidation(form);
  return (
    <Modal
      open
      title={t('locations.create')}
      footer={null}
      onCancel={onCancel}
      closable={!busy}
      maskClosable={!busy}
      keyboard={!busy}
      width={640}
    >
      <p>{t('privateCreation')}</p>
      <ApiFeedback
        error={error}
        messageKey={error?.code === 'CONFLICT' ? 'catalog:iataConflict' : undefined}
      />
      <Form<CreateLocation>
        form={form}
        name="create-location"
        layout="vertical"
        requiredMark={false}
        disabled={busy}
        initialValues={global ? { organizationId } : {}}
        onFinish={(values) => {
          void onSubmit(values);
        }}
      >
        {global && (
          <Form.Item
            name="organizationId"
            label={t('organizationOwner')}
            extra={t('organizationHelp')}
            rules={[rules.organizationId!]}
          >
            <Input />
          </Form.Item>
        )}
        <Form.Item name="name" label={t('name')} rules={[rules.name!]}>
          <Input maxLength={catalogLimits.name} autoFocus />
        </Form.Item>
        <div className="catalog-form-grid">
          <Form.Item name="type" label={t('type')} rules={[rules.type!]}>
            <Select
              getPopupContainer={(trigger) => trigger.parentElement ?? trigger}
              options={locationTypes.map((value) => ({
                value,
                label: t(`locationTypes.${value}`),
              }))}
            />
          </Form.Item>
          <Form.Item name="countryCode" label={t('countryCode')} rules={[rules.countryCode!]}>
            <Input maxLength={catalogLimits.countryCode} placeholder={t('countryPlaceholder')} />
          </Form.Item>
          <Form.Item name="city" label={t('city')} rules={[rules.city!]}>
            <Input maxLength={catalogLimits.city} />
          </Form.Item>
          <Form.Item
            name="iataCode"
            label={t('iataCode')}
            dependencies={['type']}
            rules={[rules.iataCode!]}
            extra={t('iataHelp')}
          >
            <Input maxLength={catalogLimits.iataCode} />
          </Form.Item>
          <Form.Item name="latitude" label={t('latitude')} rules={[rules.latitude!]}>
            <InputNumber min={-90} max={90} />
          </Form.Item>
          <Form.Item name="longitude" label={t('longitude')} rules={[rules.longitude!]}>
            <InputNumber min={-180} max={180} />
          </Form.Item>
        </div>
        <div className="catalog-form-actions">
          <Space>
            <Button onClick={onCancel}>{t('cancel')}</Button>
            <Button type="primary" htmlType="submit" loading={busy}>
              {t('save')}
            </Button>
          </Space>
        </div>
      </Form>
    </Modal>
  );
}
