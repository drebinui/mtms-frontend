import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LoginInput } from '../../interfaces/api';
import { useSession } from '../../hooks/useSession';
import { loginSchema } from '../../services/authSchemas';
import { fieldRule } from '../../utils/formValidation';
import { LoginForm } from '../../components/auth/LoginForm';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { SessionNotice } from './SessionNoticeContainer';
export default function LoginContainer() {
  const { t } = useTranslation();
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
    <LoginForm
      busy={busy}
      disabled={disabled}
      submit={submit}
      rules={{
        email: fieldRule(loginSchema.shape.email, t),
        password: fieldRule(loginSchema.shape.password, t),
      }}
      notice={<SessionNotice />}
      feedback={
        submitted && status !== 'unavailable' && status !== 'signedOutPendingRevocation' ? (
          <ApiFeedback
            error={error}
            messageKey={error?.status === 401 ? 'auth:login.invalidCredentials' : undefined}
          />
        ) : null
      }
    />
  );
}
