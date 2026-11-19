import { Alert, Button, Card, Descriptions, Result, Space, Spin, Typography } from 'antd';
import { EditOutlined, ReloadOutlined } from '@ant-design/icons';
import { Link } from 'react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo, Location, Shipment } from '../../interfaces/api';
import { routes } from '../../constants/routes';
import { PageTitle } from '../../shared/ui/PageTitle';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { formatInstant } from '../../shared/dates/time-zone';
import { ShipmentStatus } from './ShipmentStatus';
import { ShipmentLocation } from './ShipmentLocation';

interface Props {
  shipment?: Shipment;
  locations: ReadonlyMap<string, Location>;
  timeZone: string;
  loading: boolean;
  notFound: boolean;
  error?: ApiErrorInfo | null;
  canEdit: boolean;
  created: boolean;
  saved: boolean;
  editor: ReactNode;
  operations: ReactNode;
  connection: ReactNode;
  onEdit: () => void;
  onRefresh: () => void;
}
export function ShipmentDetailView({
  shipment,
  locations,
  timeZone,
  loading,
  notFound,
  error,
  canEdit,
  created,
  saved,
  editor,
  operations,
  connection,
  onEdit,
  onRefresh,
}: Props) {
  const { t, i18n } = useTranslation('shipments');
  const back = <Link to={routes.shipments}>{t('backToList')}</Link>;
  if (notFound)
    return (
      <>
        <PageTitle title={t('unavailable')} />
        <Result
          status="404"
          title={t('unavailable')}
          subTitle={t('unavailableDescription')}
          extra={
            <>
              {error?.requestId && <p>{t('common:requestId', { id: error.requestId })}</p>}
              {back}
            </>
          }
        />
      </>
    );
  if (!shipment && loading)
    return (
      <div className="session-loading" role="status">
        <Spin />
        <span>{t('loading')}</span>
      </div>
    );
  if (!shipment)
    return (
      <div className="catalog-page">
        <PageTitle title={t('detailTitle')} />
        {back}
        <ApiFeedback error={error} />
        <Button onClick={onRefresh}>{t('common:retry')}</Button>
      </div>
    );
  return (
    <section className="catalog-page">
      <PageTitle title={shipment.referenceNumber} />
      {back}
      <div className="catalog-heading">
        <div>
          <span className="eyebrow">{t('detailTitle')}</span>
          <Typography.Title level={1}>{shipment.referenceNumber}</Typography.Title>
          <ShipmentStatus status={shipment.status} />
        </div>
        <Space wrap>
          <Button
            icon={<ReloadOutlined aria-hidden="true" />}
            loading={loading}
            onClick={onRefresh}
          >
            {t('catalog:refresh')}
          </Button>
          {canEdit && (
            <Button type="primary" icon={<EditOutlined aria-hidden="true" />} onClick={onEdit}>
              {t('edit')}
            </Button>
          )}
        </Space>
      </div>
      {connection}
      {!canEdit && <p className="catalog-readonly">{t('readOnly')}</p>}
      {created && <Alert type="success" showIcon message={t('created')} />}
      {saved && <Alert type="success" showIcon message={t('saved')} />}
      <ApiFeedback error={error} />
      <Card>
        <Descriptions
          column={{ xs: 1, md: 2 }}
          layout="vertical"
          colon={false}
          items={[
            {
              key: 'origin',
              label: t('origin'),
              children: (
                <ShipmentLocation
                  id={shipment.originLocationId}
                  location={locations.get(shipment.originLocationId)}
                />
              ),
            },
            {
              key: 'destination',
              label: t('destination'),
              children: (
                <ShipmentLocation
                  id={shipment.destinationLocationId}
                  location={locations.get(shipment.destinationLocationId)}
                />
              ),
            },
            {
              key: 'owner',
              label: t('catalog:organizationOwner'),
              children: <span className="resource-id">{shipment.organizationId}</span>,
            },
            {
              key: 'id',
              label: t('shipmentId'),
              children: <span className="resource-id">{shipment.id}</span>,
            },
            {
              key: 'createdBy',
              label: t('createdBy'),
              children: <span className="resource-id">{shipment.createdBy}</span>,
            },
            {
              key: 'createdAt',
              label: t('createdAt'),
              children: formatInstant(shipment.createdAt, i18n.language, timeZone),
            },
            {
              key: 'updatedAt',
              label: t('updatedAt'),
              children: formatInstant(shipment.updatedAt, i18n.language, timeZone),
            },
            {
              key: 'description',
              label: t('description'),
              span: 2,
              children: (
                <p className="shipment-description">{shipment.description || t('noDescription')}</p>
              ),
            },
          ]}
        />
        <p className="shipment-time-zone">{t('displayZone', { zone: timeZone })}</p>
        {(!locations.has(shipment.originLocationId) ||
          !locations.has(shipment.destinationLocationId)) && (
          <p className="shipment-reference-help">{t('referenceHelp')}</p>
        )}
      </Card>
      {operations}
      {editor}
    </section>
  );
}
