import { Alert, Button, Form, Input, Modal, Select, Space } from 'antd';
import type { FormInstance } from 'antd';
import type { Rule } from 'antd/es/form';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo, CreateUser, UserRole } from '../../interfaces/api';
import { authLimits } from '../../constants/validation';
import { PasswordField } from '../../shared/ui/PasswordField';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { useTranslatedValidation } from '../../hooks/useTranslatedValidation';
interface Props {
  form: FormInstance<CreateUser>;
  global: boolean;
  owner: string;
  initialOwner?: string;
  roles: readonly UserRole[];
  rules: Record<string, Rule>;
  busy: boolean;
  allowed: boolean;
  error?: ApiErrorInfo | null;
  onSubmit: (values: CreateUser) => Promise<void>;
  onClose: () => void;
}
export function UserCreateForm({
  form,
  global,
  owner,
  initialOwner,
  roles,
  rules,
  busy,
  allowed,
  error,
  onSubmit,
  onClose,
}: Props) {
  const { t } = useTranslation('users');
  useTranslatedValidation(form);
  return (
    <Modal
      open
      title={t('create')}
      footer={null}
      width={680}
      onCancel={onClose}
      closable={!busy}
      maskClosable={!busy}
      keyboard={!busy}
    >
      <p>{t('createDescription')}</p>
      {!allowed && <Alert type="warning" message={t('accessChanged')} />}
      <ApiFeedback
        error={error}
        messageKey={
          error?.status === 409
            ? 'users:emailConflict'
            : error?.status === 404
              ? 'users:organizationUnavailable'
              : undefined
        }
      />
      <Form<CreateUser>
        form={form}
        name="create-user"
        noValidate
        layout="vertical"
        requiredMark={false}
        disabled={busy || !allowed}
        initialValues={global ? { organizationId: initialOwner } : {}}
        onFinish={(values) => {
          void onSubmit(values);
        }}
        scrollToFirstError
      >
        {global ? (
          <Form.Item
            name="organizationId"
            label={t('catalog:organizationOwner')}
            extra={t('createOrganizationHelp')}
            rules={[rules.organizationId!]}
          >
            <Input placeholder={t('organizationPlaceholder')} />
          </Form.Item>
        ) : (
          <div className="user-owner">
            <strong>{t('catalog:organizationOwner')}</strong>
            <span className="resource-id">{owner}</span>
          </div>
        )}
        <div className="catalog-form-grid">
          <Form.Item name="firstName" label={t('auth:signup.firstName')} rules={[rules.firstName!]}>
            <Input maxLength={authLimits.name} autoComplete="off" />
          </Form.Item>
          <Form.Item name="lastName" label={t('auth:signup.lastName')} rules={[rules.lastName!]}>
            <Input maxLength={authLimits.name} autoComplete="off" />
          </Form.Item>
        </div>
        <Form.Item name="email" label={t('auth:email')} rules={[rules.email!]}>
          <Input type="email" maxLength={authLimits.email} autoComplete="off" />
        </Form.Item>
        <Form.Item name="role" label={t('common:role')} rules={[rules.role!]}>
          <Select
            options={roles.map((value) => ({ value, label: t(`common:roles.${value}`) }))}
            getPopupContainer={(trigger) => trigger.parentElement ?? trigger}
          />
        </Form.Item>
        <Form.Item
          name="password"
          label={t('auth:password')}
          extra={t('auth:signup.passwordHelp')}
          rules={[rules.password!]}
        >
          <PasswordField maxLength={authLimits.password} autoComplete="new-password" />
        </Form.Item>
        <div className="catalog-form-actions">
          <Space>
            <Button onClick={onClose} disabled={busy}>
              {t('catalog:cancel')}
            </Button>
            <Button type="primary" htmlType="submit" loading={busy} disabled={!allowed}>
              {t('submit')}
            </Button>
          </Space>
        </div>
      </Form>
    </Modal>
  );
}
