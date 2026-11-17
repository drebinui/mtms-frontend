import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SignupInput } from '../../interfaces/api';
import { useSession } from '../../hooks/useSession';
import { signupSchema } from '../../services/authSchemas';
import { fieldRule } from '../../utils/formValidation';
import { SignupForm } from '../../components/auth/SignupForm';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { SessionNotice } from './SessionNoticeContainer';
export default function SignupContainer() {
  const { t } = useTranslation();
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
    <SignupForm
      busy={busy}
      disabled={disabled}
      submit={submit}
      rules={{
        organizationName: fieldRule(signupSchema.shape.organizationName, t),
        firstName: fieldRule(signupSchema.shape.firstName, t),
        lastName: fieldRule(signupSchema.shape.lastName, t),
        email: fieldRule(signupSchema.shape.email, t),
        password: fieldRule(signupSchema.shape.password, t),
      }}
      notice={<SessionNotice />}
      feedback={
        submitted && status !== 'unavailable' && status !== 'signedOutPendingRevocation' ? (
          <ApiFeedback
            error={error}
            messageKey={error?.status === 409 ? 'auth:signup.duplicateEmail' : undefined}
          />
        ) : null
      }
    />
  );
}
