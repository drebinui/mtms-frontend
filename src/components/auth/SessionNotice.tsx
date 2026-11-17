import { ExclamationCircleFilled } from '@ant-design/icons';
import { Alert, Button, Space } from 'antd';
import { useTranslation } from 'react-i18next';
interface Props {
  pending: boolean;
  uncertain: boolean;
  capability: boolean;
  description: string;
  unconfirmed: boolean;
  onRetry: () => Promise<void>;
}
export function SessionNotice({
  pending,
  uncertain,
  capability,
  description,
  unconfirmed,
  onRetry,
}: Props) {
  const { t } = useTranslation();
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
          {pending && unconfirmed && <span>{t('uncertainDescription')}</span>}
          {!uncertain && !capability && (
            <Button
              onClick={() => {
                void onRetry();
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
