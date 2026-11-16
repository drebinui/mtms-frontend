import { ExclamationCircleFilled } from '@ant-design/icons';
import { Alert, Button, Space } from 'antd';
import { useTranslation } from 'react-i18next';
import { useSession } from '../../modules/auth/session';
export function SessionNotice() {
  const { t } = useTranslation();
  const { status, error, manager } = useSession();
  if (status !== 'unavailable' && status !== 'signedOutPendingRevocation') return null;
  const pending = status === 'signedOutPendingRevocation';
  const uncertain = error?.code === 'SESSION_UNCERTAIN' || error?.code === 'SESSION_BLOCKED';
  const capability = error?.code === 'CAPABILITY_UNAVAILABLE';
  const description = capability
    ? 'capabilityDescription'
    : uncertain
      ? 'uncertainDescription'
      : pending
        ? 'pendingDescription'
        : 'unavailableDescription';
  return (
    <Alert
      className="session-notice"
      showIcon
      icon={<ExclamationCircleFilled aria-hidden="true" />}
      type={pending ? 'warning' : 'error'}
      message={t(pending ? 'pendingTitle' : capability ? 'capabilityTitle' : 'unavailableTitle')}
      description={
        <Space direction="vertical" size={12}>
          <span>{t(description)}</span>
          {pending && error?.code === 'REVOCATION_UNCONFIRMED' && (
            <span>{t('uncertainDescription')}</span>
          )}
          {!uncertain && !capability && (
            <Button
              onClick={() => {
                void (pending ? manager.logout() : manager.retrySession());
              }}
            >
              {t('retry')}
            </Button>
          )}
        </Space>
      }
    />
  );
}
