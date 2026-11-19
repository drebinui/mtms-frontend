import { Alert, Button, Form, InputNumber, Modal, Select, Space } from 'antd';
import type { FormInstance } from 'antd';
import type { Rule } from 'antd/es/form';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo } from '../../interfaces/api';
import type { LegFormValues } from '../../interfaces/operations';
import { legDateFields, legLimits } from '../../constants/operations';
import { transportModes } from '../../constants/catalog';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { UtcDateInput } from '../../shared/ui/UtcDateInput';
import { useTranslatedValidation } from '../../hooks/useTranslatedValidation';
interface Props {
  form: FormInstance<LegFormValues>;
  initialValues: Partial<LegFormValues>;
  editing: boolean;
  closed: boolean;
  draft: boolean;
  busy: boolean;
  remoteChanged: boolean;
  noChanges: boolean;
  error?: ApiErrorInfo | null;
  localError?: string | null;
  rules: Record<string, Rule>;
  timeZone: string;
  origin: ReactNode;
  destination: ReactNode;
  carrier: ReactNode;
  onValuesChange: (changed: Partial<LegFormValues>) => void;
  onSubmit: (values: LegFormValues) => Promise<void>;
  onClose: () => void;
}
export function LegForm({
  form,
  initialValues,
  editing,
  closed,
  draft,
  busy,
  remoteChanged,
  noChanges,
  error,
  localError,
  rules,
  timeZone,
  origin,
  destination,
  carrier,
  onValuesChange,
  onSubmit,
  onClose,
}: Props) {
  const { t } = useTranslation('operations');
  useTranslatedValidation(form);
  return (
    <Modal
      open
      title={t(editing ? 'editLeg' : 'addLeg')}
      footer={null}
      width={800}
      closable={!busy}
      maskClosable={!busy}
      keyboard={!busy}
      onCancel={onClose}
    >
      {closed && <Alert type="warning" message={t('closedParent')} />}
      {remoteChanged && <Alert type="warning" message={t('shipments:remoteChanged')} />}
      {noChanges && <Alert type="info" message={t('shipments:noChanges')} />}
      {localError && <Alert type="warning" message={t(localError)} />}
      <ApiFeedback
        error={error}
        messageKey={
          error?.code === 'CONFLICT'
            ? 'operations:sequenceConflict'
            : error?.status === 422
              ? 'operations:ruleRejected'
              : undefined
        }
      />
      <Form<LegFormValues>
        form={form}
        name={editing ? 'edit-leg' : 'create-leg'}
        layout="vertical"
        initialValues={initialValues}
        requiredMark={false}
        disabled={busy || closed}
        onValuesChange={onValuesChange}
        onFinish={(values) => {
          void onSubmit(values);
        }}
      >
        <div className="catalog-form-grid">
          <Form.Item
            name="sequence"
            label={t('sequence')}
            extra={t('sequenceHelp')}
            rules={[rules.sequence!]}
          >
            <InputNumber
              min={1}
              max={legLimits.sequence}
              precision={0}
              disabled={busy || closed || (editing && !draft)}
            />
          </Form.Item>
          <Form.Item
            name="transportMode"
            label={t('catalog:transportMode')}
            rules={[rules.transportMode!]}
          >
            <Select
              getPopupContainer={(trigger) => trigger.parentElement ?? trigger}
              options={transportModes.map((value) => ({
                value,
                label: t(`catalog:modes.${value}`),
              }))}
            />
          </Form.Item>
        </div>
        <div className="shipment-endpoints">
          <Form.Item
            name="originLocationId"
            label={t('shipments:origin')}
            rules={[rules.originLocationId!]}
          >
            {origin}
          </Form.Item>
          <Form.Item
            name="destinationLocationId"
            label={t('shipments:destination')}
            rules={[rules.destinationLocationId!]}
          >
            {destination}
          </Form.Item>
        </div>
        <Form.Item
          name="carrierId"
          label={t('carrier')}
          dependencies={['transportMode']}
          rules={[rules.carrierId!]}
          extra={t('carrierHelp')}
        >
          {carrier}
        </Form.Item>
        <div className="catalog-form-grid">
          {legDateFields
            .filter((name) => editing || !name.startsWith('actual'))
            .map((name) => (
              <Form.Item
                key={name}
                name={name}
                label={t(name)}
                dependencies={
                  name.endsWith('ArrivalAt') ? [name.replace('Arrival', 'Departure')] : []
                }
                rules={[rules[name]!]}
              >
                <UtcDateInput timeZone={timeZone} />
              </Form.Item>
            ))}
        </div>
        <p className="shipment-reference-help">{t('legSaveHelp')}</p>
        <div className="catalog-form-actions">
          <Space>
            <Button onClick={onClose} disabled={busy}>
              {t('catalog:cancel')}
            </Button>
            <Button type="primary" htmlType="submit" loading={busy} disabled={closed}>
              {t(editing ? 'shipments:save' : 'saveLeg')}
            </Button>
          </Space>
        </div>
      </Form>
    </Modal>
  );
}
