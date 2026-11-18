import { Alert, Button, Card, Form, Input, Modal, Space, Typography } from 'antd';
import type { FormInstance } from 'antd';
import type { Rule } from 'antd/es/form';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo, CreateShipment } from '../../interfaces/api';
import { shipmentLimits } from '../../constants/shipments';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { PageTitle } from '../../shared/ui/PageTitle';
import { useTranslatedValidation } from '../../hooks/useTranslatedValidation';

interface Props {
  editing: boolean;
  global: boolean;
  owner: string;
  form: FormInstance<CreateShipment>;
  initialValues: Partial<CreateShipment>;
  busy: boolean;
  error?: ApiErrorInfo | null;
  remoteChanged?: boolean;
  noChanges?: boolean;
  rules: Record<string, Rule>;
  originControl: ReactNode;
  destinationControl: ReactNode;
  onValuesChange?: (changed: Partial<CreateShipment>) => void;
  onSubmit: (values: CreateShipment) => Promise<void>;
  onCancel: () => void;
}
export function ShipmentForm({
  editing,
  global,
  owner,
  form,
  initialValues,
  busy,
  error,
  remoteChanged,
  noChanges,
  rules,
  originControl,
  destinationControl,
  onValuesChange,
  onSubmit,
  onCancel,
}: Props) {
  const { t } = useTranslation('shipments');
  useTranslatedValidation(form);
  const content = (
    <>
      {remoteChanged && <Alert type="warning" showIcon message={t('remoteChanged')} />}
      {noChanges && <Alert type="info" showIcon message={t('noChanges')} />}
      <ApiFeedback
        error={error}
        messageKey={
          error?.code === 'CONFLICT'
            ? 'shipments:referenceConflict'
            : error?.status === 422
              ? 'shipments:routeRejected'
              : undefined
        }
      />
      <Form<CreateShipment>
        form={form}
        name={editing ? 'edit-shipment' : 'create-shipment'}
        layout="vertical"
        requiredMark={false}
        initialValues={initialValues}
        disabled={busy}
        onValuesChange={onValuesChange}
        onFinish={(values) => {
          void onSubmit(values);
        }}
      >
        {global && !editing ? (
          <Form.Item
            name="organizationId"
            label={t('catalog:organizationOwner')}
            extra={t('catalog:organizationHelp')}
            rules={[rules.organizationId!]}
          >
            <Input />
          </Form.Item>
        ) : (
          <p>
            {t('catalog:organizationOwner')}: <span className="resource-id">{owner}</span>
          </p>
        )}
        <Form.Item
          name="referenceNumber"
          label={t('referenceNumber')}
          rules={[rules.referenceNumber!]}
        >
          <Input maxLength={shipmentLimits.referenceNumber} autoFocus />
        </Form.Item>
        <div className="shipment-endpoints">
          <Form.Item name="originLocationId" label={t('origin')} rules={[rules.originLocationId!]}>
            {originControl}
          </Form.Item>
          <Form.Item
            name="destinationLocationId"
            label={t('destination')}
            rules={[rules.destinationLocationId!]}
          >
            {destinationControl}
          </Form.Item>
        </div>
        <Form.Item name="description" label={t('description')} rules={[rules.description!]}>
          <Input.TextArea maxLength={shipmentLimits.description} rows={4} showCount />
        </Form.Item>
        <p className="shipment-reference-help">{t(editing ? 'editHelp' : 'draftHelp')}</p>
        <div className="catalog-form-actions">
          <Space>
            <Button onClick={onCancel} disabled={busy}>
              {t('catalog:cancel')}
            </Button>
            <Button type="primary" htmlType="submit" loading={busy}>
              {t(editing ? 'save' : 'createDraft')}
            </Button>
          </Space>
        </div>
      </Form>
    </>
  );
  return editing ? (
    <Modal
      open
      title={t('edit')}
      onCancel={onCancel}
      footer={null}
      closable={!busy}
      maskClosable={!busy}
      keyboard={!busy}
      width={760}
    >
      {content}
    </Modal>
  ) : (
    <section className="catalog-page shipment-form-page">
      <PageTitle title={t('create')} />
      <div className="catalog-heading">
        <div>
          <span className="eyebrow">{t('eyebrow')}</span>
          <Typography.Title level={1}>{t('create')}</Typography.Title>
          <Typography.Paragraph>{t('draftHelp')}</Typography.Paragraph>
        </div>
      </div>
      <Card>{content}</Card>
    </section>
  );
}
