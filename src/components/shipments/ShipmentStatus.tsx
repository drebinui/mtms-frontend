import { Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ShipmentStatus as Status } from '../../interfaces/api';
import { shipmentStatusColors } from '../../constants/shipments';

export function ShipmentStatus({ status }: { status: Status }) {
  const { t } = useTranslation('shipments');
  return <Tag color={shipmentStatusColors[status]}>{t(`statuses.${status}`)}</Tag>;
}
