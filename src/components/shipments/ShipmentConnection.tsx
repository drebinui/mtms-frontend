import { Button, Space, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import type { RealtimeStatus } from '../../interfaces/realtime';
export function ShipmentConnection({
  status,
  onReconnect,
}: {
  status: RealtimeStatus;
  onReconnect: () => void;
}) {
  const { t } = useTranslation('shipments');
  const offline = status === 'offline' || status === 'idle';
  return (
    <div className="shipment-connection" role="status" aria-live="polite">
      <Space wrap>
        <Tag color={status === 'live' ? 'success' : offline ? 'warning' : 'processing'}>
          {t(`realtime.${offline ? 'offline' : status}`)}
        </Tag>
        <span>{t(offline ? 'realtime.fallback' : 'realtime.scope')}</span>
        {offline && (
          <Button size="small" onClick={onReconnect}>
            {t('realtime.reconnect')}
          </Button>
        )}
      </Space>
    </div>
  );
}
