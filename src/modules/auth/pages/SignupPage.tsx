import { useRef, useState } from 'react';
import { Button, Form, Input, Typography } from 'antd';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { SignupInput } from '../../../api/types';
import { useSession } from '../session';
import { signupSchema } from '../schemas';
import { ApiFeedback } from '../../../shared/ui/ApiFeedback';
import { PasswordField } from '../../../shared/ui/PasswordField';
import { PageTitle } from '../../../shared/ui/PageTitle';
import { SessionNotice } from '../../../shared/ui/SessionNotice';
import { fieldRule, useTranslatedValidation } from './form-validation';

export default function SignupPage() {
  const { t } = useTranslation();
  const [form] = Form.useForm<SignupInput>();
  useTranslatedValidation(form);
  const { status, error, manager } = useSession();
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submissionPending = useRef(false);
  const busy = submitting || status === 'authenticating' || status === 'loggingOut';
  const disabled = busy || status === 'unavailable' || status === 'signedOutPendingRevocation';
  const submit = async (values: SignupInput) => {
    const parsed = signupSchema.safeParse(values);
    if (!parsed.success || submissionPending.current) return;
    submissionPending.current = true;
    setSubmitting(true);
    setSubmitted(true);
    try {
      await manager.signup(parsed.data);
    } finally {
      submissionPending.current = false;
      setSubmitting(false);
    }
  };
  return (
    <section className="auth-form-section signup-form">
      <PageTitle title={t('auth:signup.title')} />
      <div className="auth-heading">
        <Typography.Title level={1}>{t('auth:signup.title')}</Typography.Title>
        <Typography.Paragraph>{t('auth:signup.description')}</Typography.Paragraph>
      </div>
      <SessionNotice />
      {submitted && status !== 'unavailable' && status !== 'signedOutPendingRevocation' && (
        <ApiFeedback error={error} context="signup" />
      )}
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
          rules={[fieldRule(signupSchema.shape.organizationName, t)]}
        >
          <Input autoComplete="organization" maxLength={255} autoFocus />
        </Form.Item>
        <div className="auth-name-grid">
          <Form.Item
            label={t('auth:signup.firstName')}
            name="firstName"
            rules={[fieldRule(signupSchema.shape.firstName, t)]}
          >
            <Input autoComplete="given-name" maxLength={100} />
          </Form.Item>
          <Form.Item
            label={t('auth:signup.lastName')}
            name="lastName"
            rules={[fieldRule(signupSchema.shape.lastName, t)]}
          >
            <Input autoComplete="family-name" maxLength={100} />
          </Form.Item>
        </div>
        <Form.Item
          label={t('auth:email')}
          name="email"
          rules={[fieldRule(signupSchema.shape.email, t)]}
        >
          <Input type="email" autoComplete="username" maxLength={254} />
        </Form.Item>
        <Form.Item
          label={t('auth:password')}
          extra={t('auth:signup.passwordHelp')}
          name="password"
          rules={[fieldRule(signupSchema.shape.password, t)]}
        >
          <PasswordField autoComplete="new-password" maxLength={128} />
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
        {t('auth:signup.existingAccount')} <Link to="/login">{t('auth:signup.loginLink')}</Link>
      </p>
    </section>
  );
}
