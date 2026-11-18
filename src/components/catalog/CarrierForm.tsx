import { Button, Form, Input, Modal, Select, Space } from 'antd';
import type { Rule } from 'antd/es/form';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo, CreateCarrier } from '../../interfaces/api';
import { catalogLimits, transportModes } from '../../constants/catalog';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { useTranslatedValidation } from '../../hooks/useTranslatedValidation';

interface Props {
  global: boolean;
  organizationId: string;
  busy: boolean;
  error?: ApiErrorInfo | null;
  rules: Record<string, Rule>;
  onSubmit: (values: CreateCarrier) => Promise<void>;
  onCancel: () => void;
}
export function CarrierForm({
  global,
  organizationId,
  busy,
  error,
  rules,
  onSubmit,
  onCancel,
}: Props) {
  const { t } = useTranslation('catalog');
  const [form] = Form.useForm<CreateCarrier>();
  useTranslatedValidation(form);
  return (
    <Modal
      open
      title={t('carriers.create')}
      footer={null}
      onCancel={onCancel}
      closable={!busy}
      maskClosable={!busy}
      keyboard={!busy}
    >
      <p>{t('privateCreation')}</p>
      <ApiFeedback error={error} />
      <Form<CreateCarrier>
        form={form}
        name="create-carrier"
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
        <Form.Item name="transportMode" label={t('transportMode')} rules={[rules.transportMode!]}>
          <Select
            getPopupContainer={(trigger) => trigger.parentElement ?? trigger}
            options={transportModes.map((value) => ({ value, label: t(`modes.${value}`) }))}
          />
        </Form.Item>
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
