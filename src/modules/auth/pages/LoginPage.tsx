import { useRef, useState } from 'react';
import { Button, Form, Input, Typography } from 'antd';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { LoginInput } from '../../../api/types';
import { useSession } from '../session';
import { loginSchema } from '../schemas';
import { ApiFeedback } from '../../../shared/ui/ApiFeedback';
import { PasswordField } from '../../../shared/ui/PasswordField';
import { PageTitle } from '../../../shared/ui/PageTitle';
import { SessionNotice } from '../../../shared/ui/SessionNotice';
import { fieldRule, useTranslatedValidation } from './form-validation';

export default function LoginPage() {
  const { t } = useTranslation();
  const [form] = Form.useForm<LoginInput>();
  useTranslatedValidation(form);
  const { status, error, manager } = useSession();
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submissionPending = useRef(false);
  const busy = submitting || status === 'authenticating' || status === 'loggingOut';
  const disabled = busy || status === 'unavailable' || status === 'signedOutPendingRevocation';
  const submit = async (values: LoginInput) => {
    const parsed = loginSchema.safeParse(values);
    if (!parsed.success || submissionPending.current) return;
    submissionPending.current = true;
    setSubmitting(true);
    setSubmitted(true);
    try {
      await manager.login(parsed.data);
    } finally {
      submissionPending.current = false;
      setSubmitting(false);
    }
  };
  return (
    <section className="auth-form-section">
      <PageTitle title={t('auth:login.title')} />
      <div className="auth-heading">
        <Typography.Title level={1}>{t('auth:login.title')}</Typography.Title>
        <Typography.Paragraph>{t('auth:login.description')}</Typography.Paragraph>
      </div>
      <SessionNotice />
      {submitted && status !== 'unavailable' && status !== 'signedOutPendingRevocation' && (
        <ApiFeedback error={error} context="login" />
      )}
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
        <Form.Item
          label={t('auth:email')}
          name="email"
          rules={[fieldRule(loginSchema.shape.email, t)]}
        >
          <Input type="email" autoComplete="username" maxLength={254} autoFocus />
        </Form.Item>
        <Form.Item
          label={t('auth:password')}
          name="password"
          rules={[fieldRule(loginSchema.shape.password, t)]}
        >
          <PasswordField autoComplete="current-password" maxLength={128} />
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
        {t('auth:login.noAccount')} <Link to="/signup">{t('auth:login.signupLink')}</Link>
      </p>
    </section>
  );
}
