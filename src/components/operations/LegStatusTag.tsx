import { Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import type { LegStatus } from '../../interfaces/api';
import { legStatusColors } from '../../constants/operations';
export function LegStatusTag({ status }: { status: LegStatus }) {
  const { t } = useTranslation('operations');
  return <Tag color={legStatusColors[status]}>{t(`legStatuses.${status}`)}</Tag>;
}
