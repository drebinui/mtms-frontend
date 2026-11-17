import { routes } from '../../constants/routes';
import { authLimits } from '../../constants/validation';
import type { ReactNode } from 'react';
import type { Rule } from 'antd/es/form';
import { Button, Form, Input, Typography } from 'antd';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { SignupInput } from '../../interfaces/api';
import { PasswordField } from '../../shared/ui/PasswordField';
import { PageTitle } from '../../shared/ui/PageTitle';
import { useTranslatedValidation } from '../../hooks/useTranslatedValidation';
interface Props {
  busy: boolean;
  disabled: boolean;
  submit: (values: SignupInput) => Promise<void>;
  rules: Record<keyof SignupInput, Rule>;
  notice: ReactNode;
  feedback: ReactNode;
}
export function SignupForm({ busy, disabled, submit, rules, notice, feedback }: Props) {
  const { t } = useTranslation();
  const [form] = Form.useForm<SignupInput>();
  useTranslatedValidation(form);
  return (
    <section className="auth-form-section signup-form">
      <PageTitle title={t('auth:signup.title')} />
      <div className="auth-heading">
        <Typography.Title level={1}>{t('auth:signup.title')}</Typography.Title>
        <Typography.Paragraph>{t('auth:signup.description')}</Typography.Paragraph>
      </div>
      {notice}
      {feedback}
      <Form<SignupInput>
        form={form}
        noValidate
        layout="vertical"
        requiredMark={false}
        onFinish={(values) => {
          void submit(values);
        }}
        autoComplete="on"
        disabled={disabled}
        scrollToFirstError
        name="signup"
      >
        <Form.Item
          label={t('auth:signup.companyName')}
          name="organizationName"
          rules={[rules.organizationName]}
        >
          <Input autoComplete="organization" maxLength={authLimits.organizationName} autoFocus />
        </Form.Item>
        <div className="auth-name-grid">
          <Form.Item label={t('auth:signup.firstName')} name="firstName" rules={[rules.firstName]}>
            <Input autoComplete="given-name" maxLength={authLimits.name} />
          </Form.Item>
          <Form.Item label={t('auth:signup.lastName')} name="lastName" rules={[rules.lastName]}>
            <Input autoComplete="family-name" maxLength={authLimits.name} />
          </Form.Item>
        </div>
        <Form.Item label={t('auth:email')} name="email" rules={[rules.email]}>
          <Input type="email" autoComplete="username" maxLength={authLimits.email} />
        </Form.Item>
        <Form.Item
          label={t('auth:password')}
          extra={t('auth:signup.passwordHelp')}
          name="password"
          rules={[rules.password]}
        >
          <PasswordField autoComplete="new-password" maxLength={authLimits.password} />
        </Form.Item>
        <Button
          type="primary"
          htmlType="submit"
          block
          loading={busy}
          icon={<ArrowRightOutlined aria-hidden="true" />}
          iconPosition="end"
        >
          {t('auth:signup.submit')}
        </Button>
      </Form>
      <p className="auth-switch">
        {t('auth:signup.existingAccount')}{' '}
        <Link to={routes.login}>{t('auth:signup.loginLink')}</Link>
      </p>
    </section>
  );
}
