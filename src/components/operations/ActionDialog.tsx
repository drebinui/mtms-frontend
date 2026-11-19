import { Alert, Button, Form, Input, Modal, Space } from 'antd';
import type { ReactNode } from 'react';
import type { Rule } from 'antd/es/form';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo } from '../../interfaces/api';
import { legLimits } from '../../constants/operations';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { useTranslatedValidation } from '../../hooks/useTranslatedValidation';
export interface ActionValues {
  carrierId?: string | null;
  description?: string | null;
}
interface Props {
  title: string;
  description: string;
  cancelAction: boolean;
  carrierControl?: ReactNode;
  withDescription: boolean;
  initialCarrier?: string | null;
  busy: boolean;
  blocked: boolean;
  noChanges: boolean;
  onValuesChange: () => void;
  error?: ApiErrorInfo | null;
  rules: Record<string, Rule>;
  onSubmit: (values: ActionValues) => Promise<void>;
  onClose: () => void;
}
export function ActionDialog({
  title,
  description,
  cancelAction,
  carrierControl,
  withDescription,
  initialCarrier,
  busy,
  blocked,
  noChanges,
  onValuesChange,
  error,
  rules,
  onSubmit,
  onClose,
}: Props) {
  const { t } = useTranslation('operations');
  const [form] = Form.useForm<ActionValues>();
  useTranslatedValidation(form);
  return (
    <Modal
      open
      title={title}
      footer={null}
      onCancel={onClose}
      closable={!busy}
      maskClosable={!busy}
      keyboard={!busy}
    >
      <Alert type={cancelAction ? 'warning' : 'info'} showIcon message={description} />
      {blocked && <p>{t('actionBlocked')}</p>}
      {noChanges && <Alert type="info" message={t('shipments:noChanges')} />}
      <ApiFeedback
        error={error}
        messageKey={error?.status === 422 ? 'operations:ruleRejected' : undefined}
      />
      <Form<ActionValues>
        form={form}
        name="operation-command"
        layout="vertical"
        requiredMark={false}
        disabled={busy || blocked}
        initialValues={{ carrierId: initialCarrier }}
        onValuesChange={onValuesChange}
        onFinish={(values) => {
          void onSubmit(values);
        }}
      >
        {carrierControl && (
          <Form.Item name="carrierId" label={t('carrier')} rules={[rules.carrierId!]}>
            {carrierControl}
          </Form.Item>
        )}
        {withDescription && (
          <Form.Item
            name="description"
            label={t('commandDescription')}
            rules={[rules.description!]}
          >
            <Input.TextArea rows={3} maxLength={legLimits.description} />
          </Form.Item>
        )}
        <div className="catalog-form-actions">
          <Space>
            <Button onClick={onClose} disabled={busy}>
              {t('catalog:cancel')}
            </Button>
            <Button
              type="primary"
              danger={cancelAction}
              htmlType="submit"
              loading={busy}
              disabled={blocked}
            >
              {t(cancelAction ? 'confirmCancel' : 'confirmAction')}
            </Button>
          </Space>
        </div>
      </Form>
    </Modal>
  );
}
