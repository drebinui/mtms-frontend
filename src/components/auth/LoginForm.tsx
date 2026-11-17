import { routes } from '../../constants/routes';
import { authLimits } from '../../constants/validation';
import type { ReactNode } from 'react';
import type { Rule } from 'antd/es/form';
import { Button, Form, Input, Typography } from 'antd';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { LoginInput } from '../../interfaces/api';
import { PasswordField } from '../../shared/ui/PasswordField';
import { PageTitle } from '../../shared/ui/PageTitle';
import { useTranslatedValidation } from '../../hooks/useTranslatedValidation';
interface Props {
  busy: boolean;
  disabled: boolean;
  submit: (values: LoginInput) => Promise<void>;
  rules: Record<keyof LoginInput, Rule>;
  notice: ReactNode;
  feedback: ReactNode;
}
export function LoginForm({ busy, disabled, submit, rules, notice, feedback }: Props) {
  const { t } = useTranslation();
  const [form] = Form.useForm<LoginInput>();
  useTranslatedValidation(form);
  return (
    <section className="auth-form-section">
      <PageTitle title={t('auth:login.title')} />
      <div className="auth-heading">
        <Typography.Title level={1}>{t('auth:login.title')}</Typography.Title>
        <Typography.Paragraph>{t('auth:login.description')}</Typography.Paragraph>
      </div>
      {notice}
      {feedback}
      <Form<LoginInput>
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
        name="login"
      >
        <Form.Item label={t('auth:email')} name="email" rules={[rules.email]}>
          <Input type="email" autoComplete="username" maxLength={authLimits.email} autoFocus />
        </Form.Item>
        <Form.Item label={t('auth:password')} name="password" rules={[rules.password]}>
          <PasswordField autoComplete="current-password" maxLength={authLimits.password} />
        </Form.Item>
        <Button
          type="primary"
          htmlType="submit"
          block
          loading={busy}
          icon={<ArrowRightOutlined aria-hidden="true" />}
          iconPosition="end"
        >
          {t('auth:login.submit')}
        </Button>
      </Form>
      <p className="auth-switch">
        {t('auth:login.noAccount')} <Link to={routes.signup}>{t('auth:login.signupLink')}</Link>
      </p>
    </section>
  );
}
