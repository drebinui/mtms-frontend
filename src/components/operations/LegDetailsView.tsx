import { Button, Descriptions, Drawer, Space, Spin } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo, Carrier, Leg, LegStatus, Location } from '../../interfaces/api';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { formatInstant } from '../../shared/dates/time-zone';
import { legDateFields } from '../../constants/operations';
import { ShipmentLocation } from '../shipments/ShipmentLocation';
import { LegStatusTag } from './LegStatusTag';
interface Props {
  leg?: Leg;
  loading: boolean;
  unavailable: boolean;
  error?: ApiErrorInfo | null;
  canManage: boolean;
  targets: readonly LegStatus[];
  locations: ReadonlyMap<string, Location>;
  carriers: ReadonlyMap<string, Carrier>;
  timeZone: string;
  onEdit: () => void;
  onCommand: (status: LegStatus | 'carrier') => void;
  onHistory: () => void;
  onClose: () => void;
  onRetry: () => void;
}
export function LegDetailsView({
  leg,
  loading,
  unavailable,
  error,
  canManage,
  targets,
  locations,
  carriers,
  timeZone,
  onEdit,
  onCommand,
  onHistory,
  onClose,
  onRetry,
}: Props) {
  const { t, i18n } = useTranslation('operations');
  return (
    <Drawer
      open
      title={leg ? t('legNumber', { sequence: leg.sequence }) : t('legDetails')}
      onClose={onClose}
      width={640}
    >
      {loading && <Spin />}
      <ApiFeedback error={error} />
      {unavailable && <p>{t('legUnavailable')}</p>}
      {!leg && error && <Button onClick={onRetry}>{t('common:retry')}</Button>}
      {leg && (
        <>
          <LegStatusTag status={leg.status} />
          <Descriptions
            column={1}
            layout="vertical"
            colon={false}
            items={[
              {
                key: 'mode',
                label: t('catalog:transportMode'),
                children: t(`catalog:modes.${leg.transportMode}`),
              },
              {
                key: 'origin',
                label: t('shipments:origin'),
                children: (
                  <ShipmentLocation
                    id={leg.originLocationId}
                    location={locations.get(leg.originLocationId)}
                  />
                ),
              },
              {
                key: 'destination',
                label: t('shipments:destination'),
                children: (
                  <ShipmentLocation
                    id={leg.destinationLocationId}
                    location={locations.get(leg.destinationLocationId)}
                  />
                ),
              },
              {
                key: 'carrier',
                label: t('carrier'),
                children: leg.carrierId
                  ? (carriers.get(leg.carrierId)?.name ?? (
                      <span className="resource-id">{leg.carrierId}</span>
                    ))
                  : t('noCarrier'),
              },
              ...legDateFields.map((key) => ({
                key,
                label: t(key),
                children: leg[key]
                  ? formatInstant(leg[key]!, i18n.language, timeZone)
                  : t('catalog:notProvided'),
              })),
              {
                key: 'id',
                label: t('legId'),
                children: <span className="resource-id">{leg.id}</span>,
              },
            ]}
          />
          <p>{t('shipments:displayZone', { zone: timeZone })}</p>
          <Space wrap>
            {canManage && (
              <>
                <Button onClick={onEdit}>{t('editLeg')}</Button>
                <Button onClick={() => onCommand('carrier')}>{t('assignCarrier')}</Button>
                {targets.map((status) => (
                  <Button
                    key={status}
                    type={status === 'CANCELLED' ? 'default' : 'primary'}
                    danger={status === 'CANCELLED'}
                    onClick={() => onCommand(status)}
                  >
                    {t(`legActions.${status}`)}
                  </Button>
                ))}
              </>
            )}
            <Button onClick={onHistory}>{t('showLegHistory')}</Button>
          </Space>
        </>
      )}
    </Drawer>
  );
}
