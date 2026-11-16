import { ExclamationCircleFilled } from '@ant-design/icons';
import { Alert, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ApiError } from '../../api/errors';

export function ApiFeedback({
  error,
  context,
}: {
  error: ApiError | null | undefined;
  context?: 'login' | 'signup';
}) {
  const { t } = useTranslation();
  if (!error) return null;
  const override =
    context === 'login' && error.status === 401
      ? 'auth:login.invalidCredentials'
      : context === 'signup' && error.status === 409
        ? 'auth:signup.duplicateEmail'
        : null;
  const key = `errors.${error.code}`;
  const message = override ? t(override) : t(key, { defaultValue: t('errors.UNKNOWN') });
  return (
    <div className="api-feedback">
      <Alert
        type="error"
        showIcon
        icon={<ExclamationCircleFilled aria-hidden="true" />}
        message={message}
        description={
          <>
            {error.retryAfterSeconds !== undefined && (
              <div>{t('retryAfter', { seconds: error.retryAfterSeconds })}</div>
            )}
            {error.requestId && (
              <Typography.Text className="request-reference">
                {t('requestId', { id: error.requestId })}
              </Typography.Text>
            )}
          </>
        }
      />
    </div>
  );
}
