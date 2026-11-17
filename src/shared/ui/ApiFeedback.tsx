import { ExclamationCircleFilled } from '@ant-design/icons';
import { Alert, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo } from '../../interfaces/api';

export function ApiFeedback({
  error,
  messageKey,
}: {
  error: ApiErrorInfo | null | undefined;
  messageKey?: string;
}) {
  const { t } = useTranslation();
  if (!error) return null;
  const key = `errors.${error.code}`;
  const message = messageKey ? t(messageKey) : t(key, { defaultValue: t('errors.UNKNOWN') });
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
