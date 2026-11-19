import { Button, Space, Tooltip } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ShipmentStatus } from '../../interfaces/api';
interface Props {
  targets: readonly ShipmentStatus[];
  blocked: readonly ShipmentStatus[];
  onAction: (status: ShipmentStatus) => void;
}
export function LifecycleActions({ targets, blocked, onAction }: Props) {
  const { t } = useTranslation('operations');
  return (
    <Space wrap>
      {targets.map((status) => (
        <Tooltip
          key={status}
          title={
            blocked.includes(status)
              ? t(status === 'COMPLETED' ? 'completionHelp' : 'planningHelp')
              : undefined
          }
        >
          <span>
            <Button
              danger={status === 'CANCELLED'}
              type={status === 'CANCELLED' ? 'default' : 'primary'}
              disabled={blocked.includes(status)}
              onClick={() => onAction(status)}
            >
              {t(`shipmentActions.${status}`)}
            </Button>
          </span>
        </Tooltip>
      ))}
    </Space>
  );
}
