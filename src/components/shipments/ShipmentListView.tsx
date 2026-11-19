import { Alert, Button, Card, Empty, Space, Table, Typography } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import type { ApiErrorInfo, Location, Pagination, Shipment } from '../../interfaces/api';
import { routes, shipmentPath } from '../../constants/routes';
import { pageSizeOptions } from '../../constants/pagination';
import { formatInstant } from '../../shared/dates/time-zone';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { PageTitle } from '../../shared/ui/PageTitle';
import { ShipmentStatus } from './ShipmentStatus';
import { ShipmentLocation } from './ShipmentLocation';

interface Props {
  shipments: Shipment[];
  pagination?: Pagination;
  loading: boolean;
  error?: ApiErrorInfo | null;
  invalidFilters: boolean;
  canCreate: boolean;
  global: boolean;
  timeZone: string;
  locations: ReadonlyMap<string, Location>;
  filters: ReactNode;
  onCreate: () => void;
  onRefresh: () => void;
  onReset: () => void;
  onPage: (page: number, pageSize: number) => void;
}
export function ShipmentListView({
  shipments,
  pagination,
  loading,
  error,
  invalidFilters,
  canCreate,
  global,
  timeZone,
  locations,
  filters,
  onCreate,
  onRefresh,
  onReset,
  onPage,
}: Props) {
  const { t, i18n } = useTranslation('shipments');
  return (
    <section className="catalog-page">
      <PageTitle title={t('title')} />
      <div className="catalog-heading">
        <div>
          <span className="eyebrow">{t('eyebrow')}</span>
          <Typography.Title level={1}>{t('title')}</Typography.Title>
          <Typography.Paragraph>{t('listDescription')}</Typography.Paragraph>
          <p className="shipment-reference-help">{t('realtime.listScope')}</p>
        </div>
        <Space wrap>
          <Button
            icon={<ReloadOutlined aria-hidden="true" />}
            loading={loading}
            disabled={invalidFilters}
            onClick={onRefresh}
          >
            {t('catalog:refresh')}
          </Button>
          {canCreate && (
            <Button type="primary" icon={<PlusOutlined aria-hidden="true" />} onClick={onCreate}>
              {t('create')}
            </Button>
          )}
        </Space>
      </div>
      {!canCreate && <p className="catalog-readonly">{t('readOnly')}</p>}
      <Card className="catalog-card">
        {filters}
        {invalidFilters && (
          <Alert
            type="error"
            showIcon
            message={t('catalog:invalidFilters')}
            action={<Button onClick={onReset}>{t('catalog:reset')}</Button>}
          />
        )}
        <ApiFeedback error={error} />
        {error && (
          <Button onClick={onRefresh} loading={loading}>
            {t('common:retry')}
          </Button>
        )}
        <p className="shipment-time-zone">{t('displayZone', { zone: timeZone })}</p>
        <Table<Shipment>
          rowKey="id"
          dataSource={shipments}
          loading={loading}
          scroll={{ x: global ? 1150 : 950 }}
          locale={{
            emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('empty')} />,
          }}
          pagination={
            pagination
              ? {
                  current: pagination.page,
                  pageSize: pagination.pageSize,
                  total: pagination.total,
                  showSizeChanger: true,
                  pageSizeOptions,
                  onChange: onPage,
                  showTotal: (count) => t('catalog:total', { count }),
                }
              : false
          }
          columns={[
            {
              title: t('referenceNumber'),
              dataIndex: 'referenceNumber',
              key: 'referenceNumber',
              width: 200,
              render: (reference: string, record) => (
                <Link to={shipmentPath(record.id)}>{reference}</Link>
              ),
            },
            {
              title: t('status'),
              dataIndex: 'status',
              key: 'status',
              render: (status: Shipment['status']) => <ShipmentStatus status={status} />,
            },
            {
              title: t('origin'),
              key: 'origin',
              render: (_, record) => (
                <ShipmentLocation
                  id={record.originLocationId}
                  location={locations.get(record.originLocationId)}
                />
              ),
            },
            {
              title: t('destination'),
              key: 'destination',
              render: (_, record) => (
                <ShipmentLocation
                  id={record.destinationLocationId}
                  location={locations.get(record.destinationLocationId)}
                />
              ),
            },
            {
              title: t('createdAt'),
              dataIndex: 'createdAt',
              key: 'createdAt',
              render: (value: string) => formatInstant(value, i18n.language, timeZone),
            },
            ...(global
              ? [
                  {
                    title: t('catalog:organizationOwner'),
                    dataIndex: 'organizationId',
                    key: 'organizationId',
                    render: (value: string) => <span className="resource-id">{value}</span>,
                  },
                ]
              : []),
          ]}
        />
        {shipments.some(
          (record) =>
            !locations.has(record.originLocationId) || !locations.has(record.destinationLocationId),
        ) && (
          <p className="shipment-reference-help">
            {t('referenceHelp')} <Link to={routes.locations}>{t('browseLocations')}</Link>
          </p>
        )}
      </Card>
    </section>
  );
}
